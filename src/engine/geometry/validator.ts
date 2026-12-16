import { getCatalogItemById, getCatalogItemByModelKey } from '@/data/furnitureCatalog';
import type {
  PlacedFurnitureItem,
  RoomConfig,
  SpatialValidationIssue,
  SpatialValidationResult,
} from '@/types/spatial';
import {
  checkOBBInsideRoom,
  computeRoomAreaSqM,
  convexPolygonDistance,
  getFrontClearanceOBB,
  getFurnitureOBB,
  getOpeningWorldGeometry,
  testConvexPolygonsSAT,
} from './obb';

export interface ValidationOptions {
  enableClearanceGuidelines: boolean;
  minWalkwayCm: number;
}

const DEFAULT_VALIDATION_OPTIONS: ValidationOptions = {
  enableClearanceGuidelines: true,
  minWalkwayCm: 75,
};

/**
 * Deterministic spatial validation engine evaluating:
 * 1. Measured geometric constraints (room boundaries, rotated OBB overlaps, door swings, window obstruction).
 * 2. Configurable usability & clearance guidelines (front access zones, narrow walkways).
 *
 * Explicitly separates measured geometric facts from suggested usability guidelines.
 */
export function validateRoomLayout(
  room: RoomConfig,
  items: PlacedFurnitureItem[],
  options: Partial<ValidationOptions> = {}
): SpatialValidationResult {
  const opts = { ...DEFAULT_VALIDATION_OPTIONS, ...options };
  const issues: SpatialValidationIssue[] = [];

  const obbMap = new Map(items.map((item) => [item.id, getFurnitureOBB(item)]));

  // 1. Room Boundary Containment Checks (Measured Geometry)
  for (const item of items) {
    const obb = obbMap.get(item.id)!;
    const containment = checkOBBInsideRoom(obb, room);
    if (!containment.inside) {
      issues.push({
        id: `oob_${item.id}`,
        code: 'OUT_OF_BOUNDS',
        severity: 'error',
        basis: 'MEASURED_GEOMETRY',
        itemIds: [item.id],
        title: 'Extends beyond room boundary',
        message: `${item.name} extends beyond the interior wall boundary by ~${containment.maxOverrunCm} cm.`,
        suggestion:
          item.widthCm > room.widthCm || item.depthCm > room.depthCm
            ? 'Rotate or resize this item—its dimensions exceed the available wall span.'
            : 'Nudge this object inward away from the room edge or adjust its rotation.',
        measuredValueCm: containment.maxOverrunCm,
      });
    }
  }

  // 2. Furniture-to-Furniture Overlap Checks (SAT on Rotated OBBs)
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];

      // Floor rugs sit beneath solid/decor furniture; wall-mounted items sit above low furniture if vertically separated
      if (a.layer === 'FLOOR_RUG' || b.layer === 'FLOOR_RUG') continue;

      const verticalOverlap =
        a.elevationCm < b.elevationCm + b.heightCm - 1 &&
        b.elevationCm < a.elevationCm + a.heightCm - 1;
      if (!verticalOverlap) continue;

      const obbA = obbMap.get(a.id)!;
      const obbB = obbMap.get(b.id)!;
      const sat = testConvexPolygonsSAT(obbA.corners, obbB.corners);

      if (sat.intersects) {
        issues.push({
          id: `overlap_${a.id}_${b.id}`,
          code: 'FURNITURE_OVERLAP',
          severity: 'error',
          basis: 'MEASURED_GEOMETRY',
          itemIds: [a.id, b.id],
          title: 'Furniture overlap detected',
          message: `${a.name} overlaps ${b.name} by approximately ${sat.penetrationCm} cm.`,
          suggestion: `Separate ${a.name} and ${b.name} by at least ${Math.ceil(sat.penetrationCm + 2)} cm.`,
          measuredValueCm: sat.penetrationCm,
        });
      }
    }
  }

  // 3. Architectural Openings (Door Swings & Window Obstructions)
  for (const opening of room.openings) {
    const geom = getOpeningWorldGeometry(opening, room);

    for (const item of items) {
      if (item.layer === 'FLOOR_RUG') continue;
      const obb = obbMap.get(item.id)!;

      if (opening.kind === 'DOOR') {
        const testZone = geom.swingPolygon ?? geom.clearanceZone;
        const sat = testConvexPolygonsSAT(obb.corners, testZone);
        if (sat.intersects) {
          issues.push({
            id: `door_${opening.id}_${item.id}`,
            code: 'DOOR_SWING_BLOCKED',
            severity: 'error',
            basis: 'MEASURED_GEOMETRY',
            itemIds: [item.id],
            openingId: opening.id,
            title: 'Door opening obstructed',
            message: `${item.name} intersects the opening sweep of ${opening.label || 'a door'} (${opening.widthCm} cm wide).`,
            suggestion: `Reposition ${item.name} clear of the door arc or change the door swing direction.`,
            measuredValueCm: sat.penetrationCm,
          });
        }
      } else if (opening.kind === 'WINDOW') {
        const itemTopCm = item.elevationCm + item.heightCm;
        if (itemTopCm > opening.sillHeightCm + 5) {
          const sat = testConvexPolygonsSAT(obb.corners, geom.clearanceZone);
          if (sat.intersects) {
            issues.push({
              id: `window_${opening.id}_${item.id}`,
              code: 'WINDOW_OBSTRUCTED',
              severity: 'warning',
              basis: 'USABILITY_GUIDELINE',
              itemIds: [item.id],
              openingId: opening.id,
              title: 'Tall object blocks window',
              message: `${item.name} (${itemTopCm} cm tall) sits in front of ${opening.label || 'a window'} (sill at ${opening.sillHeightCm} cm).`,
              suggestion: 'Move tall storage away from windows to preserve natural daylight and window access.',
              measuredValueCm: itemTopCm,
              recommendedValueCm: opening.sillHeightCm,
            });
          }
        }
      }
    }
  }

  // 4. Configurable Usability & Clearance Guidelines
  if (opts.enableClearanceGuidelines) {
    // 4a. Front access clearances (wardrobes, dressers, credenzas, desks)
    for (const item of items) {
      const catalog =
        getCatalogItemById(item.catalogItemId) ?? getCatalogItemByModelKey(item.modelKey);
      const requiredClearance = catalog?.frontClearanceCm ?? 0;
      if (requiredClearance <= 0) continue;

      const accessOBB = getFrontClearanceOBB(item, requiredClearance);
      const roomCheck = checkOBBInsideRoom(accessOBB, room, 0.5);

      if (!roomCheck.inside) {
        issues.push({
          id: `clearance_wall_${item.id}`,
          code: 'ACCESS_CLEARANCE_BLOCKED',
          severity: 'warning',
          basis: 'USABILITY_GUIDELINE',
          itemIds: [item.id],
          title: 'Limited front access space',
          message: `${item.name} faces a wall with less than ${requiredClearance} cm of suggested front opening/access space.`,
          suggestion: 'Rotate this piece so its front faces open room space or pull it back from the wall.',
          recommendedValueCm: requiredClearance,
        });
      }

      for (const other of items) {
        if (other.id === item.id || other.layer === 'FLOOR_RUG') continue;
        // Skip chair in front of desk or coffee table in front of sofa (intended ergonomic pairings)
        if (
          (item.modelKey === 'desk_studio' && other.modelKey === 'chair_dining') ||
          (item.modelKey.startsWith('sofa') && other.modelKey === 'coffee_table')
        ) {
          continue;
        }

        const otherOBB = obbMap.get(other.id)!;
        const sat = testConvexPolygonsSAT(accessOBB.corners, otherOBB.corners, 2);
        if (sat.intersects) {
          issues.push({
            id: `clearance_item_${item.id}_${other.id}`,
            code: 'ACCESS_CLEARANCE_BLOCKED',
            severity: 'warning',
            basis: 'USABILITY_GUIDELINE',
            itemIds: [item.id, other.id],
            title: 'Access clearance obstructed',
            message: `${other.name} intrudes into the suggested ${requiredClearance} cm access zone in front of ${item.name}.`,
            suggestion:
              catalog?.clearanceNote ||
              `Leave at least ${requiredClearance} cm of open clearance in front of ${item.name}.`,
            measuredValueCm: Math.max(0, Math.round(requiredClearance - sat.penetrationCm)),
            recommendedValueCm: requiredClearance,
          });
        }
      }
    }

    // 4b. Narrow passage check between major solid furniture items (User Clearance Preference)
    const solidMajor = items.filter(
      (it) =>
        it.layer === 'SOLID' &&
        it.widthCm * it.depthCm >= 3500 &&
        it.modelKey !== 'chair_dining' &&
        it.modelKey !== 'nightstand' &&
        it.modelKey !== 'side_table_round'
    );

    for (let i = 0; i < solidMajor.length; i++) {
      for (let j = i + 1; j < solidMajor.length; j++) {
        const a = solidMajor[i];
        const b = solidMajor[j];

        // Allow tight ergonomic spacing between sofa and coffee table (typically 35-50cm)
        const isSofaCoffeePair =
          (a.modelKey.startsWith('sofa') && b.modelKey === 'coffee_table') ||
          (b.modelKey.startsWith('sofa') && a.modelKey === 'coffee_table');
        const minGap = isSofaCoffeePair ? 32 : opts.minWalkwayCm;

        const dist = convexPolygonDistance(obbMap.get(a.id)!.corners, obbMap.get(b.id)!.corners);
        if (dist > 2 && dist < minGap && dist > 12) {
          // Only warn when pieces look like they are creating a tight passage rather than intentionally abutting
          issues.push({
            id: `walkway_${a.id}_${b.id}`,
            code: 'NARROW_WALKWAY',
            severity: 'warning',
            basis: isSofaCoffeePair ? 'USABILITY_GUIDELINE' : 'USER_CLEARANCE_PREFERENCE',
            itemIds: [a.id, b.id],
            title: isSofaCoffeePair ? 'Tight coffee-table reach' : 'Narrow walkway passage',
            message: `Passage between ${a.name} and ${b.name} is ${dist} cm (configured preference: ${minGap} cm).`,
            suggestion: `Increase spacing by ~${Math.ceil(minGap - dist)} cm for comfortable movement.`,
            measuredValueCm: dist,
            recommendedValueCm: minGap,
          });
        }
      }
    }
  }

  const floorAreaSqM = computeRoomAreaSqM(room);
  const occupiedAreaSqM =
    Math.round(
      (items
        .filter((it) => it.layer === 'SOLID' || it.layer === 'DECOR')
        .reduce((acc, it) => acc + (it.widthCm * it.depthCm) / 10000, 0)) *
        100
    ) / 100;
  const coveragePercent =
    floorAreaSqM > 0 ? Math.min(100, Math.round((occupiedAreaSqM / floorAreaSqM) * 100)) : 0;

  return {
    issues,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    floorAreaSqM,
    occupiedAreaSqM,
    coveragePercent,
  };
}
