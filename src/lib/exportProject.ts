'use client';

import { jsPDF } from 'jspdf';
import { computeRoomAreaSqM } from '@/engine/geometry/obb';
import { formatArea, formatDimension } from '@/engine/geometry/units';
import type {
  MeasurementUnit,
  PlacedFurnitureItem,
  RoomConfig,
  SpatialValidationResult,
} from '@/types/spatial';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(name: string): string {
  return (name || 'arqora-room')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'arqora-room';
}

/**
 * Export crisp vector 2D architectural floor plan directly from the live SVG element.
 */
export function exportFloorPlanSVG(svgEl: SVGSVGElement | null, projectName: string): boolean {
  if (!svgEl) return false;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const serializer = new XMLSerializer();
  const source = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${slugify(projectName)}-floorplan.svg`);
  return true;
}

/**
 * Export a high-resolution PNG snapshot directly from the active WebGL 3D canvas.
 */
export function export3DSnapshotPNG(
  canvasEl: HTMLCanvasElement | null,
  projectName: string
): boolean {
  if (!canvasEl) return false;
  try {
    const dataUrl = canvasEl.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${slugify(projectName)}-3d-render.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

/**
 * Export complete architectural PDF project summary (Room Specs, Openings, Furniture Schedule,
 * Material Finishes, and Spatial Validation Findings).
 */
export function exportProjectPDF(params: {
  projectName: string;
  description: string;
  unit: MeasurementUnit;
  room: RoomConfig;
  furniture: PlacedFurnitureItem[];
  validation: SpatialValidationResult;
  snapshotDataUrl?: string | null;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const areaSqM = computeRoomAreaSqM(params.room);

  // Header band
  doc.setFillColor(38, 44, 39);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(212, 93, 42);
  doc.rect(0, 26, 210, 2, 'F');
  doc.setTextColor(250, 248, 242);
  doc.setFontSize(17);
  doc.text('ArqoRa', 14, 13);
  doc.setFontSize(9);
  doc.setTextColor(163, 179, 154);
  doc.text('SPATIAL DESIGN & ARCHITECTURAL SUMMARY', 14, 20);
  doc.setTextColor(250, 248, 242);
  doc.text(new Date().toLocaleDateString('en-US', { dateStyle: 'medium' }), 196, 16, {
    align: 'right',
  });

  // Project Title & Room Specs
  let y = 38;
  doc.setTextColor(51, 59, 53);
  doc.setFontSize(18);
  doc.text(params.projectName, 14, y);
  y += 7;
  if (params.description) {
    doc.setFontSize(10);
    doc.setTextColor(90, 98, 92);
    const wrapped = doc.splitTextToSize(params.description, 180);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 5 + 3;
  }

  // Room Specifications Box
  doc.setFillColor(245, 240, 230);
  doc.roundedRect(14, y, 182, 24, 3, 3, 'F');
  doc.setFontSize(9);
  doc.setTextColor(104, 125, 104);
  doc.text('ROOM DIMENSIONS', 19, y + 7);
  doc.text('FLOOR AREA', 82, y + 7);
  doc.text('CEILING HEIGHT', 124, y + 7);
  doc.text('SHAPE / FINISH', 160, y + 7);

  doc.setFontSize(11);
  doc.setTextColor(51, 59, 53);
  doc.text(
    `${formatDimension(params.room.widthCm, params.unit)} x ${formatDimension(params.room.depthCm, params.unit)}`,
    19,
    y + 15
  );
  doc.text(formatArea(areaSqM, params.unit), 82, y + 15);
  doc.text(formatDimension(params.room.ceilingHeightCm, params.unit), 124, y + 15);
  doc.text(`${params.room.shape === 'L_SHAPE' ? 'L-Shape' : 'Rect'}`, 160, y + 15);
  y += 32;

  // Optional 3D Snapshot
  if (params.snapshotDataUrl) {
    try {
      doc.addImage(params.snapshotDataUrl, 'PNG', 14, y, 182, 86);
      y += 93;
    } catch {
      // Skip image if unavailable
    }
  }

  // Furniture Schedule
  doc.setFontSize(12);
  doc.setTextColor(51, 59, 53);
  doc.text(`Furniture & Material Schedule (${params.furniture.length} items)`, 14, y);
  y += 6;

  doc.setFontSize(8.5);
  doc.setTextColor(104, 125, 104);
  doc.text('ITEM', 14, y);
  doc.text('DIMENSIONS (W×D×H)', 86, y);
  doc.text('POSITION', 132, y);
  doc.text('PRIMARY FINISH', 165, y);
  y += 2;
  doc.setDrawColor(210, 202, 188);
  doc.line(14, y, 196, y);
  y += 5;

  doc.setTextColor(51, 59, 53);
  for (const item of params.furniture) {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    const primaryMat =
      item.materials.upholstery?.optionId ||
      item.materials.surface?.optionId ||
      item.materials.wood?.optionId ||
      item.materials.fabric?.optionId ||
      'standard';
    doc.text(item.name.slice(0, 36), 14, y);
    doc.text(`${Math.round(item.widthCm)}×${Math.round(item.depthCm)}×${Math.round(item.heightCm)} cm`, 86, y);
    doc.text(`(${Math.round(item.xCm)}, ${Math.round(item.yCm)}) ${Math.round(item.rotationDeg)}°`, 132, y);
    doc.text(primaryMat.replace(/_/g, ' ').slice(0, 18), 165, y);
    y += 5.5;
  }

  // Validation Report
  y += 6;
  if (y > 250) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(12);
  doc.text(
    `Spatial Validation Summary (${params.validation.errorCount} errors, ${params.validation.warningCount} guidelines)`,
    14,
    y
  );
  y += 6;
  doc.setFontSize(8.5);

  if (params.validation.issues.length === 0) {
    doc.setTextColor(79, 122, 91);
    doc.text('All measured geometric checks and configured clearance guidelines passed.', 14, y);
  } else {
    for (const issue of params.validation.issues.slice(0, 14)) {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(issue.severity === 'error' ? 184 : 185, issue.severity === 'error' ? 74 : 118, 57);
      const line = `[${issue.severity.toUpperCase()} · ${issue.basis.replace(/_/g, ' ')}] ${issue.message}`;
      const split = doc.splitTextToSize(line, 180);
      doc.text(split, 14, y);
      y += split.length * 4.5 + 1.5;
    }
  }

  doc.save(`${slugify(params.projectName)}-summary.pdf`);
}

/**
 * Export canonical JSON backup of room geometry & placed furniture.
 */
export function exportProjectJSON(payload: Record<string, unknown>, projectName: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${slugify(projectName)}-arqora.json`);
}
