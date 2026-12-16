'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { OrbitControls } from '@react-three/drei';
import { SafeWebGLCanvas, StudioLighting } from '@/components/three/StudioSceneUtils';
import {
  ArrowRight,
  Check,
  Copy,
  Hammer,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { Badge, Button } from '@/components/ui/Primitives';
import { FurnitureModel3D } from '@/engine/three/FurnitureModel3D';
import {
  CUSTOM_FURNITURE_TEMPLATES,
  HEADBOARD_STYLE_OPTIONS,
  createAttachedPart,
  type HeadboardStyle,
} from '@/data/customFurnitureTemplates';
import type {
  CustomFurnitureBlueprint,
  CustomPartRole,
  CustomPartSpec,
  MaterialTextureType,
  SelectedMaterialValue,
} from '@/types/spatial';

const PART_ADD_OPTIONS: { role: CustomPartRole; label: string }[] = [
  { role: 'carcass', label: '+ Carcass' },
  { role: 'door', label: '+ Door' },
  { role: 'shelf', label: '+ Shelf' },
  { role: 'drawer', label: '+ Drawer' },
  { role: 'side_panel', label: '+ Panel' },
  { role: 'top_panel', label: '+ Top' },
  { role: 'bottom_panel', label: '+ Base' },
  { role: 'leg', label: '+ Leg' },
  { role: 'handle', label: '+ Handle' },
  { role: 'cushion', label: '+ Cushion' },
  { role: 'glass_panel', label: '+ Glass' },
];

const QUICK_SWATCHES: { label: string; hex: string; texture: MaterialTextureType; roughness: number; metalness: number }[] = [
  { label: 'Natural Oak', hex: '#C69D72', texture: 'oak', roughness: 0.62, metalness: 0.04 },
  { label: 'American Walnut', hex: '#5D402D', texture: 'walnut', roughness: 0.56, metalness: 0.05 },
  { label: 'Warm Cream', hex: '#EFE9DD', texture: 'matte', roughness: 0.78, metalness: 0.02 },
  { label: 'Sage Lacquer', hex: '#8FA68B', texture: 'matte', roughness: 0.72, metalness: 0.02 },
  { label: 'Deep Sage', hex: '#4F6A52', texture: 'matte', roughness: 0.74, metalness: 0.02 },
  { label: 'Warm Terracotta', hex: '#CC6B3D', texture: 'matte', roughness: 0.78, metalness: 0.02 },
  { label: 'Oat Linen', hex: '#DDD4C3', texture: 'linen', roughness: 0.9, metalness: 0.0 },
  { label: 'Matte Black Metal', hex: '#282C29', texture: 'brushed_metal', roughness: 0.36, metalness: 0.82 },
  { label: 'Brushed Brass', hex: '#C29F5E', texture: 'brushed_metal', roughness: 0.28, metalness: 0.88 },
  { label: 'Travertine Stone', hex: '#DFD4C2', texture: 'travertine', roughness: 0.42, metalness: 0.04 },
  { label: 'Smoked Glass', hex: '#8C9B94', texture: 'glass', roughness: 0.08, metalness: 0.1 },
];

const CATEGORIES = [
  'Beds',
  'Wardrobes',
  'Cabinets',
  'Desks',
  'Tables',
  'Shelving',
  'Sofas',
  'Storage',
  'Bathroom',
  'Custom',
];

const DEFAULT_FRAME_MATERIAL: SelectedMaterialValue = {
  optionId: 'natural_oak',
  hex: '#C69D72',
  texture: 'oak',
  roughness: 0.62,
  metalness: 0.04,
  grainDirection: 'vertical',
};

const DEFAULT_HEADBOARD_MATERIAL: SelectedMaterialValue = {
  optionId: 'oat_linen',
  hex: '#DDD4C3',
  texture: 'linen',
  roughness: 0.9,
  metalness: 0.0,
};

function BuilderViewport({
  widthCm,
  depthCm,
  heightCm,
  parts,
  selectedPartId,
}: {
  widthCm: number;
  depthCm: number;
  heightCm: number;
  parts: CustomPartSpec[];
  selectedPartId: string | null;
}) {
  const maxDimM = Math.max(widthCm, depthCm, heightCm) / 100;
  const camDist = Math.max(2.1, maxDimM * 1.7);
  const selectedPart = parts.find((p) => p.id === selectedPartId) ?? null;

  return (
    <SafeWebGLCanvas
      camera={{ position: [camDist * 0.82, camDist * 0.62, camDist], fov: 38 }}
      backgroundColor="#EFEAE0"
      frameloop="demand"
      fallbackTitle="3D builder preview paused"
    >
      <StudioLighting shadowMapSize={512} shadowExtent={Math.max(2.5, maxDimM * 1.5)} keyPosition={[4.5, 6.5, 4.5]} />

      <group position={[0, -heightCm / 200, 0]}>
        <FurnitureModel3D
          modelKey="custom_parametric"
          widthCm={widthCm}
          depthCm={depthCm}
          heightCm={heightCm}
          materials={{}}
          customParts={parts}
        />

        {/* Selected Component Wireframe Outline */}
        {selectedPart && (
          <mesh
            position={[
              selectedPart.xCm / 100,
              (selectedPart.yCm + selectedPart.heightCm / 2) / 100,
              selectedPart.zCm / 100,
            ]}
            rotation={[0, ((selectedPart.rotationYDeg ?? 0) * Math.PI) / 180, 0]}
          >
            <boxGeometry
              args={[
                selectedPart.widthCm / 100 + 0.014,
                selectedPart.heightCm / 100 + 0.014,
                selectedPart.depthCm / 100 + 0.014,
              ]}
            />
            <meshBasicMaterial color="#CC6B3D" wireframe transparent opacity={0.8} />
          </mesh>
        )}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
          <planeGeometry args={[14, 14]} />
          <shadowMaterial transparent opacity={0.18} />
        </mesh>
      </group>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={0.9}
        maxDistance={camDist * 2.5}
      />
    </SafeWebGLCanvas>
  );
}

export function CustomFurnitureBuilder({
  initialSaved,
  editId,
}: {
  initialSaved: CustomFurnitureBlueprint[];
  editId?: string;
}) {
  const defaultTemplate = CUSTOM_FURNITURE_TEMPLATES[0];
  const initialPiece = editId ? initialSaved.find((s) => s.id === editId) : undefined;

  const [savedPieces, setSavedPieces] = useState<CustomFurnitureBlueprint[]>(initialSaved);
  const [editingId, setEditingId] = useState<string | null>(initialPiece?.id ?? null);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    initialPiece ? null : defaultTemplate.id
  );
  const [headboardStyle, setHeadboardStyle] = useState<HeadboardStyle>('upholstered');
  const [bedFrameMaterial, setBedFrameMaterial] = useState<SelectedMaterialValue>(DEFAULT_FRAME_MATERIAL);
  const [bedHeadboardMaterial, setBedHeadboardMaterial] = useState<SelectedMaterialValue>(
    DEFAULT_HEADBOARD_MATERIAL
  );
  const [name, setName] = useState(initialPiece?.name ?? 'Atelier Two-Door Wardrobe');
  const [category, setCategory] = useState(initialPiece?.categoryId ?? defaultTemplate.category);
  const [description, setDescription] = useState(
    initialPiece?.description ?? defaultTemplate.description
  );
  const [widthCm, setWidthCm] = useState(initialPiece?.widthCm ?? defaultTemplate.widthCm);
  const [depthCm, setDepthCm] = useState(initialPiece?.depthCm ?? defaultTemplate.depthCm);
  const [heightCm, setHeightCm] = useState(initialPiece?.heightCm ?? defaultTemplate.heightCm);
  const [parts, setParts] = useState<CustomPartSpec[]>(
    initialPiece?.parts ??
      defaultTemplate.buildParts(
        defaultTemplate.widthCm,
        defaultTemplate.depthCm,
        defaultTemplate.heightCm
      )
  );
  const [selectedPartId, setSelectedPartId] = useState<string | null>(
    (initialPiece?.parts ?? parts)[0]?.id ?? null
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const activeTemplate = useMemo(
    () => CUSTOM_FURNITURE_TEMPLATES.find((t) => t.id === activeTemplateId) ?? null,
    [activeTemplateId]
  );
  const isBedActive = Boolean(activeTemplate?.isBed);

  const rebuildActiveTemplate = (
    tplId: string,
    w: number,
    d: number,
    h: number,
    hbStyle = headboardStyle,
    frameMat = bedFrameMaterial,
    hbMat = bedHeadboardMaterial
  ) => {
    const tpl = CUSTOM_FURNITURE_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const built = tpl.buildParts(w, d, h, {
      headboardStyle: hbStyle,
      frameMaterial: frameMat,
      headboardMaterial: hbMat,
    });
    setParts(built);
    setSelectedPartId((prev) => (built.some((p) => p.id === prev) ? prev : built[0]?.id ?? null));
  };

  useEffect(() => {
    if (parts.length > 0 && !parts.some((p) => p.id === selectedPartId)) {
      setSelectedPartId(parts[0].id);
    }
  }, [parts, selectedPartId]);

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === selectedPartId) ?? null,
    [parts, selectedPartId]
  );

  const loadTemplate = (templateId: string) => {
    const tpl = CUSTOM_FURNITURE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setEditingId(null);
    setActiveTemplateId(tpl.id);
    setName(tpl.label);
    setCategory(tpl.category);
    setDescription(tpl.description);
    setWidthCm(tpl.widthCm);
    setDepthCm(tpl.depthCm);
    setHeightCm(tpl.heightCm);
    const nextHbMat =
      headboardStyle === 'panel' || headboardStyle === 'slatted'
        ? bedFrameMaterial
        : bedHeadboardMaterial;
    const built = tpl.buildParts(tpl.widthCm, tpl.depthCm, tpl.heightCm, {
      headboardStyle,
      frameMaterial: bedFrameMaterial,
      headboardMaterial: nextHbMat,
    });
    setParts(built);
    setSelectedPartId(built[0]?.id ?? null);
    setStatusMessage(null);
  };

  const applyEnvelopeDimension = (axis: 'widthCm' | 'depthCm' | 'heightCm', nextVal: number) => {
    const nextW = axis === 'widthCm' ? nextVal : widthCm;
    const nextD = axis === 'depthCm' ? nextVal : depthCm;
    const nextH = axis === 'heightCm' ? nextVal : heightCm;
    if (axis === 'widthCm') setWidthCm(nextVal);
    if (axis === 'depthCm') setDepthCm(nextVal);
    if (axis === 'heightCm') setHeightCm(nextVal);
    if (activeTemplateId) {
      rebuildActiveTemplate(activeTemplateId, nextW, nextD, nextH);
    }
  };

  const applyBedFrameMaterial = (nextMat: SelectedMaterialValue) => {
    setBedFrameMaterial(nextMat);
    setParts((prev) =>
      prev.map((part) =>
        part.id.startsWith('part_frame_')
          ? { ...part, material: { ...part.material, ...nextMat } }
          : part
      )
    );
  };

  const applyBedHeadboardMaterial = (nextMat: SelectedMaterialValue) => {
    setBedHeadboardMaterial(nextMat);
    setParts((prev) =>
      prev.map((part) =>
        part.id.startsWith('part_headboard_')
          ? { ...part, material: { ...part.material, ...nextMat } }
          : part
      )
    );
  };

  const applyHeadboardStyle = (style: HeadboardStyle) => {
    setHeadboardStyle(style);
    if (activeTemplateId && isBedActive) {
      const nextHbMat =
        style === 'panel' || style === 'slatted' ? bedFrameMaterial : bedHeadboardMaterial;
      setBedHeadboardMaterial(nextHbMat);
      rebuildActiveTemplate(activeTemplateId, widthCm, depthCm, heightCm, style, bedFrameMaterial, nextHbMat);
    }
  };

  const loadSavedPiece = (piece: CustomFurnitureBlueprint) => {
    setEditingId(piece.id);
    setActiveTemplateId(null);
    setName(piece.name);
    setCategory(piece.categoryId);
    setDescription(piece.description);
    setWidthCm(piece.widthCm);
    setDepthCm(piece.depthCm);
    setHeightCm(piece.heightCm);
    setParts(JSON.parse(JSON.stringify(piece.parts)));
    setSelectedPartId(piece.parts[0]?.id ?? null);
    setStatusMessage(null);
  };

  const updatePart = (id: string, patch: Partial<CustomPartSpec>) => {
    setParts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addPart = (role: CustomPartRole) => {
    const created = createAttachedPart(role, { widthCm, depthCm, heightCm }, parts.length);
    setParts((prev) => [...prev, created]);
    setSelectedPartId(created.id);
  };

  const duplicatePart = (part: CustomPartSpec) => {
    const copy: CustomPartSpec = {
      ...JSON.parse(JSON.stringify(part)),
      id: `part_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${part.name} Copy`,
      yCm: Math.min(heightCm - 5, part.yCm + 15),
    };
    setParts((prev) => [...prev, copy]);
    setSelectedPartId(copy.id);
  };

  const deletePart = (id: string) => {
    if (parts.length <= 1) return;
    setParts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSave = async () => {
    if (!name.trim() || parts.length === 0) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const payload = {
        name: name.trim(),
        categoryId: category,
        description: description.trim(),
        layer: 'SOLID' as const,
        widthCm,
        depthCm,
        heightCm,
        parts,
      };
      const res = await fetch(
        editingId ? `/api/custom-furniture/${editingId}` : '/api/custom-furniture',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: data.error || 'Could not save piece.' });
      } else {
        const saved: CustomFurnitureBlueprint = data.item;
        setEditingId(saved.id);
        setSavedPieces((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
        setStatusMessage({
          type: 'success',
          text: `"${saved.name}" saved to your library. It is now available in the Room Editor under My Custom.`,
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Network error while saving custom furniture.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (id: string) => {
    const res = await fetch(`/api/custom-furniture/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSavedPieces((prev) => prev.filter((p) => p.id !== id));
      if (editingId === id) setEditingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar />

      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6 lg:px-8 py-4">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            {editingId && (
              <div className="mb-1 flex items-center gap-2">
                <Badge tone="accent">Editing Saved Piece</Badge>
              </div>
            )}
            <h1 className="text-2xl font-medium text-[var(--ink-primary)]">
              Build Custom 3D Furniture
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard">
              <Button variant="secondary" size="sm">
                Open a Room Project <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button variant="accent" size="sm" loading={saving} onClick={handleSave}>
              <Save className="h-4 w-4" /> {editingId ? 'Update Piece' : 'Save to My Library'}
            </Button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`mx-auto max-w-7xl mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
              statusMessage.type === 'success'
                ? 'border-[var(--state-success)]/35 bg-[var(--state-success-bg)] text-[var(--state-success)]'
                : 'border-[var(--state-error)]/35 bg-[var(--state-error-bg)] text-[var(--state-error)]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>

      {/* Main 3-Column Builder Studio */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Templates, Overall Envelope & Saved Collection */}
        <section className="lg:col-span-3 space-y-4">
          {/* Unified Starter Templates */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
              Build from Existing Templates
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {CUSTOM_FURNITURE_TEMPLATES.map((tpl) => {
                const isActive = activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => loadTemplate(tpl.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)] text-[var(--brand-deep-sage)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--brand-deep-sage)] hover:bg-[var(--brand-sage-soft)]/50'
                    }`}
                  >
                    <span>{tpl.label}</span>
                    <span className="font-mono-measure text-[10px] text-[var(--ink-muted)]">
                      {tpl.widthCm}×{tpl.depthCm}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bed-specific parametric customiser (headboard style, frame finish, headboard material) */}
          {isBedActive && (
            <div className="rounded-2xl border border-[var(--brand-sage)]/45 bg-[var(--bg-surface)] p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                Bed &amp; Headboard Options
              </p>

              <div>
                <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  Headboard Style
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {HEADBOARD_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyHeadboardStyle(opt.id)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                        headboardStyle === opt.id
                          ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)] text-[var(--brand-deep-sage)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--brand-sage)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Frame Finish
                  </span>
                  <input
                    type="color"
                    aria-label="Custom bed frame colour"
                    value={bedFrameMaterial.hex}
                    onChange={(e) =>
                      applyBedFrameMaterial({ ...bedFrameMaterial, optionId: 'custom', hex: e.target.value })
                    }
                    className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_SWATCHES.filter((s) =>
                    ['Natural Oak', 'American Walnut', 'Warm Cream', 'Sage Lacquer', 'Deep Sage', 'Matte Black Metal'].includes(
                      s.label
                    )
                  ).map((swatch) => (
                    <button
                      key={`frame-${swatch.label}`}
                      type="button"
                      title={swatch.label}
                      onClick={() =>
                        applyBedFrameMaterial({
                          optionId: swatch.label.toLowerCase().replace(/\s+/g, '_'),
                          hex: swatch.hex,
                          texture: swatch.texture,
                          roughness: swatch.roughness,
                          metalness: swatch.metalness,
                        })
                      }
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        bedFrameMaterial.hex.toLowerCase() === swatch.hex.toLowerCase()
                          ? 'scale-110 border-[var(--brand-terracotta)]'
                          : 'border-white shadow-sm hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Headboard Material
                  </span>
                  <input
                    type="color"
                    aria-label="Custom headboard colour"
                    value={bedHeadboardMaterial.hex}
                    onChange={(e) =>
                      applyBedHeadboardMaterial({
                        ...bedHeadboardMaterial,
                        optionId: 'custom',
                        hex: e.target.value,
                      })
                    }
                    className="h-5 w-7 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_SWATCHES.filter((s) =>
                    ['Oat Linen', 'Natural Oak', 'American Walnut', 'Warm Cream', 'Sage Lacquer', 'Warm Terracotta'].includes(
                      s.label
                    )
                  ).map((swatch) => (
                    <button
                      key={`hb-${swatch.label}`}
                      type="button"
                      title={swatch.label}
                      onClick={() =>
                        applyBedHeadboardMaterial({
                          optionId: swatch.label.toLowerCase().replace(/\s+/g, '_'),
                          hex: swatch.hex,
                          texture: swatch.texture,
                          roughness: swatch.roughness,
                          metalness: swatch.metalness,
                        })
                      }
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        bedHeadboardMaterial.hex.toLowerCase() === swatch.hex.toLowerCase()
                          ? 'scale-110 border-[var(--brand-terracotta)]'
                          : 'border-white shadow-sm hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Piece Identity & Overall Bounds */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Piece Specifications
            </p>
            <label className="block text-xs text-[var(--ink-secondary)]">
              Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--ink-primary)]"
              />
            </label>
            <label className="block text-xs text-[var(--ink-secondary)]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--ink-primary)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[var(--ink-secondary)]">
                W (cm)
                <input
                  type="number"
                  min={20}
                  max={450}
                  value={widthCm}
                  onChange={(e) =>
                    applyEnvelopeDimension('widthCm', Math.max(20, Math.min(450, Number(e.target.value))))
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--ink-secondary)]">
                {isBedActive ? 'L (cm)' : 'D (cm)'}
                <input
                  type="number"
                  min={15}
                  max={300}
                  value={depthCm}
                  onChange={(e) =>
                    applyEnvelopeDimension('depthCm', Math.max(15, Math.min(300, Number(e.target.value))))
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--ink-secondary)]">
                H (cm)
                <input
                  type="number"
                  min={15}
                  max={320}
                  value={heightCm}
                  onChange={(e) =>
                    applyEnvelopeDimension('heightCm', Math.max(15, Math.min(320, Number(e.target.value))))
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                />
              </label>
            </div>
          </div>

          {/* Saved Personal Collection */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                My Saved Pieces ({savedPieces.length})
              </p>
              {editingId && (
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-[10px] font-medium text-[var(--brand-deep-sage)] hover:underline"
                >
                  Save as New
                </button>
              )}
            </div>
            {savedPieces.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">
                No custom pieces saved yet. Click Save to My Library when ready.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {savedPieces.map((piece) => (
                  <div
                    key={piece.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                      editingId === piece.id
                        ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadSavedPiece(piece)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-semibold text-[var(--ink-primary)] truncate">
                        {piece.name}
                      </p>
                      <p className="font-mono-measure text-[10px] text-[var(--ink-muted)]">
                        {piece.widthCm}×{piece.depthCm}×{piece.heightCm} cm · {piece.parts.length} parts
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(piece.id)}
                      aria-label={`Delete ${piece.name}`}
                      className="p-1 text-[var(--ink-muted)] hover:text-[var(--state-error)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Center Column: Interactive 3D Preview + Add Component Bar */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative h-[310px] sm:h-[430px] lg:h-[490px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[#EFEAE0] overflow-hidden shadow-[var(--shadow-card)] touch-none">
            <BuilderViewport
              widthCm={widthCm}
              depthCm={depthCm}
              heightCm={heightCm}
              parts={parts}
              selectedPartId={selectedPartId}
            />
            <div className="pointer-events-none absolute top-3 left-3 rounded-xl bg-[var(--bg-elevated)]/92 backdrop-blur border border-[var(--border-subtle)] px-3 py-1.5 text-xs">
              <span className="font-semibold text-[var(--ink-primary)]">{name}</span>
              <span className="ml-2 font-mono-measure text-[11px] text-[var(--ink-muted)]">
                {widthCm} × {depthCm} × {heightCm} cm
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#2D362F]/85 px-2.5 py-1 text-[11px] text-[#FAF8F2]">
              Drag to orbit · Scroll to zoom · Terracotta wireframe marks selected component
            </div>
          </div>

          {/* Add Attached Component Bar */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                Add Attached Component
              </p>
              <button
                type="button"
                onClick={() => loadTemplate('wardrobe')}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PART_ADD_OPTIONS.map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => addPart(opt.role)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-deep-sage)] hover:bg-[var(--brand-sage-soft)] transition-colors"
                >
                  <Plus className="h-3 w-3 text-[var(--brand-deep-sage)]" />
                  {opt.label.replace('+ ', '')}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Component List & Selected Component Inspector */}
        <section className="lg:col-span-4 space-y-4">
          {/* Component Hierarchy */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Layers className="h-3.5 w-3.5" /> Components ({parts.length})
              </p>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
              {parts.map((part) => {
                const active = part.id === selectedPartId;
                return (
                  <div
                    key={part.id}
                    onClick={() => setSelectedPartId(part.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedPartId(part.id);
                    }}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: part.material.hex }}
                      />
                      <span className="font-medium text-[var(--ink-primary)] truncate">
                        {part.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Duplicate component"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicatePart(part);
                        }}
                        className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Remove component"
                        disabled={parts.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePart(part.id);
                        }}
                        className="p-1 text-[var(--ink-muted)] hover:text-[var(--state-error)] disabled:opacity-30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Part Geometry & Finish Editor */}
          {selectedPart && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                  <Hammer className="h-3.5 w-3.5" /> Edit Component
                </p>
                <Badge tone="neutral" className="capitalize">
                  {selectedPart.role}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 text-[11px] text-[var(--ink-secondary)]">
                  Part Label
                  <input
                    type="text"
                    value={selectedPart.name}
                    onChange={(e) => updatePart(selectedPart.id, { name: e.target.value })}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Form
                  <select
                    value={selectedPart.shape}
                    onChange={(e) =>
                      updatePart(selectedPart.id, {
                        shape: e.target.value as 'box' | 'cylinder',
                      })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-xs"
                  >
                    <option value="box">Panel / Box</option>
                    <option value="cylinder">Round / Leg</option>
                  </select>
                </label>
              </div>

              {/* Part Dimensions */}
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Width (cm)
                  <input
                    type="number"
                    min={1}
                    max={450}
                    value={selectedPart.widthCm}
                    onChange={(e) =>
                      updatePart(selectedPart.id, { widthCm: Math.max(1, Number(e.target.value)) })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Height (cm)
                  <input
                    type="number"
                    min={1}
                    max={320}
                    value={selectedPart.heightCm}
                    onChange={(e) =>
                      updatePart(selectedPart.id, { heightCm: Math.max(1, Number(e.target.value)) })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Depth (cm)
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={selectedPart.depthCm}
                    onChange={(e) =>
                      updatePart(selectedPart.id, { depthCm: Math.max(1, Number(e.target.value)) })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
              </div>

              {/* Part Relative Position */}
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Offset X (cm)
                  <input
                    type="number"
                    step={2}
                    value={selectedPart.xCm}
                    onChange={(e) => updatePart(selectedPart.id, { xCm: Number(e.target.value) })}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Base Y (cm)
                  <input
                    type="number"
                    min={0}
                    step={2}
                    value={selectedPart.yCm}
                    onChange={(e) =>
                      updatePart(selectedPart.id, { yCm: Math.max(0, Number(e.target.value)) })
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  Front Z (cm)
                  <input
                    type="number"
                    step={2}
                    value={selectedPart.zCm}
                    onChange={(e) => updatePart(selectedPart.id, { zCm: Number(e.target.value) })}
                    className="mt-1 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-measure text-xs"
                  />
                </label>
              </div>

              {/* Part Material & Colour */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                  Component Material &amp; Colour
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SWATCHES.map((sw) => {
                    const active =
                      selectedPart.material.hex.toUpperCase() === sw.hex.toUpperCase() &&
                      selectedPart.material.texture === sw.texture;
                    return (
                      <button
                        key={sw.label}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          updatePart(selectedPart.id, {
                            material: {
                              optionId: sw.label.toLowerCase().replace(/\s+/g, '_'),
                              hex: sw.hex,
                              texture: sw.texture,
                              roughness: sw.roughness,
                              metalness: sw.metalness,
                            },
                          })
                        }
                        className={`h-6.5 w-6.5 rounded-full border-2 flex items-center justify-center transition-transform ${
                          active
                            ? 'scale-110 border-[var(--brand-deep-sage)]'
                            : 'border-black/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      >
                        {active && <Check className="h-3 w-3 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    aria-label="Custom part colour"
                    value={selectedPart.material.hex}
                    onChange={(e) =>
                      updatePart(selectedPart.id, {
                        material: {
                          ...selectedPart.material,
                          optionId: 'custom',
                          hex: e.target.value.toUpperCase(),
                        },
                      })
                    }
                    className="h-8 w-8 rounded-lg border border-[var(--border-strong)] cursor-pointer shrink-0"
                  />
                  <select
                    aria-label="Part material type"
                    value={selectedPart.material.texture}
                    onChange={(e) => {
                      const texture = e.target.value as MaterialTextureType;
                      updatePart(selectedPart.id, {
                        material: {
                          ...selectedPart.material,
                          texture,
                          metalness: texture === 'brushed_metal' ? 0.85 : texture === 'glass' ? 0.1 : 0.03,
                          roughness:
                            texture === 'glass'
                              ? 0.08
                              : texture === 'brushed_metal'
                                ? 0.28
                                : texture === 'linen' || texture === 'boucle'
                                  ? 0.9
                                  : 0.65,
                        },
                      });
                    }}
                    className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs capitalize"
                  >
                    <option value="oak">Oak Wood</option>
                    <option value="walnut">Walnut Wood</option>
                    <option value="ash">Ash Wood</option>
                    <option value="matte">Matte Paint</option>
                    <option value="brushed_metal">Metal</option>
                    <option value="linen">Fabric / Linen</option>
                    <option value="boucle">Bouclé</option>
                    <option value="leather">Leather</option>
                    <option value="travertine">Travertine Stone</option>
                    <option value="marble">Marble</option>
                    <option value="glass">Glass</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
