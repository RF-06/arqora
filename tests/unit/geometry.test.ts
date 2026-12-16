import { describe, expect, it } from 'vitest';
import {
  cmToUnit,
  formatDimension,
  plan2DToWorld3D,
  unitToCm,
  world3DToPlan2D,
} from '@/engine/geometry/units';
import {
  checkOBBInsideRoom,
  computeRoomAreaSqM,
  getOrientedBox,
  testConvexPolygonsSAT,
} from '@/engine/geometry/obb';
import { validateRoomLayout } from '@/engine/geometry/validator';
import type { PlacedFurnitureItem, RoomConfig } from '@/types/spatial';

const baseRoom: RoomConfig = {
  shape: 'RECTANGLE',
  widthCm: 500,
  depthCm: 400,
  ceilingHeightCm: 280,
  wallThicknessCm: 16,
  cutoutWidthCm: 0,
  cutoutDepthCm: 0,
  cutoutCorner: 'TOP_RIGHT',
  floorMaterial: 'natural_oak',
  floorColor: '#C8A984',
  wallColor: '#F5F0E6',
  trimColor: '#EAE2D4',
  openings: [
    {
      id: 'door_1',
      kind: 'DOOR',
      wall: 'WEST',
      offsetCm: 280,
      widthCm: 90,
      heightCm: 210,
      sillHeightCm: 0,
      swingDirection: 'INWARD_LEFT',
      label: 'Entry Door',
    },
    {
      id: 'win_1',
      kind: 'WINDOW',
      wall: 'NORTH',
      offsetCm: 150,
      widthCm: 180,
      heightCm: 140,
      sillHeightCm: 80,
      swingDirection: 'FIXED',
      label: 'North Window',
    },
  ],
};

function makeItem(overrides: Partial<PlacedFurnitureItem>): PlacedFurnitureItem {
  return {
    id: 'item_1',
    catalogItemId: 'cat_sofa_atelier_3',
    modelKey: 'sofa_3seat',
    name: 'Test Sofa',
    layer: 'SOLID',
    xCm: 250,
    yCm: 200,
    elevationCm: 0,
    rotationDeg: 0,
    widthCm: 200,
    depthCm: 90,
    heightCm: 80,
    locked: false,
    materials: {},
    notes: '',
    ...overrides,
  };
}

describe('Unit Conversions & 2D <-> 3D Coordinate Mapping', () => {
  it('converts accurately between cm, m, and ft', () => {
    expect(cmToUnit(250, 'm')).toBe(2.5);
    expect(unitToCm(2.5, 'm')).toBe(250);
    expect(cmToUnit(304.8, 'ft')).toBe(10);
    expect(unitToCm(10, 'ft')).toBe(304.8);
    expect(formatDimension(183, 'ft')).toBe(`6' 0"`);
    expect(cmToUnit(Number.NaN, 'cm')).toBe(0);
  });

  it('round-trips 2D plan coordinates through 3D world space with sub-mm accuracy', () => {
    const [x3d, y3d, z3d] = plan2DToWorld3D(125, 310, 40, baseRoom);
    expect(x3d).toBeCloseTo(-1.25, 4);
    expect(y3d).toBeCloseTo(0.4, 4);
    expect(z3d).toBeCloseTo(1.1, 4);

    const back = world3DToPlan2D(x3d, z3d, baseRoom);
    expect(back.xCm).toBe(125);
    expect(back.yCm).toBe(310);
  });
});

describe('Oriented Bounding Box & SAT Collision Geometry', () => {
  it('detects overlap between rotated rectangles accurately', () => {
    const boxA = getOrientedBox(200, 200, 120, 60, 45);
    const boxB = getOrientedBox(250, 200, 120, 60, -45);
    const hit = testConvexPolygonsSAT(boxA.corners, boxB.corners);
    expect(hit.intersects).toBe(true);
    expect(hit.penetrationCm).toBeGreaterThan(5);
  });

  it('allows flush-adjacent furniture without false overlap errors', () => {
    const boxA = getOrientedBox(100, 200, 100, 60, 0);
    const boxB = getOrientedBox(200, 200, 100, 60, 0);
    const hit = testConvexPolygonsSAT(boxA.corners, boxB.corners);
    expect(hit.intersects).toBe(false);
  });

  it('allows furniture flush on interior wall and catches rotated protrusion', () => {
    // Flush on north/west corner (width=100, depth=60 centered at (50, 30))
    const flush = getOrientedBox(50, 30, 100, 60, 0);
    expect(checkOBBInsideRoom(flush, baseRoom).inside).toBe(true);

    // Rotated 45° at same center protrudes past north/west walls
    const rotated = getOrientedBox(50, 30, 100, 60, 45);
    const res = checkOBBInsideRoom(rotated, baseRoom);
    expect(res.inside).toBe(false);
    expect(res.maxOverrunCm).toBeGreaterThan(10);
  });

  it('computes L-shaped room floor area and rejects furniture inside cutout notch', () => {
    const lRoom: RoomConfig = {
      ...baseRoom,
      shape: 'L_SHAPE',
      widthCm: 500,
      depthCm: 400,
      cutoutWidthCm: 200,
      cutoutDepthCm: 150,
      cutoutCorner: 'TOP_RIGHT',
    };
    // 5*4 - 2*1.5 = 20 - 3 = 17 m^2
    expect(computeRoomAreaSqM(lRoom)).toBe(17);

    // Placed inside the TOP_RIGHT cutout notch (x > 300, y < 150)
    const inCutout = getOrientedBox(420, 75, 80, 60, 0);
    expect(checkOBBInsideRoom(inCutout, lRoom).inside).toBe(false);

    // Placed in valid lower-right wing
    const valid = getOrientedBox(420, 300, 80, 60, 0);
    expect(checkOBBInsideRoom(valid, lRoom).inside).toBe(true);
  });
});

describe('Spatial Validation Engine', () => {
  it('permits solid furniture resting on a floor rug without overlap errors', () => {
    const rug = makeItem({
      id: 'rug_1',
      modelKey: 'area_rug',
      name: 'Area Rug',
      layer: 'FLOOR_RUG',
      xCm: 250,
      yCm: 200,
      widthCm: 260,
      depthCm: 180,
      heightCm: 2,
    });
    const sofa = makeItem({
      id: 'sofa_1',
      xCm: 250,
      yCm: 170,
      widthCm: 200,
      depthCm: 90,
    });

    const result = validateRoomLayout(baseRoom, [rug, sofa]);
    expect(result.errorCount).toBe(0);
  });

  it('flags door swing obstruction, furniture overlap, and tall window blockage', () => {
    // Blocking the west entry door swing (y: 280..370, x: 0..90)
    const doorBlocker = makeItem({
      id: 'chair_block',
      name: 'Armchair',
      xCm: 50,
      yCm: 320,
      widthCm: 70,
      depthCm: 70,
    });
    // Tall wardrobe blocking North window (sill 80cm, wardrobe 215cm tall)
    const wardrobe = makeItem({
      id: 'wardrobe_1',
      catalogItemId: 'cat_wardrobe_double',
      modelKey: 'wardrobe_double',
      name: 'Wardrobe',
      xCm: 240,
      yCm: 35,
      widthCm: 120,
      depthCm: 60,
      heightCm: 215,
    });
    // Overlapping object on top of wardrobe
    const overlapTable = makeItem({
      id: 'table_1',
      modelKey: 'coffee_table',
      name: 'Coffee Table',
      xCm: 250,
      yCm: 55,
      widthCm: 100,
      depthCm: 60,
      heightCm: 40,
    });

    const result = validateRoomLayout(baseRoom, [doorBlocker, wardrobe, overlapTable]);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain('DOOR_SWING_BLOCKED');
    expect(codes).toContain('FURNITURE_OVERLAP');
    expect(codes).toContain('WINDOW_OBSTRUCTED');
  });

  it('distinguishes usability guidelines from measured geometric errors', () => {
    const wardrobeFacingWall = makeItem({
      id: 'w_wall',
      catalogItemId: 'cat_wardrobe_double',
      modelKey: 'wardrobe_double',
      name: 'Wardrobe',
      xCm: 250,
      yCm: 365,
      rotationDeg: 0, // Front (+Y) faces south wall only 5cm away
      widthCm: 120,
      depthCm: 60,
      heightCm: 215,
    });

    const result = validateRoomLayout(baseRoom, [wardrobeFacingWall]);
    const accessIssue = result.issues.find((i) => i.code === 'ACCESS_CLEARANCE_BLOCKED');
    expect(accessIssue).toBeDefined();
    expect(accessIssue?.severity).toBe('warning');
    expect(accessIssue?.basis).toBe('USABILITY_GUIDELINE');
    expect(result.errorCount).toBe(0);
  });
});
