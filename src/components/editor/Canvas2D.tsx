'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { getCatalogItemById, getCatalogItemByModelKey } from '@/data/furnitureCatalog';
import {
  getFrontClearanceOBB,
  getOpeningWorldGeometry,
  getRoomPolygon,
} from '@/engine/geometry/obb';
import { formatDimension, snapValue } from '@/engine/geometry/units';
import { useEditorStore } from '@/store/useEditorStore';
import type { FurnitureCatalogEntry, PlacedFurnitureItem } from '@/types/spatial';

type DragMode =
  | { type: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | {
      type: 'move';
      itemId: string;
      startWorldX: number;
      startWorldY: number;
      origX: number;
      origY: number;
    }
  | {
      type: 'rotate';
      itemId: string;
      centerX: number;
      centerY: number;
    }
  | {
      type: 'resize';
      itemId: string;
      startWorldX: number;
      startWorldY: number;
      origW: number;
      origD: number;
      minW: number;
      maxW: number;
      minD: number;
      maxD: number;
    };

/**
 * Renders an architectural 2D top-down plan symbol tailored to each furniture piece
 * (rather than plain featureless boxes).
 */
function Furniture2DSymbol({ item }: { item: PlacedFurnitureItem }) {
  const w = item.widthCm;
  const d = item.depthCm;
  const hw = w / 2;
  const hd = d / 2;

  const primary =
    item.materials.seat_cushions?.hex ||
    item.materials.upholstery?.hex ||
    item.materials.desktop?.hex ||
    item.materials.doors?.hex ||
    item.materials.body?.hex ||
    item.materials.seat?.hex ||
    item.materials.surface?.hex ||
    item.materials.wood?.hex ||
    item.materials.fabric?.hex ||
    item.customParts?.[0]?.material.hex ||
    '#C8BFA8';
  const secondary =
    item.materials.frame?.hex ||
    item.materials.backrest?.hex ||
    item.materials.legs?.hex ||
    item.materials.base?.hex ||
    item.materials.wood?.hex ||
    item.materials.metal?.hex ||
    item.materials.accent?.hex ||
    '#644734';
  const accent =
    item.materials.pillows?.hex ||
    item.materials.handles?.hex ||
    item.materials.accent?.hex ||
    '#CC6B3D';

  switch (item.modelKey) {
    case 'sofa_3seat':
    case 'sofa_loveseat':
    case 'sofa_daybed':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={8} fill={primary} stroke="#333B35" strokeWidth={2} />
          {/* Backrest */}
          <rect x={-hw + 4} y={-hd + 4} width={w - 8} height={Math.min(22, d * 0.25)} rx={5} fill="rgba(51,59,53,0.14)" stroke="#333B35" strokeWidth={1} />
          {/* Armrests */}
          <rect x={-hw + 3} y={-hd + 6} width={14} height={d - 12} rx={4} fill="rgba(51,59,53,0.1)" />
          <rect x={hw - 17} y={-hd + 6} width={14} height={d - 12} rx={4} fill="rgba(51,59,53,0.1)" />
          {/* Seat cushion divisions */}
          {item.modelKey === 'sofa_3seat' && (
            <>
              <line x1={-w / 6} y1={-hd + 24} x2={-w / 6} y2={hd - 4} stroke="rgba(51,59,53,0.28)" strokeWidth={1} />
              <line x1={w / 6} y1={-hd + 24} x2={w / 6} y2={hd - 4} stroke="rgba(51,59,53,0.28)" strokeWidth={1} />
            </>
          )}
          {item.modelKey === 'sofa_loveseat' && (
            <line x1={0} y1={-hd + 24} x2={0} y2={hd - 4} stroke="rgba(51,59,53,0.28)" strokeWidth={1} />
          )}
          {/* Throw pillows */}
          <rect x={-hw + 22} y={-hd + 18} width={22} height={14} rx={4} fill={accent} stroke="#333B35" strokeWidth={0.8} />
          <rect x={hw - 44} y={-hd + 18} width={22} height={14} rx={4} fill={accent} stroke="#333B35" strokeWidth={0.8} />
        </g>
      );

    case 'sofa_l_sectional': {
      const chaiseW = w * 0.36;
      const mainD = d * 0.56;
      return (
        <g>
          <path
            d={`M ${-hw} ${-hd} H ${hw} V ${hd} H ${hw - chaiseW} V ${-hd + mainD} H ${-hw} Z`}
            fill={primary}
            stroke="#333B35"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <rect x={-hw + 4} y={-hd + 4} width={w - 8} height={20} rx={4} fill="rgba(51,59,53,0.14)" />
          <rect x={hw - 20} y={-hd + 4} width={16} height={d - 8} rx={4} fill="rgba(51,59,53,0.12)" />
          <rect x={-hw + 20} y={-hd + 20} width={22} height={14} rx={3} fill={accent} />
        </g>
      );
    }

    case 'armchair_lounge':
    case 'armchair_swivel':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={10} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          <rect x={-hw + 5} y={-hd + 5} width={w - 10} height={18} rx={5} fill="rgba(51,59,53,0.16)" />
          <rect x={-hw} y={-hd + 8} width={9} height={d - 16} rx={3} fill={secondary} />
          <rect x={hw - 9} y={-hd + 8} width={9} height={d - 16} rx={3} fill={secondary} />
        </g>
      );

    case 'ottoman_pouf':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          <circle cx={0} cy={0} r={Math.min(hw, hd) * 0.6} fill="none" stroke="rgba(51,59,53,0.22)" strokeWidth={1} strokeDasharray="4 3" />
        </g>
      );

    case 'bed_queen':
    case 'bed_king':
    case 'bed_single':
    case 'bed_bunk':
    case 'bed_loft': {
      const duvet = item.materials.fabric?.hex || '#F5F2EB';
      const isSingle =
        item.modelKey === 'bed_single' ||
        item.modelKey === 'bed_bunk' ||
        item.modelKey === 'bed_loft';
      const isBunkOrLoft = item.modelKey === 'bed_bunk' || item.modelKey === 'bed_loft';
      return (
        <g>
          {/* Frame */}
          <rect x={-hw} y={-hd} width={w} height={d} rx={5} fill={secondary} stroke="#333B35" strokeWidth={2} />
          {/* Headboard */}
          <rect x={-hw} y={-hd} width={w} height={14} rx={3} fill={primary} stroke="#333B35" strokeWidth={1.5} />
          {/* Mattress & Duvet */}
          <rect x={-hw + 6} y={-hd + 16} width={w - 12} height={d - 22} rx={4} fill={duvet} stroke="#333B35" strokeWidth={1} />
          {/* Pillows */}
          {isSingle ? (
            <rect x={-hw + 14} y={-hd + 24} width={w - 28} height={30} rx={6} fill="#FFFFFF" stroke="rgba(51,59,53,0.3)" strokeWidth={1} />
          ) : (
            <>
              <rect x={-hw + 14} y={-hd + 24} width={hw - 20} height={32} rx={6} fill="#FFFFFF" stroke="rgba(51,59,53,0.3)" strokeWidth={1} />
              <rect x={6} y={-hd + 24} width={hw - 20} height={32} rx={6} fill="#FFFFFF" stroke="rgba(51,59,53,0.3)" strokeWidth={1} />
            </>
          )}
          {/* Throw blanket fold */}
          <rect x={-hw + 6} y={hd - 52} width={w - 12} height={44} rx={3} fill={accent} fillOpacity={0.85} />
          {/* Side ladder rung indicator for bunk/loft beds */}
          {isBunkOrLoft && (
            <rect x={hw - 2} y={hd - 56} width={8} height={42} rx={2} fill={secondary} stroke="#333B35" strokeWidth={1.2} />
          )}
        </g>
      );
    }

    case 'side_table_round':
    case 'dining_table_round':
    case 'coffee_table_nesting':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          <circle cx={0} cy={0} r={Math.min(hw, hd) * 0.25} fill={secondary} fillOpacity={0.5} />
        </g>
      );

    case 'desk_l_corner':
      return (
        <g>
          <path
            d={`M ${-hw} ${-hd} H ${hw} V ${hd} H ${hw - w * 0.42} V ${-hd + d * 0.48} H ${-hw} Z`}
            fill={primary}
            stroke="#333B35"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </g>
      );

    case 'floor_lamp':
    case 'lamp_table':
    case 'pendant_light':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill={item.materials.shade?.hex || item.materials.fabric?.hex || '#F5F2EB'} stroke="#333B35" strokeWidth={1.6} />
          <circle cx={0} cy={0} r={Math.min(hw, hd) * 0.4} fill={secondary} fillOpacity={0.7} />
          <circle cx={0} cy={0} r={4} fill="#CC6B3D" />
        </g>
      );

    case 'potted_plant':
    case 'plant_monstera':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill="#6B8361" fillOpacity={0.82} stroke="#333B35" strokeWidth={1.4} />
          <circle cx={-8} cy={-6} r={Math.min(hw, hd) * 0.52} fill="#536B4B" fillOpacity={0.75} />
          <circle cx={7} cy={6} r={Math.min(hw, hd) * 0.45} fill="#7F9873" fillOpacity={0.8} />
          <circle cx={0} cy={0} r={Math.min(hw, hd) * 0.34} fill={primary} stroke="#333B35" strokeWidth={1} />
        </g>
      );

    case 'rug_round':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill={item.materials.fabric?.hex || '#DFD6C7'} fillOpacity={0.78} stroke={accent} strokeWidth={2.5} />
          <circle cx={0} cy={0} r={Math.max(4, Math.min(hw, hd) - 14)} fill="none" stroke={accent} strokeOpacity={0.65} strokeWidth={1.5} strokeDasharray="6 4" />
        </g>
      );

    case 'area_rug':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={item.materials.fabric?.hex || '#EDE7DB'} fillOpacity={0.78} stroke={accent} strokeWidth={2.5} />
          <rect
            x={-hw + 12}
            y={-hd + 12}
            width={Math.max(4, w - 24)}
            height={Math.max(4, d - 24)}
            fill="none"
            stroke={accent}
            strokeOpacity={0.65}
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        </g>
      );

    case 'chair_dining':
    case 'chair_office':
    case 'bar_stool':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={8} fill={primary} stroke="#333B35" strokeWidth={1.5} />
          <path
            d={`M ${-hw + 4} ${-hd + 12} Q 0 ${-hd - 2} ${hw - 4} ${-hd + 12}`}
            fill="none"
            stroke={secondary}
            strokeWidth={6}
            strokeLinecap="round"
          />
        </g>
      );

    case 'wardrobe_double':
    case 'wardrobe_sliding':
    case 'credenza_media':
    case 'sideboard_buffet':
    case 'dresser_6drawer':
    case 'chest_tall':
    case 'storage_cabinet':
    case 'tv_console':
    case 'filing_cabinet':
    case 'bathroom_cabinet':
    case 'nightstand':
    case 'storage_bench':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          {/* Front face indicator line (+Y = front) */}
          <line x1={-hw + 6} y1={hd - 5} x2={hw - 6} y2={hd - 5} stroke={secondary} strokeWidth={2.5} />
          <line x1={0} y1={-hd + 4} x2={0} y2={hd - 4} stroke="rgba(51,59,53,0.22)" strokeWidth={1} />
        </g>
      );

    case 'bathroom_vanity':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          <circle cx={0} cy={3} r={Math.min(hw * 0.45, hd * 0.65)} fill="#FFFFFF" stroke="#333B35" strokeWidth={1.4} />
          <circle cx={0} cy={3} r={3.5} fill={secondary} />
          <rect x={-3} y={-hd + 4} width={6} height={11} rx={2} fill={secondary} />
        </g>
      );

    case 'dustbin_pedal':
    case 'laundry_basket':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(hw, hd)} fill={primary} stroke="#333B35" strokeWidth={1.7} />
          <circle cx={0} cy={0} r={Math.min(hw, hd) * 0.68} fill="none" stroke="rgba(51,59,53,0.28)" strokeWidth={1} />
          {item.modelKey === 'dustbin_pedal' && (
            <rect x={-6} y={hd - 2} width={12} height={5} rx={1.5} fill="#252627" />
          )}
        </g>
      );

    case 'bedroom_bench':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={6} fill={primary} stroke="#333B35" strokeWidth={1.7} />
          <rect x={-hw + 3} y={-hd + 4} width={12} height={d - 8} rx={4} fill={accent} stroke="#333B35" strokeWidth={0.9} />
          <rect x={hw - 15} y={-hd + 4} width={12} height={d - 8} rx={4} fill={accent} stroke="#333B35" strokeWidth={0.9} />
        </g>
      );

    case 'bathroom_mirror':
    case 'mirror_floor':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={2} fill="#DDE8EE" stroke={secondary} strokeWidth={2} />
          <line x1={-hw + 4} y1={hd - 1} x2={hw - 4} y2={hd - 1} stroke="#FFFFFF" strokeWidth={2} />
        </g>
      );

    case 'towel_rack':
    case 'shoe_rack':
    case 'study_table':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={primary} stroke="#333B35" strokeWidth={1.6} />
          <line x1={-hw + 6} y1={-hd * 0.35} x2={hw - 6} y2={-hd * 0.35} stroke={secondary} strokeWidth={1.5} />
          <line x1={-hw + 6} y1={hd * 0.35} x2={hw - 6} y2={hd * 0.35} stroke={secondary} strokeWidth={1.5} />
        </g>
      );

    case 'storage_boxes':
    case 'decor_tray':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={primary} stroke="#333B35" strokeWidth={1.4} />
          <circle cx={-hw * 0.3} cy={0} r={Math.min(hw, hd) * 0.35} fill={accent} fillOpacity={0.85} />
          <circle cx={hw * 0.35} cy={hd * 0.12} r={Math.min(hw, hd) * 0.28} fill={secondary} fillOpacity={0.75} />
        </g>
      );

    case 'custom_parametric':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={4} fill={primary} fillOpacity={0.85} stroke="#4F6A52" strokeWidth={2} />
          <rect x={-hw + 5} y={-hd + 5} width={Math.max(4, w - 10)} height={Math.max(4, d - 10)} rx={2} fill="none" stroke="#333B35" strokeOpacity={0.3} strokeWidth={1} strokeDasharray="4 3" />
          <line x1={-hw + 8} y1={hd - 5} x2={hw - 8} y2={hd - 5} stroke="#CC6B3D" strokeWidth={2.2} />
        </g>
      );

    default:
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={4} fill={primary} stroke="#333B35" strokeWidth={1.8} />
          <line x1={-hw + 8} y1={hd - 6} x2={hw - 8} y2={hd - 6} stroke="rgba(51,59,53,0.25)" strokeWidth={1.5} />
        </g>
      );
  }
}

export function Canvas2D({ svgRefExternal }: { svgRefExternal?: React.RefObject<SVGSVGElement | null> }) {
  const {
    room,
    placedFurniture,
    unit,
    editorPrefs,
    selectedItemId,
    validation,
    readOnly,
    selectItem,
    setHoveredItem,
    updateItem,
    pushHistory,
    addFurnitureFromCatalog,
    deleteItem,
    duplicateItem,
    undo,
    redo,
  } = useEditorStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const internalSvgRef = useRef<SVGSVGElement | null>(null);
  const svgRef = svgRefExternal ?? internalSvgRef;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<DragMode | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});

  const paddingCm = 110;
  const baseViewW = room.widthCm + paddingCm * 2;
  const baseViewH = room.depthCm + paddingCm * 2;

  const viewBox = useMemo(() => {
    const w = baseViewW / zoom;
    const h = baseViewH / zoom;
    const cx = room.widthCm / 2 - pan.x;
    const cy = room.depthCm / 2 - pan.y;
    return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  }, [baseViewW, baseViewH, zoom, pan, room.widthCm, room.depthCm]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const res = pt.matrixTransform(ctm.inverse());
      return { x: res.x, y: res.y };
    },
    [svgRef]
  );

  // Keyboard shortcuts for precision nudging, rotation, duplicate, undo/redo, delete
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (!selectedItemId || readOnly) return;

      const selected = placedFurniture.find((i) => i.id === selectedItemId);
      if (!selected) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateItem(selectedItemId);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteItem(selectedItemId);
        return;
      }
      if (e.key === 'Escape') {
        selectItem(null);
        return;
      }
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        const delta = e.shiftKey ? 90 : 15;
        updateItem(selectedItemId, { rotationDeg: selected.rotationDeg + delta }, true);
        return;
      }

      const step = e.shiftKey ? 1 : editorPrefs.snapToGrid ? editorPrefs.gridStepCm : 5;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateItem(selectedItemId, { xCm: selected.xCm - step }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateItem(selectedItemId, { xCm: selected.xCm + step }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateItem(selectedItemId, { yCm: selected.yCm - step }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateItem(selectedItemId, { yCm: selected.yCm + step }, true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedItemId,
    placedFurniture,
    readOnly,
    editorPrefs.snapToGrid,
    editorPrefs.gridStepCm,
    undo,
    redo,
    duplicateItem,
    deleteItem,
    selectItem,
    updateItem,
  ]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.45, Math.min(4.2, z * factor)));
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    if (drag.type === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = baseViewW / zoom / Math.max(1, rect.width);
      const scaleY = baseViewH / zoom / Math.max(1, rect.height);
      setPan({
        x: drag.startPanX + (e.clientX - drag.startClientX) * scaleX,
        y: drag.startPanY + (e.clientY - drag.startClientY) * scaleY,
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);

    if (drag.type === 'move') {
      let nextX = snapValue(
        drag.origX + (world.x - drag.startWorldX),
        editorPrefs.gridStepCm,
        editorPrefs.snapToGrid
      );
      let nextY = snapValue(
        drag.origY + (world.y - drag.startWorldY),
        editorPrefs.gridStepCm,
        editorPrefs.snapToGrid
      );

      // Alignment guides to room center & sibling item centers
      const nextGuides: { x?: number; y?: number } = {};
      if (editorPrefs.showAlignmentGuides) {
        const snapThreshold = 8;
        const targetsX = [
          room.widthCm / 2,
          ...placedFurniture.filter((i) => i.id !== drag.itemId).map((i) => i.xCm),
        ];
        const targetsY = [
          room.depthCm / 2,
          ...placedFurniture.filter((i) => i.id !== drag.itemId).map((i) => i.yCm),
        ];
        for (const tx of targetsX) {
          if (Math.abs(nextX - tx) < snapThreshold) {
            nextX = tx;
            nextGuides.x = tx;
            break;
          }
        }
        for (const ty of targetsY) {
          if (Math.abs(nextY - ty) < snapThreshold) {
            nextY = ty;
            nextGuides.y = ty;
            break;
          }
        }
      }
      setGuides(nextGuides);
      updateItem(drag.itemId, { xCm: nextX, yCm: nextY }, false);
    } else if (drag.type === 'rotate') {
      const angleRad = Math.atan2(world.y - drag.centerY, world.x - drag.centerX);
      let deg = (angleRad * 180) / Math.PI + 90;
      if (editorPrefs.snapToGrid) {
        deg = Math.round(deg / 15) * 15;
      } else {
        deg = Math.round(deg);
      }
      updateItem(drag.itemId, { rotationDeg: deg }, false);
    } else if (drag.type === 'resize') {
      const dx = (world.x - drag.startWorldX) * 2;
      const dy = (world.y - drag.startWorldY) * 2;
      const rawW = snapValue(drag.origW + dx, 5, editorPrefs.snapToGrid);
      const rawD = snapValue(drag.origD + dy, 5, editorPrefs.snapToGrid);
      const widthCm = Math.max(drag.minW, Math.min(drag.maxW, rawW));
      const depthCm = Math.max(drag.minD, Math.min(drag.maxD, rawD));
      updateItem(drag.itemId, { widthCm, depthCm }, false);
    }
  };

  const handlePointerUp = () => {
    setDrag(null);
    setGuides({});
  };

  const handleDropCatalog = (e: React.DragEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const raw = e.dataTransfer.getData('application/arqora-furniture');
    if (!raw) return;
    try {
      const entry = JSON.parse(raw) as FurnitureCatalogEntry;
      const pt = clientToWorld(e.clientX, e.clientY);
      const xCm = snapValue(
        Math.max(20, Math.min(room.widthCm - 20, pt.x)),
        editorPrefs.gridStepCm,
        editorPrefs.snapToGrid
      );
      const yCm = snapValue(
        Math.max(20, Math.min(room.depthCm - 20, pt.y)),
        editorPrefs.gridStepCm,
        editorPrefs.snapToGrid
      );
      addFurnitureFromCatalog(entry, { xCm, yCm });
    } catch {
      // Ignore invalid drag payload
    }
  };

  const roomPolygon = useMemo(() => getRoomPolygon(room), [room]);
  const roomPolyPoints = roomPolygon.map((p) => `${p.x},${p.y}`).join(' ');

  // Track items & openings flagged by spatial validation
  const itemSeverity = useMemo(() => {
    const map = new Map<string, 'error' | 'warning'>();
    for (const issue of validation.issues) {
      for (const id of issue.itemIds) {
        const cur = map.get(id);
        if (issue.severity === 'error' || !cur) {
          map.set(id, issue.severity === 'error' ? 'error' : 'warning');
        }
      }
    }
    return map;
  }, [validation]);

  const blockedOpenings = useMemo(
    () => new Set(validation.issues.filter((i) => i.openingId).map((i) => i.openingId!)),
    [validation]
  );

  // Layer ordering: rugs at bottom, solid furniture middle, decor & wall mounted top
  const orderedItems = useMemo(() => {
    const rank = { FLOOR_RUG: 0, SOLID: 1, DECOR: 2, WALL_MOUNTED: 3 };
    return [...placedFurniture].sort((a, b) => rank[a.layer] - rank[b.layer]);
  }, [placedFurniture]);

  const gridStep = Math.max(20, editorPrefs.gridStepCm * 2);

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropCatalog}
      className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)] select-none touch-none"
    >
      <svg
        ref={svgRef}
        viewBox={viewBox}
        onWheel={handleWheel}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onPointerDown={(e) => {
          if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
            selectItem(null);
            setDrag({
              type: 'pan',
              startClientX: e.clientX,
              startClientY: e.clientY,
              startPanX: pan.x,
              startPanY: pan.y,
            });
          }
        }}
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
        role="application"
        aria-label="2D architectural room floor plan canvas"
      >
        <defs>
          <pattern id="arqora-minor-grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
            <path
              d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
              fill="none"
              stroke="rgba(104, 125, 104, 0.14)"
              strokeWidth="0.9"
            />
          </pattern>
          <pattern id="arqora-major-grid" width={gridStep * 5} height={gridStep * 5} patternUnits="userSpaceOnUse">
            <rect width={gridStep * 5} height={gridStep * 5} fill="url(#arqora-minor-grid)" />
            <path
              d={`M ${gridStep * 5} 0 L 0 0 0 ${gridStep * 5}`}
              fill="none"
              stroke="rgba(104, 125, 104, 0.25)"
              strokeWidth="1.3"
            />
          </pattern>
        </defs>

        {/* Infinite Subtle Drafting Background */}
        <rect
          data-bg="true"
          x={-2000}
          y={-2000}
          width={6000}
          height={6000}
          fill="url(#arqora-major-grid)"
        />

        {/* Room Exterior Wall Shell */}
        <polygon
          data-bg="true"
          points={roomPolyPoints}
          fill={room.floorColor || '#FAF6EE'}
          fillOpacity={0.28}
          stroke="#333B35"
          strokeWidth={room.wallThicknessCm}
          strokeLinejoin="miter"
        />

        {/* Room Crisp Interior Floor Fill */}
        <polygon
          data-bg="true"
          points={roomPolyPoints}
          fill="#FAF8F2"
          stroke="#333B35"
          strokeWidth={2}
        />

        {/* Architectural Dimension Lines */}
        {editorPrefs.showDimensions && (
          <g className="pointer-events-none" fill="#535E56" stroke="#687D68" strokeWidth={1.2}>
            {/* Top width */}
            <line x1={0} y1={-36} x2={room.widthCm} y2={-36} />
            <line x1={0} y1={-44} x2={0} y2={-28} />
            <line x1={room.widthCm} y1={-44} x2={room.widthCm} y2={-28} />
            <text
              x={room.widthCm / 2}
              y={-46}
              textAnchor="middle"
              fontSize={16}
              stroke="none"
              fontFamily="monospace"
              fontWeight="600"
            >
              {formatDimension(room.widthCm, unit)}
            </text>

            {/* Left depth */}
            <line x1={-36} y1={0} x2={-36} y2={room.depthCm} />
            <line x1={-44} y1={0} x2={-28} y2={0} />
            <line x1={-44} y1={room.depthCm} x2={-28} y2={room.depthCm} />
            <text
              x={-48}
              y={room.depthCm / 2}
              textAnchor="middle"
              fontSize={16}
              stroke="none"
              fontFamily="monospace"
              fontWeight="600"
              transform={`rotate(-90 -48 ${room.depthCm / 2})`}
            >
              {formatDimension(room.depthCm, unit)}
            </text>
          </g>
        )}

        {/* Doors & Windows */}
        {room.openings.map((op) => {
          const geom = getOpeningWorldGeometry(op, room);
          const blocked = blockedOpenings.has(op.id);
          const swingPts = geom.swingPolygon
            ? geom.swingPolygon.map((p) => `${p.x},${p.y}`).join(' ')
            : null;

          return (
            <g key={op.id} className="pointer-events-none">
              {/* Wall Gap */}
              <line
                x1={geom.start.x}
                y1={geom.start.y}
                x2={geom.end.x}
                y2={geom.end.y}
                stroke={op.kind === 'WINDOW' ? '#B9DCE8' : '#FAF8F2'}
                strokeWidth={room.wallThicknessCm + 1}
              />
              {op.kind === 'WINDOW' ? (
                <line
                  x1={geom.start.x}
                  y1={geom.start.y}
                  x2={geom.end.x}
                  y2={geom.end.y}
                  stroke={blocked ? '#B9762C' : '#4D6E82'}
                  strokeWidth={4}
                />
              ) : (
                <>
                  {swingPts && (
                    <polygon
                      points={swingPts}
                      fill={blocked ? 'rgba(184, 74, 57, 0.22)' : 'rgba(163, 179, 154, 0.18)'}
                      stroke={blocked ? '#B84A39' : '#687D68'}
                      strokeWidth={1.6}
                      strokeDasharray="6 4"
                    />
                  )}
                  {/* Door Leaf */}
                  {geom.swingPolygon && geom.swingPolygon.length > 1 && (
                    <line
                      x1={geom.swingPolygon[0].x}
                      y1={geom.swingPolygon[0].y}
                      x2={geom.swingPolygon[geom.swingPolygon.length - 1].x}
                      y2={geom.swingPolygon[geom.swingPolygon.length - 1].y}
                      stroke="#333B35"
                      strokeWidth={4}
                      strokeLinecap="round"
                    />
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* Optional Front Clearance Zones */}
        {editorPrefs.showClearanceZones &&
          orderedItems.map((item) => {
            const cat =
              getCatalogItemById(item.catalogItemId) ?? getCatalogItemByModelKey(item.modelKey);
            if (!cat || cat.frontClearanceCm <= 0) return null;
            const zone = getFrontClearanceOBB(item, cat.frontClearanceCm);
            const pts = zone.corners.map((c) => `${c.x},${c.y}`).join(' ');
            return (
              <polygon
                key={`clr_${item.id}`}
                points={pts}
                fill="rgba(163, 179, 154, 0.12)"
                stroke="rgba(104, 125, 104, 0.45)"
                strokeWidth={1.2}
                strokeDasharray="5 5"
                className="pointer-events-none"
              />
            );
          })}

        {/* Smart Alignment Guides */}
        {guides.x !== undefined && (
          <line
            x1={guides.x}
            y1={-40}
            x2={guides.x}
            y2={room.depthCm + 40}
            stroke="#EBA477"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            className="pointer-events-none"
          />
        )}
        {guides.y !== undefined && (
          <line
            x1={-40}
            y1={guides.y}
            x2={room.widthCm + 40}
            y2={guides.y}
            stroke="#EBA477"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            className="pointer-events-none"
          />
        )}

        {/* Placed Furniture Objects */}
        {orderedItems.map((item) => {
          const isSelected = selectedItemId === item.id;
          const severity = itemSeverity.get(item.id);
          const catalog =
            getCatalogItemById(item.catalogItemId) ?? getCatalogItemByModelKey(item.modelKey);
          const canResize = Boolean(catalog?.resizable) && !item.locked && !readOnly;

          return (
            <g
              key={item.id}
              transform={`translate(${item.xCm}, ${item.yCm}) rotate(${item.rotationDeg})`}
              onPointerEnter={() => setHoveredItem(item.id)}
              onPointerLeave={() => setHoveredItem(null)}
              onPointerDown={(e) => {
                e.stopPropagation();
                selectItem(item.id);
                if (readOnly || item.locked) return;
                pushHistory();
                const pt = clientToWorld(e.clientX, e.clientY);
                setDrag({
                  type: 'move',
                  itemId: item.id,
                  startWorldX: pt.x,
                  startWorldY: pt.y,
                  origX: item.xCm,
                  origY: item.yCm,
                });
              }}
              className={readOnly || item.locked ? 'cursor-pointer' : 'cursor-move'}
            >
              <Furniture2DSymbol item={item} />

              {/* Validation Error / Warning Outline */}
              {severity && (
                <rect
                  x={-item.widthCm / 2 - 4}
                  y={-item.depthCm / 2 - 4}
                  width={item.widthCm + 8}
                  height={item.depthCm + 8}
                  rx={6}
                  fill="none"
                  stroke={severity === 'error' ? '#B84A39' : '#B9762C'}
                  strokeWidth={3}
                  strokeDasharray={severity === 'error' ? undefined : '8 4'}
                  className="pointer-events-none"
                />
              )}

              {/* Selection Frame + Rotate & Resize Handles */}
              {isSelected && (
                <g>
                  <rect
                    x={-item.widthCm / 2 - 6}
                    y={-item.depthCm / 2 - 6}
                    width={item.widthCm + 12}
                    height={item.depthCm + 12}
                    rx={8}
                    fill="none"
                    stroke="#4F6A52"
                    strokeWidth={2.5}
                    className="pointer-events-none"
                  />

                  {/* Dimension Badge */}
                  {editorPrefs.showDimensions && (
                    <g transform={`translate(0, ${item.depthCm / 2 + 24})`} className="pointer-events-none">
                      <rect x={-52} y={-11} width={104} height={20} rx={6} fill="#333B35" />
                      <text
                        x={0}
                        y={3}
                        textAnchor="middle"
                        fill="#FAF8F2"
                        fontSize={11}
                        fontFamily="monospace"
                      >
                        {Math.round(item.widthCm)} × {Math.round(item.depthCm)} cm
                      </text>
                    </g>
                  )}

                  {/* Rotate Handle */}
                  {!readOnly && !item.locked && (
                    <g
                      transform={`translate(0, ${-item.depthCm / 2 - 28})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        pushHistory();
                        setDrag({
                          type: 'rotate',
                          itemId: item.id,
                          centerX: item.xCm,
                          centerY: item.yCm,
                        });
                      }}
                      className="cursor-grab"
                    >
                      <line x1={0} y1={22} x2={0} y2={6} stroke="#CC6B3D" strokeWidth={2} />
                      <circle cx={0} cy={0} r={9} fill="#CC6B3D" stroke="#FAF8F2" strokeWidth={2} />
                    </g>
                  )}

                  {/* Resize Corner Handle (only if catalog item supports resizing) */}
                  {canResize && catalog && (
                    <rect
                      x={item.widthCm / 2 + 1}
                      y={item.depthCm / 2 + 1}
                      width={13}
                      height={13}
                      rx={3}
                      fill="#FAF8F2"
                      stroke="#333B35"
                      strokeWidth={2}
                      className="cursor-nwse-resize"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        pushHistory();
                        const pt = clientToWorld(e.clientX, e.clientY);
                        setDrag({
                          type: 'resize',
                          itemId: item.id,
                          startWorldX: pt.x,
                          startWorldY: pt.y,
                          origW: item.widthCm,
                          origD: item.depthCm,
                          minW: catalog.minWidthCm,
                          maxW: catalog.maxWidthCm,
                          minD: catalog.minDepthCm,
                          maxD: catalog.maxDepthCm,
                        });
                      }}
                    />
                  )}
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Bottom Floating Scale & Zoom HUD */}
      <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 backdrop-blur px-3 py-1.5 shadow-sm text-xs">
        <span className="font-mono-measure text-[var(--ink-secondary)]">
          Grid: {editorPrefs.snapToGrid ? `${editorPrefs.gridStepCm} cm` : 'Free'}
        </span>
        <span className="text-[var(--border-strong)]">|</span>
        <span className="font-mono-measure text-[var(--ink-primary)] font-semibold">
          {Math.round(zoom * 100)}%
        </span>
        <div className="flex items-center gap-0.5 ml-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, z * 0.85))}
            aria-label="Zoom out"
            className="p-1 rounded-md hover:bg-[var(--bg-muted)] text-[var(--ink-secondary)]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.2, z * 1.18))}
            aria-label="Zoom in"
            className="p-1 rounded-md hover:bg-[var(--bg-muted)] text-[var(--ink-secondary)]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Fit room to viewport"
            title="Reset zoom & pan"
            className="p-1 rounded-md hover:bg-[var(--bg-muted)] text-[var(--ink-secondary)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle Keyboard Tip (only shown when canvas is wide enough) */}
      {!readOnly && editorPrefs.viewMode !== 'split' && (
        <div className="hidden xl:flex absolute bottom-4 right-4 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/88 backdrop-blur px-3 py-1.5 text-[11px] text-[var(--ink-muted)]">
          <span>Arrows: nudge</span>
          <span>·</span>
          <span>R: rotate 15°</span>
          <span>·</span>
          <span>Ctrl+D: duplicate</span>
          <span>·</span>
          <span>Del: remove</span>
        </div>
      )}
    </div>
  );
}
