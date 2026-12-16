'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import {
  buildFurnitureGroup,
  disposeFurnitureGroup,
  type MirrorRoomEnv,
} from '@/engine/three/buildFurnitureGroup';
import type { CustomPartSpec, FurnitureMaterialMap } from '@/types/spatial';

interface FurnitureModel3DProps {
  modelKey: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  materials: FurnitureMaterialMap;
  customParts?: CustomPartSpec[];
  roomEnv?: MirrorRoomEnv;
  selected?: boolean;
  validationSeverity?: 'error' | 'warning' | null;
}

/**
 * React 19 StrictMode-safe React Three Fiber wrapper around `buildFurnitureGroup`.
 *
 * IMPORTANT: Geometries and materials are created inside `useEffect` and attached
 * to a stable container `<group>` ref rather than created in `useMemo` and disposed
 * in `useEffect`. In React StrictMode (`next dev`), the `useMemo` + `useEffect`
 * cleanup pattern disposes GPU resources on the simulated unmount while keeping the
 * memoized reference alive on remount, causing pitch-black materials and flickering.
 * Also calls `invalidate()` so on-demand (`frameloop="demand"`) canvases immediately
 * repaint when a material swatch or dimension changes.
 */
export function FurnitureModel3D({
  modelKey,
  widthCm,
  depthCm,
  heightCm,
  materials,
  customParts,
  roomEnv,
  selected = false,
  validationSeverity = null,
}: FurnitureModel3DProps) {
  const hostRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);

  const materialSignature = JSON.stringify(materials);
  const customSignature = customParts ? JSON.stringify(customParts) : '';
  const roomEnvSignature = roomEnv ? JSON.stringify(roomEnv) : '';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const built = buildFurnitureGroup(
      modelKey,
      widthCm,
      depthCm,
      heightCm,
      materials,
      customParts,
      roomEnv
    );
    host.add(built);
    invalidate();

    return () => {
      host.remove(built);
      disposeFurnitureGroup(built);
      invalidate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey, widthCm, depthCm, heightCm, materialSignature, customSignature, roomEnvSignature, invalidate]);

  const w = Math.max(0.1, widthCm / 100);
  const d = Math.max(0.04, depthCm / 100);

  const outlineColor =
    validationSeverity === 'error'
      ? '#B44334'
      : validationSeverity === 'warning'
        ? '#B86A28'
        : selected
          ? '#CC6B3D'
          : null;

  return (
    <group>
      <group ref={hostRef} />

      {outlineColor && (
        <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[
              Math.hypot(w, d) / 2 + 0.02,
              Math.hypot(w, d) / 2 + 0.065,
              48,
            ]}
          />
          <meshBasicMaterial
            color={outlineColor}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}
