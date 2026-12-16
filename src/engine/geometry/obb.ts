import type { PlacedFurnitureItem, RoomConfig, RoomOpening } from '@/types/spatial';

export interface Vec2 {
  x: number;
  y: number;
}

export interface OrientedBox {
  center: Vec2;
  width: number;
  depth: number;
  rotationDeg: number;
  corners: [Vec2, Vec2, Vec2, Vec2];
}

export const GEOMETRY_EPSILON = 0.2; // 2 mm tolerance to prevent false floating-point collisions when flush

/**
 * Compute the 4 world-space corners of a rotated rectangle centered at (x, y).
 * Rotation is clockwise in 2D canvas coordinates (+X right, +Y down).
 */
export function getOrientedBox(
  centerX: number,
  centerY: number,
  width: number,
  depth: number,
  rotationDeg: number
): OrientedBox {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = width / 2;
  const hd = depth / 2;

  const local: [Vec2, Vec2, Vec2, Vec2] = [
    { x: -hw, y: -hd },
    { x: hw, y: -hd },
    { x: hw, y: hd },
    { x: -hw, y: hd },
  ];

  const corners = local.map((p) => ({
    x: centerX + p.x * cos - p.y * sin,
    y: centerY + p.x * sin + p.y * cos,
  })) as [Vec2, Vec2, Vec2, Vec2];

  return {
    center: { x: centerX, y: centerY },
    width,
    depth,
    rotationDeg,
    corners,
  };
}

export function getFurnitureOBB(item: Pick<PlacedFurnitureItem, 'xCm' | 'yCm' | 'widthCm' | 'depthCm' | 'rotationDeg'>): OrientedBox {
  return getOrientedBox(item.xCm, item.yCm, item.widthCm, item.depthCm, item.rotationDeg);
}

/**
 * Compute the front clearance zone OBB in front of a furniture item (+local Y direction).
 */
export function getFrontClearanceOBB(
  item: Pick<PlacedFurnitureItem, 'xCm' | 'yCm' | 'widthCm' | 'depthCm' | 'rotationDeg'>,
  clearanceCm: number
): OrientedBox {
  const rad = (item.rotationDeg * Math.PI) / 180;
  const forwardX = -Math.sin(rad);
  const forwardY = Math.cos(rad);
  const dist = item.depthCm / 2 + clearanceCm / 2;

  return getOrientedBox(
    item.xCm + forwardX * dist,
    item.yCm + forwardY * dist,
    Math.max(item.widthCm - 4, 10),
    clearanceCm,
    item.rotationDeg
  );
}

function getPolygonAxes(pts: Vec2[]): Vec2[] {
  const axes: Vec2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const edgeX = p2.x - p1.x;
    const edgeY = p2.y - p1.y;
    const len = Math.hypot(edgeX, edgeY);
    if (len > 1e-6) {
      axes.push({ x: -edgeY / len, y: edgeX / len });
    }
  }
  return axes;
}

function projectPolygon(pts: Vec2[], axis: Vec2): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    const proj = p.x * axis.x + p.y * axis.y;
    if (proj < min) min = proj;
    if (proj > max) max = proj;
  }
  return { min, max };
}

/**
 * Separating Axis Theorem (SAT) test for two convex polygons.
 * Returns { intersects, penetrationCm } where penetrationCm is the minimum translation overlap.
 */
export function testConvexPolygonsSAT(
  polyA: Vec2[],
  polyB: Vec2[],
  toleranceCm = GEOMETRY_EPSILON
): { intersects: boolean; penetrationCm: number } {
  const axes = [...getPolygonAxes(polyA), ...getPolygonAxes(polyB)];
  let minOverlap = Infinity;

  for (const axis of axes) {
    const projA = projectPolygon(polyA, axis);
    const projB = projectPolygon(polyB, axis);
    const overlap = Math.min(projA.max, projB.max) - Math.max(projA.min, projB.min);
    if (overlap <= toleranceCm) {
      return { intersects: false, penetrationCm: 0 };
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
    }
  }

  return { intersects: true, penetrationCm: Math.round(minOverlap * 10) / 10 };
}

/**
 * Compute minimum edge-to-edge Euclidean distance between two convex polygons (0 if overlapping).
 */
export function convexPolygonDistance(polyA: Vec2[], polyB: Vec2[]): number {
  if (testConvexPolygonsSAT(polyA, polyB, 0).intersects) return 0;

  let minDist = Infinity;
  const check = (p: Vec2, segA: Vec2, segB: Vec2) => {
    const d = pointToSegmentDistance(p, segA, segB);
    if (d < minDist) minDist = d;
  };

  for (const p of polyA) {
    for (let i = 0; i < polyB.length; i++) {
      check(p, polyB[i], polyB[(i + 1) % polyB.length]);
    }
  }
  for (const p of polyB) {
    for (let i = 0; i < polyA.length; i++) {
      check(p, polyA[i], polyA[(i + 1) % polyA.length]);
    }
  }
  return Math.round(minDist * 10) / 10;
}

export function pointToSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Returns the ordered interior polygon vertices (clockwise in cm) of a RECTANGLE or L_SHAPE room.
 */
export function getRoomPolygon(room: Pick<RoomConfig, 'shape' | 'widthCm' | 'depthCm' | 'cutoutWidthCm' | 'cutoutDepthCm' | 'cutoutCorner'>): Vec2[] {
  const W = Math.max(room.widthCm, 100);
  const D = Math.max(room.depthCm, 100);

  if (
    room.shape !== 'L_SHAPE' ||
    room.cutoutWidthCm <= 20 ||
    room.cutoutDepthCm <= 20 ||
    room.cutoutWidthCm >= W - 40 ||
    room.cutoutDepthCm >= D - 40
  ) {
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: D },
      { x: 0, y: D },
    ];
  }

  const cw = room.cutoutWidthCm;
  const cd = room.cutoutDepthCm;

  switch (room.cutoutCorner) {
    case 'TOP_RIGHT':
      return [
        { x: 0, y: 0 },
        { x: W - cw, y: 0 },
        { x: W - cw, y: cd },
        { x: W, y: cd },
        { x: W, y: D },
        { x: 0, y: D },
      ];
    case 'TOP_LEFT':
      return [
        { x: cw, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D },
        { x: 0, y: D },
        { x: 0, y: cd },
        { x: cw, y: cd },
      ];
    case 'BOTTOM_RIGHT':
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D - cd },
        { x: W - cw, y: D - cd },
        { x: W - cw, y: D },
        { x: 0, y: D },
      ];
    case 'BOTTOM_LEFT':
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D },
        { x: cw, y: D },
        { x: cw, y: D - cd },
        { x: 0, y: D - cd },
      ];
  }
}

/**
 * Compute floor area in square meters using the shoelace formula.
 */
export function computeRoomAreaSqM(room: Pick<RoomConfig, 'shape' | 'widthCm' | 'depthCm' | 'cutoutWidthCm' | 'cutoutDepthCm' | 'cutoutCorner'>): number {
  const poly = getRoomPolygon(room);
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.round((Math.abs(sum) / 2 / 10000) * 100) / 100;
}

/**
 * Check if a point lies inside or on the boundary of a room polygon (within tolerance).
 */
export function isPointInRoom(point: Vec2, roomPoly: Vec2[], toleranceCm = GEOMETRY_EPSILON): boolean {
  // First check if point is within tolerance of any room boundary edge
  for (let i = 0; i < roomPoly.length; i++) {
    const a = roomPoly[i];
    const b = roomPoly[(i + 1) % roomPoly.length];
    if (pointToSegmentDistance(point, a, b) <= toleranceCm) {
      return true;
    }
  }

  // Standard ray casting
  let inside = false;
  for (let i = 0, j = roomPoly.length - 1; i < roomPoly.length; j = i++) {
    const xi = roomPoly[i].x;
    const yi = roomPoly[i].y;
    const xj = roomPoly[j].x;
    const yj = roomPoly[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentsProperlyIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const cross = (o: Vec2, p: Vec2, q: Vec2) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  const eps = 1e-2;
  return (
    ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
    ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
  );
}

/**
 * Checks whether an entire furniture OBB fits inside the room polygon (including concave L-shape notches).
 * Returns { inside, maxOverrunCm }.
 */
export function checkOBBInsideRoom(
  obb: OrientedBox,
  room: Pick<RoomConfig, 'shape' | 'widthCm' | 'depthCm' | 'cutoutWidthCm' | 'cutoutDepthCm' | 'cutoutCorner'>,
  toleranceCm = GEOMETRY_EPSILON
): { inside: boolean; maxOverrunCm: number } {
  const poly = getRoomPolygon(room);
  let maxOverrun = 0;

  for (const corner of obb.corners) {
    if (!isPointInRoom(corner, poly, toleranceCm)) {
      let nearest = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const d = pointToSegmentDistance(corner, poly[i], poly[(i + 1) % poly.length]);
        if (d < nearest) nearest = d;
      }
      if (nearest > maxOverrun) maxOverrun = nearest;
    }
  }

  if (maxOverrun > 0) {
    return { inside: false, maxOverrunCm: Math.round(maxOverrun * 10) / 10 };
  }

  // Also test if any OBB edge crosses a concave room wall (e.g. spanning across an L-shape inner corner)
  for (let i = 0; i < 4; i++) {
    const a = obb.corners[i];
    const b = obb.corners[(i + 1) % 4];
    for (let j = 0; j < poly.length; j++) {
      const c = poly[j];
      const d = poly[(j + 1) % poly.length];
      if (segmentsProperlyIntersect(a, b, c, d)) {
        return { inside: false, maxOverrunCm: 1 };
      }
    }
  }

  // Also ensure the center point is inside the room
  if (!isPointInRoom(obb.center, poly, toleranceCm)) {
    return { inside: false, maxOverrunCm: 1 };
  }

  return { inside: true, maxOverrunCm: 0 };
}

/**
 * Compute world-space geometry for a door or window opening along its wall.
 */
export interface OpeningWorldGeometry {
  start: Vec2;
  end: Vec2;
  inwardNormal: Vec2;
  swingPolygon: Vec2[] | null;
  clearanceZone: Vec2[];
}

export function getOpeningWorldGeometry(
  opening: RoomOpening,
  room: Pick<RoomConfig, 'widthCm' | 'depthCm'>
): OpeningWorldGeometry {
  let start: Vec2;
  let end: Vec2;
  let inwardNormal: Vec2;

  switch (opening.wall) {
    case 'NORTH':
      start = { x: opening.offsetCm, y: 0 };
      end = { x: opening.offsetCm + opening.widthCm, y: 0 };
      inwardNormal = { x: 0, y: 1 };
      break;
    case 'SOUTH':
      start = { x: opening.offsetCm, y: room.depthCm };
      end = { x: opening.offsetCm + opening.widthCm, y: room.depthCm };
      inwardNormal = { x: 0, y: -1 };
      break;
    case 'WEST':
      start = { x: 0, y: opening.offsetCm };
      end = { x: 0, y: opening.offsetCm + opening.widthCm };
      inwardNormal = { x: 1, y: 0 };
      break;
    case 'EAST':
      start = { x: room.widthCm, y: opening.offsetCm };
      end = { x: room.widthCm, y: opening.offsetCm + opening.widthCm };
      inwardNormal = { x: -1, y: 0 };
      break;
  }

  const depth = opening.kind === 'DOOR' ? opening.widthCm : 30;
  const clearanceZone: Vec2[] = [
    start,
    end,
    { x: end.x + inwardNormal.x * depth, y: end.y + inwardNormal.y * depth },
    { x: start.x + inwardNormal.x * depth, y: start.y + inwardNormal.y * depth },
  ];

  // Quarter-circle swept door swing approximated with an 8-segment convex sector polygon
  let swingPolygon: Vec2[] | null = null;
  if (
    opening.kind === 'DOOR' &&
    (opening.swingDirection === 'INWARD_LEFT' || opening.swingDirection === 'INWARD_RIGHT')
  ) {
    const hinge = opening.swingDirection === 'INWARD_LEFT' ? start : end;
    const latch = opening.swingDirection === 'INWARD_LEFT' ? end : start;
    const r = opening.widthCm;
    const baseVec = { x: latch.x - hinge.x, y: latch.y - hinge.y };
    const openVec = { x: inwardNormal.x * r, y: inwardNormal.y * r };

    const pts: Vec2[] = [hinge];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * (Math.PI / 2);
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      pts.push({
        x: hinge.x + baseVec.x * c + openVec.x * s,
        y: hinge.y + baseVec.y * c + openVec.y * s,
      });
    }
    swingPolygon = pts;
  }

  return { start, end, inwardNormal, swingPolygon, clearanceZone };
}
