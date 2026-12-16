'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { StudioLighting } from '@/components/three/StudioSceneUtils';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AlertTriangle, Camera, Magnet, RotateCcw } from 'lucide-react';
import { getRoomPolygon } from '@/engine/geometry/obb';
import {
  normalizeAngleDeg,
  plan2DToWorld3D,
  planRotationToThreeY,
  snapValue,
  world3DToPlan2D,
} from '@/engine/geometry/units';
import { FurnitureModel3D } from '@/engine/three/FurnitureModel3D';
import { getProceduralTexture } from '@/engine/three/textures';
import { useEditorStore } from '@/store/useEditorStore';
import type {
  FloorMaterialId,
  MaterialTextureType,
  PlacedFurnitureItem,
  RoomConfig,
  WallSide,
} from '@/types/spatial';

type CameraPreset = 'perspective' | 'top' | 'front' | 'side' | 'corner';

function floorIdToTexture(id: FloorMaterialId): MaterialTextureType {
  switch (id) {
    case 'smoked_walnut':
      return 'walnut';
    case 'bleached_ash':
      return 'ash';
    case 'honed_travertine':
    case 'warm_terrazzo':
      return 'travertine';
    case 'polished_concrete':
      return 'matte';
    default:
      return 'oak';
  }
}

function classifyWallSide(outX: number, outZ: number): WallSide {
  if (Math.abs(outZ) >= Math.abs(outX)) {
    return outZ < 0 ? 'NORTH' : 'SOUTH';
  }
  return outX < 0 ? 'WEST' : 'EAST';
}

/**
 * Renders the extruded room floor polygon, camera-aware cutaway perimeter walls
 * (supporting per-wall accent colours), baseboards, doors, and glazed windows.
 */
function ArchitecturalRoom3D({
  room,
  cutawayEnabled,
}: {
  room: RoomConfig;
  cutawayEnabled: boolean;
}) {
  const poly = useMemo(() => getRoomPolygon(room), [room]);
  const wM = room.widthCm / 100;
  const dM = room.depthCm / 100;
  const hM = room.ceilingHeightCm / 100;
  const wallThickM = Math.max(0.08, room.wallThicknessCm / 100);
  const wallGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const openingGroupRefs = useRef<(THREE.Group | null)[]>([]);

  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => {
    const mat = floorMatRef.current;
    if (!mat) return;
    const tex = getProceduralTexture(
      floorIdToTexture(room.floorMaterial),
      room.floorColor || '#C8A984',
      Math.max(2, Math.round(wM)),
      Math.max(2, Math.round(dM))
    );
    mat.map = tex;
    mat.color.set(tex ? '#FFFFFF' : room.floorColor || '#C8A984');
    mat.needsUpdate = true;

    return () => {
      if (mat) mat.map = null;
      tex?.dispose();
    };
  }, [room.floorMaterial, room.floorColor, wM, dM]);

  const floorMeshRef = useRef<THREE.Mesh>(null);

  // StrictMode-safe floor geometry lifecycle
  useEffect(() => {
    const mesh = floorMeshRef.current;
    if (!mesh) return;
    const shape = new THREE.Shape();
    poly.forEach((p, idx) => {
      const x = (p.x - room.widthCm / 2) / 100;
      const y = -(p.y - room.depthCm / 2) / 100;
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, -0.06, 0);
    mesh.geometry = geom;

    return () => {
      geom.dispose();
    };
  }, [poly, room.widthCm, room.depthCm]);

  const wallSegments = useMemo(() => {
    return poly.map((p1, i) => {
      const p2 = poly[(i + 1) % poly.length];
      const x1 = (p1.x - room.widthCm / 2) / 100;
      const z1 = (p1.y - room.depthCm / 2) / 100;
      const x2 = (p2.x - room.widthCm / 2) / 100;
      const z2 = (p2.y - room.depthCm / 2) / 100;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);

      const outX = length > 0 ? dz / length : 0;
      const outZ = length > 0 ? -dx / length : 0;
      const side = classifyWallSide(outX, outZ);

      return {
        key: `wall_${i}`,
        side,
        cx: (x1 + x2) / 2 + outX * (wallThickM / 2),
        cz: (z1 + z2) / 2 + outZ * (wallThickM / 2),
        outX,
        outZ,
        length: length + wallThickM,
        angle: -angle,
      };
    });
  }, [poly, room.widthCm, room.depthCm, wallThickM]);

  useFrame(({ camera }) => {
    const camX = camera.position.x;
    const camZ = camera.position.z;

    wallSegments.forEach((seg, idx) => {
      const grp = wallGroupRefs.current[idx];
      if (!grp) return;
      if (!cutawayEnabled) {
        grp.scale.y = 1;
        return;
      }
      const dot = (camX - seg.cx) * seg.outX + (camZ - seg.cz) * seg.outZ;
      const targetScale = dot > 0.25 ? 0.08 : 1;
      grp.scale.y = THREE.MathUtils.lerp(grp.scale.y, targetScale, 0.22);
    });

    room.openings.forEach((op, idx) => {
      const grp = openingGroupRefs.current[idx];
      if (!grp) return;
      if (!cutawayEnabled) {
        grp.visible = true;
        return;
      }
      const outVec =
        op.wall === 'NORTH'
          ? [0, -1]
          : op.wall === 'SOUTH'
            ? [0, 1]
            : op.wall === 'WEST'
              ? [-1, 0]
              : [1, 0];
      const dot = camX * outVec[0] + camZ * outVec[1];
      grp.visible = dot <= 0.35;
    });
  });

  return (
    <group>
      <mesh ref={floorMeshRef} receiveShadow>
        <meshStandardMaterial
          ref={floorMatRef}
          color={room.floorColor || '#C8A984'}
          roughness={0.68}
          metalness={0.02}
        />
      </mesh>

      {wallSegments.map((seg, idx) => {
        const wallHex = room.accentWalls?.[seg.side] || room.wallColor || '#F5F0E6';
        return (
          <group
            key={seg.key}
            ref={(el) => {
              wallGroupRefs.current[idx] = el;
            }}
            position={[seg.cx, 0, seg.cz]}
            rotation={[0, seg.angle, 0]}
          >
            <mesh position={[0, hM / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[seg.length, hM, wallThickM]} />
              <meshStandardMaterial color={wallHex} roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.055, 0]} receiveShadow>
              <boxGeometry args={[seg.length, 0.11, wallThickM + 0.014]} />
              <meshStandardMaterial color={room.trimColor || '#EAE2D4'} roughness={0.75} />
            </mesh>
          </group>
        );
      })}

      {room.openings.map((op, idx) => {
        const ow = op.widthCm / 100;
        const oh = op.heightCm / 100;
        const sill = op.sillHeightCm / 100;
        const offsetM = (op.offsetCm + op.widthCm / 2) / 100;

        let pos: [number, number, number] = [0, 0, 0];
        let rotY = 0;

        if (op.wall === 'NORTH') {
          pos = [offsetM - wM / 2, sill + oh / 2, -dM / 2 - wallThickM / 2];
          rotY = 0;
        } else if (op.wall === 'SOUTH') {
          pos = [offsetM - wM / 2, sill + oh / 2, dM / 2 + wallThickM / 2];
          rotY = Math.PI;
        } else if (op.wall === 'WEST') {
          pos = [-wM / 2 - wallThickM / 2, sill + oh / 2, offsetM - dM / 2];
          rotY = Math.PI / 2;
        } else {
          pos = [wM / 2 + wallThickM / 2, sill + oh / 2, offsetM - dM / 2];
          rotY = -Math.PI / 2;
        }

        if (op.kind === 'WINDOW') {
          return (
            <group
              key={op.id}
              ref={(el) => {
                openingGroupRefs.current[idx] = el;
              }}
              position={pos}
              rotation={[0, rotY, 0]}
            >
              <mesh castShadow>
                <boxGeometry args={[ow + 0.08, oh + 0.08, wallThickM + 0.04]} />
                <meshStandardMaterial color="#3A403C" roughness={0.5} metalness={0.25} />
              </mesh>
              <mesh>
                <boxGeometry args={[ow - 0.04, oh - 0.04, wallThickM + 0.05]} />
                <meshPhysicalMaterial
                  color="#CFE5F0"
                  roughness={0.08}
                  metalness={0.05}
                  transmission={0.35}
                  transparent
                  opacity={0.78}
                />
              </mesh>
              <mesh>
                <boxGeometry args={[0.04, oh, wallThickM + 0.06]} />
                <meshStandardMaterial color="#3A403C" roughness={0.5} />
              </mesh>
            </group>
          );
        }

        return (
          <group
            key={op.id}
            ref={(el) => {
              openingGroupRefs.current[idx] = el;
            }}
            position={pos}
            rotation={[0, rotY, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[ow + 0.08, oh + 0.04, wallThickM + 0.04]} />
              <meshStandardMaterial color="#DED5C5" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.005]} castShadow receiveShadow>
              <boxGeometry args={[ow - 0.02, oh - 0.02, wallThickM + 0.05]} />
              <meshStandardMaterial color="#C8B69B" roughness={0.62} />
            </mesh>
            <mesh position={[ow * 0.36, -0.05, wallThickM / 2 + 0.05]}>
              <sphereGeometry args={[0.028, 12, 12]} />
              <meshStandardMaterial color="#C2A05B" roughness={0.28} metalness={0.88} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Re-engineered 60fps imperative 3D furniture manipulator:
 * - Synchronously locks OrbitControls on pointerdown (zero camera fight)
 * - Uses window-level pointermove/pointerup + camera NDC raycast onto floor plane
 *   (never drops drag when cursor outruns mesh or passes near walls/other furniture)
 * - Mutates Three.js group transform imperatively during active drag/rotation (zero React re-renders)
 * - Commits final transform to Zustand + undo history cleanly on pointerup
 */
function InteractiveFurniture3D({
  item,
  room,
  selected,
  severity,
  readOnly,
  controlsRef,
  onSelect,
  onLiveReadout,
}: {
  item: PlacedFurnitureItem;
  room: RoomConfig;
  selected: boolean;
  severity: 'error' | 'warning' | null;
  readOnly: boolean;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  onSelect: () => void;
  onLiveReadout: (text: string | null) => void;
}) {
  const { camera, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const ndcRef = useRef(new THREE.Vector2());
  const hitPointRef = useRef(new THREE.Vector3());

  const pos = plan2DToWorld3D(item.xCm, item.yCm, item.elevationCm, room);
  const rotY = planRotationToThreeY(item.rotationDeg);

  // Sync imperative Three.js group when store props update outside an active drag
  const activeGestureRef = useRef<'none' | 'move' | 'rotate'>('none');
  const activeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (activeGestureRef.current !== 'none' || !groupRef.current) return;
    groupRef.current.position.set(pos[0], pos[1], pos[2]);
    groupRef.current.rotation.set(0, rotY, 0);
  }, [pos[0], pos[1], pos[2], rotY]);

  const lockOrbitForPointer = useCallback(
    (pointerId: number, pointerType: string) => {
      // Flush OrbitControls' internal pointer list BEFORE disabling it so touch never gets stuck
      try {
        gl.domElement.dispatchEvent(
          new PointerEvent('pointercancel', {
            pointerId,
            pointerType,
            bubbles: false,
          })
        );
      } catch {
        // Fallback if PointerEvent constructor is restricted
      }
      if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      try {
        gl.domElement.setPointerCapture(pointerId);
      } catch {
        // Ignore if capture is unavailable
      }
      try {
        window.getSelection?.()?.removeAllRanges?.();
      } catch {
        // Ignore
      }
    },
    [gl, controlsRef]
  );

  const unlockOrbitForPointer = useCallback(
    (pointerId: number) => {
      try {
        if (gl.domElement.hasPointerCapture(pointerId)) {
          gl.domElement.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore
      }
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
        controlsRef.current.update();
      }
    },
    [gl, controlsRef]
  );

  const projectClientToPlane = useCallback(
    (clientX: number, clientY: number, planeY: number): THREE.Vector3 | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndcRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycasterRef.current.setFromCamera(ndcRef.current, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      const hit = raycasterRef.current.ray.intersectPlane(plane, hitPointRef.current);
      return hit ? hit.clone() : null;
    },
    [camera, gl]
  );

  const startMoveDrag = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    // Only respond to primary pointer (ignore right-click and secondary pinch fingers)
    if (e.button !== 0 || (e.nativeEvent.isPrimary === false)) return;
    if (activeGestureRef.current !== 'none') return;

    e.nativeEvent.stopImmediatePropagation?.();
    e.nativeEvent.preventDefault?.();

    onSelect();
    if (readOnly || item.locked) return;

    const activePointerId = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const elevationM = item.elevationCm / 100;
    const startHit = projectClientToPlane(startClientX, startClientY, elevationM);
    if (!startHit || !groupRef.current) return;

    lockOrbitForPointer(activePointerId, e.pointerType || 'touch');
    activeGestureRef.current = 'move';
    gl.domElement.style.cursor = 'grabbing';

    const offsetX = groupRef.current.position.x - startHit.x;
    const offsetZ = groupRef.current.position.z - startHit.z;
    let latestXCm = item.xCm;
    let latestYCm = item.yCm;
    let hasMoved = false;
    let historyPushed = false;

    const halfW = item.widthCm / 2;
    const halfD = item.depthCm / 2;

    const onWindowMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      ev.preventDefault();

      if (!hasMoved && isTouch && Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) < 6) {
        return;
      }

      const hit = projectClientToPlane(ev.clientX, ev.clientY, elevationM);
      if (!hit || !groupRef.current) return;

      if (!historyPushed) {
        useEditorStore.getState().pushHistory();
        historyPushed = true;
      }

      const rawPlan = world3DToPlan2D(hit.x + offsetX, hit.z + offsetZ, room);
      const prefs = useEditorStore.getState().editorPrefs;
      const useSnap = prefs.snapToGrid && !ev.altKey;

      let nextX = snapValue(rawPlan.xCm, prefs.gridStepCm, useSnap);
      let nextY = snapValue(rawPlan.yCm, prefs.gridStepCm, useSnap);

      // Gentle optional wall-flush alignment magnet when snapping is enabled (never traps movement)
      if (useSnap && Math.abs(item.rotationDeg % 90) < 1) {
        const effHW = item.rotationDeg % 180 === 0 ? halfW : halfD;
        const effHD = item.rotationDeg % 180 === 0 ? halfD : halfW;
        const wallMagnet = 7;
        if (Math.abs(nextX - effHW) < wallMagnet) nextX = effHW;
        if (Math.abs(nextX - (room.widthCm - effHW)) < wallMagnet) nextX = room.widthCm - effHW;
        if (Math.abs(nextY - effHD) < wallMagnet) nextY = effHD;
        if (Math.abs(nextY - (room.depthCm - effHD)) < wallMagnet) nextY = room.depthCm - effHD;
      }

      // Soft generous clamp so objects can never shoot off to infinity at grazing horizon angles
      nextX = Math.max(-120, Math.min(room.widthCm + 120, nextX));
      nextY = Math.max(-120, Math.min(room.depthCm + 120, nextY));

      latestXCm = nextX;
      latestYCm = nextY;
      hasMoved = true;

      const [wx, wy, wz] = plan2DToWorld3D(nextX, nextY, item.elevationCm, room);
      groupRef.current.position.set(wx, wy, wz);
      onLiveReadout(`X ${Math.round(nextX)} cm · Y ${Math.round(nextY)} cm${useSnap ? ' (Snap)' : ' (Free)'}`);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      window.removeEventListener('blur', onBlur);
      activeGestureRef.current = 'none';
      activeCleanupRef.current = null;
      gl.domElement.style.cursor = 'auto';
      unlockOrbitForPointer(activePointerId);
      onLiveReadout(null);
    };

    const commitAndCleanup = () => {
      cleanup();
      if (hasMoved) {
        useEditorStore.getState().updateItem(item.id, { xCm: latestXCm, yCm: latestYCm }, false);
      }
    };

    const onWindowEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      commitAndCleanup();
    };

    const onBlur = () => {
      commitAndCleanup();
    };

    activeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onWindowMove, { passive: false });
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
    window.addEventListener('blur', onBlur);
  };

  const startRotateDrag = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (readOnly || item.locked || e.button !== 0 || e.nativeEvent.isPrimary === false || !groupRef.current) return;
    if (activeGestureRef.current !== 'none') return;

    e.nativeEvent.stopImmediatePropagation?.();
    e.nativeEvent.preventDefault?.();

    const activePointerId = e.pointerId;
    lockOrbitForPointer(activePointerId, e.pointerType || 'touch');
    activeGestureRef.current = 'rotate';
    gl.domElement.style.cursor = 'grabbing';

    const store = useEditorStore.getState();
    store.pushHistory();

    const centerX = groupRef.current.position.x;
    const centerZ = groupRef.current.position.z;
    const elevationM = item.elevationCm / 100;
    let latestDeg = item.rotationDeg;

    const onWindowMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      ev.preventDefault();

      const hit = projectClientToPlane(ev.clientX, ev.clientY, elevationM);
      if (!hit || !groupRef.current) return;

      const dx = hit.x - centerX;
      const dz = hit.z - centerZ;
      // Forward (+Z) corresponds to rotationDeg = 0; clockwise in plan view = atan2(-dx, dz)
      let deg = normalizeAngleDeg((Math.atan2(-dx, dz) * 180) / Math.PI);
      const prefs = useEditorStore.getState().editorPrefs;
      if (prefs.snapToGrid && !ev.altKey) {
        deg = normalizeAngleDeg(Math.round(deg / 15) * 15);
      } else {
        deg = Math.round(deg);
      }
      latestDeg = deg;
      groupRef.current.rotation.set(0, planRotationToThreeY(deg), 0);
      onLiveReadout(`Rotate ${Math.round(deg)}°`);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      window.removeEventListener('blur', onBlur);
      activeGestureRef.current = 'none';
      activeCleanupRef.current = null;
      gl.domElement.style.cursor = 'auto';
      unlockOrbitForPointer(activePointerId);
      onLiveReadout(null);
    };

    const commitAndCleanup = () => {
      cleanup();
      useEditorStore.getState().updateItem(item.id, { rotationDeg: latestDeg }, false);
    };

    const onWindowEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      commitAndCleanup();
    };

    const onBlur = () => {
      commitAndCleanup();
    };

    activeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onWindowMove, { passive: false });
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
    window.addEventListener('blur', onBlur);
  };

  const gizmoRadius = Math.hypot(item.widthCm / 100, item.depthCm / 100) / 2 + 0.14;

  return (
    <group
      ref={groupRef}
      position={pos}
      rotation={[0, rotY, 0]}
      onPointerDown={startMoveDrag}
      onPointerOver={(e) => {
        if (!readOnly && !item.locked && activeGestureRef.current === 'none') {
          e.stopPropagation();
          gl.domElement.style.cursor = 'grab';
        }
      }}
      onPointerOut={() => {
        if (activeGestureRef.current === 'none') {
          gl.domElement.style.cursor = 'auto';
        }
      }}
    >
      <FurnitureModel3D
        modelKey={item.modelKey}
        widthCm={item.widthCm}
        depthCm={item.depthCm}
        heightCm={item.heightCm}
        materials={item.materials}
        customParts={item.customParts}
        roomEnv={{
          wallHex: room.wallColor,
          accentHex: Object.values(room.accentWalls ?? {})[0] || room.wallColor,
          floorHex: room.floorColor,
          ceilingHex: room.ceilingColor,
        }}
        selected={selected}
        validationSeverity={severity}
      />

      {/* Interactive 3D Rotation Handle Gizmo for Selected Object */}
      {selected && !readOnly && !item.locked && (
        <group position={[0, 0.025, 0]}>
          {/* Subtle direction stem pointing forward (+Z) */}
          <mesh position={[0, 0, gizmoRadius * 0.55]}>
            <boxGeometry args={[0.018, 0.008, gizmoRadius * 0.7]} />
            <meshBasicMaterial color="#CC6B3D" />
          </mesh>
          {/* Draggable Rotation Knob (with generous touch hit area for mobile & iPad) */}
          <group position={[0, 0.02, gizmoRadius]}>
            <mesh
              onPointerDown={startRotateDrag}
              onPointerOver={(e) => {
                e.stopPropagation();
                gl.domElement.style.cursor = 'ew-resize';
              }}
              onPointerOut={() => {
                if (activeGestureRef.current === 'none') {
                  gl.domElement.style.cursor = 'auto';
                }
              }}
            >
              <cylinderGeometry args={[0.14, 0.14, 0.08, 16]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.075, 0.075, 0.032, 24]} />
              <meshStandardMaterial color="#CC6B3D" roughness={0.35} metalness={0.15} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

/**
 * Camera preset controller exposing its OrbitControls ref for synchronous drag locking.
 */
function CameraRig({
  preset,
  presetTrigger,
  room,
  controlsRef,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  room: RoomConfig;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();

  useEffect(() => {
    const span = Math.max(room.widthCm, room.depthCm) / 100;
    const dist = Math.max(4.6, span * 1.15);

    if (preset === 'top') {
      camera.position.set(0, dist * 1.45, 0.35);
    } else if (preset === 'front') {
      camera.position.set(0, 1.85, dist * 1.1);
    } else if (preset === 'side') {
      camera.position.set(dist * 1.1, 1.85, 0);
    } else if (preset === 'corner') {
      camera.position.set(-dist * 0.85, dist * 0.72, dist * 0.85);
    } else {
      camera.position.set(dist * 0.75, dist * 0.68, dist * 0.92);
    }
    camera.lookAt(0, 0.45, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.45, 0);
      controlsRef.current.update();
    }
  }, [preset, presetTrigger, room.widthCm, room.depthCm, camera, controlsRef]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={1.5}
      maxDistance={22}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
    />
  );
}

export function Canvas3D({
  onCanvasReady,
  onSwitchTo2D,
}: {
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onSwitchTo2D?: () => void;
}) {
  const {
    room,
    placedFurniture,
    selectedItemId,
    validation,
    readOnly,
    editorPrefs,
    selectItem,
    updateItem,
    updatePrefs,
    deleteItem,
    duplicateItem,
    undo,
    redo,
  } = useEditorStore();

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('perspective');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [cutawayWalls, setCutawayWalls] = useState(true);
  const [liveReadout, setLiveReadout] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Full keyboard nudging, rotation, undo/redo, duplicate, delete directly in 3D view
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
      // Only handle keyboard shortcuts when 3D is active on its own (Canvas2D handles them in 2d/split)
      if (editorPrefs.viewMode !== '3d') return;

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
        updateItem(selectedItemId, { rotationDeg: selected.rotationDeg + (e.shiftKey ? 90 : 15) }, true);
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
    editorPrefs.viewMode,
    editorPrefs.snapToGrid,
    editorPrefs.gridStepCm,
    selectedItemId,
    placedFurniture,
    readOnly,
    undo,
    redo,
    duplicateItem,
    deleteItem,
    selectItem,
    updateItem,
  ]);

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

  const applyPreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    setPresetTrigger((n) => n + 1);
  }, []);

  if (contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--bg-canvas)] p-8 text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-[var(--state-warning)]" />
        <h3 className="text-lg font-medium text-[var(--ink-primary)]">WebGL 3D context paused</h3>
        <p className="max-w-md text-sm text-[var(--ink-secondary)]">
          Reload the 3D scene or continue designing seamlessly in 2D floor-plan mode.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="rounded-xl bg-[var(--brand-deep-sage)] px-4 py-2 text-xs font-medium text-[#FAF8F2]"
          >
            Reload 3D Viewport
          </button>
          {onSwitchTo2D && (
            <button
              type="button"
              onClick={onSwitchTo2D}
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)]"
            >
              Switch to 2D Plan
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full bg-[#ECE6DA] touch-none select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          stencil: false,
          powerPreference: 'default',
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        camera={{ position: [4.5, 3.8, 5.2], fov: 42 }}
        onPointerMissed={() => selectItem(null)}
        onCreated={({ gl }) => {
          gl.domElement.style.touchAction = 'none';
          gl.domElement.style.userSelect = 'none';
          const touchStyle = gl.domElement.style as CSSStyleDeclaration & {
            webkitUserSelect?: string;
            webkitTouchCallout?: string;
          };
          touchStyle.webkitUserSelect = 'none';
          touchStyle.webkitTouchCallout = 'none';
          onCanvasReady?.(gl.domElement);
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <color attach="background" args={['#EAE3D6']} />
        <StudioLighting shadowMapSize={1024} shadowExtent={7.5} keyPosition={[6, 9, 5]} />

        <ArchitecturalRoom3D room={room} cutawayEnabled={cutawayWalls} />

        {placedFurniture.map((item) => (
          <InteractiveFurniture3D
            key={item.id}
            item={item}
            room={room}
            selected={selectedItemId === item.id}
            severity={itemSeverity.get(item.id) ?? null}
            readOnly={readOnly}
            controlsRef={controlsRef}
            onSelect={() => selectItem(item.id)}
            onLiveReadout={setLiveReadout}
          />
        ))}

        <CameraRig
          preset={preset}
          presetTrigger={presetTrigger}
          room={room}
          controlsRef={controlsRef}
        />
      </Canvas>

      {/* Live Transient Drag / Rotate Readout Pill */}
      {liveReadout && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#252C26]/90 px-3.5 py-1 text-xs font-mono-measure font-semibold text-[#FAF8F2] shadow-md">
          {liveReadout}
        </div>
      )}

      {/* Camera & Snap Toolbar — Sage-Lead Active Rhythm */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 backdrop-blur p-1 shadow-sm text-xs max-w-full">
          <span className="hidden sm:inline-flex items-center gap-1 px-1.5 text-[var(--ink-muted)]">
            <Camera className="h-3.5 w-3.5" />
          </span>
          {(
            [
              ['perspective', 'Persp'],
              ['corner', 'Corner'],
              ['top', 'Top'],
              ['front', 'South'],
              ['side', 'East'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                preset === key
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCutawayWalls((c) => !c)}
            title="Toggle automatic foreground wall cutaway"
            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
              cutawayWalls
                ? 'bg-[var(--brand-sage-50)] text-[var(--brand-sage-dark)]'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            {cutawayWalls ? 'Cutaway' : 'Full Walls'}
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={() => updatePrefs({ snapToGrid: !editorPrefs.snapToGrid })}
              title="Toggle grid & wall snapping (hold Alt while dragging for temporary free move)"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                editorPrefs.snapToGrid
                  ? 'bg-[var(--brand-sage-50)] text-[var(--brand-sage-dark)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
              }`}
            >
              <Magnet className="h-3 w-3" />
              {editorPrefs.snapToGrid ? 'Snap' : 'Free'}
            </button>
          )}
          <button
            type="button"
            onClick={() => applyPreset('perspective')}
            title="Reset camera"
            aria-label="Reset camera"
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {editorPrefs.viewMode !== 'split' && (
          <div className="hidden xl:flex pointer-events-auto items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/88 backdrop-blur px-3 py-1.5 text-[11px] text-[var(--ink-muted)]">
            <span>Drag furniture: move freely</span>
            <span>·</span>
            <span>Drag terracotta handle: rotate</span>
            <span>·</span>
            <span>Alt: free move</span>
          </div>
        )}
      </div>
    </div>
  );
}
