'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { OrbitControls } from '@react-three/drei';
import { ArrowRight, Check, RotateCw, SlidersHorizontal } from 'lucide-react';
import { FurnitureModel3D } from '@/engine/three/FurnitureModel3D';
import { SafeWebGLCanvas, StudioLighting } from '@/components/three/StudioSceneUtils';
import { Button } from '@/components/ui/Primitives';
import type { FurnitureMaterialMap } from '@/types/spatial';

const WARDROBE_OPTIONS = {
  body: [
    { label: 'American Walnut', hex: '#5D402D', texture: 'walnut' as const, r: 0.56, m: 0.05 },
    { label: 'Natural Oak', hex: '#C69D72', texture: 'oak' as const, r: 0.62, m: 0.04 },
    { label: 'Smoked Ash', hex: '#3D3732', texture: 'ash' as const, r: 0.6, m: 0.04 },
    { label: 'Warm Cream', hex: '#EFE9DD', texture: 'matte' as const, r: 0.78, m: 0.02 },
  ],
  doors: [
    { label: 'Warm Cream', hex: '#F0EAE0', texture: 'matte' as const, r: 0.76, m: 0.02 },
    { label: 'Sage Lacquer', hex: '#8FA68B', texture: 'matte' as const, r: 0.72, m: 0.02 },
    { label: 'Deep Forest', hex: '#4F6A52', texture: 'matte' as const, r: 0.74, m: 0.02 },
    { label: 'Warm Terracotta', hex: '#CC6B3D', texture: 'matte' as const, r: 0.76, m: 0.02 },
    { label: 'Natural Oak', hex: '#C69D72', texture: 'oak' as const, r: 0.62, m: 0.04 },
  ],
  doorFrames: [
    { label: 'Warm Cream', hex: '#F0EAE0', texture: 'matte' as const, r: 0.76, m: 0.02 },
    { label: 'American Walnut', hex: '#5D402D', texture: 'walnut' as const, r: 0.56, m: 0.05 },
    { label: 'Deep Forest', hex: '#4F6A52', texture: 'matte' as const, r: 0.74, m: 0.02 },
    { label: 'Natural Oak', hex: '#C69D72', texture: 'oak' as const, r: 0.62, m: 0.04 },
  ],
  handles: [
    { label: 'Matte Black', hex: '#262A27', texture: 'brushed_metal' as const, r: 0.36, m: 0.84 },
    { label: 'Brushed Brass', hex: '#C29F5E', texture: 'brushed_metal' as const, r: 0.28, m: 0.88 },
    { label: 'Warm Copper', hex: '#B86A49', texture: 'brushed_metal' as const, r: 0.3, m: 0.85 },
  ],
  base: [
    { label: 'Dark Walnut', hex: '#473022', texture: 'walnut' as const, r: 0.58, m: 0.05 },
    { label: 'Natural Oak', hex: '#C69D72', texture: 'oak' as const, r: 0.62, m: 0.04 },
    { label: 'Matte Black', hex: '#282C29', texture: 'brushed_metal' as const, r: 0.38, m: 0.8 },
  ],
};

const SOFA_OPTIONS = {
  seat: [
    { label: 'Oat Linen', hex: '#DDD4C3', texture: 'linen' as const, r: 0.9, m: 0 },
    { label: 'Sage Bouclé', hex: '#7D927A', texture: 'boucle' as const, r: 0.94, m: 0 },
    { label: 'Cognac Leather', hex: '#9A5A35', texture: 'leather' as const, r: 0.45, m: 0.04 },
    { label: 'Forest Velvet', hex: '#2F4D3E', texture: 'velvet' as const, r: 0.82, m: 0.02 },
  ],
  frame: [
    { label: 'Oat Linen', hex: '#DDD4C3', texture: 'linen' as const, r: 0.9, m: 0 },
    { label: 'Warm Charcoal', hex: '#3A3F3B', texture: 'linen' as const, r: 0.88, m: 0 },
    { label: 'Deep Forest', hex: '#2F4D3E', texture: 'velvet' as const, r: 0.82, m: 0.02 },
    { label: 'Terracotta', hex: '#B85D3B', texture: 'linen' as const, r: 0.88, m: 0 },
  ],
  pillows: [
    { label: 'Warm Terracotta', hex: '#CC6B3D', texture: 'velvet' as const, r: 0.8, m: 0.02 },
    { label: 'Deep Sage', hex: '#4F6A52', texture: 'velvet' as const, r: 0.8, m: 0.02 },
    { label: 'Warm Cream', hex: '#EFE9DD', texture: 'boucle' as const, r: 0.92, m: 0 },
    { label: 'Espresso', hex: '#4A362A', texture: 'leather' as const, r: 0.48, m: 0.04 },
  ],
  legs: [
    { label: 'Natural Oak', hex: '#C69D72', texture: 'oak' as const, r: 0.6, m: 0.04 },
    { label: 'American Walnut', hex: '#5D402D', texture: 'walnut' as const, r: 0.56, m: 0.04 },
    { label: 'Matte Black', hex: '#282C29', texture: 'brushed_metal' as const, r: 0.36, m: 0.82 },
  ],
};

export function FurnitureCustomizerShowcase() {
  const [subject, setSubject] = useState<'wardrobe' | 'sofa'>('wardrobe');
  const [autoRotate, setAutoRotate] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setAutoRotate(!reduced);
    }
  }, []);

  // Independent wardrobe component state
  const [bodyIdx, setBodyIdx] = useState(0);
  const [doorsIdx, setDoorsIdx] = useState(0);
  const [doorFramesIdx, setDoorFramesIdx] = useState(1);
  const [handlesIdx, setHandlesIdx] = useState(0);
  const [baseIdx, setBaseIdx] = useState(0);

  // Independent sofa component state
  const [seatIdx, setSeatIdx] = useState(0);
  const [sofaFrameIdx, setSofaFrameIdx] = useState(0);
  const [pillowIdx, setPillowIdx] = useState(0);
  const [legIdx, setLegIdx] = useState(0);

  const wardrobeMaterials: FurnitureMaterialMap = useMemo(() => {
    const b = WARDROBE_OPTIONS.body[bodyIdx];
    const d = WARDROBE_OPTIONS.doors[doorsIdx];
    const df = WARDROBE_OPTIONS.doorFrames[doorFramesIdx];
    const h = WARDROBE_OPTIONS.handles[handlesIdx];
    const bs = WARDROBE_OPTIONS.base[baseIdx];
    return {
      body: { optionId: 'b', hex: b.hex, texture: b.texture, roughness: b.r, metalness: b.m },
      doors: { optionId: 'd', hex: d.hex, texture: d.texture, roughness: d.r, metalness: d.m },
      door_frames: { optionId: 'df', hex: df.hex, texture: df.texture, roughness: df.r, metalness: df.m },
      handles: { optionId: 'h', hex: h.hex, texture: h.texture, roughness: h.r, metalness: h.m },
      base: { optionId: 'bs', hex: bs.hex, texture: bs.texture, roughness: bs.r, metalness: bs.m },
    };
  }, [bodyIdx, doorsIdx, doorFramesIdx, handlesIdx, baseIdx]);

  const sofaMaterials: FurnitureMaterialMap = useMemo(() => {
    const s = SOFA_OPTIONS.seat[seatIdx];
    const f = SOFA_OPTIONS.frame[sofaFrameIdx];
    const p = SOFA_OPTIONS.pillows[pillowIdx];
    const l = SOFA_OPTIONS.legs[legIdx];
    return {
      seat_cushions: { optionId: 's', hex: s.hex, texture: s.texture, roughness: s.r, metalness: s.m },
      back_cushions: { optionId: 's', hex: s.hex, texture: s.texture, roughness: s.r, metalness: s.m },
      frame: { optionId: 'f', hex: f.hex, texture: f.texture, roughness: f.r, metalness: f.m },
      armrests: { optionId: 'f', hex: f.hex, texture: f.texture, roughness: f.r, metalness: f.m },
      pillows: { optionId: 'p', hex: p.hex, texture: p.texture, roughness: p.r, metalness: p.m },
      legs: { optionId: 'l', hex: l.hex, texture: l.texture, roughness: l.r, metalness: l.m },
    };
  }, [seatIdx, sofaFrameIdx, pillowIdx, legIdx]);

  const rows =
    subject === 'wardrobe'
      ? [
          { title: 'Main Body', options: WARDROBE_OPTIONS.body, activeIdx: bodyIdx, onSelect: setBodyIdx },
          { title: 'Front Doors', options: WARDROBE_OPTIONS.doors, activeIdx: doorsIdx, onSelect: setDoorsIdx },
          { title: 'Door Trim', options: WARDROBE_OPTIONS.doorFrames, activeIdx: doorFramesIdx, onSelect: setDoorFramesIdx },
          { title: 'Handles', options: WARDROBE_OPTIONS.handles, activeIdx: handlesIdx, onSelect: setHandlesIdx },
          { title: 'Plinth Base', options: WARDROBE_OPTIONS.base, activeIdx: baseIdx, onSelect: setBaseIdx },
        ]
      : [
          { title: 'Seat & Back Cushions', options: SOFA_OPTIONS.seat, activeIdx: seatIdx, onSelect: setSeatIdx },
          { title: 'Frame & Armrests', options: SOFA_OPTIONS.frame, activeIdx: sofaFrameIdx, onSelect: setSofaFrameIdx },
          { title: 'Throw Pillows', options: SOFA_OPTIONS.pillows, activeIdx: pillowIdx, onSelect: setPillowIdx },
          { title: 'Timber Legs', options: SOFA_OPTIONS.legs, activeIdx: legIdx, onSelect: setLegIdx },
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      {/* Live On-Demand 3D Viewport (0% idle GPU, mounts only when scrolled into view) */}
      <div className="lg:col-span-6 relative h-[370px] sm:h-[420px] rounded-3xl border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-card)]">
        <SafeWebGLCanvas
          camera={{ position: subject === 'wardrobe' ? [2.85, 1.55, 3.45] : [2.55, 1.35, 2.85], fov: 38 }}
          backgroundColor="#EFEAE0"
          frameloop={autoRotate ? 'always' : 'demand'}
          lazyMountOnScroll
          fallbackTitle="3D piece preview paused"
        >
          <StudioLighting shadowMapSize={512} shadowExtent={3.2} keyPosition={[4, 6, 4]} />
          <group position={[0, subject === 'wardrobe' ? -1.06 : -0.42, 0]}>
            {subject === 'wardrobe' ? (
              <FurnitureModel3D
                modelKey="wardrobe_double"
                widthCm={150}
                depthCm={60}
                heightCm={215}
                materials={wardrobeMaterials}
              />
            ) : (
              <FurnitureModel3D
                modelKey="sofa_3seat"
                widthCm={220}
                depthCm={92}
                heightCm={84}
                materials={sofaMaterials}
              />
            )}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
              <planeGeometry args={[12, 12]} />
              <shadowMaterial transparent opacity={0.18} />
            </mesh>
          </group>
          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={autoRotate}
            autoRotateSpeed={1.0}
            minDistance={2.0}
            maxDistance={5.4}
          />
        </SafeWebGLCanvas>

        {/* Spinning / Paused Toggle */}
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/92 backdrop-blur px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
        >
          <RotateCw className={`h-3 w-3 ${autoRotate ? 'text-[var(--brand-deep-sage)]' : ''}`} />
          {autoRotate ? 'Spinning' : 'Paused'}
        </button>

        {/* Piece Switcher */}
        <div className="absolute top-3 left-3 flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/92 backdrop-blur p-1">
          <button
            type="button"
            onClick={() => setSubject('wardrobe')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              subject === 'wardrobe'
                ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Shaker Wardrobe
          </button>
          <button
            type="button"
            onClick={() => setSubject('sofa')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              subject === 'sofa'
                ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            3-Seat Sofa
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#2D362F]/84 px-3 py-1 text-[11px] text-[#FAF8F2]">
          {subject === 'wardrobe' ? '2-Door Shaker Wardrobe' : '3-Seat Lounge Sofa'} · Drag to rotate
        </div>
      </div>

      {/* Independent Component Controls */}
      <div className="lg:col-span-6 space-y-5">
        <div>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-[var(--ink-primary)]">
            Style every part independently—not just one flat colour.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
            Pair a walnut wardrobe body with cream or sage doors, contrasting trim, matte black
            handles, and a dark timber plinth—or mix cushion fabrics and legs on any sofa. Every
            change updates the 3D piece live.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 space-y-3.5">
          {rows.map((row) => (
            <div key={row.title} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[var(--ink-primary)]">{row.title}</span>
                <span className="ml-2 text-xs text-[var(--ink-muted)]">
                  {row.options[row.activeIdx].label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {row.options.map((opt, idx) => {
                  const active = idx === row.activeIdx;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      title={opt.label}
                      aria-label={`${row.title}: ${opt.label}`}
                      onClick={() => row.onSelect(idx)}
                      className={`h-7 w-7 rounded-full border-2 flex items-center justify-center transition-transform ${
                        active
                          ? 'scale-110 border-[var(--brand-deep-sage)] ring-2 ring-[var(--brand-sage-soft)]'
                          : 'border-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/catalogue">
            <Button variant="primary" size="md">
              <SlidersHorizontal className="h-4 w-4" /> Browse Furniture Library
            </Button>
          </Link>
          <Link href="/builder">
            <Button variant="secondary" size="md">
              Build Custom Furniture <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
