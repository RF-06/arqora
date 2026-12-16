'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, DoorOpen, Plus, Trash2, Wind } from 'lucide-react';
import type {
  CutoutCorner,
  FloorMaterialId,
  MeasurementUnit,
  RoomConfig,
  RoomOpening,
  RoomShape,
  SwingDirection,
  WallSide,
} from '@/types/spatial';
import { cmToUnit, formatArea, formatDimension, unitToCm } from '@/engine/geometry/units';
import { computeRoomAreaSqM } from '@/engine/geometry/obb';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { MiniFloorPlanPreview } from '@/components/dashboard/MiniFloorPlanPreview';
import { Badge, Button, Input, Select } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

const FLOOR_PRESETS: { id: FloorMaterialId; label: string; hex: string }[] = [
  { id: 'natural_oak', label: 'Natural Oak Plank', hex: '#C8A984' },
  { id: 'smoked_walnut', label: 'Smoked Walnut', hex: '#7A5942' },
  { id: 'bleached_ash', label: 'Bleached Ash', hex: '#DDD0BC' },
  { id: 'honed_travertine', label: 'Honed Travertine', hex: '#DFD4C2' },
  { id: 'warm_terrazzo', label: 'Warm Terrazzo', hex: '#E3DDD2' },
  { id: 'polished_concrete', label: 'Polished Concrete', hex: '#B9B9B4' },
];

export default function NewProjectPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState('New Architectural Room');
  const [description, setDescription] = useState('');
  const [roomType, setRoomType] = useState('living_room');
  const [unit, setUnit] = useState<MeasurementUnit>('cm');

  const [shape, setShape] = useState<RoomShape>('RECTANGLE');
  const [widthCm, setWidthCm] = useState(520);
  const [depthCm, setDepthCm] = useState(420);
  const [ceilingHeightCm, setCeilingHeightCm] = useState(280);
  const [cutoutWidthCm, setCutoutWidthCm] = useState(160);
  const [cutoutDepthCm, setCutoutDepthCm] = useState(150);
  const [cutoutCorner, setCutoutCorner] = useState<CutoutCorner>('TOP_RIGHT');
  const [floorMaterial, setFloorMaterial] = useState<FloorMaterialId>('natural_oak');
  const [floorColor, setFloorColor] = useState('#C8A984');
  const [wallColor, setWallColor] = useState('#F5F0E6');

  const [openings, setOpenings] = useState<RoomOpening[]>([
    {
      id: 'op_door_1',
      kind: 'DOOR',
      wall: 'WEST',
      offsetCm: 300,
      widthCm: 90,
      heightCm: 210,
      sillHeightCm: 0,
      swingDirection: 'INWARD_LEFT',
      label: 'Entry Door',
    },
    {
      id: 'op_win_1',
      kind: 'WINDOW',
      wall: 'NORTH',
      offsetCm: 140,
      widthCm: 200,
      heightCm: 150,
      sillHeightCm: 80,
      swingDirection: 'FIXED',
      label: 'Main Window',
    },
  ]);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const previewRoom: RoomConfig = useMemo(
    () => ({
      shape,
      widthCm: Math.max(120, widthCm || 120),
      depthCm: Math.max(120, depthCm || 120),
      ceilingHeightCm: Math.max(180, ceilingHeightCm || 180),
      wallThicknessCm: 16,
      cutoutWidthCm: shape === 'L_SHAPE' ? cutoutWidthCm : 0,
      cutoutDepthCm: shape === 'L_SHAPE' ? cutoutDepthCm : 0,
      cutoutCorner,
      floorMaterial,
      floorColor,
      wallColor,
      trimColor: '#EAE2D4',
      openings,
    }),
    [
      shape,
      widthCm,
      depthCm,
      ceilingHeightCm,
      cutoutWidthCm,
      cutoutDepthCm,
      cutoutCorner,
      floorMaterial,
      floorColor,
      wallColor,
      openings,
    ]
  );

  const areaSqM = computeRoomAreaSqM(previewRoom);

  const addOpening = (kind: 'DOOR' | 'WINDOW') => {
    setOpenings((prev) => [
      ...prev,
      {
        id: `op_${Date.now()}`,
        kind,
        wall: kind === 'DOOR' ? 'SOUTH' : 'EAST',
        offsetCm: 60,
        widthCm: kind === 'DOOR' ? 88 : 140,
        heightCm: kind === 'DOOR' ? 210 : 140,
        sillHeightCm: kind === 'DOOR' ? 0 : 85,
        swingDirection: kind === 'DOOR' ? 'INWARD_LEFT' : 'FIXED',
        label: kind === 'DOOR' ? 'Interior Door' : 'Window',
      },
    ]);
  };

  const updateOpening = (id: string, patch: Partial<RoomOpening>) => {
    setOpenings((prev) => prev.map((op) => (op.id === id ? { ...op, ...patch } : op)));
  };

  const removeOpening = (id: string) => {
    setOpenings((prev) => prev.filter((op) => op.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          roomType,
          unit,
          room: previewRoom,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        setError(data.error || 'Please check your room measurements.');
        setSubmitting(false);
        return;
      }

      toast({ title: 'Room created', description: 'Opening spatial studio...', variant: 'success' });
      router.push(`/editor/${data.project.id}`);
    } catch {
      setError('Network error while creating project.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
            <h1 className="text-3xl font-medium text-[var(--ink-primary)]">
              Configure a New Room
            </h1>
          </div>
          <Badge tone="sage" className="font-mono-measure text-xs px-3 py-1">
            Floor Area: {formatArea(areaSqM, unit)}
          </Badge>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-[var(--state-error)]/40 bg-[var(--state-error-bg)] px-5 py-3.5 text-sm text-[var(--state-error)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Configuration Form */}
          <div className="lg:col-span-7 space-y-6">
            {/* Project Details */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h2 className="text-lg font-medium text-[var(--ink-primary)]">1. Project Identity</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Project name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Select
                  label="Room type"
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                >
                  <option value="living_room">Living Room</option>
                  <option value="bedroom">Bedroom</option>
                  <option value="dining_room">Dining Room</option>
                  <option value="home_office">Studio / Home Office</option>
                  <option value="open_plan">Open-Plan Loft</option>
                  <option value="other">Custom Space</option>
                </Select>
              </div>
              <Input
                label="Notes / brief (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Bright north-facing apartment lounge for 4-6 guests"
              />
            </section>

            {/* Dimensions & Shape */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-medium text-[var(--ink-primary)]">
                  2. Geometry &amp; Dimensions
                </h2>
                <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-muted)] p-1">
                  {(['cm', 'm', 'ft'] as MeasurementUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-mono-measure font-medium ${
                        unit === u
                          ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(['RECTANGLE', 'L_SHAPE'] as RoomShape[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShape(s)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      shape === s
                        ? 'border-[var(--ink-primary)] bg-[var(--bg-elevated)] shadow-sm'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {s === 'RECTANGLE' ? 'Rectangular Room' : 'L-Shaped Room'}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      {s === 'RECTANGLE'
                        ? '4 interior walls with orthogonal corners'
                        : '6-wall interior with architectural alcove cutout'}
                    </p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label={`Room Width (${unit})`}
                  type="number"
                  step={unit === 'cm' ? 5 : 0.1}
                  value={cmToUnit(widthCm, unit)}
                  onChange={(e) => setWidthCm(unitToCm(Number(e.target.value), unit))}
                />
                <Input
                  label={`Room Depth (${unit})`}
                  type="number"
                  step={unit === 'cm' ? 5 : 0.1}
                  value={cmToUnit(depthCm, unit)}
                  onChange={(e) => setDepthCm(unitToCm(Number(e.target.value), unit))}
                />
                <Input
                  label={`Ceiling Height (${unit})`}
                  type="number"
                  step={unit === 'cm' ? 5 : 0.1}
                  value={cmToUnit(ceilingHeightCm, unit)}
                  onChange={(e) => setCeilingHeightCm(unitToCm(Number(e.target.value), unit))}
                />
              </div>

              {shape === 'L_SHAPE' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-[var(--bg-canvas)] p-4 border border-[var(--border-subtle)]">
                  <Select
                    label="Cutout Corner"
                    value={cutoutCorner}
                    onChange={(e) => setCutoutCorner(e.target.value as CutoutCorner)}
                  >
                    <option value="TOP_RIGHT">North-East (Top Right)</option>
                    <option value="TOP_LEFT">North-West (Top Left)</option>
                    <option value="BOTTOM_RIGHT">South-East (Bottom Right)</option>
                    <option value="BOTTOM_LEFT">South-West (Bottom Left)</option>
                  </Select>
                  <Input
                    label={`Cutout Width (${unit})`}
                    type="number"
                    step={unit === 'cm' ? 5 : 0.1}
                    value={cmToUnit(cutoutWidthCm, unit)}
                    onChange={(e) => setCutoutWidthCm(unitToCm(Number(e.target.value), unit))}
                  />
                  <Input
                    label={`Cutout Depth (${unit})`}
                    type="number"
                    step={unit === 'cm' ? 5 : 0.1}
                    value={cmToUnit(cutoutDepthCm, unit)}
                    onChange={(e) => setCutoutDepthCm(unitToCm(Number(e.target.value), unit))}
                  />
                </div>
              )}

              {/* Finishes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <span className="block text-xs font-medium text-[var(--ink-secondary)] mb-2">
                    Floor Finish
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {FLOOR_PRESETS.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => {
                          setFloorMaterial(fp.id);
                          setFloorColor(fp.hex);
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left text-[11px] ${
                          floorMaterial === fp.id
                            ? 'border-[var(--ink-primary)] bg-[var(--bg-elevated)] font-semibold'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: fp.hex }}
                        />
                        <span className="truncate">{fp.label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="wall-color" className="block text-xs font-medium text-[var(--ink-secondary)] mb-2">
                    Wall Paint Colour
                  </label>
                  <div className="flex items-center gap-2">
                    {['#F5F0E6', '#FAF8F2', '#E8E3D7', '#DCE1D7', '#DFD3C6', '#3B423D'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setWallColor(hex)}
                        aria-label={`Wall paint ${hex}`}
                        className={`h-8 w-8 rounded-full border-2 ${
                          wallColor === hex ? 'border-[var(--ink-primary)] scale-110' : 'border-black/15'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      id="wall-color"
                      type="color"
                      value={wallColor}
                      onChange={(e) => setWallColor(e.target.value)}
                      className="h-8 w-8 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Doors & Windows */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-medium text-[var(--ink-primary)]">
                  3. Doors &amp; Windows
                </h2>
                <div className="flex gap-2">
                  <Button type="button" size="xs" variant="secondary" onClick={() => addOpening('DOOR')}>
                    <DoorOpen className="h-3.5 w-3.5" /> Add Door
                  </Button>
                  <Button type="button" size="xs" variant="secondary" onClick={() => addOpening('WINDOW')}>
                    <Wind className="h-3.5 w-3.5" /> Add Window
                  </Button>
                </div>
              </div>

              {openings.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-3">
                  No openings added yet. Add doors or windows so door swings and clearances are checked automatically.
                </p>
              ) : (
                <div className="space-y-3">
                  {openings.map((op) => (
                    <div
                      key={op.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <Badge tone={op.kind === 'DOOR' ? 'accent' : 'sage'}>
                          {op.kind === 'DOOR' ? 'Door' : 'Window'} · {op.wall}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => removeOpening(op.id)}
                          aria-label="Remove opening"
                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--state-error)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <Select
                          label="Wall"
                          value={op.wall}
                          onChange={(e) => updateOpening(op.id, { wall: e.target.value as WallSide })}
                        >
                          <option value="NORTH">North (Top)</option>
                          <option value="SOUTH">South (Bottom)</option>
                          <option value="WEST">West (Left)</option>
                          <option value="EAST">East (Right)</option>
                        </Select>
                        <Input
                          label="Offset (cm)"
                          type="number"
                          value={op.offsetCm}
                          onChange={(e) => updateOpening(op.id, { offsetCm: Number(e.target.value) })}
                        />
                        <Input
                          label="Width (cm)"
                          type="number"
                          value={op.widthCm}
                          onChange={(e) => updateOpening(op.id, { widthCm: Number(e.target.value) })}
                        />
                        {op.kind === 'DOOR' ? (
                          <Select
                            label="Swing"
                            value={op.swingDirection}
                            onChange={(e) =>
                              updateOpening(op.id, {
                                swingDirection: e.target.value as SwingDirection,
                              })
                            }
                          >
                            <option value="INWARD_LEFT">Inward Left</option>
                            <option value="INWARD_RIGHT">Inward Right</option>
                            <option value="OUTWARD_LEFT">Outward</option>
                            <option value="SLIDING">Sliding</option>
                          </Select>
                        ) : (
                          <Input
                            label="Sill Height (cm)"
                            type="number"
                            value={op.sillHeightCm}
                            onChange={(e) =>
                              updateOpening(op.id, { sillHeightCm: Number(e.target.value) })
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sticky Live Architectural Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Live Plan Preview
                </span>
                <span className="font-mono-measure text-xs text-[var(--ink-primary)]">
                  {formatDimension(previewRoom.widthCm, unit)} ×{' '}
                  {formatDimension(previewRoom.depthCm, unit)}
                </span>
              </div>
              <div className="h-72 bg-architectural-grid p-6">
                <MiniFloorPlanPreview room={previewRoom} furniture={[]} />
              </div>
              <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-2 text-xs text-[var(--ink-secondary)]">
                <div className="flex justify-between">
                  <span>Floor Area</span>
                  <span className="font-mono-measure font-semibold text-[var(--ink-primary)]">
                    {formatArea(areaSqM, unit)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Ceiling Height</span>
                  <span className="font-mono-measure font-semibold text-[var(--ink-primary)]">
                    {formatDimension(previewRoom.ceilingHeightCm, unit)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Architectural Openings</span>
                  <span className="font-mono-measure font-semibold text-[var(--ink-primary)]">
                    {openings.filter((o) => o.kind === 'DOOR').length} doors ·{' '}
                    {openings.filter((o) => o.kind === 'WINDOW').length} windows
                  </span>
                </div>
              </div>
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              <Plus className="h-4 w-4" /> Create Room &amp; Open Spatial Studio
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
