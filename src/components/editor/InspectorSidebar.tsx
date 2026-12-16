'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  DoorOpen,
  Eye,
  Layers,
  Lock,
  Palette,
  RotateCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  Wind,
} from 'lucide-react';
import { getCatalogItemById, getCatalogItemByModelKey } from '@/data/furnitureCatalog';
import { cmToUnit, formatArea, formatDimension, unitToCm } from '@/engine/geometry/units';
import { useEditorStore } from '@/store/useEditorStore';
import { Badge, Button } from '@/components/ui/Primitives';
import { ComponentMaterialCustomizer } from '@/components/furniture/ComponentMaterialCustomizer';
import type {
  FloorMaterialId,
  FurnitureCatalogEntry,
  RoomShape,
  SwingDirection,
  WallSide,
} from '@/types/spatial';

const FLOOR_SWATCHES: { id: FloorMaterialId; label: string; color: string }[] = [
  { id: 'natural_oak', label: 'Natural Oak', color: '#C8A984' },
  { id: 'smoked_walnut', label: 'Smoked Walnut', color: '#7A5942' },
  { id: 'bleached_ash', label: 'Bleached Ash', color: '#DDD0BC' },
  { id: 'honed_travertine', label: 'Travertine', color: '#DFD4C2' },
  { id: 'warm_terrazzo', label: 'Terrazzo', color: '#E3DDD2' },
  { id: 'polished_concrete', label: 'Concrete', color: '#B9B9B4' },
];

const ROOM_STYLE_PRESETS = [
  {
    name: 'Sage & Natural Oak',
    wallColor: '#F4EFE6',
    accentWalls: { NORTH: '#6F8670' } as Partial<Record<WallSide, string>>,
    floorMaterial: 'natural_oak' as FloorMaterialId,
    floorColor: '#C8A984',
    ceilingColor: '#FAF7F0',
  },
  {
    name: 'Warm Terracotta Studio',
    wallColor: '#F6F1E9',
    accentWalls: { NORTH: '#C97B56' } as Partial<Record<WallSide, string>>,
    floorMaterial: 'smoked_walnut' as FloorMaterialId,
    floorColor: '#7A5942',
    ceilingColor: '#FAF7F0',
  },
  {
    name: 'Nordic Gallery Light',
    wallColor: '#F8F6F0',
    accentWalls: {} as Partial<Record<WallSide, string>>,
    floorMaterial: 'bleached_ash' as FloorMaterialId,
    floorColor: '#DDD0BC',
    ceilingColor: '#FFFFFF',
  },
  {
    name: 'Architectural Slate & Stone',
    wallColor: '#EAE6DF',
    accentWalls: { WEST: '#3B453E' } as Partial<Record<WallSide, string>>,
    floorMaterial: 'honed_travertine' as FloorMaterialId,
    floorColor: '#DFD4C2',
    ceilingColor: '#F7F4EE',
  },
];

const WALL_SIDES: { side: WallSide; label: string }[] = [
  { side: 'NORTH', label: 'North' },
  { side: 'SOUTH', label: 'South' },
  { side: 'EAST', label: 'East' },
  { side: 'WEST', label: 'West' },
];

export function InspectorSidebar({
  onInspectCatalog,
}: {
  onInspectCatalog: (entry: FurnitureCatalogEntry) => void;
}) {
  const {
    projectId,
    room,
    placedFurniture,
    variations,
    unit,
    editorPrefs,
    selectedItemId,
    validation,
    readOnly,
    selectItem,
    updateItem,
    updateItemMaterial,
    duplicateItem,
    deleteItem,
    updateRoom,
    addOpening,
    removeOpening,
    updatePrefs,
    setVariations,
    applyVariation,
  } = useEditorStore();

  const [tab, setTab] = useState<'inspect' | 'styles' | 'validate' | 'items'>('inspect');
  const [variationName, setVariationName] = useState('');
  const [savingVariation, setSavingVariation] = useState(false);
  const [variationMsg, setVariationMsg] = useState<string | null>(null);

  const selected = placedFurniture.find((i) => i.id === selectedItemId) ?? null;
  const catalogEntry = selected
    ? getCatalogItemById(selected.catalogItemId) ?? getCatalogItemByModelKey(selected.modelKey)
    : undefined;

  const handleSaveVariation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !variationName.trim() || readOnly) return;
    setSavingVariation(true);
    setVariationMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/variations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: variationName.trim(),
          notes: `${placedFurniture.length} items · ${room.floorMaterial.replace('_', ' ')}`,
          roomSnapshot: room,
          furnitureSnapshot: placedFurniture,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVariationMsg(data.error || 'Could not save variation.');
      } else {
        setVariations([data.variation, ...variations]);
        setVariationName('');
        setVariationMsg(`Saved "${data.variation.name}".`);
      }
    } catch {
      setVariationMsg('Network error saving variation.');
    } finally {
      setSavingVariation(false);
    }
  };

  const handleDeleteVariation = async (variationId: string) => {
    if (!projectId || readOnly) return;
    const res = await fetch(
      `/api/projects/${projectId}/variations?variationId=${encodeURIComponent(variationId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      setVariations(variations.filter((v) => v.id !== variationId));
    }
  };

  return (
    <aside
      aria-label="Object and room inspector"
      className="flex h-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      {/* Inspector Tabs — Sage-Lead harmony */}
      <div className="grid grid-cols-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 gap-1">
        <button
          type="button"
          onClick={() => setTab('inspect')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
            tab === 'inspect'
              ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Sliders className="h-3 w-3" /> Inspect
        </button>
        <button
          type="button"
          onClick={() => setTab('styles')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
            tab === 'styles'
              ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Palette className="h-3 w-3" /> Styles
        </button>
        <button
          type="button"
          onClick={() => setTab('validate')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
            tab === 'validate'
              ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          Fit
          {validation.errorCount + validation.warningCount > 0 && (
            <span
              className={`rounded-full px-1 text-[9px] ${
                validation.errorCount > 0
                  ? 'bg-[var(--state-error)] text-white'
                  : 'bg-[var(--brand-orange)] text-white'
              }`}
            >
              {validation.errorCount + validation.warningCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('items')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
            tab === 'items'
              ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
              : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <Layers className="h-3 w-3" /> {placedFurniture.length}
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'inspect' && selected && (
          <div className="space-y-4">
            {/* Selected Object Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone={selected.modelKey === 'custom_parametric' ? 'accent' : 'sage'}>
                  {selected.modelKey === 'custom_parametric'
                    ? 'Custom Piece'
                    : catalogEntry?.categoryName || selected.layer}
                </Badge>
                <h3 className="mt-1 text-base font-semibold text-[var(--ink-primary)]">
                  {selected.name}
                </h3>
              </div>
              {catalogEntry && (
                <button
                  type="button"
                  onClick={() => onInspectCatalog(catalogEntry)}
                  title="Open 2D/3D object preview"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <Eye className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quick Actions */}
            {!readOnly && (
              <div className="grid grid-cols-4 gap-1.5">
                <Button
                  size="xs"
                  variant="secondary"
                  title="Rotate 90°"
                  onClick={() =>
                    updateItem(selected.id, { rotationDeg: selected.rotationDeg + 90 }, true)
                  }
                >
                  <RotateCw className="h-3.5 w-3.5" /> 90°
                </Button>
                <Button
                  size="xs"
                  variant="secondary"
                  title="Duplicate"
                  onClick={() => duplicateItem(selected.id)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="xs"
                  variant="secondary"
                  title={selected.locked ? 'Unlock' : 'Lock position'}
                  onClick={() => updateItem(selected.id, { locked: !selected.locked }, true)}
                >
                  {selected.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  size="xs"
                  variant="danger"
                  title="Delete object"
                  onClick={() => deleteItem(selected.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {/* Component-Level Material, Colour, Finish & Grain Customization */}
            {catalogEntry && catalogEntry.customizationSchema.length > 0 && (
              <ComponentMaterialCustomizer
                schema={catalogEntry.customizationSchema}
                materials={selected.materials}
                defaultMaterials={catalogEntry.defaultMaterials}
                readOnly={readOnly}
                compact
                onChange={(slot, val) => updateItemMaterial(selected.id, slot, val)}
              />
            )}

            {/* Per-Part Recolouring for Placed Custom Parametric Furniture */}
            {selected.modelKey === 'custom_parametric' &&
              selected.customParts &&
              selected.customParts.length > 0 && (
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                    Custom Part Finishes ({selected.customParts.length})
                  </p>
                  <div className="space-y-2">
                    {selected.customParts.map((part) => (
                      <div
                        key={part.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 border border-[var(--border-subtle)]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                            {part.name}
                          </p>
                          <p className="text-[10px] text-[var(--ink-muted)] capitalize">
                            {part.role} · {part.material.texture}
                          </p>
                        </div>
                        <input
                          type="color"
                          disabled={readOnly}
                          aria-label={`Colour for ${part.name}`}
                          value={part.material.hex}
                          onChange={(e) => {
                            const nextParts = (selected.customParts ?? []).map((p) =>
                              p.id === part.id
                                ? {
                                    ...p,
                                    material: { ...p.material, hex: e.target.value.toUpperCase() },
                                  }
                                : p
                            );
                            updateItem(selected.id, { customParts: nextParts }, true);
                          }}
                          className="h-7 w-7 rounded-md border border-[var(--border-strong)] cursor-pointer shrink-0"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Numerical Placement Controls */}
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Placement &amp; Rotation
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  X Position ({unit})
                  <input
                    type="number"
                    disabled={readOnly || selected.locked}
                    step={unit === 'cm' ? 5 : 0.05}
                    value={cmToUnit(selected.xCm, unit)}
                    onChange={(e) =>
                      updateItem(selected.id, { xCm: unitToCm(Number(e.target.value), unit) }, true)
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Y Position ({unit})
                  <input
                    type="number"
                    disabled={readOnly || selected.locked}
                    step={unit === 'cm' ? 5 : 0.05}
                    value={cmToUnit(selected.yCm, unit)}
                    onChange={(e) =>
                      updateItem(selected.id, { yCm: unitToCm(Number(e.target.value), unit) }, true)
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Rotation (°)
                  <input
                    type="number"
                    disabled={readOnly || selected.locked}
                    step={15}
                    value={Math.round(selected.rotationDeg)}
                    onChange={(e) =>
                      updateItem(selected.id, { rotationDeg: Number(e.target.value) }, true)
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Elevation ({unit})
                  <input
                    type="number"
                    disabled={readOnly || selected.locked}
                    min={0}
                    step={unit === 'cm' ? 5 : 0.05}
                    value={cmToUnit(selected.elevationCm, unit)}
                    onChange={(e) =>
                      updateItem(
                        selected.id,
                        { elevationCm: Math.max(0, unitToCm(Number(e.target.value), unit)) },
                        true
                      )
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs text-[var(--ink-primary)]"
                  />
                </label>
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Dimensions
                </p>
                <span className="text-[10px] text-[var(--ink-muted)]">
                  {catalogEntry?.resizable || selected.modelKey === 'custom_parametric'
                    ? 'Resizable'
                    : 'Fixed spec'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  W ({unit})
                  <input
                    type="number"
                    disabled={
                      readOnly ||
                      selected.locked ||
                      (!catalogEntry?.resizable && selected.modelKey !== 'custom_parametric')
                    }
                    value={cmToUnit(selected.widthCm, unit)}
                    onChange={(e) => {
                      const raw = unitToCm(Number(e.target.value), unit);
                      const clamped = catalogEntry
                        ? Math.max(catalogEntry.minWidthCm, Math.min(catalogEntry.maxWidthCm, raw))
                        : Math.max(15, Math.min(600, raw));
                      updateItem(selected.id, { widthCm: clamped }, true);
                    }}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs disabled:opacity-60"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  D ({unit})
                  <input
                    type="number"
                    disabled={
                      readOnly ||
                      selected.locked ||
                      (!catalogEntry?.resizable && selected.modelKey !== 'custom_parametric')
                    }
                    value={cmToUnit(selected.depthCm, unit)}
                    onChange={(e) => {
                      const raw = unitToCm(Number(e.target.value), unit);
                      const clamped = catalogEntry
                        ? Math.max(catalogEntry.minDepthCm, Math.min(catalogEntry.maxDepthCm, raw))
                        : Math.max(15, Math.min(600, raw));
                      updateItem(selected.id, { depthCm: clamped }, true);
                    }}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs disabled:opacity-60"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  H ({unit})
                  <input
                    type="number"
                    disabled
                    value={cmToUnit(selected.heightCm, unit)}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs opacity-60"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Room Properties when no furniture is selected */}
        {tab === 'inspect' && !selected && (
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                Room Architecture &amp; Surfaces
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Select any furniture piece to customize its components, or style the room below.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                  <span className="text-[10px] text-[var(--ink-muted)] block">Floor Area</span>
                  <span className="font-mono-measure font-semibold text-[var(--ink-primary)]">
                    {formatArea(validation.floorAreaSqM, unit)}
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--bg-canvas)] p-2.5">
                  <span className="text-[10px] text-[var(--ink-muted)] block">Coverage</span>
                  <span className="font-mono-measure font-semibold text-[var(--ink-primary)]">
                    {validation.coveragePercent}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Width ({unit})
                  <input
                    type="number"
                    disabled={readOnly}
                    step={unit === 'cm' ? 10 : 0.1}
                    value={cmToUnit(room.widthCm, unit)}
                    onChange={(e) =>
                      updateRoom({
                        widthCm: Math.max(120, Math.min(2500, unitToCm(Number(e.target.value), unit))),
                      })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Depth ({unit})
                  <input
                    type="number"
                    disabled={readOnly}
                    step={unit === 'cm' ? 10 : 0.1}
                    value={cmToUnit(room.depthCm, unit)}
                    onChange={(e) =>
                      updateRoom({
                        depthCm: Math.max(120, Math.min(2500, unitToCm(Number(e.target.value), unit))),
                      })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Ceiling ({unit})
                  <input
                    type="number"
                    disabled={readOnly}
                    value={cmToUnit(room.ceilingHeightCm, unit)}
                    onChange={(e) =>
                      updateRoom({
                        ceilingHeightCm: Math.max(
                          180,
                          Math.min(800, unitToCm(Number(e.target.value), unit))
                        ),
                      })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Shape
                  <select
                    disabled={readOnly}
                    value={room.shape}
                    onChange={(e) => {
                      const nextShape = e.target.value as RoomShape;
                      updateRoom({
                        shape: nextShape,
                        cutoutWidthCm: nextShape === 'L_SHAPE' ? Math.round(room.widthCm * 0.3) : 0,
                        cutoutDepthCm: nextShape === 'L_SHAPE' ? Math.round(room.depthCm * 0.32) : 0,
                      });
                    }}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                  >
                    <option value="RECTANGLE">Rectangle</option>
                    <option value="L_SHAPE">L-Shape</option>
                  </select>
                </label>
              </div>

              {/* Flooring Visual Swatch Selector */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-medium text-[var(--ink-secondary)]">Flooring</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {FLOOR_SWATCHES.map((fl) => {
                    const active = room.floorMaterial === fl.id;
                    return (
                      <button
                        key={fl.id}
                        type="button"
                        disabled={readOnly}
                        onClick={() => updateRoom({ floorMaterial: fl.id, floorColor: fl.color })}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)] text-[var(--brand-deep-sage)] font-semibold'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: fl.color }}
                        />
                        <span className="truncate">{fl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Base Wall & Ceiling Paint */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Base Wall Paint
                  <input
                    type="color"
                    disabled={readOnly}
                    value={room.wallColor}
                    onChange={(e) => updateRoom({ wallColor: e.target.value })}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Ceiling Finish
                  <input
                    type="color"
                    disabled={readOnly}
                    value={room.ceilingColor || '#FAF7F0'}
                    onChange={(e) => updateRoom({ ceilingColor: e.target.value })}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </label>
              </div>

              {/* Per-Wall Accent Paint */}
              <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Accent Walls
                  </span>
                  {!readOnly && Object.keys(room.accentWalls ?? {}).length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateRoom({ accentWalls: {} })}
                      className="text-[10px] font-medium text-[var(--brand-orange-strong)] hover:underline"
                    >
                      Reset accents
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {WALL_SIDES.map(({ side, label }) => {
                    const accentHex = room.accentWalls?.[side];
                    return (
                      <label
                        key={side}
                        className="flex flex-col items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[10px] text-[var(--ink-secondary)] cursor-pointer"
                      >
                        <span>{label}</span>
                        <input
                          type="color"
                          disabled={readOnly}
                          aria-label={`${label} accent wall colour`}
                          value={accentHex || room.wallColor}
                          onChange={(e) =>
                            updateRoom({
                              accentWalls: {
                                ...(room.accentWalls ?? {}),
                                [side]: e.target.value,
                              },
                            })
                          }
                          className="h-6 w-full rounded border border-black/15 cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Openings Management */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Doors &amp; Windows ({room.openings.length})
                </p>
                {!readOnly && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        addOpening({
                          id: `op_${Date.now()}`,
                          kind: 'DOOR',
                          wall: 'SOUTH' as WallSide,
                          offsetCm: 50,
                          widthCm: 88,
                          heightCm: 210,
                          sillHeightCm: 0,
                          swingDirection: 'INWARD_LEFT' as SwingDirection,
                          label: 'Door',
                        })
                      }
                      className="rounded-md bg-[var(--bg-muted)] px-2 py-1 text-[10px] font-medium hover:bg-[var(--brand-sage-soft)]"
                    >
                      <DoorOpen className="inline h-3 w-3 mr-0.5" /> +Door
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addOpening({
                          id: `op_${Date.now()}`,
                          kind: 'WINDOW',
                          wall: 'EAST' as WallSide,
                          offsetCm: 80,
                          widthCm: 140,
                          heightCm: 140,
                          sillHeightCm: 85,
                          swingDirection: 'FIXED',
                          label: 'Window',
                        })
                      }
                      className="rounded-md bg-[var(--bg-muted)] px-2 py-1 text-[10px] font-medium hover:bg-[var(--brand-sage-soft)]"
                    >
                      <Wind className="inline h-3 w-3 mr-0.5" /> +Window
                    </button>
                  </div>
                )}
              </div>

              {room.openings.map((op) => (
                <div
                  key={op.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-2.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {op.label || op.kind}
                    </span>
                    <span className="ml-1.5 font-mono-measure text-[10px] text-[var(--ink-muted)]">
                      {op.wall} · {op.widthCm} cm
                    </span>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => removeOpening(op.id)}
                      aria-label={`Remove ${op.kind}`}
                      className="text-[var(--ink-muted)] hover:text-[var(--state-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Styles & Saved Design Variations Tab */}
        {tab === 'styles' && (
          <div className="space-y-4">
            {/* Quick Room Surface Palettes */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                Room Surface Palettes
              </p>
              <div className="space-y-1.5">
                {ROOM_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={readOnly}
                    onClick={() =>
                      updateRoom({
                        wallColor: preset.wallColor,
                        accentWalls: preset.accentWalls,
                        floorMaterial: preset.floorMaterial,
                        floorColor: preset.floorColor,
                        ceilingColor: preset.ceilingColor,
                      })
                    }
                    className="w-full flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left hover:border-[var(--brand-deep-sage)] transition-colors"
                  >
                    <span className="text-xs font-medium text-[var(--ink-primary)]">
                      {preset.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.wallColor }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{
                          backgroundColor:
                            Object.values(preset.accentWalls)[0] || preset.wallColor,
                        }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.floorColor }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Save Current Design as Variation */}
            {!readOnly && projectId && (
              <form
                onSubmit={handleSaveVariation}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand-orange)]" />
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                    Save Design Variation
                  </p>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                  Snapshot your current room colours, finishes, and furniture arrangement to compare alternatives side-by-side.
                </p>
                <input
                  type="text"
                  value={variationName}
                  onChange={(e) => setVariationName(e.target.value)}
                  placeholder="e.g. Walnut & Terracotta Option"
                  maxLength={80}
                  className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--ink-primary)]"
                />
                <Button
                  type="submit"
                  size="xs"
                  variant="accent"
                  loading={savingVariation}
                  disabled={!variationName.trim()}
                  className="w-full"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" /> Save Snapshot
                </Button>
                {variationMsg && (
                  <p className="text-[11px] text-[var(--brand-deep-sage)]">{variationMsg}</p>
                )}
              </form>
            )}

            {/* Saved Design Variations List */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Saved Variations ({variations.length})
              </p>
              {variations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-muted)]">
                  No variations saved yet. Snapshot your current room above before trying a bold new look.
                </div>
              ) : (
                variations.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                          {v.name}
                        </p>
                        <p className="text-[10px] text-[var(--ink-muted)]">
                          {v.furnitureSnapshot.length} items · {v.roomSnapshot.floorMaterial.replace('_', ' ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          title="Wall"
                          style={{ backgroundColor: v.roomSnapshot.wallColor }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          title="Floor"
                          style={{ backgroundColor: v.roomSnapshot.floorColor }}
                        />
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="xs"
                          variant="primary"
                          className="flex-1"
                          onClick={() => applyVariation(v)}
                        >
                          Apply Variation
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVariation(v.id)}
                          aria-label={`Delete variation ${v.name}`}
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--state-error)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Spatial Validation Tab */}
        {tab === 'validate' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Spatial Fit Report
                </span>
                <span className="font-mono-measure text-[11px] text-[var(--ink-muted)]">
                  {validation.coveragePercent}% floor used
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--brand-deep-sage)] transition-all"
                  style={{ width: `${validation.coveragePercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px]">
                <label className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                  <span>Min walkway:</span>
                  <input
                    type="number"
                    min={40}
                    max={140}
                    step={5}
                    disabled={readOnly}
                    value={editorPrefs.minWalkwayCm}
                    onChange={(e) =>
                      updatePrefs({ minWalkwayCm: Math.max(40, Number(e.target.value)) })
                    }
                    className="h-6 w-14 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono-measure text-[11px]"
                  />
                  <span>cm</span>
                </label>
                <label className="flex items-center gap-1 text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editorPrefs.showClearanceZones}
                    onChange={(e) => updatePrefs({ showClearanceZones: e.target.checked })}
                  />
                  <span>Show zones</span>
                </label>
              </div>
            </div>

            {validation.issues.length === 0 ? (
              <div className="rounded-xl border border-[var(--state-success)]/35 bg-[var(--state-success-bg)] p-4 text-center space-y-1.5">
                <CheckCircle2 className="mx-auto h-7 w-7 text-[var(--state-success)]" />
                <p className="text-sm font-semibold text-[var(--state-success)]">
                  All spatial checks passed
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  No boundary overruns, rotated overlaps, door-swing blocks, or clearance warnings detected.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {validation.issues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      if (issue.itemIds[0]) {
                        selectItem(issue.itemIds[0]);
                      }
                    }}
                    className={`w-full text-left rounded-xl border p-3 transition-colors ${
                      issue.severity === 'error'
                        ? 'border-[var(--state-error)]/40 bg-[var(--state-error-bg)]/70'
                        : 'border-[var(--state-warning)]/40 bg-[var(--state-warning-bg)]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                        <AlertTriangle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            issue.severity === 'error'
                              ? 'text-[var(--state-error)]'
                              : 'text-[var(--state-warning)]'
                          }`}
                        />
                        {issue.title}
                      </span>
                      <Badge tone={issue.basis === 'MEASURED_GEOMETRY' ? 'error' : 'warning'}>
                        {issue.basis === 'MEASURED_GEOMETRY'
                          ? 'Measured'
                          : issue.basis === 'USER_CLEARANCE_PREFERENCE'
                            ? 'Preference'
                            : 'Guideline'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {issue.message}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-[var(--ink-primary)]">
                      Suggestion: {issue.suggestion}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <p className="text-[10px] leading-relaxed text-[var(--ink-muted)]">
              &ldquo;Measured&rdquo; flags denote exact geometric intersections. &ldquo;Guideline&rdquo; and
              &ldquo;Preference&rdquo; alerts are configurable usability recommendations.
            </p>
          </div>
        )}

        {/* Placed Items Scene List */}
        {tab === 'items' && (
          <div className="space-y-2">
            {placedFurniture.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                No furniture placed yet. Add items from the Furniture Library.
              </p>
            ) : (
              placedFurniture.map((item) => {
                const active = selectedItemId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      selectItem(item.id);
                      setTab('inspect');
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        selectItem(item.id);
                        setTab('inspect');
                      }
                    }}
                    className={`flex items-center justify-between rounded-xl border p-2.5 text-xs cursor-pointer ${
                      active
                        ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)]/50 shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ink-primary)] truncate">{item.name}</p>
                      <p className="font-mono-measure text-[10px] text-[var(--ink-muted)]">
                        {formatDimension(item.widthCm, unit)} × {formatDimension(item.depthCm, unit)} ·{' '}
                        {Math.round(item.rotationDeg)}°
                      </p>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteItem(item.id);
                        }}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-[var(--ink-muted)] hover:text-[var(--state-error)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
