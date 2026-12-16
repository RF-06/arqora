'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RotateCw, Sparkles } from 'lucide-react';
import { FurnitureModel3D } from '@/engine/three/FurnitureModel3D';
import { getProceduralTexture } from '@/engine/three/textures';
import { SafeWebGLCanvas, StudioLighting } from '@/components/three/StudioSceneUtils';
import type { FurnitureMaterialMap } from '@/types/spatial';

interface StylePreset {
  id: string;
  label: string;
  wallColor: string;
  accentWallColor: string;
  floorColor: string;
  sofaHex: string;
  pillowHex: string;
  chairHex: string;
  rugHex: string;
  woodHex: string;
}

const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'walnut_clay',
    label: 'Walnut & Terracotta',
    wallColor: '#F5EFE7',
    accentWallColor: '#C5744D',
    floorColor: '#7B5A43',
    sofaHex: '#EDE5D8',
    pillowHex: '#4F6A52',
    chairHex: '#9A5A35',
    rugHex: '#E5DCCD',
    woodHex: '#5C3F2C',
  },
  {
    id: 'sage_oak',
    label: 'Sage & Oak',
    wallColor: '#F4EFE6',
    accentWallColor: '#758E76',
    floorColor: '#C9AA83',
    sofaHex: '#DDD4C3',
    pillowHex: '#CC6B3D',
    chairHex: '#6F8670',
    rugHex: '#EFE9DD',
    woodHex: '#C69D72',
  },
  {
    id: 'nordic_calm',
    label: 'Nordic Light',
    wallColor: '#F8F6F0',
    accentWallColor: '#DDE4DA',
    floorColor: '#DECFAF',
    sofaHex: '#46544B',
    pillowHex: '#D6895E',
    chairHex: '#E6DFD2',
    rugHex: '#F3EEE4',
    woodHex: '#D2B48E',
  },
];

const SOFA_SWATCHES = [
  { label: 'Oat Linen', hex: '#DDD4C3' },
  { label: 'Sage Weave', hex: '#7D927A' },
  { label: 'Terracotta Clay', hex: '#C66C43' },
  { label: 'Deep Forest', hex: '#384D3E' },
  { label: 'Cognac Leather', hex: '#9A5A35' },
  { label: 'Warm Charcoal', hex: '#3A3F3B' },
];

type HeroCameraView = 'corner' | 'lounge' | 'plan';

function HeroCameraController({ view }: { view: HeroCameraView }) {
  const { camera, invalidate } = useThree();
  const targetPos = useRef(new THREE.Vector3(4.3, 3.05, 4.4));
  const animatingRef = useRef(false);

  useEffect(() => {
    if (view === 'lounge') {
      targetPos.current.set(2.8, 1.9, 3.6);
    } else if (view === 'plan') {
      targetPos.current.set(0.1, 6.2, 1.8);
    } else {
      targetPos.current.set(4.3, 3.05, 4.4);
    }
    animatingRef.current = true;
    invalidate();
  }, [view, invalidate]);

  useFrame(() => {
    if (!animatingRef.current) return;
    camera.position.lerp(targetPos.current, 0.12);
    if (camera.position.distanceTo(targetPos.current) < 0.03) {
      camera.position.copy(targetPos.current);
      animatingRef.current = false;
    } else {
      invalidate();
    }
  });

  return null;
}

function ShowcaseRoomScene({
  preset,
  sofaHex,
  pillowHex,
  selectedPiece,
  onSelectPiece,
  autoRotate,
  cameraView,
}: {
  preset: StylePreset;
  sofaHex: string;
  pillowHex: string;
  selectedPiece: string;
  onSelectPiece: (id: string) => void;
  autoRotate: boolean;
  cameraView: HeroCameraView;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // StrictMode-safe procedural floor texture lifecycle (never shared across contexts)
  useEffect(() => {
    const mat = floorMatRef.current;
    if (!mat) return;
    const tex = getProceduralTexture('oak', preset.floorColor, 3, 3);
    mat.map = tex;
    mat.color.set(tex ? '#FFFFFF' : preset.floorColor);
    mat.needsUpdate = true;
    invalidate();

    return () => {
      if (mat) mat.map = null;
      tex?.dispose();
    };
  }, [preset.floorColor, invalidate]);

  useEffect(() => {
    invalidate();
  }, [preset.id, sofaHex, pillowHex, selectedPiece, invalidate]);

  const sofaMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      seat_cushions: { optionId: 'c', hex: sofaHex, texture: 'linen', roughness: 0.9, metalness: 0 },
      back_cushions: { optionId: 'c', hex: sofaHex, texture: 'linen', roughness: 0.9, metalness: 0 },
      armrests: { optionId: 'c', hex: sofaHex, texture: 'linen', roughness: 0.9, metalness: 0 },
      frame: { optionId: 'c', hex: sofaHex, texture: 'linen', roughness: 0.9, metalness: 0 },
      legs: { optionId: 'w', hex: preset.woodHex, texture: 'oak', roughness: 0.6, metalness: 0.04 },
      pillows: { optionId: 'p', hex: pillowHex, texture: 'velvet', roughness: 0.8, metalness: 0.02 },
    }),
    [sofaHex, pillowHex, preset.woodHex]
  );

  const chairMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      seat: { optionId: 'ch', hex: preset.chairHex, texture: 'boucle', roughness: 0.92, metalness: 0 },
      backrest: { optionId: 'ch', hex: preset.chairHex, texture: 'boucle', roughness: 0.92, metalness: 0 },
      frame: { optionId: 'w', hex: preset.woodHex, texture: 'oak', roughness: 0.58, metalness: 0.04 },
    }),
    [preset.chairHex, preset.woodHex]
  );

  const tableMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      desktop: { optionId: 't', hex: '#DFD4C2', texture: 'travertine', roughness: 0.54, metalness: 0.02 },
      base: { optionId: 'b', hex: preset.woodHex, texture: 'oak', roughness: 0.58, metalness: 0.04 },
    }),
    [preset.woodHex]
  );

  const rugMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      fabric: { optionId: 'r', hex: preset.rugHex, texture: 'boucle', roughness: 0.96, metalness: 0 },
      accent: { optionId: 'a', hex: preset.accentWallColor, texture: 'linen', roughness: 0.9, metalness: 0 },
    }),
    [preset.rugHex, preset.accentWallColor]
  );

  const lampMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      shade: { optionId: 's', hex: '#FAF6EE', texture: 'linen', roughness: 0.92, metalness: 0 },
      frame: { optionId: 'm', hex: '#C29F5E', texture: 'brushed_metal', roughness: 0.28, metalness: 0.82 },
      base: { optionId: 'b', hex: '#EFEFEB', texture: 'marble', roughness: 0.34, metalness: 0.02 },
    }),
    []
  );

  const plantMaterials: FurnitureMaterialMap = useMemo(
    () => ({
      surface: { optionId: 'pot', hex: '#C87856', texture: 'matte', roughness: 0.78, metalness: 0.02 },
    }),
    []
  );

  return (
    <>
      <StudioLighting shadowMapSize={512} shadowExtent={4.2} keyPosition={[5, 8, 5]} />
      <HeroCameraController view={cameraView} />

      <group position={[0, -0.55, 0]}>
        {/* Floor Slab (sits cleanly above architectural plinth — zero z-fighting) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
          <planeGeometry args={[4.8, 3.8]} />
          <meshStandardMaterial ref={floorMatRef} color="#FFFFFF" roughness={0.68} metalness={0.04} />
        </mesh>

        {/* Architectural Plinth Base (top at y = -0.005, cleanly below floor) */}
        <mesh position={[0, -0.065, 0]} receiveShadow>
          <boxGeometry args={[4.96, 0.12, 3.96]} />
          <meshStandardMaterial color="#D8D0C3" roughness={0.88} />
        </mesh>

        {/* North Accent Wall */}
        <mesh position={[0, 1.25, -1.96]} castShadow receiveShadow>
          <boxGeometry args={[4.96, 2.5, 0.14]} />
          <meshStandardMaterial color={preset.accentWallColor} roughness={0.86} />
        </mesh>

        {/* West Wall with Framed Daylight Window */}
        <mesh position={[-2.46, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.14, 2.5, 3.96]} />
          <meshStandardMaterial color={preset.wallColor} roughness={0.88} />
        </mesh>
        <mesh position={[-2.38, 1.45, -0.15]}>
          <boxGeometry args={[0.04, 1.32, 1.65]} />
          <meshStandardMaterial color="#DCEAF0" roughness={0.14} metalness={0.1} transparent opacity={0.68} />
        </mesh>
        <mesh position={[-2.37, 1.45, -0.15]}>
          <boxGeometry args={[0.05, 1.36, 0.04]} />
          <meshStandardMaterial color="#3A423C" roughness={0.5} />
        </mesh>

        {/* Baseboard Trim */}
        <mesh position={[0, 0.05, -1.88]}>
          <boxGeometry args={[4.8, 0.1, 0.025]} />
          <meshStandardMaterial color="#EFEAE0" roughness={0.7} />
        </mesh>
        <mesh position={[-2.38, 0.05, 0]}>
          <boxGeometry args={[0.025, 0.1, 3.8]} />
          <meshStandardMaterial color="#EFEAE0" roughness={0.7} />
        </mesh>

        {/* Area Rug */}
        <group position={[0.1, 0.004, 0.15]}>
          <FurnitureModel3D
            modelKey="area_rug"
            widthCm={290}
            depthCm={210}
            heightCm={2}
            materials={rugMaterials}
          />
        </group>

        {/* Hero 3-Seat Sofa */}
        <group
          position={[0.05, 0, -1.05]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPiece('sofa');
          }}
        >
          <FurnitureModel3D
            modelKey="sofa_3seat"
            widthCm={225}
            depthCm={92}
            heightCm={84}
            materials={sofaMaterials}
          />
          {selectedPiece === 'sofa' && (
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.22, 1.27, 48]} />
              <meshBasicMaterial color="#CC6B3D" side={THREE.DoubleSide} />
            </mesh>
          )}
        </group>

        {/* Coffee Table (correct modelKey: 'coffee_table') */}
        <group
          position={[0.05, 0, 0.25]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPiece('table');
          }}
        >
          <FurnitureModel3D
            modelKey="coffee_table"
            widthCm={120}
            depthCm={64}
            heightCm={40}
            materials={tableMaterials}
          />
        </group>

        {/* Lounge Armchair */}
        <group
          position={[-1.45, 0, 0.35]}
          rotation={[0, 0.65, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPiece('chair');
          }}
        >
          <FurnitureModel3D
            modelKey="armchair_lounge"
            widthCm={82}
            depthCm={84}
            heightCm={78}
            materials={chairMaterials}
          />
        </group>

        {/* Floor Lamp */}
        <group position={[-1.72, 0, -1.25]}>
          <FurnitureModel3D
            modelKey="floor_lamp"
            widthCm={42}
            depthCm={42}
            heightCm={162}
            materials={lampMaterials}
          />
        </group>

        {/* Olive Tree Planter */}
        <group position={[1.75, 0, -1.2]}>
          <FurnitureModel3D
            modelKey="potted_plant"
            widthCm={48}
            depthCm={48}
            heightCm={145}
            materials={plantMaterials}
          />
        </group>

        {/* Native soft floor shadow catcher (zero extra FBO overhead, zero grey quad artifact) */}
      </group>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={0.45}
        minPolarAngle={0.38}
        maxPolarAngle={Math.PI / 2.25}
        minDistance={3.4}
        maxDistance={8.5}
      />
    </>
  );
}

export function HeroInteractive3DRoom() {
  const [presetId, setPresetId] = useState(STYLE_PRESETS[0].id);
  const preset = STYLE_PRESETS.find((p) => p.id === presetId) ?? STYLE_PRESETS[0];
  const [sofaHex, setSofaHex] = useState(preset.sofaHex);
  const [pillowHex, setPillowHex] = useState(preset.pillowHex);
  const [selectedPiece, setSelectedPiece] = useState('sofa');
  const [cameraView, setCameraView] = useState<HeroCameraView>('corner');
  const [autoRotate, setAutoRotate] = useState(false);

  // Enable gentle slow orbit only when user hasn't requested reduced motion
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setAutoRotate(!reduced);
    }
  }, []);

  const handlePresetChange = (next: StylePreset) => {
    setPresetId(next.id);
    setSofaHex(next.sofaHex);
    setPillowHex(next.pillowHex);
  };

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-floating)] overflow-hidden">
      {/* Top Bar: Room Style Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-deep-sage)]" />
          <span className="text-xs font-semibold text-[var(--ink-primary)]">
            Interactive 3D Room
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-muted)]/75 p-1">
          {STYLE_PRESETS.map((st) => {
            const active = st.id === preset.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handlePresetChange(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stable, Viewport-Aware WebGL Canvas */}
      <div className="relative h-[340px] sm:h-[395px] w-full">
        <SafeWebGLCanvas
          camera={{ position: [4.3, 3.05, 4.4], fov: 36 }}
          backgroundColor="#EBE5D9"
          frameloop={autoRotate ? 'always' : 'demand'}
          fallbackTitle="3D room preview paused"
        >
          <ShowcaseRoomScene
            preset={preset}
            sofaHex={sofaHex}
            pillowHex={pillowHex}
            selectedPiece={selectedPiece}
            onSelectPiece={setSelectedPiece}
            autoRotate={autoRotate}
            cameraView={cameraView}
          />
        </SafeWebGLCanvas>

        {/* Camera Angle Pills + Orbit Toggle */}
        <div className="absolute top-3 left-3 flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/92 backdrop-blur p-1">
          {(
            [
              ['corner', 'Corner'],
              ['lounge', 'Close-Up'],
              ['plan', 'Top'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setCameraView(id);
              }}
              className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors ${
                cameraView === id
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/92 backdrop-blur px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
        >
          <RotateCw className={`h-3 w-3 ${autoRotate ? 'text-[var(--brand-deep-sage)]' : ''}`} />
          {autoRotate ? 'Orbiting' : 'Paused'}
        </button>

        <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 rounded-lg bg-[#2D362F]/82 px-2.5 py-1 text-[11px] text-[#FAF8F2]">
          Drag to orbit · Switch room palettes or sofa fabrics below
        </div>
      </div>

      {/* Live Sofa Colour Customizer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-deep-sage)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-orange)]" />
            Sofa Upholstery:
          </span>
          <div className="flex items-center gap-1.5">
            {SOFA_SWATCHES.map((sw) => (
              <button
                key={sw.label}
                type="button"
                title={sw.label}
                aria-label={`Change sofa upholstery to ${sw.label}`}
                onClick={() => {
                  setSelectedPiece('sofa');
                  setSofaHex(sw.hex);
                }}
                className={`h-5.5 w-5.5 rounded-full border-2 transition-transform ${
                  sofaHex.toUpperCase() === sw.hex.toUpperCase()
                    ? 'scale-115 border-[var(--brand-deep-sage)] ring-2 ring-[var(--brand-sage-soft)]'
                    : 'border-black/15 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>

        <span className="font-mono-measure text-[11px] text-[var(--ink-muted)]">
          4.8 m × 3.8 m
        </span>
      </div>
    </div>
  );
}
