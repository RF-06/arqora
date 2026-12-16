'use client';

import React, { useState } from 'react';
import { OrbitControls } from '@react-three/drei';
import { Box, LayoutGrid, Plus, RotateCw } from 'lucide-react';
import { cloneMaterials } from '@/data/furnitureCatalog';
import { FurnitureModel3D } from '@/engine/three/FurnitureModel3D';
import { SafeWebGLCanvas, StudioLighting } from '@/components/three/StudioSceneUtils';
import { ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { formatDimension } from '@/engine/geometry/units';
import { Button, Modal } from '@/components/ui/Primitives';
import { ComponentMaterialCustomizer } from '@/components/furniture/ComponentMaterialCustomizer';
import type {
  FurnitureCatalogEntry,
  FurnitureMaterialMap,
  MeasurementUnit,
} from '@/types/spatial';

interface FurniturePreviewModalProps {
  item: FurnitureCatalogEntry | null;
  open: boolean;
  onClose: () => void;
  unit?: MeasurementUnit;
  onPlaceInRoom?: (item: FurnitureCatalogEntry, customizedMaterials: FurnitureMaterialMap) => void;
}

/**
 * Dedicated interactive 2D / 3D Furniture Preview Inspector (Part 6.4).
 * Real WebGL 3D orbit viewer + 2D orthographic architectural footprint view + live material customizer.
 */
export function FurniturePreviewModal({
  item,
  open,
  onClose,
  unit = 'cm',
  onPlaceInRoom,
}: FurniturePreviewModalProps) {
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [autoRotate, setAutoRotate] = useState(true);
  const [materials, setMaterials] = useState<FurnitureMaterialMap>(() =>
    item ? cloneMaterials(item.defaultMaterials) : {}
  );

  // Sync materials when inspected item changes
  React.useEffect(() => {
    if (item) {
      setMaterials(cloneMaterials(item.defaultMaterials));
    }
  }, [item]);

  if (!item) return null;

  const maxDimM = Math.max(item.defaultWidthCm, item.defaultDepthCm, item.defaultHeightCm) / 100;
  const camDist = Math.max(1.8, maxDimM * 1.65);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item.name}
      description={`${item.categoryName}${item.style ? ` · ${item.style}` : ''}`}
      maxWidth="max-w-4xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive 3D / 2D Viewport */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="relative h-[290px] sm:h-[390px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[#EFEAE0] overflow-hidden touch-none">
            {/* Obvious 2D / 3D Toggle */}
            <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 flex items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setMode('3d')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors ${
                  mode === '3d'
                    ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">3D Interactive</span>
                <span className="sm:hidden">3D</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('2d')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors ${
                  mode === '2d'
                    ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">2D Plan &amp; Elevation</span>
                <span className="sm:hidden">2D</span>
              </button>
            </div>

            {mode === '3d' && (
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/92 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
              >
                <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'text-[var(--brand-deep-sage)]' : ''}`} />
                {autoRotate ? 'Orbiting' : 'Paused'}
              </button>
            )}

            {mode === '3d' ? (
              <SafeWebGLCanvas
                camera={{ position: [camDist * 0.85, camDist * 0.65, camDist], fov: 38 }}
                backgroundColor="#EFEAE0"
                frameloop={autoRotate ? 'always' : 'demand'}
              >
                <StudioLighting shadowMapSize={512} shadowExtent={Math.max(2.5, maxDimM * 1.5)} keyPosition={[4, 6, 4]} />
                <group position={[0, -item.defaultHeightCm / 200, 0]}>
                  <FurnitureModel3D
                    modelKey={item.modelKey}
                    widthCm={item.defaultWidthCm}
                    depthCm={item.defaultDepthCm}
                    heightCm={item.defaultHeightCm}
                    materials={materials}
                  />
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
                    <planeGeometry args={[14, 14]} />
                    <shadowMaterial transparent opacity={0.18} />
                  </mesh>
                </group>
                <OrbitControls
                  makeDefault
                  enablePan={false}
                  autoRotate={autoRotate}
                  autoRotateSpeed={1.1}
                  minDistance={0.9}
                  maxDistance={camDist * 2.4}
                />
              </SafeWebGLCanvas>
            ) : (
              /* Genuine 2D Orthographic Top Footprint + Front Elevation Blueprint */
              <div className="h-full w-full bg-architectural-grid p-4 sm:p-6 pt-14 sm:pt-16 grid grid-cols-2 gap-3 sm:gap-4 items-center">
                <div className="flex flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)] mb-1.5 sm:mb-2">
                    Top Plan
                  </span>
                  <svg viewBox="-150 -150 300 300" className="w-28 h-28 sm:w-44 sm:h-44">
                    <rect
                      x={(-item.defaultWidthCm / Math.max(item.defaultWidthCm, item.defaultDepthCm)) * 90}
                      y={(-item.defaultDepthCm / Math.max(item.defaultWidthCm, item.defaultDepthCm)) * 90}
                      width={(item.defaultWidthCm / Math.max(item.defaultWidthCm, item.defaultDepthCm)) * 180}
                      height={(item.defaultDepthCm / Math.max(item.defaultWidthCm, item.defaultDepthCm)) * 180}
                      rx={8}
                      fill={
                        materials.seat_cushions?.hex ||
                        materials.upholstery?.hex ||
                        materials.desktop?.hex ||
                        materials.doors?.hex ||
                        materials.body?.hex ||
                        materials.seat?.hex ||
                        materials.surface?.hex ||
                        materials.wood?.hex ||
                        materials.fabric?.hex ||
                        '#C8BFA8'
                      }
                      stroke="#333B35"
                      strokeWidth={3}
                    />
                    <text x={0} y={125} textAnchor="middle" fontSize={14} fontFamily="monospace" fill="#333B35">
                      W {formatDimension(item.defaultWidthCm, unit)} × D {formatDimension(item.defaultDepthCm, unit)}
                    </text>
                  </svg>
                </div>

                <div className="flex flex-col items-center justify-center border-l border-[var(--border-subtle)] pl-3 sm:pl-4">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)] mb-1.5 sm:mb-2">
                    Elevation
                  </span>
                  <svg viewBox="-150 -150 300 300" className="w-28 h-28 sm:w-44 sm:h-44">
                    <line x1={-120} y1={85} x2={120} y2={85} stroke="#687D68" strokeWidth={2} />
                    <rect
                      x={(-item.defaultWidthCm / Math.max(item.defaultWidthCm, item.defaultHeightCm)) * 85}
                      y={85 - (item.defaultHeightCm / Math.max(item.defaultWidthCm, item.defaultHeightCm)) * 165}
                      width={(item.defaultWidthCm / Math.max(item.defaultWidthCm, item.defaultHeightCm)) * 170}
                      height={(item.defaultHeightCm / Math.max(item.defaultWidthCm, item.defaultHeightCm)) * 165}
                      rx={5}
                      fill={
                        materials.doors?.hex ||
                        materials.body?.hex ||
                        materials.wood?.hex ||
                        materials.seat_cushions?.hex ||
                        materials.upholstery?.hex ||
                        materials.surface?.hex ||
                        '#A3B39A'
                      }
                      stroke="#333B35"
                      strokeWidth={3}
                    />
                    <text x={0} y={125} textAnchor="middle" fontSize={14} fontFamily="monospace" fill="#333B35">
                      H {formatDimension(item.defaultHeightCm, unit)}
                    </text>
                  </svg>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#333B35]/85 px-2.5 py-1 text-[11px] font-mono-measure text-[#FAF8F2]">
              {mode === '3d' ? 'Drag to orbit · Scroll to zoom' : 'Orthographic scaled projection'}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-baseline gap-1.5">
              <ArqoraWordmark inline />
              <span>Studio Collection</span>
            </span>
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              {item.resizable ? 'Resizable in editor' : 'Fixed dimensions'}
            </span>
          </div>
        </div>

        {/* Specifications & Material Customizer */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{item.description}</p>

            {/* Dimensions Spec Table */}
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-center">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Width</p>
                <p className="font-mono-measure text-sm font-semibold text-[var(--ink-primary)]">
                  {formatDimension(item.defaultWidthCm, unit)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Depth</p>
                <p className="font-mono-measure text-sm font-semibold text-[var(--ink-primary)]">
                  {formatDimension(item.defaultDepthCm, unit)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Height</p>
                <p className="font-mono-measure text-sm font-semibold text-[var(--ink-primary)]">
                  {formatDimension(item.defaultHeightCm, unit)}
                </p>
              </div>
            </div>

            {item.frontClearanceCm > 0 && (
              <p className="text-xs text-[var(--ink-muted)] rounded-xl bg-[var(--bg-muted)]/60 px-3 py-2">
                Suggested front access clearance: <strong>{item.frontClearanceCm} cm</strong> ({item.clearanceNote}).
              </p>
            )}

            {/* Component-Level Material, Colour, Finish & Grain Controls */}
            <ComponentMaterialCustomizer
              schema={item.customizationSchema}
              materials={materials}
              defaultMaterials={item.defaultMaterials}
              onChange={(slot, val) =>
                setMaterials((prev) => ({
                  ...prev,
                  [slot]: val,
                }))
              }
              compact
            />
          </div>

          <div className="flex gap-2 pt-3 border-t border-[var(--border-subtle)]">
            {onPlaceInRoom && (
              <Button
                variant="accent"
                className="flex-1"
                onClick={() => {
                  onPlaceInRoom(item, materials);
                  onClose();
                }}
              >
                <Plus className="h-4 w-4" /> Place in Room with Finishes
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
