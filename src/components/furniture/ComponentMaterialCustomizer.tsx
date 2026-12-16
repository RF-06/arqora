'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, RotateCcw } from 'lucide-react';
import type {
  FurnitureMaterialMap,
  GrainDirection,
  MaterialSlotKind,
  MaterialSlotSchema,
  MaterialTextureType,
  SelectedMaterialValue,
} from '@/types/spatial';

interface ComponentMaterialCustomizerProps {
  schema: MaterialSlotSchema[];
  materials: FurnitureMaterialMap;
  onChange: (slot: MaterialSlotKind, value: SelectedMaterialValue) => void;
  defaultMaterials?: FurnitureMaterialMap;
  readOnly?: boolean;
  compact?: boolean;
}

const TEXTURE_CHOICES: { id: MaterialTextureType; label: string; roughness: number; metalness: number }[] = [
  { id: 'linen', label: 'Linen', roughness: 0.88, metalness: 0.0 },
  { id: 'boucle', label: 'Bouclé', roughness: 0.94, metalness: 0.0 },
  { id: 'velvet', label: 'Velvet', roughness: 0.78, metalness: 0.02 },
  { id: 'leather', label: 'Leather', roughness: 0.44, metalness: 0.04 },
  { id: 'oak', label: 'Oak Wood', roughness: 0.62, metalness: 0.04 },
  { id: 'walnut', label: 'Walnut', roughness: 0.56, metalness: 0.05 },
  { id: 'brushed_metal', label: 'Metal', roughness: 0.28, metalness: 0.85 },
  { id: 'travertine', label: 'Stone', roughness: 0.42, metalness: 0.04 },
  { id: 'matte', label: 'Matte Paint', roughness: 0.84, metalness: 0.0 },
  { id: 'glass', label: 'Glass', roughness: 0.08, metalness: 0.1 },
];

const FINISH_PRESETS = [
  { id: 'matte', label: 'Matte', roughness: 0.86 },
  { id: 'satin', label: 'Satin', roughness: 0.48 },
  { id: 'gloss', label: 'Gloss', roughness: 0.18 },
] as const;

const DEFAULT_SAVED_PALETTE = ['#4F6A52', '#CC6B3D', '#C69D72', '#4E3728', '#EFEAE0', '#2B302C'];
const LOCAL_COLORS_KEY = 'arqora_saved_colors_v1';

export function ComponentMaterialCustomizer({
  schema,
  materials,
  onChange,
  defaultMaterials,
  readOnly = false,
  compact = false,
}: ComponentMaterialCustomizerProps) {
  const [activeSlot, setActiveSlot] = useState<MaterialSlotKind>(schema[0]?.slot ?? 'wood');
  const [hexDraft, setHexDraft] = useState('');
  const [savedColors, setSavedColors] = useState<string[]>(DEFAULT_SAVED_PALETTE);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Keep activeSlot valid whenever selected furniture changes
  useEffect(() => {
    if (schema.length > 0 && !schema.some((s) => s.slot === activeSlot)) {
      setActiveSlot(schema[0].slot);
    }
  }, [schema, activeSlot]);

  // Load saved user colours from localStorage + account API
  useEffect(() => {
    try {
      const cached = localStorage.getItem(LOCAL_COLORS_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) setSavedColors(parsed);
      }
    } catch {
      // ignore
    }

    fetch('/api/account')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const fromDb = data?.user?.savedColors;
        if (Array.isArray(fromDb) && fromDb.length > 0) {
          setSavedColors(fromDb);
          try {
            localStorage.setItem(LOCAL_COLORS_KEY, JSON.stringify(fromDb));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Guest mode on public catalogue
      });
  }, []);

  const currentSlotDef = useMemo(
    () => schema.find((s) => s.slot === activeSlot) ?? schema[0],
    [schema, activeSlot]
  );

  const currentVal: SelectedMaterialValue = useMemo(() => {
    if (!currentSlotDef) {
      return { optionId: 'custom', hex: '#C8BFA8', texture: 'matte', roughness: 0.7, metalness: 0 };
    }
    const existing = materials[currentSlotDef.slot];
    if (existing) return existing;
    const def = defaultMaterials?.[currentSlotDef.slot];
    if (def) return def;
    const first = currentSlotDef.options[0];
    return first
      ? {
          optionId: first.id,
          hex: first.hex,
          texture: first.texture,
          roughness: first.roughness,
          metalness: first.metalness,
        }
      : { optionId: 'custom', hex: '#C8BFA8', texture: 'matte', roughness: 0.7, metalness: 0 };
  }, [currentSlotDef, materials, defaultMaterials]);

  useEffect(() => {
    setHexDraft(currentVal.hex.toUpperCase());
  }, [currentVal.hex, activeSlot]);

  if (!currentSlotDef || schema.length === 0) return null;

  const activePresetLabel =
    currentSlotDef.options.find((o) => o.id === currentVal.optionId)?.label ||
    `Custom (${currentVal.hex.toUpperCase()})`;

  const applyHex = (rawHex: string) => {
    const clean = rawHex.startsWith('#') ? rawHex : `#${rawHex}`;
    if (!/^#[0-9A-Fa-f]{6}$/.test(clean)) return;
    onChange(currentSlotDef.slot, {
      ...currentVal,
      optionId: 'custom',
      hex: clean.toUpperCase(),
    });
  };

  const handleSaveColor = async () => {
    const hex = currentVal.hex.toUpperCase();
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return;
    const next = [hex, ...savedColors.filter((c) => c.toUpperCase() !== hex)].slice(0, 12);
    setSavedColors(next);
    try {
      localStorage.setItem(LOCAL_COLORS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ savedColors: next }),
    }).catch(() => {
      // Guest user — local cache still preserved
    });
  };

  const resetActivePart = () => {
    const def = defaultMaterials?.[currentSlotDef.slot];
    if (def) {
      onChange(currentSlotDef.slot, { ...def });
    } else if (currentSlotDef.options[0]) {
      const o = currentSlotDef.options[0];
      onChange(currentSlotDef.slot, {
        optionId: o.id,
        hex: o.hex,
        texture: o.texture,
        roughness: o.roughness,
        metalness: o.metalness,
      });
    }
  };

  return (
    <div
      className={`space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
          Component Finishes ({schema.length} {schema.length === 1 ? 'Part' : 'Parts'})
        </p>
        {!readOnly && (
          <button
            type="button"
            onClick={resetActivePart}
            title="Reset selected component to default"
            className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>

      {/* Component Selector Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Furniture components">
        {schema.map((slotDef) => {
          const isSelected = slotDef.slot === currentSlotDef.slot;
          const slotHex =
            materials[slotDef.slot]?.hex ||
            defaultMaterials?.[slotDef.slot]?.hex ||
            slotDef.options[0]?.hex ||
            '#C8BFA8';
          return (
            <button
              key={slotDef.slot}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveSlot(slotDef.slot)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                isSelected
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--brand-sage)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: slotHex }}
              />
              {slotDef.label}
            </button>
          );
        })}
      </div>

      {/* Active Component Controls */}
      <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ink-primary)]">{currentSlotDef.label}</span>
          <span className="text-[11px] text-[var(--ink-muted)] truncate max-w-[160px]">
            {activePresetLabel}
          </span>
        </div>

        {/* Preset Material Swatches */}
        <div className="flex flex-wrap items-center gap-2">
          {currentSlotDef.options.map((opt) => {
            const active = currentVal.optionId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={readOnly}
                title={opt.label}
                aria-label={`${currentSlotDef.label}: ${opt.label}`}
                onClick={() =>
                  onChange(currentSlotDef.slot, {
                    optionId: opt.id,
                    hex: opt.hex,
                    texture: opt.texture,
                    roughness: opt.roughness,
                    metalness: opt.metalness,
                    grainDirection: currentVal.grainDirection,
                  })
                }
                className={`relative h-7 w-7 rounded-full border-2 transition-transform flex items-center justify-center ${
                  active
                    ? 'scale-110 border-[var(--brand-deep-sage)] ring-2 ring-[var(--brand-sage-soft)]'
                    : 'border-black/15 hover:scale-105'
                }`}
                style={{ backgroundColor: opt.hex }}
              >
                {active && (
                  <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Colour Picker + HEX Input + Save Colour */}
        {currentSlotDef.allowCustomColor && !readOnly && (
          <div className="space-y-2.5 pt-1 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={`Custom colour picker for ${currentSlotDef.label}`}
                value={/^#[0-9A-Fa-f]{6}$/.test(currentVal.hex) ? currentVal.hex : '#C8BFA8'}
                onChange={(e) => applyHex(e.target.value)}
                className="h-8 w-8 rounded-lg border border-[var(--border-strong)] cursor-pointer shrink-0 bg-transparent"
              />
              <input
                type="text"
                aria-label={`HEX colour for ${currentSlotDef.label}`}
                value={hexDraft}
                maxLength={7}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setHexDraft(val);
                  if (/^#[0-9A-F]{6}$/.test(val)) {
                    applyHex(val);
                  }
                }}
                placeholder="#C8BFA8"
                className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-mono-measure text-xs text-[var(--ink-primary)]"
              />
              <button
                type="button"
                onClick={handleSaveColor}
                title="Save colour to your palette"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--brand-sage)] hover:text-[var(--brand-deep-sage)]"
              >
                <Bookmark className="h-3 w-3" /> Save
              </button>
            </div>

            {/* Saved Swatches */}
            {savedColors.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-[var(--ink-muted)] mr-0.5">Saved:</span>
                {savedColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={`Apply saved colour ${hex}`}
                    onClick={() => applyHex(hex)}
                    className={`h-4.5 w-4.5 rounded-full border transition-transform hover:scale-110 ${
                      currentVal.hex.toUpperCase() === hex.toUpperCase()
                        ? 'border-[var(--brand-deep-sage)] ring-1 ring-[var(--brand-deep-sage)]'
                        : 'border-black/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}

            {/* Toggle Surface & Material Controls */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-[11px] font-medium text-[var(--brand-deep-sage)] hover:underline"
              >
                {showAdvanced ? 'Hide material & surface controls' : 'Material, sheen & grain controls'}
              </button>

              {showAdvanced && (
                <div className="mt-2.5 space-y-2.5 rounded-lg bg-[var(--bg-canvas)] p-2.5">
                  {/* Material Type */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      Material
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {TEXTURE_CHOICES.map((tc) => {
                        const active = currentVal.texture === tc.id;
                        return (
                          <button
                            key={tc.id}
                            type="button"
                            onClick={() =>
                              onChange(currentSlotDef.slot, {
                                ...currentVal,
                                optionId: 'custom',
                                texture: tc.id,
                                roughness: tc.roughness,
                                metalness: tc.metalness,
                              })
                            }
                            className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                              active
                                ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                                : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {tc.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Surface Sheen */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                      <span className="font-semibold uppercase tracking-wider">Surface Finish</span>
                      <span className="font-mono-measure">
                        Roughness {Math.round(currentVal.roughness * 100)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {FINISH_PRESETS.map((fp) => {
                        const isClose = Math.abs(currentVal.roughness - fp.roughness) < 0.14;
                        return (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() =>
                              onChange(currentSlotDef.slot, {
                                ...currentVal,
                                optionId: 'custom',
                                roughness: fp.roughness,
                              })
                            }
                            className={`rounded-md py-1 text-[10px] font-medium ${
                              isClose
                                ? 'bg-[var(--brand-sage-soft)] text-[var(--brand-deep-sage)] font-semibold'
                                : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {fp.label}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={98}
                      value={Math.round(currentVal.roughness * 100)}
                      aria-label="Surface roughness"
                      onChange={(e) =>
                        onChange(currentSlotDef.slot, {
                          ...currentVal,
                          optionId: 'custom',
                          roughness: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full accent-[var(--brand-deep-sage)]"
                    />
                  </div>

                  {/* Grain Direction (Wood textures only) */}
                  {(currentVal.texture === 'oak' ||
                    currentVal.texture === 'walnut' ||
                    currentVal.texture === 'ash') && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Wood Grain Direction
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        {(['horizontal', 'vertical'] as GrainDirection[]).map((dir) => {
                          const active = (currentVal.grainDirection ?? 'horizontal') === dir;
                          return (
                            <button
                              key={dir}
                              type="button"
                              onClick={() =>
                                onChange(currentSlotDef.slot, {
                                  ...currentVal,
                                  grainDirection: dir,
                                })
                              }
                              className={`rounded-md py-1 text-[10px] font-medium capitalize ${
                                active
                                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                                  : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {dir}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
