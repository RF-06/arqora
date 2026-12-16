import type { MeasurementUnit, RoomConfig } from '@/types/spatial';

const CM_PER_METER = 100;
const CM_PER_FOOT = 30.48;
const CM_PER_INCH = 2.54;

/**
 * Convert a length in centimeters to the target display unit.
 */
export function cmToUnit(cm: number, unit: MeasurementUnit): number {
  if (!Number.isFinite(cm)) return 0;
  switch (unit) {
    case 'cm':
      return Math.round(cm * 10) / 10;
    case 'm':
      return Math.round((cm / CM_PER_METER) * 100) / 100;
    case 'ft':
      return Math.round((cm / CM_PER_FOOT) * 100) / 100;
  }
}

/**
 * Convert a numeric value entered in the given unit back to canonical centimeters.
 */
export function unitToCm(value: number, unit: MeasurementUnit): number {
  if (!Number.isFinite(value)) return 0;
  switch (unit) {
    case 'cm':
      return Math.round(value * 10) / 10;
    case 'm':
      return Math.round(value * CM_PER_METER * 10) / 10;
    case 'ft':
      return Math.round(value * CM_PER_FOOT * 10) / 10;
  }
}

/**
 * Format a canonical centimeter value into a crisp architectural string.
 */
export function formatDimension(cm: number, unit: MeasurementUnit): string {
  if (!Number.isFinite(cm)) return '0';
  if (unit === 'cm') {
    const rounded = Math.round(cm);
    return `${rounded} cm`;
  }
  if (unit === 'm') {
    return `${(cm / CM_PER_METER).toFixed(2)} m`;
  }
  // Imperial feet & inches (e.g., 14' 6")
  const totalInches = Math.round(cm / CM_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}' ${inches}"`;
}

export function formatArea(sqMeters: number, unit: MeasurementUnit): string {
  if (!Number.isFinite(sqMeters)) return '0';
  if (unit === 'ft') {
    const sqFt = sqMeters * 10.7639;
    return `${sqFt.toFixed(1)} ft²`;
  }
  return `${sqMeters.toFixed(1)} m²`;
}

/**
 * Map 2D canonical coordinates (cm from room top-left) into 3D scene meters
 * centered around the room midpoint on the XZ plane.
 */
export function plan2DToWorld3D(
  xCm: number,
  yCm: number,
  elevationCm: number,
  room: Pick<RoomConfig, 'widthCm' | 'depthCm'>
): [number, number, number] {
  const xMeters = (xCm - room.widthCm / 2) / 100;
  const yMeters = elevationCm / 100;
  const zMeters = (yCm - room.depthCm / 2) / 100;
  return [xMeters, yMeters, zMeters];
}

/**
 * Inverse mapping from 3D scene meters (X, Z) back into 2D canonical centimeters.
 */
export function world3DToPlan2D(
  xMeters: number,
  zMeters: number,
  room: Pick<RoomConfig, 'widthCm' | 'depthCm'>
): { xCm: number; yCm: number } {
  return {
    xCm: Math.round((xMeters * 100 + room.widthCm / 2) * 10) / 10,
    yCm: Math.round((zMeters * 100 + room.depthCm / 2) * 10) / 10,
  };
}

/**
 * Normalize an angle in degrees to [0, 360).
 */
export function normalizeAngleDeg(deg: number): number {
  const n = deg % 360;
  return n < 0 ? n + 360 : n;
}

/**
 * Convert 2D clockwise rotation degrees into Three.js Y-axis radians.
 */
export function planRotationToThreeY(rotationDeg: number): number {
  return (-normalizeAngleDeg(rotationDeg) * Math.PI) / 180;
}

/**
 * Snap a coordinate to grid step if enabled.
 */
export function snapValue(valueCm: number, stepCm: number, enabled: boolean): number {
  if (!enabled || stepCm <= 0) return Math.round(valueCm * 10) / 10;
  return Math.round(valueCm / stepCm) * stepCm;
}
