'use client';

import * as THREE from 'three';
import { getMirrorReflectionTexture, getProceduralTexture } from '@/engine/three/textures';
import type {
  CustomPartSpec,
  FurnitureMaterialMap,
  MaterialSlotKind,
  SelectedMaterialValue,
} from '@/types/spatial';

export interface MirrorRoomEnv {
  wallHex?: string;
  accentHex?: string;
  floorHex?: string;
  ceilingHex?: string;
}

function makeReflectiveMirrorMaterial(roomEnv?: MirrorRoomEnv): THREE.MeshPhysicalMaterial {
  const envMap = getMirrorReflectionTexture(roomEnv);
  return new THREE.MeshPhysicalMaterial({
    color: '#F4F8FA',
    metalness: 0.96,
    roughness: 0.025,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMap: envMap ?? undefined,
    envMapIntensity: 1.55,
  });
}

function makeMaterialFromValue(
  entry: SelectedMaterialValue | undefined,
  fallbackHex: string,
  fallbackRoughness = 0.72,
  fallbackMetalness = 0.0,
  repeat = 2
): THREE.MeshStandardMaterial {
  const hex = entry?.hex || fallbackHex;
  const textureType = entry?.texture || 'matte';
  const roughness = entry?.roughness ?? fallbackRoughness;
  const metalness = entry?.metalness ?? fallbackMetalness;
  const baseMap = getProceduralTexture(textureType, hex, repeat, repeat);

  let map = baseMap ?? undefined;
  if (map && entry?.grainDirection === 'vertical') {
    const cloned = map.clone();
    cloned.center.set(0.5, 0.5);
    cloned.rotation = Math.PI / 2;
    cloned.needsUpdate = true;
    map = cloned;
  }

  return new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : hex,
    map,
    roughness,
    metalness,
    transparent: textureType === 'glass',
    opacity: textureType === 'glass' ? 0.44 : 1,
  });
}

/**
 * Resolves component-level material slot with graceful fallback chain for backwards compatibility
 * (e.g., wardrobe `doors` -> falls back to `wood` if opening a legacy saved project).
 */
function resolveSlot(
  materials: FurnitureMaterialMap,
  prioritySlots: MaterialSlotKind[],
  fallbackHex: string,
  fallbackRoughness = 0.72,
  fallbackMetalness = 0.0,
  repeat = 2
): THREE.MeshStandardMaterial {
  for (const s of prioritySlots) {
    if (materials[s]) {
      return makeMaterialFromValue(
        materials[s],
        fallbackHex,
        fallbackRoughness,
        fallbackMetalness,
        repeat
      );
    }
  }
  return makeMaterialFromValue(undefined, fallbackHex, fallbackRoughness, fallbackMetalness, repeat);
}

function addMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function addFourLegs(
  parent: THREE.Group,
  w: number,
  d: number,
  legH: number,
  insetX: number,
  insetZ: number,
  topRadius: number,
  mat: THREE.Material,
  splayRad = 0
) {
  const coords: [number, number][] = [
    [-w / 2 + insetX, -d / 2 + insetZ],
    [w / 2 - insetX, -d / 2 + insetZ],
    [-w / 2 + insetX, d / 2 - insetZ],
    [w / 2 - insetX, d / 2 - insetZ],
  ];
  for (const [lx, lz] of coords) {
    const rx = lz > 0 ? splayRad : -splayRad;
    const rz = lx > 0 ? -splayRad : splayRad;
    addMesh(
      parent,
      new THREE.CylinderGeometry(topRadius, topRadius * 0.72, legH, 14),
      mat,
      [lx, legH / 2, lz],
      [rx, 0, rz]
    );
  }
}

/**
 * Shared authoritative 3D furniture builder powering:
 *  - 3D Room Canvas (`Canvas3D`)
 *  - Interactive 2D/3D Furniture Preview Modal
 *  - Offscreen Studio Thumbnail Renderer (Catalogue & Editor Sidebar)
 *  - Custom Parametric Furniture Builder
 */
export function buildFurnitureGroup(
  modelKey: string,
  widthCm: number,
  depthCm: number,
  heightCm: number,
  materials: FurnitureMaterialMap,
  customParts?: CustomPartSpec[],
  roomEnv?: MirrorRoomEnv
): THREE.Group {
  const group = new THREE.Group();
  const w = Math.max(0.1, widthCm / 100);
  const d = Math.max(0.04, depthCm / 100);
  const h = Math.max(0.02, heightCm / 100);

  // User-created modular parametric furniture
  if (modelKey === 'custom_parametric' && customParts && customParts.length > 0) {
    for (const part of customParts) {
      const mat = makeMaterialFromValue(part.material, '#C6A47C', 0.62, 0.0, 2);
      const pw = Math.max(0.015, part.widthCm / 100);
      const ph = Math.max(0.015, part.heightCm / 100);
      const pd = Math.max(0.015, part.depthCm / 100);
      const geom =
        part.shape === 'cylinder'
          ? new THREE.CylinderGeometry(pw / 2, pw / 2, ph, 20)
          : new THREE.BoxGeometry(pw, ph, pd);
      addMesh(
        group,
        geom,
        mat,
        [part.xCm / 100, part.yCm / 100 + ph / 2, part.zCm / 100],
        [0, ((part.rotationYDeg ?? 0) * Math.PI) / 180, 0]
      );
    }
    return group;
  }

  const darkSeam = new THREE.MeshStandardMaterial({ color: '#2B2E2C', roughness: 0.85 });

  switch (modelKey) {
    case 'sofa_3seat': {
      const bodyMat = resolveSlot(materials, ['frame', 'upholstery'], '#E4DDD0', 0.9, 0, 3);
      const seatMat = resolveSlot(materials, ['seat_cushions', 'upholstery', 'frame'], '#E4DDD0', 0.9, 0, 3);
      const backMat = resolveSlot(materials, ['back_cushions', 'upholstery', 'frame'], '#E4DDD0', 0.9, 0, 3);
      const armMat = resolveSlot(materials, ['armrests', 'frame', 'upholstery'], '#E4DDD0', 0.9, 0, 3);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#C6A47C', 0.6, 0, 2);
      const pillowMat = resolveSlot(materials, ['pillows', 'accent'], '#C07253', 0.86, 0, 2);

      const legH = 0.12;
      const plinthH = 0.045;
      const deckH = 0.15;
      const seatH = 0.145;
      const armW = 0.16;
      const backD = 0.18;
      const innerW = Math.max(0.4, w - armW * 2);
      const cushionW = innerW / 3 - 0.014;
      const seatTopY = legH + plinthH + deckH + seatH;

      addFourLegs(group, w, d, legH, 0.12, 0.12, 0.026, legMat);
      addMesh(group, new THREE.BoxGeometry(w - 0.05, plinthH, d - 0.05), legMat, [0, legH + plinthH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, deckH, d - 0.02), bodyMat, [0, legH + plinthH + deckH / 2, 0.01]);

      const armH = 0.32;
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(armW, armH, d), armMat, [side * (w / 2 - armW / 2), legH + plinthH + deckH + armH / 2 - 0.01, 0]);
      }

      const backH = Math.max(0.35, h - (legH + plinthH + deckH));
      addMesh(group, new THREE.BoxGeometry(w, backH, backD), bodyMat, [0, legH + plinthH + deckH + backH / 2 - 0.01, -d / 2 + backD / 2]);

      for (const idx of [-1, 0, 1]) {
        addMesh(group, new THREE.BoxGeometry(cushionW, seatH, d - backD - 0.02), seatMat, [idx * (innerW / 3), legH + plinthH + deckH + seatH / 2, backD / 2 + 0.01]);
      }

      const bcH = Math.min(0.36, h - seatTopY + 0.04);
      for (const idx of [-1, 0, 1]) {
        addMesh(group, new THREE.BoxGeometry(cushionW - 0.012, bcH, 0.13), backMat, [idx * (innerW / 3), seatTopY + bcH / 2 - 0.02, -d / 2 + backD + 0.065], [-0.12, 0, 0]);
      }

      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.3, 0.27, 0.095), pillowMat, [side * (innerW / 2 - 0.16), seatTopY + 0.125, -d / 2 + backD + 0.16], [-0.16, side * -0.42, side * 0.1]);
      }
      break;
    }

    case 'sofa_l_sectional': {
      const bodyMat = resolveSlot(materials, ['frame', 'upholstery'], '#C8BFA8', 0.88, 0, 3);
      const seatMat = resolveSlot(materials, ['seat_cushions', 'upholstery', 'frame'], '#C8BFA8', 0.88, 0, 3);
      const backMat = resolveSlot(materials, ['back_cushions', 'upholstery', 'frame'], '#C8BFA8', 0.88, 0, 3);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#644734', 0.56, 0, 2);
      const pillowMat = resolveSlot(materials, ['pillows', 'accent'], '#2F4D3E', 0.84, 0, 2);

      const legH = 0.09;
      const plinthH = 0.045;
      const deckH = 0.17;
      const seatH = 0.135;
      const mainD = d * 0.56;
      const chaiseW = w * 0.36;
      const mainZ = -d / 2 + mainD / 2;
      const chaiseX = w / 2 - chaiseW / 2;
      const seatTopY = legH + plinthH + deckH + seatH;

      const feetCoords: [number, number][] = [
        [-w / 2 + 0.1, -d / 2 + 0.1],
        [w / 2 - 0.1, -d / 2 + 0.1],
        [-w / 2 + 0.1, -d / 2 + mainD - 0.1],
        [w / 2 - chaiseW + 0.1, -d / 2 + mainD - 0.1],
        [w / 2 - chaiseW + 0.1, d / 2 - 0.1],
        [w / 2 - 0.1, d / 2 - 0.1],
      ];
      for (const [fx, fz] of feetCoords) {
        addMesh(group, new THREE.CylinderGeometry(0.024, 0.02, legH, 12), legMat, [fx, legH / 2, fz]);
      }

      addMesh(group, new THREE.BoxGeometry(w - 0.06, plinthH, mainD - 0.06), legMat, [0, legH + plinthH / 2, mainZ]);
      addMesh(group, new THREE.BoxGeometry(chaiseW - 0.06, plinthH, d - 0.06), legMat, [chaiseX, legH + plinthH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, deckH, mainD), bodyMat, [0, legH + plinthH + deckH / 2, mainZ]);
      addMesh(group, new THREE.BoxGeometry(chaiseW, deckH, d), bodyMat, [chaiseX, legH + plinthH + deckH / 2, 0]);

      const mainSpanW = w - chaiseW - 0.18;
      for (let i = 0; i < 2; i++) {
        const cx = -w / 2 + 0.18 + (i + 0.5) * (mainSpanW / 2);
        addMesh(group, new THREE.BoxGeometry(mainSpanW / 2 - 0.015, seatH, mainD - 0.2), seatMat, [cx, legH + plinthH + deckH + seatH / 2, mainZ + 0.09]);
      }
      addMesh(group, new THREE.BoxGeometry(chaiseW - 0.03, seatH, d - 0.2), seatMat, [chaiseX, legH + plinthH + deckH + seatH / 2, 0.09]);

      const backH = Math.max(0.32, h - (legH + plinthH + deckH));
      addMesh(group, new THREE.BoxGeometry(w, backH, 0.2), bodyMat, [0, legH + plinthH + deckH + backH / 2 - 0.01, -d / 2 + 0.1]);
      addMesh(group, new THREE.BoxGeometry(0.18, 0.3, mainD), bodyMat, [-w / 2 + 0.09, legH + plinthH + deckH + 0.14, mainZ]);

      for (const frac of [-0.31, -0.02, 0.32]) {
        addMesh(group, new THREE.BoxGeometry(w * 0.27, 0.31, 0.12), backMat, [w * frac, seatTopY + 0.14, -d / 2 + 0.25], [-0.14, 0, 0]);
      }
      for (const frac of [-0.35, 0.34]) {
        addMesh(group, new THREE.BoxGeometry(0.3, 0.27, 0.09), pillowMat, [w * frac, seatTopY + 0.125, -d / 2 + 0.35], [-0.18, frac < 0 ? 0.35 : -0.35, 0]);
      }
      break;
    }

    case 'sofa_loveseat': {
      const seatMat = resolveSlot(materials, ['seat_cushions', 'upholstery'], '#2F4D3E', 0.84, 0, 3);
      const backMat = resolveSlot(materials, ['back_cushions', 'upholstery'], '#2F4D3E', 0.84, 0, 3);
      const armMat = resolveSlot(materials, ['armrests', 'upholstery'], '#2F4D3E', 0.84, 0, 3);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#644734', 0.56, 0, 2);
      const metalMat = resolveSlot(materials, ['metal'], '#C2A05B', 0.3, 0.86, 2);

      const legH = 0.2;
      const splay = 0.05;
      addFourLegs(group, w, d, legH, 0.12, 0.12, 0.022, legMat, splay);
      // Brass ferrules aligned precisely with splayed leg tips at floor level
      const footShift = (legH / 2 - 0.025) * Math.sin(splay);
      for (const lx of [-w / 2 + 0.12, w / 2 - 0.12]) {
        for (const lz of [-d / 2 + 0.12, d / 2 - 0.12]) {
          const sx = lx > 0 ? footShift : -footShift;
          const sz = lz > 0 ? footShift : -footShift;
          const rx = lz > 0 ? splay : -splay;
          const rz = lx > 0 ? -splay : splay;
          addMesh(
            group,
            new THREE.CylinderGeometry(0.017, 0.0155, 0.05, 12),
            metalMat,
            [lx + sx, 0.025, lz + sz],
            [rx, 0, rz]
          );
        }
      }
      // Base frame + single tailored bench cushion
      addMesh(group, new THREE.BoxGeometry(w - 0.06, 0.12, d - 0.08), seatMat, [0, legH + 0.06, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.28, 0.15, d - 0.2), seatMat, [0, legH + 0.19, 0.06]);
      // Side bolster arms
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.14, 0.36, d - 0.06), armMat, [side * (w / 2 - 0.07), legH + 0.26, 0]);
      }
      // Vertical channeled backrest (6 ribs)
      const channels = 6;
      const innerW = w - 0.28;
      const ribW = innerW / channels - 0.012;
      const backH = h - legH - 0.12;
      for (let i = 0; i < channels; i++) {
        const cx = -innerW / 2 + (i + 0.5) * (innerW / channels);
        addMesh(group, new THREE.BoxGeometry(ribW, backH, 0.14), backMat, [cx, legH + 0.12 + backH / 2, -d / 2 + 0.1], [-0.08, 0, 0]);
      }
      break;
    }

    case 'sofa_daybed': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);
      const seatMat = resolveSlot(materials, ['seat_cushions', 'upholstery'], '#9A5B36', 0.48, 0.04, 2);
      const pillowMat = resolveSlot(materials, ['pillows', 'accent'], '#E4DDD0', 0.9, 0, 3);

      const legH = 0.24;
      addFourLegs(group, w, d, legH, 0.14, 0.1, 0.026, frameMat, 0.04);
      // Slatted oak platform
      addMesh(group, new THREE.BoxGeometry(w, 0.065, d), frameMat, [0, legH + 0.032, 0]);
      // Full-length tufted mattress cushion
      addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.15, d - 0.08), seatMat, [0, legH + 0.14, 0]);
      // Cylindrical bolster pillow at one end
      addMesh(
        group,
        new THREE.CylinderGeometry(0.11, 0.11, d - 0.14, 24),
        pillowMat,
        [-w / 2 + 0.18, legH + 0.29, 0],
        [Math.PI / 2, 0, 0]
      );
      break;
    }

    case 'armchair_lounge': {
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#9A5B36', 0.48, 0.04, 2);
      const backMat = resolveSlot(materials, ['backrest', 'upholstery'], '#9A5B36', 0.48, 0.04, 2);
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#644734', 0.56, 0, 2);

      const sideX = w / 2 - 0.04;
      const armY = 0.5;
      const seatRailY = 0.29;
      for (const side of [-1, 1]) {
        const sx = side * sideX;
        addMesh(group, new THREE.BoxGeometry(0.045, armY, 0.045), frameMat, [sx, armY / 2, d / 2 - 0.1]);
        addMesh(group, new THREE.BoxGeometry(0.045, armY, 0.045), frameMat, [sx, armY / 2, -d / 2 + 0.1]);
        addMesh(group, new THREE.BoxGeometry(0.056, 0.042, d - 0.14), frameMat, [sx, armY + 0.015, 0]);
        addMesh(group, new THREE.BoxGeometry(0.04, 0.045, d - 0.2), frameMat, [sx, seatRailY, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.09, 0.04, 0.045), frameMat, [0, seatRailY, d / 2 - 0.14]);
      addMesh(group, new THREE.BoxGeometry(w - 0.09, 0.04, 0.045), frameMat, [0, seatRailY, -d / 2 + 0.14]);
      addMesh(group, new THREE.BoxGeometry(w - 0.12, 0.03, d - 0.22), frameMat, [0, seatRailY + 0.01, 0]);

      const seatH = 0.14;
      addMesh(group, new THREE.BoxGeometry(w - 0.12, seatH, d - 0.2), seatMat, [0, seatRailY + 0.025 + seatH / 2, 0.03], [-0.06, 0, 0]);
      // Rear timber backrest stiles supporting the raked back cushion from behind
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.036, 0.36, 0.036), frameMat, [side * (w * 0.28), seatRailY + 0.28, -d / 2 + 0.12], [-0.22, 0, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.13, 0.38, 0.13), backMat, [0, seatRailY + seatH + 0.18, -d / 2 + 0.18], [-0.22, 0, 0]);
      break;
    }

    case 'armchair_swivel': {
      const backMat = resolveSlot(materials, ['backrest', 'upholstery'], '#E4DDD0', 0.92, 0, 3);
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#E4DDD0', 0.92, 0, 3);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#C2A05B', 0.3, 0.88, 2);

      const r = Math.min(w, d) / 2;
      // Swivel plinth ring
      addMesh(group, new THREE.CylinderGeometry(r * 0.72, r * 0.76, 0.07, 32), baseMat, [0, 0.035, 0]);
      // Round upholstered base tub
      addMesh(group, new THREE.CylinderGeometry(r * 0.94, r * 0.88, 0.28, 32), backMat, [0, 0.21, 0]);
      // Plush round seat cushion
      addMesh(group, new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.13, 28), seatMat, [0, 0.4, 0.04]);
      // Solid extruded wrap-around tub backrest (capped top, bottom & arm ends — no hollow gap!)
      const backH = Math.max(0.32, h - 0.34);
      const outerR = r * 0.94;
      const innerR = r * 0.76;
      const startAng = -Math.PI * 0.58;
      const endAng = Math.PI * 0.58;
      const segs = 28;
      const tubShape = new THREE.Shape();
      for (let i = 0; i <= segs; i++) {
        const a = startAng + (i / segs) * (endAng - startAng);
        const sx = Math.sin(a) * outerR;
        const sy = Math.cos(a) * outerR;
        if (i === 0) tubShape.moveTo(sx, sy);
        else tubShape.lineTo(sx, sy);
      }
      for (let i = segs; i >= 0; i--) {
        const a = startAng + (i / segs) * (endAng - startAng);
        tubShape.lineTo(Math.sin(a) * innerR, Math.cos(a) * innerR);
      }
      tubShape.closePath();
      const tubGeom = new THREE.ExtrudeGeometry(tubShape, {
        depth: backH,
        bevelEnabled: false,
      });
      tubGeom.rotateX(-Math.PI / 2);
      addMesh(group, tubGeom, backMat, [0, 0.34, 0]);
      break;
    }

    case 'armchair_wingback': {
      const backMat = resolveSlot(materials, ['backrest', 'upholstery'], '#263547', 0.84, 0, 3);
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#263547', 0.84, 0, 3);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#644734', 0.56, 0, 2);

      const legH = 0.24;
      addFourLegs(group, w, d, legH, 0.1, 0.1, 0.022, legMat, 0.04);
      addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.14, d - 0.08), backMat, [0, legH + 0.07, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.24, 0.14, d - 0.2), seatMat, [0, legH + 0.2, 0.05]);
      // Tall wingback rear panel
      const backH = h - legH - 0.12;
      addMesh(group, new THREE.BoxGeometry(w - 0.1, backH, 0.14), backMat, [0, legH + 0.12 + backH / 2, -d / 2 + 0.1], [-0.1, 0, 0]);
      // Side armrests + upper angled wings
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.11, 0.28, d - 0.14), backMat, [side * (w / 2 - 0.07), legH + 0.27, 0.02]);
        addMesh(group, new THREE.BoxGeometry(0.08, backH * 0.62, 0.24), backMat, [side * (w / 2 - 0.08), h - backH * 0.32, -d / 2 + 0.22]);
      }
      break;
    }

    case 'bed_queen': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);
      const hbMat = resolveSlot(materials, ['backrest', 'upholstery'], '#E4DDD0', 0.9, 0, 3);
      const duvetMat = resolveSlot(materials, ['fabric'], '#F5F2EB', 0.9, 0, 3);
      const pillowMat = resolveSlot(materials, ['pillows'], '#FAF8F2', 0.92, 0, 2);
      const throwMat = resolveSlot(materials, ['accent'], '#C07253', 0.88, 0, 2);

      const legH = 0.14;
      const frameH = 0.22;
      const mattH = 0.24;
      const mattTopY = legH + frameH + mattH - 0.06;

      addFourLegs(group, w, d, legH, 0.1, 0.1, 0.028, frameMat);
      addMesh(group, new THREE.BoxGeometry(w, frameH, d), frameMat, [0, legH + frameH / 2, 0]);
      const hbH = h - legH;
      addMesh(group, new THREE.BoxGeometry(w, hbH, 0.09), frameMat, [0, legH + hbH / 2, -d / 2 + 0.045]);
      addMesh(group, new THREE.BoxGeometry(w - 0.14, hbH * 0.58, 0.07), hbMat, [0, legH + hbH * 0.64, -d / 2 + 0.1]);
      addMesh(group, new THREE.BoxGeometry(w - 0.1, mattH, d - 0.16), duvetMat, [0, mattTopY - mattH / 2, 0.03]);
      addMesh(group, new THREE.BoxGeometry(w - 0.06, 0.045, d * 0.64), duvetMat, [0, mattTopY + 0.015, d * 0.14]);

      const pillowH = 0.13;
      const singleBed = w < 1.3;
      if (singleBed) {
        addMesh(group, new THREE.BoxGeometry(w * 0.62, pillowH, 0.36), pillowMat, [0, mattTopY + pillowH / 2 - 0.01, -d / 2 + 0.34], [0.14, 0, 0]);
      } else {
        for (const side of [-1, 1]) {
          addMesh(group, new THREE.BoxGeometry(w * 0.37, pillowH, 0.36), pillowMat, [side * (w * 0.22), mattTopY + pillowH / 2 - 0.01, -d / 2 + 0.34], [0.14, 0, 0]);
        }
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.03, 0.035, d * 0.28), throwMat, [0, mattTopY + 0.042, d * 0.28]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.03, 0.22, d * 0.28), throwMat, [side * (w / 2 - 0.018), mattTopY - 0.06, d * 0.28]);
      }
      break;
    }

    case 'bed_canopy': {
      const postMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.45, 0.75, 2);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#644734', 0.56, 0, 2);
      const duvetMat = resolveSlot(materials, ['fabric'], '#F5F2EB', 0.9, 0, 3);
      const throwMat = resolveSlot(materials, ['accent'], '#8FA28B', 0.9, 0, 2);

      // 4 Tall vertical canopy corner posts grounded at Y = 0
      const pT = 0.036;
      for (const px of [-w / 2 + pT, w / 2 - pT]) {
        for (const pz of [-d / 2 + pT, d / 2 - pT]) {
          addMesh(group, new THREE.BoxGeometry(pT, h, pT), postMat, [px, h / 2, pz]);
        }
      }
      // Top canopy perimeter rails
      addMesh(group, new THREE.BoxGeometry(w - pT, pT, pT), postMat, [0, h - pT / 2, -d / 2 + pT]);
      addMesh(group, new THREE.BoxGeometry(w - pT, pT, pT), postMat, [0, h - pT / 2, d / 2 - pT]);
      addMesh(group, new THREE.BoxGeometry(pT, pT, d - pT), postMat, [-w / 2 + pT, h - pT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(pT, pT, d - pT), postMat, [w / 2 - pT, h - pT / 2, 0]);

      // Solid timber base & headboard panel
      addMesh(group, new THREE.BoxGeometry(w - 0.04, 0.24, d - 0.04), baseMat, [0, 0.26, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.65, 0.06), baseMat, [0, 0.72, -d / 2 + 0.06]);
      // Mattress, pillows & throw
      const mattTopY = 0.58;
      addMesh(group, new THREE.BoxGeometry(w - 0.14, 0.24, d - 0.18), duvetMat, [0, mattTopY - 0.12, 0.03]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(w * 0.36, 0.13, 0.36), new THREE.MeshStandardMaterial({ color: '#FAF8F2', roughness: 0.92 }), [side * (w * 0.21), mattTopY + 0.055, -d / 2 + 0.34], [0.14, 0, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.1, 0.04, d * 0.3), throwMat, [0, mattTopY + 0.02, d * 0.24]);
      break;
    }

    case 'coffee_table': {
      const topMat = resolveSlot(materials, ['desktop', 'surface'], '#DFD4C2', 0.6, 0, 2);
      const pedMat = resolveSlot(materials, ['base', 'wood'], '#C6A47C', 0.6, 0, 2);
      const topH = 0.055;
      const revealH = 0.02;
      const pedH = h - topH - revealH;
      addMesh(group, new THREE.BoxGeometry(w, topH, d), topMat, [0, h - topH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w * 0.72, revealH, d * 0.56), pedMat, [0, h - topH - revealH / 2, 0]);
      const pedR = Math.min(d * 0.22, 0.15);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.CylinderGeometry(pedR, pedR * 1.06, pedH, 28), pedMat, [side * (w * 0.28), pedH / 2, 0]);
      }
      break;
    }

    case 'coffee_table_glass': {
      const glassMat = resolveSlot(materials, ['glass', 'surface'], '#555A5E', 0.1, 0.15, 1);
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#644734', 0.56, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);

      // 4 legs + perimeter top and lower shelf steel rails connecting all 4 legs
      addFourLegs(group, w, d, h - 0.015, 0.04, 0.04, 0.015, frameMat);
      for (const railY of [h - 0.022, h * 0.36 - 0.022]) {
        addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.018, 0.018), frameMat, [0, railY, -d / 2 + 0.04]);
        addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.018, 0.018), frameMat, [0, railY, d / 2 - 0.04]);
        addMesh(group, new THREE.BoxGeometry(0.018, 0.018, d - 0.08), frameMat, [-w / 2 + 0.04, railY, 0]);
        addMesh(group, new THREE.BoxGeometry(0.018, 0.018, d - 0.08), frameMat, [w / 2 - 0.04, railY, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.04, 0.018, d - 0.04), glassMat, [0, h - 0.009, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.06, 0.032, d - 0.06), shelfMat, [0, h * 0.36, 0]);
      break;
    }

    case 'side_table_round': {
      const topMat = resolveSlot(materials, ['desktop', 'surface'], '#EFEFEB', 0.3, 0.02, 2);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#C2A05B', 0.3, 0.88, 2);
      const r = Math.min(w, d) / 2;
      addMesh(group, new THREE.CylinderGeometry(r, r * 0.96, 0.038, 36), topMat, [0, h - 0.019, 0]);
      addMesh(group, new THREE.CylinderGeometry(0.045, 0.032, 0.028, 24), baseMat, [0, h - 0.052, 0]);
      addMesh(group, new THREE.CylinderGeometry(0.026, 0.042, h - 0.08, 24), baseMat, [0, (h - 0.08) / 2 + 0.025, 0]);
      addMesh(group, new THREE.CylinderGeometry(r * 0.62, r * 0.66, 0.028, 32), baseMat, [0, 0.014, 0]);
      break;
    }

    case 'console_table': {
      const topMat = resolveSlot(materials, ['desktop', 'surface'], '#DFD4C2', 0.62, 0, 2);
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#C6A47C', 0.6, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);

      addMesh(group, new THREE.BoxGeometry(w, 0.038, d), topMat, [0, h - 0.019, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.05, 0.028, d - 0.05), shelfMat, [0, 0.22, 0]);
      // Perimeter shelf support rails connecting all 4 corner posts
      addMesh(group, new THREE.BoxGeometry(w - 0.07, 0.016, 0.018), frameMat, [0, 0.2, -d / 2 + 0.035]);
      addMesh(group, new THREE.BoxGeometry(w - 0.07, 0.016, 0.018), frameMat, [0, 0.2, d / 2 - 0.035]);
      addMesh(group, new THREE.BoxGeometry(0.018, 0.016, d - 0.07), frameMat, [-w / 2 + 0.035, 0.2, 0]);
      addMesh(group, new THREE.BoxGeometry(0.018, 0.016, d - 0.07), frameMat, [w / 2 - 0.035, 0.2, 0]);
      for (const lx of [-w / 2 + 0.035, w / 2 - 0.035]) {
        for (const lz of [-d / 2 + 0.035, d / 2 - 0.035]) {
          addMesh(group, new THREE.BoxGeometry(0.024, h - 0.038, 0.024), frameMat, [lx, (h - 0.038) / 2, lz]);
        }
      }
      break;
    }

    case 'dining_table': {
      const topMat = resolveSlot(materials, ['desktop', 'surface'], '#C6A47C', 0.6, 0, 2);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#C6A47C', 0.6, 0, 2);
      const topH = 0.042;
      const apronH = 0.065;
      addMesh(group, new THREE.BoxGeometry(w, topH, d), topMat, [0, h - topH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.22, apronH, d - 0.22), legMat, [0, h - topH - apronH / 2, 0]);
      addFourLegs(group, w, d, h - topH, 0.13, 0.13, 0.03, legMat, 0.045);
      break;
    }

    case 'dining_table_round': {
      const topMat = resolveSlot(materials, ['desktop', 'surface'], '#EFEFEB', 0.3, 0.02, 2);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#644734', 0.56, 0, 2);
      const r = Math.min(w, d) / 2;
      const topH = 0.042;
      const pedH = h - topH;
      addMesh(group, new THREE.CylinderGeometry(r, r * 0.98, topH, 40), topMat, [0, h - topH / 2, 0]);
      addMesh(group, new THREE.CylinderGeometry(r * 0.28, r * 0.34, pedH, 28), baseMat, [0, pedH / 2, 0]);
      // Architectural vertical flutes around pedestal drum
      const flutes = 16;
      for (let i = 0; i < flutes; i++) {
        const ang = (i / flutes) * Math.PI * 2;
        addMesh(
          group,
          new THREE.CylinderGeometry(0.015, 0.018, pedH - 0.04, 8),
          baseMat,
          [Math.cos(ang) * (r * 0.31), pedH / 2, Math.sin(ang) * (r * 0.31)]
        );
      }
      break;
    }

    case 'desk_studio': {
      const topMat = resolveSlot(materials, ['desktop', 'wood'], '#644734', 0.56, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#644734', 0.56, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.86, 2);

      const topH = 0.034;
      const drawerH = 0.1;
      const drawerY = h - topH - drawerH / 2;
      addMesh(group, new THREE.BoxGeometry(w, topH, d), topMat, [0, h - topH / 2, 0]);
      const eachW = (w - 0.14) / 2;
      for (const side of [-1, 1]) {
        const dx = side * (eachW / 2 + 0.008);
        addMesh(group, new THREE.BoxGeometry(eachW, drawerH, d - 0.08), drawerMat, [dx, drawerY, -0.01]);
        addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.024), handleMat, [dx, drawerY, d / 2 - 0.038]);
      }
      const legH = h - topH;
      for (const side of [-1, 1]) {
        const lx = side * (w / 2 - 0.045);
        addMesh(group, new THREE.BoxGeometry(0.026, legH, 0.026), frameMat, [lx, legH / 2, -d / 2 + 0.05]);
        addMesh(group, new THREE.BoxGeometry(0.026, legH, 0.026), frameMat, [lx, legH / 2, d / 2 - 0.05]);
        addMesh(group, new THREE.BoxGeometry(0.026, 0.024, d - 0.075), frameMat, [lx, 0.012, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - 0.1, 0.024, 0.024), frameMat, [0, 0.22, -d / 2 + 0.05]);
      break;
    }

    case 'desk_l_corner': {
      const topMat = resolveSlot(materials, ['desktop', 'wood'], '#C6A47C', 0.6, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#F1EDE6', 0.45, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.86, 2);

      const topH = 0.036;
      const mainD = d * 0.48;
      const wingW = w * 0.34;
      // Main back wing + right return wing
      addMesh(group, new THREE.BoxGeometry(w, topH, mainD), topMat, [0, h - topH / 2, -d / 2 + mainD / 2]);
      addMesh(group, new THREE.BoxGeometry(wingW, topH, d - mainD), topMat, [w / 2 - wingW / 2, h - topH / 2, d / 2 - (d - mainD) / 2]);

      // Left metal end-frame
      const legH = h - topH;
      const lx = -w / 2 + 0.045;
      addMesh(group, new THREE.BoxGeometry(0.028, legH, 0.028), frameMat, [lx, legH / 2, -d / 2 + 0.06]);
      addMesh(group, new THREE.BoxGeometry(0.028, legH, 0.028), frameMat, [lx, legH / 2, -d / 2 + mainD - 0.06]);
      addMesh(group, new THREE.BoxGeometry(0.028, 0.024, mainD - 0.1), frameMat, [lx, 0.012, -d / 2 + mainD / 2]);

      // Integrated 3-drawer storage pedestal supporting right return wing
      const pedW = wingW - 0.08;
      const pedD = d - mainD - 0.06;
      const pedH = legH - 0.04;
      const pedX = w / 2 - wingW / 2;
      const pedZ = d / 2 - pedD / 2 - 0.04;
      addMesh(group, new THREE.BoxGeometry(pedW, pedH, pedD), drawerMat, [pedX, pedH / 2 + 0.04, pedZ]);
      addMesh(group, new THREE.BoxGeometry(pedW - 0.04, 0.04, pedD - 0.04), frameMat, [pedX, 0.02, pedZ]);
      for (let i = 0; i < 3; i++) {
        const hy = 0.15 + i * (pedH / 3);
        addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.022), handleMat, [pedX, hy, pedZ + pedD / 2 + 0.01]);
      }
      // Back-right support post
      addMesh(group, new THREE.BoxGeometry(0.028, legH, 0.028), frameMat, [w / 2 - 0.05, legH / 2, -d / 2 + 0.05]);
      break;
    }

    case 'chair_dining': {
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#C8BFA8', 0.88, 0, 3);
      const backMat = resolveSlot(materials, ['backrest', 'wood'], '#C6A47C', 0.6, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);

      const seatY = 0.44;
      const postX = w / 2 - 0.055;
      const postBaseZ = -d / 2 + 0.055;
      addFourLegs(group, w, d, seatY, 0.055, 0.055, 0.017, frameMat, 0.03);
      addMesh(group, new THREE.BoxGeometry(w - 0.11, 0.032, d - 0.11), frameMat, [0, seatY - 0.016, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.04, 0.052, d - 0.04), seatMat, [0, seatY + 0.026, 0]);

      // Two slightly raked rear upright posts extending solidly from seat to top of backrest
      const backH = h - seatY;
      const rakeRad = -0.06;
      const postMidY = seatY + backH / 2;
      const postCenterZ = postBaseZ + (backH / 2) * Math.sin(rakeRad);
      for (const side of [-1, 1]) {
        addMesh(
          group,
          new THREE.CylinderGeometry(0.015, 0.018, backH, 12),
          frameMat,
          [side * postX, postMidY, postCenterZ],
          [rakeRad, 0, 0]
        );
      }

      // Solid steam-bent curved bentwood backrest whose ends physically join both upright posts
      const backBandH = 0.145;
      const bandCenterY = h - backBandH / 2 - 0.015;
      // Exact Z coordinate of the slanted rear posts at bandCenterY
      const postZAtBand = postBaseZ + (bandCenterY - seatY) * Math.sin(rakeRad);
      const halfAngle = Math.PI * 0.28;
      const bandThick = 0.022;
      // Solve outer/mid radius so the arc passes straight through (±postX, postZAtBand)
      const midR = (postX + 0.01) / Math.sin(halfAngle);
      const innerR = midR - bandThick / 2;
      const outerR = midR + bandThick / 2;

      const arcShape = new THREE.Shape();
      const segs = 20;
      for (let i = 0; i <= segs; i++) {
        const a = -halfAngle + (i / segs) * (halfAngle * 2);
        const ax = Math.sin(a) * outerR;
        const ay = Math.cos(a) * outerR;
        if (i === 0) arcShape.moveTo(ax, ay);
        else arcShape.lineTo(ax, ay);
      }
      for (let i = segs; i >= 0; i--) {
        const a = -halfAngle + (i / segs) * (halfAngle * 2);
        arcShape.lineTo(Math.sin(a) * innerR, Math.cos(a) * innerR);
      }
      arcShape.closePath();

      const bentGeom = new THREE.ExtrudeGeometry(arcShape, {
        depth: backBandH,
        bevelEnabled: false,
      });
      // Map shape (+X right, +Y -> -Z back bow) and extrude height along +Y
      bentGeom.rotateX(-Math.PI / 2);
      bentGeom.translate(0, -backBandH / 2, 0);

      // Center of the circle sits forward (+Z) so the arc ends at ±halfAngle land exactly at postZAtBand
      const circleCenterZ = postZAtBand + midR * Math.cos(halfAngle);
      addMesh(group, bentGeom, backMat, [0, bandCenterY, circleCenterZ], [rakeRad, 0, 0]);
      break;
    }

    case 'chair_office': {
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#4B5054', 0.88, 0, 3);
      const backMat = resolveSlot(materials, ['backrest', 'upholstery'], '#4B5054', 0.88, 0, 3);
      const armMat = resolveSlot(materials, ['armrests', 'metal'], '#252627', 0.5, 0.7, 2);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#C8CCD0', 0.26, 0.9, 2);

      // 5-Star caster wheelbase
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        addMesh(group, new THREE.BoxGeometry(0.28, 0.024, 0.03), baseMat, [Math.cos(ang) * 0.14, 0.06, Math.sin(ang) * 0.14], [0, -ang, 0]);
        addMesh(group, new THREE.CylinderGeometry(0.025, 0.025, 0.024, 12), darkSeam, [Math.cos(ang) * 0.27, 0.025, Math.sin(ang) * 0.27], [Math.PI / 2, 0, ang]);
      }
      // Pneumatic central gas stem + under-seat tilt mechanism housing
      addMesh(group, new THREE.CylinderGeometry(0.026, 0.032, 0.4, 16), baseMat, [0, 0.25, 0]);
      addMesh(group, new THREE.BoxGeometry(0.16, 0.045, 0.24), armMat, [0, 0.435, -0.02]);
      // Seat cushion
      addMesh(group, new THREE.BoxGeometry(w - 0.14, 0.075, d - 0.16), seatMat, [0, 0.48, 0.02]);
      // Horizontal under-seat armrest mounting bar connecting both T-posts solidly to the seat housing
      const armX = w / 2 - 0.055;
      addMesh(group, new THREE.BoxGeometry(armX * 2, 0.022, 0.034), armMat, [0, 0.44, 0]);
      // Armrests (T-posts + pads grounded directly into the under-seat mounting bar)
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.024, 0.22, 0.032), armMat, [side * armX, 0.55, 0]);
        addMesh(group, new THREE.BoxGeometry(0.055, 0.024, 0.24), armMat, [side * armX, 0.665, 0.02]);
      }
      // Curved lumbar spine connecting from rear of under-seat mechanism up into contoured backrest
      addMesh(group, new THREE.BoxGeometry(0.06, 0.028, d / 2 - 0.1), armMat, [0, 0.44, -(d / 4 - 0.02)]);
      addMesh(group, new THREE.BoxGeometry(0.06, 0.28, 0.03), armMat, [0, 0.56, -d / 2 + 0.1], [-0.18, 0, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.16, 0.44, 0.065), backMat, [0, 0.72, -d / 2 + 0.12], [-0.1, 0, 0]);
      break;
    }

    case 'bar_stool': {
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#9A5B36', 0.48, 0.04, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);
      const seatY = 0.68;
      const splay = 0.04;
      addFourLegs(group, w, d, seatY, 0.05, 0.05, 0.013, frameMat, splay);
      // Exact splayed leg coordinates at footrest height y = 0.24 so all 4 rails join cleanly into the legs
      const footY = 0.24;
      const footSpread = (seatY / 2 - footY) * Math.sin(splay);
      const legXAtFoot = w / 2 - 0.05 + footSpread;
      const legZAtFoot = d / 2 - 0.05 + footSpread;
      addMesh(group, new THREE.BoxGeometry(legXAtFoot * 2, 0.016, 0.016), frameMat, [0, footY, legZAtFoot]);
      addMesh(group, new THREE.BoxGeometry(legXAtFoot * 2, 0.016, 0.016), frameMat, [0, footY, -legZAtFoot]);
      addMesh(group, new THREE.BoxGeometry(0.016, 0.016, legZAtFoot * 2), frameMat, [-legXAtFoot, footY, 0]);
      addMesh(group, new THREE.BoxGeometry(0.016, 0.016, legZAtFoot * 2), frameMat, [legXAtFoot, footY, 0]);
      // Under-seat steel frame + rear backrest brackets
      addMesh(group, new THREE.BoxGeometry(w - 0.12, 0.022, d - 0.12), frameMat, [0, seatY - 0.011, 0]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.018, h - seatY - 0.03, 0.018), frameMat, [side * (w * 0.28), seatY + (h - seatY) * 0.44, -d / 2 + 0.055], [-0.12, 0, 0]);
      }
      // Saddle seat & low curved backrest
      addMesh(group, new THREE.BoxGeometry(w - 0.05, 0.055, d - 0.06), seatMat, [0, seatY + 0.028, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.06, h - seatY - 0.04, 0.055), seatMat, [0, seatY + (h - seatY) / 2, -d / 2 + 0.06], [-0.12, 0, 0]);
      break;
    }

    case 'wardrobe_double': {
      // 5 Independently configurable parts: body, doors, door_frames, handles, base!
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#644734', 0.56, 0, 2);
      const doorMat = resolveSlot(materials, ['doors', 'wood'], '#F1EDE6', 0.42, 0, 2);
      const trimMat = resolveSlot(materials, ['door_frames', 'doors', 'wood'], '#F1EDE6', 0.42, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#252627', 0.5, 0.72, 2);
      const baseMat = resolveSlot(materials, ['base', 'body', 'wood'], '#644734', 0.56, 0, 2);

      const plinthH = 0.075;
      const bodyH = h - plinthH;
      addMesh(group, new THREE.BoxGeometry(w - 0.04, plinthH, d - 0.04), baseMat, [0, plinthH / 2, -0.01]);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.026), bodyMat, [0, plinthH + bodyH / 2, -0.013]);

      const doorW = w / 2 - 0.008;
      for (const side of [-1, 1]) {
        const dx = side * (doorW / 2 + 0.004);
        addMesh(group, new THREE.BoxGeometry(doorW, bodyH - 0.02, 0.016), doorMat, [dx, plinthH + bodyH / 2, d / 2 - 0.012]);
        const railW = 0.06;
        addMesh(group, new THREE.BoxGeometry(doorW, railW, 0.013), trimMat, [dx, h - railW / 2 - 0.01, d / 2]);
        addMesh(group, new THREE.BoxGeometry(doorW, railW, 0.013), trimMat, [dx, plinthH + railW / 2 + 0.01, d / 2]);
        addMesh(group, new THREE.BoxGeometry(railW, bodyH - 0.02, 0.013), trimMat, [dx - doorW / 2 + railW / 2, plinthH + bodyH / 2, d / 2]);
        addMesh(group, new THREE.BoxGeometry(railW, bodyH - 0.02, 0.013), trimMat, [dx + doorW / 2 - railW / 2, plinthH + bodyH / 2, d / 2]);
      }
      addMesh(group, new THREE.BoxGeometry(0.008, bodyH - 0.02, 0.01), darkSeam, [0, plinthH + bodyH / 2, d / 2 + 0.002]);
      for (const xOff of [-0.048, 0.048]) {
        addMesh(group, new THREE.CylinderGeometry(0.008, 0.008, 0.36, 12), handleMat, [xOff, h * 0.5, d / 2 + 0.022]);
      }
      break;
    }

    case 'wardrobe_sliding': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const frameMat = resolveSlot(materials, ['door_frames', 'metal'], '#252627', 0.5, 0.72, 2);
      const glassMat = resolveSlot(materials, ['glass'], '#5E5750', 0.12, 0.15, 1);
      const shelfMat = resolveSlot(materials, ['shelves', 'body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#252627', 0.5, 0.72, 2);

      const plinthH = 0.07;
      const bodyH = h - plinthH;
      const wallT = 0.03;
      addMesh(group, new THREE.BoxGeometry(w - 0.04, plinthH, d - 0.04), baseMat, [0, plinthH / 2, 0]);
      // Open-front carcass so interior shelves show subtly through tinted glass!
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, h - wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, plinthH + wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, bodyH, d), bodyMat, [-w / 2 + wallT / 2, plinthH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, bodyH, d), bodyMat, [w / 2 - wallT / 2, plinthH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2, bodyH, wallT), bodyMat, [0, plinthH + bodyH / 2, -d / 2 + wallT / 2]);
      // Interior shelves visible behind glass
      for (let i = 1; i <= 3; i++) {
        addMesh(group, new THREE.BoxGeometry(w - wallT * 2 - 0.02, 0.024, d - 0.12), shelfMat, [0, plinthH + i * (bodyH / 4), -0.02]);
      }
      // 3 Sliding framed glass doors
      const bayW = (w - 0.04) / 3;
      for (let i = 0; i < 3; i++) {
        const bx = -w / 2 + 0.02 + (i + 0.5) * bayW;
        const zOff = d / 2 - (i === 1 ? 0.045 : 0.022);
        addMesh(group, new THREE.BoxGeometry(bayW - 0.02, bodyH - 0.06, 0.01), glassMat, [bx, plinthH + bodyH / 2, zOff]);
        // Slim metal perimeter frame around each sliding door
        addMesh(group, new THREE.BoxGeometry(bayW, 0.032, 0.022), frameMat, [bx, h - 0.032, zOff]);
        addMesh(group, new THREE.BoxGeometry(bayW, 0.032, 0.022), frameMat, [bx, plinthH + 0.032, zOff]);
        addMesh(group, new THREE.BoxGeometry(0.028, bodyH - 0.04, 0.022), frameMat, [bx - bayW / 2 + 0.014, plinthH + bodyH / 2, zOff]);
        addMesh(group, new THREE.BoxGeometry(0.028, bodyH - 0.04, 0.022), frameMat, [bx + bayW / 2 - 0.014, plinthH + bodyH / 2, zOff]);
      }
      break;
    }

    case 'credenza_media': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#644734', 0.56, 0, 2);
      const doorMat = resolveSlot(materials, ['doors', 'wood'], '#644734', 0.56, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.88, 2);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#252627', 0.5, 0.72, 2);

      const legH = 0.18;
      const bodyH = h - legH;
      addFourLegs(group, w, d, legH, 0.1, 0.075, 0.016, baseMat);
      addMesh(group, new THREE.BoxGeometry(w - 0.2, 0.02, d - 0.15), baseMat, [0, legH - 0.01, 0]);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.01), bodyMat, [0, legH + bodyH / 2, -0.005]);
      addMesh(group, new THREE.BoxGeometry(w, 0.022, d + 0.016), bodyMat, [0, h - 0.011, 0.008]);
      addMesh(group, new THREE.BoxGeometry(w, 0.022, d + 0.016), bodyMat, [0, legH + 0.011, 0.008]);
      addMesh(group, new THREE.BoxGeometry(w - 0.04, bodyH - 0.044, 0.012), doorMat, [0, legH + bodyH / 2, d / 2]);
      const slats = 14;
      for (let i = 0; i < slats; i++) {
        const sx = -w / 2 + 0.07 + (i / (slats - 1)) * (w - 0.14);
        addMesh(group, new THREE.BoxGeometry(0.016, bodyH - 0.044, 0.014), doorMat, [sx, legH + bodyH / 2, d / 2 + 0.01]);
      }
      for (const xOff of [-0.05, 0.05]) {
        addMesh(group, new THREE.BoxGeometry(0.014, 0.14, 0.02), handleMat, [xOff, legH + bodyH * 0.58, d / 2 + 0.024]);
      }
      break;
    }

    case 'nightstand': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#F1EDE6', 0.45, 0, 2);
      const legMat = resolveSlot(materials, ['legs', 'body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.88, 2);

      const legH = 0.18;
      const bodyH = h - legH;
      const wallT = 0.022;
      const drawerH = bodyH * 0.44;
      addFourLegs(group, w, d, legH, 0.055, 0.055, 0.015, legMat);
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, legH + wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, h - wallT / 2, 0]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(wallT, bodyH, d), bodyMat, [side * (w / 2 - wallT / 2), legH + bodyH / 2, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2, bodyH, wallT), bodyMat, [0, legH + bodyH / 2, -d / 2 + wallT / 2]);
      const drawerCenterY = h - wallT - drawerH / 2;
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2 - 0.006, drawerH - 0.008, d - wallT), drawerMat, [0, drawerCenterY, 0.005]);
      addMesh(group, new THREE.BoxGeometry(0.1, 0.015, 0.022), handleMat, [0, drawerCenterY, d / 2 + 0.014]);
      break;
    }

    case 'cabinet_vitrine': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#2B2927', 0.55, 0.02, 2);
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#C6A47C', 0.6, 0, 2);
      const glassMat = resolveSlot(materials, ['glass'], '#DCE8EE', 0.08, 0.1, 1);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.88, 2);

      const lowerH = h * 0.34;
      const upperH = h - lowerH;
      const wallT = 0.03;
      // Closed lower cabinet base
      addMesh(group, new THREE.BoxGeometry(w, lowerH, d), bodyMat, [0, lowerH / 2, 0]);
      // Upper open-front vitrine box
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, h - wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, upperH, d), bodyMat, [-w / 2 + wallT / 2, lowerH + upperH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, upperH, d), bodyMat, [w / 2 - wallT / 2, lowerH + upperH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2, upperH, wallT), bodyMat, [0, lowerH + upperH / 2, -d / 2 + wallT / 2]);
      // Interior display shelves
      for (let i = 1; i <= 3; i++) {
        addMesh(group, new THREE.BoxGeometry(w - wallT * 2 - 0.01, 0.024, d - 0.08), shelfMat, [0, lowerH + i * (upperH / 4), -0.01]);
      }
      // Glass doors + vertical center mullion + brass pulls
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2, upperH - wallT * 2, 0.01), glassMat, [0, lowerH + upperH / 2, d / 2 - 0.015]);
      addMesh(group, new THREE.BoxGeometry(0.024, upperH, 0.022), bodyMat, [0, lowerH + upperH / 2, d / 2 - 0.01]);
      for (const xOff of [-0.04, 0.04]) {
        addMesh(group, new THREE.CylinderGeometry(0.007, 0.007, 0.14, 10), handleMat, [xOff, lowerH + 0.18, d / 2 + 0.015]);
        addMesh(group, new THREE.CylinderGeometry(0.007, 0.007, 0.1, 10), handleMat, [xOff, lowerH - 0.1, d / 2 + 0.015]);
      }
      break;
    }

    case 'bookshelf_open': {
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#C6A47C', 0.6, 0, 2);
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.5, 0.72, 2);

      const tiers = 5;
      const shelfT = 0.028;
      for (const x of [-w / 2 + 0.014, w / 2 - 0.014]) {
        for (const z of [-d / 2 + 0.014, d / 2 - 0.014]) {
          addMesh(group, new THREE.BoxGeometry(0.022, h, 0.022), frameMat, [x, h / 2, z]);
        }
      }
      const shelfYs: number[] = [];
      for (let i = 0; i < tiers; i++) {
        const y = 0.12 + (i / (tiers - 1)) * (h - 0.18);
        shelfYs.push(y);
        addMesh(group, new THREE.BoxGeometry(w - 0.02, shelfT, d - 0.02), shelfMat, [0, y, 0]);
      }
      const shelf3Top = shelfYs[2] + shelfT / 2;
      const bookColors = ['#4F6A52', '#CC6B3D', '#252C26', '#C8B89A'];
      bookColors.forEach((col, i) => {
        const bh = 0.22 - (i % 2) * 0.03;
        addMesh(group, new THREE.BoxGeometry(0.032, bh, d * 0.62), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }), [-w * 0.28 + i * 0.04, shelf3Top + bh / 2, 0]);
      });
      const shelf4Top = shelfYs[3] + shelfT / 2;
      addMesh(group, new THREE.CylinderGeometry(0.042, 0.062, 0.18, 20), new THREE.MeshStandardMaterial({ color: '#E3DACB', roughness: 0.65 }), [w * 0.22, shelf4Top + 0.09, 0]);
      break;
    }

    case 'shelf_low_modular': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#DDD0BC', 0.65, 0, 2);
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#C6A47C', 0.6, 0, 2);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#2B2927', 0.56, 0, 2);

      const plinthH = 0.08;
      const bodyH = h - plinthH;
      const t = 0.028;
      addMesh(group, new THREE.BoxGeometry(w - 0.06, plinthH, d - 0.06), baseMat, [0, plinthH / 2, 0]);
      // Top, bottom, left, right outer surround
      addMesh(group, new THREE.BoxGeometry(w, t, d), bodyMat, [0, h - t / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, t, d), bodyMat, [0, plinthH + t / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(t, bodyH, d), bodyMat, [-w / 2 + t / 2, plinthH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(t, bodyH, d), bodyMat, [w / 2 - t / 2, plinthH + bodyH / 2, 0]);
      // Center horizontal shelf + asymmetric vertical dividers
      addMesh(group, new THREE.BoxGeometry(w - t * 2, t, d - 0.01), shelfMat, [0, plinthH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(t, bodyH / 2, d - 0.01), shelfMat, [-w * 0.16, plinthH + bodyH * 0.75, 0]);
      addMesh(group, new THREE.BoxGeometry(t, bodyH / 2, d - 0.01), shelfMat, [w * 0.18, plinthH + bodyH * 0.25, 0]);
      break;
    }

    case 'dresser_6drawer': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#DDD0BC', 0.65, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#DDD0BC', 0.65, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#54453B', 0.38, 0.82, 2);
      const baseMat = resolveSlot(materials, ['base', 'metal'], '#252627', 0.5, 0.72, 2);

      const plinthH = 0.07;
      const bodyH = h - plinthH;
      addMesh(group, new THREE.BoxGeometry(w - 0.06, plinthH, d - 0.06), baseMat, [0, plinthH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.02), bodyMat, [0, plinthH + bodyH / 2, -0.01]);
      const colW = (w - 0.06) / 2;
      const rowH = (bodyH - 0.07) / 3;
      for (const ci of [0, 1]) {
        const cx = (ci === 0 ? -1 : 1) * (colW / 2 + 0.008);
        for (let ri = 0; ri < 3; ri++) {
          const cy = plinthH + 0.025 + (ri + 0.5) * rowH + ri * 0.01;
          addMesh(group, new THREE.BoxGeometry(colW - 0.008, rowH - 0.01, 0.018), drawerMat, [cx, cy, d / 2 - 0.004]);
          addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.022), handleMat, [cx, cy, d / 2 + 0.014]);
        }
      }
      break;
    }

    case 'floor_lamp': {
      const stemMat = resolveSlot(materials, ['frame', 'metal'], '#C2A05B', 0.3, 0.88, 2);
      const shadeMatBase = resolveSlot(materials, ['shade', 'fabric'], '#F5F2EB', 0.9, 0, 3);
      const baseMat = resolveSlot(materials, ['base', 'surface'], '#EFEFEB', 0.3, 0.02, 2);

      addMesh(group, new THREE.CylinderGeometry(0.145, 0.16, 0.06, 32), baseMat, [0, 0.03, 0]);
      const socketY = h - 0.22;
      addMesh(group, new THREE.CylinderGeometry(0.012, 0.016, socketY - 0.05, 16), stemMat, [0, (socketY + 0.05) / 2, 0]);
      addMesh(group, new THREE.CylinderGeometry(0.024, 0.024, 0.06, 16), stemMat, [0, socketY + 0.01, 0]);
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI * 2) / 3;
        addMesh(group, new THREE.BoxGeometry(0.18, 0.006, 0.006), stemMat, [Math.cos(ang) * 0.09, socketY + 0.02, Math.sin(ang) * 0.09], [0, -ang, 0]);
      }
      addMesh(group, new THREE.SphereGeometry(0.044, 18, 18), new THREE.MeshStandardMaterial({ color: '#FFF5E2', emissive: '#FFD59E', emissiveIntensity: 1.5 }), [0, socketY + 0.065, 0], [0, 0, 0], false, false);
      const shadeMat = shadeMatBase.clone();
      shadeMat.side = THREE.DoubleSide;
      shadeMat.emissive = new THREE.Color('#F6D7AE');
      shadeMat.emissiveIntensity = 0.34;
      addMesh(group, new THREE.CylinderGeometry(0.16, 0.21, 0.32, 36, 1, true), shadeMat, [0, h - 0.18, 0]);
      break;
    }

    case 'table_lamp_dome': {
      const shadeMat = resolveSlot(materials, ['shade', 'metal'], '#B86B49', 0.32, 0.85, 2);
      const baseMat = resolveSlot(materials, ['base', 'surface'], '#DFD4C2', 0.6, 0, 2);
      const r = Math.min(w, d) / 2;
      addMesh(group, new THREE.CylinderGeometry(r * 0.38, r * 0.48, h * 0.64, 28), baseMat, [0, h * 0.32, 0]);
      const dome = new THREE.SphereGeometry(r, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
      const dMat = shadeMat.clone();
      dMat.side = THREE.DoubleSide;
      addMesh(group, dome, dMat, [0, h * 0.58, 0]);
      addMesh(group, new THREE.SphereGeometry(0.045, 16, 16), new THREE.MeshStandardMaterial({ color: '#FFF4DF', emissive: '#FFD59E', emissiveIntensity: 1.4 }), [0, h * 0.62, 0], [0, 0, 0], false, false);
      break;
    }

    case 'pendant_light': {
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#C2A05B', 0.3, 0.88, 2);
      const globeMat = resolveSlot(materials, ['shade', 'fabric'], '#FAF8F2', 0.35, 0.05, 1);
      globeMat.emissive = new THREE.Color('#FFE8C2');
      globeMat.emissiveIntensity = 0.65;

      // Ceiling canopy + 2 vertical downrods + horizontal light bar
      addMesh(group, new THREE.BoxGeometry(w * 0.55, 0.025, 0.08), frameMat, [0, h - 0.012, 0]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.CylinderGeometry(0.008, 0.008, h - 0.14, 12), frameMat, [side * (w * 0.22), h / 2 + 0.05, 0]);
      }
      addMesh(group, new THREE.CylinderGeometry(0.012, 0.012, w, 16), frameMat, [0, 0.12, 0], [0, 0, Math.PI / 2]);
      // 3 Glowing frosted glass globes
      for (const frac of [-0.36, 0, 0.36]) {
        addMesh(group, new THREE.SphereGeometry(0.095, 24, 24), globeMat, [w * frac, 0.12, 0]);
      }
      break;
    }

    case 'area_rug': {
      const fieldMat = resolveSlot(materials, ['fabric'], '#EDE7DB', 0.96, 0, 3);
      const borderMat = resolveSlot(materials, ['accent'], '#CBB898', 0.96, 0, 3);
      addMesh(group, new THREE.BoxGeometry(w, 0.015, d), borderMat, [0, 0.0075, 0], [0, 0, 0], false, true);
      addMesh(group, new THREE.BoxGeometry(Math.max(0.2, w - 0.18), 0.017, Math.max(0.2, d - 0.18)), fieldMat, [0, 0.009, 0], [0, 0, 0], false, true);
      break;
    }

    case 'rug_round': {
      const fieldMat = resolveSlot(materials, ['fabric'], '#CBB898', 0.96, 0, 3);
      const borderMat = resolveSlot(materials, ['accent'], '#EDE7DB', 0.96, 0, 3);
      const r = Math.min(w, d) / 2;
      addMesh(group, new THREE.CylinderGeometry(r, r, 0.014, 48), borderMat, [0, 0.007, 0], [0, 0, 0], false, true);
      addMesh(group, new THREE.CylinderGeometry(Math.max(0.15, r - 0.11), Math.max(0.15, r - 0.11), 0.016, 48), fieldMat, [0, 0.009, 0], [0, 0, 0], false, true);
      break;
    }

    case 'potted_plant': {
      const potMat = resolveSlot(materials, ['surface'], '#DFD4C2', 0.72, 0, 2);
      const vesselProfile: THREE.Vector2[] = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.132, 0.0),
        new THREE.Vector2(0.145, 0.04),
        new THREE.Vector2(0.188, 0.22),
        new THREE.Vector2(0.198, 0.36),
        new THREE.Vector2(0.192, 0.435),
        new THREE.Vector2(0.182, 0.445),
        new THREE.Vector2(0.168, 0.438),
        new THREE.Vector2(0.164, 0.34),
        new THREE.Vector2(0.0, 0.34),
      ];
      addMesh(group, new THREE.LatheGeometry(vesselProfile, 40), potMat, [0, 0, 0]);

      const soilTex = getProceduralTexture('soil', '#3E3228', 3, 3);
      const soilMat = new THREE.MeshStandardMaterial({
        color: soilTex ? '#ffffff' : '#3E3228',
        map: soilTex ?? undefined,
        bumpMap: soilTex ?? undefined,
        bumpScale: 0.012,
        roughness: 0.98,
        metalness: 0.0,
      });
      const soilGeom = new THREE.SphereGeometry(0.172, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
      const posAttr = soilGeom.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        const radial = Math.hypot(vx, vz) / 0.172;
        const mound = Math.max(0, 1 - radial * radial);
        const ripple = Math.sin(vx * 36) * Math.cos(vz * 36) * 0.005 * mound;
        posAttr.setY(i, vy * 0.26 + ripple);
      }
      soilGeom.computeVertexNormals();
      addMesh(group, soilGeom, soilMat, [0, 0.375, 0], [0, 0, 0], false, true);

      const barkTex = getProceduralTexture('bark', '#6D5844', 1, 3);
      const barkMat = new THREE.MeshStandardMaterial({
        color: barkTex ? '#ffffff' : '#6D5844',
        map: barkTex ?? undefined,
        bumpMap: barkTex ?? undefined,
        bumpScale: 0.008,
        roughness: 0.92,
      });
      addMesh(group, new THREE.CylinderGeometry(0.028, 0.044, 0.09, 14), barkMat, [0, 0.415, 0]);

      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.33, 0),
        new THREE.Vector3(0.005, 0.48, 0.004),
        new THREE.Vector3(-0.012, 0.68, 0.01),
        new THREE.Vector3(0.01, 0.88, -0.005),
        new THREE.Vector3(0.015, 1.14, -0.01),
      ]);
      addMesh(group, new THREE.TubeGeometry(trunkCurve, 20, 0.022, 10, false), barkMat, [0, 0, 0]);

      const branches: [THREE.Vector3[], number][] = [
        [[new THREE.Vector3(-0.003, 0.78, 0.004), new THREE.Vector3(0.06, 0.9, 0.03), new THREE.Vector3(0.14, 1.06, 0.06)], 0.014],
        [[new THREE.Vector3(0.006, 0.84, -0.002), new THREE.Vector3(-0.07, 0.96, -0.03), new THREE.Vector3(-0.145, 1.12, -0.05)], 0.013],
        [[new THREE.Vector3(0.012, 0.92, -0.006), new THREE.Vector3(-0.03, 1.04, 0.06), new THREE.Vector3(-0.08, 1.16, 0.12)], 0.011],
        [[new THREE.Vector3(0.013, 0.96, -0.008), new THREE.Vector3(0.075, 1.08, -0.06), new THREE.Vector3(0.13, 1.2, -0.1)], 0.011],
      ];
      for (const [pts, radius] of branches) {
        addMesh(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, radius, 8, false), barkMat, [0, 0, 0]);
      }

      const leafTones = [
        new THREE.MeshStandardMaterial({ color: '#586E50', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: '#6E8565', roughness: 0.83 }),
        new THREE.MeshStandardMaterial({ color: '#829879', roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ color: '#4C6045', roughness: 0.86 }),
      ];
      const clusters: [number, number, number, number, number, number][] = [
        [0.015, 1.22, -0.01, 0.16, 0.13, 0.15],
        [0.04, 1.32, 0.02, 0.12, 0.1, 0.12],
        [-0.04, 1.29, -0.04, 0.13, 0.1, 0.12],
        [0.145, 1.09, 0.065, 0.14, 0.11, 0.13],
        [0.19, 1.15, 0.03, 0.11, 0.09, 0.11],
        [0.11, 1.03, 0.12, 0.11, 0.09, 0.1],
        [-0.15, 1.15, -0.055, 0.14, 0.11, 0.13],
        [-0.19, 1.2, -0.01, 0.11, 0.09, 0.11],
        [-0.12, 1.08, -0.11, 0.11, 0.09, 0.1],
        [-0.085, 1.18, 0.13, 0.13, 0.1, 0.12],
        [-0.02, 1.12, 0.15, 0.11, 0.09, 0.11],
        [0.135, 1.23, -0.1, 0.13, 0.1, 0.12],
        [0.07, 1.28, -0.11, 0.11, 0.09, 0.11],
        [0.0, 1.11, -0.08, 0.13, 0.11, 0.12],
      ];
      clusters.forEach(([cx, cy, cz, sx, sy, sz], idx) => {
        const leafMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leafTones[idx % leafTones.length]);
        leafMesh.position.set(cx, cy, cz);
        leafMesh.scale.set(sx, sy, sz);
        leafMesh.castShadow = true;
        leafMesh.receiveShadow = true;
        group.add(leafMesh);
      });
      break;
    }

    case 'plant_monstera': {
      const potMat = resolveSlot(materials, ['surface'], '#F0ECE3', 0.48, 0, 2);
      const standMat = resolveSlot(materials, ['base', 'wood'], '#C6A47C', 0.6, 0, 2);

      // Timber X-stand grounded at Y = 0
      for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        addMesh(group, new THREE.CylinderGeometry(0.016, 0.014, 0.36, 12), standMat, [Math.cos(ang) * 0.19, 0.18, Math.sin(ang) * 0.19]);
      }
      addMesh(group, new THREE.BoxGeometry(0.38, 0.024, 0.03), standMat, [0, 0.14, 0]);
      addMesh(group, new THREE.BoxGeometry(0.03, 0.024, 0.38), standMat, [0, 0.14, 0]);

      // Hollow ceramic cylindrical planter resting solidly in stand (y = 0.15..0.48)
      const potProfile: THREE.Vector2[] = [
        new THREE.Vector2(0.0, 0.15),
        new THREE.Vector2(0.165, 0.15),
        new THREE.Vector2(0.175, 0.475),
        new THREE.Vector2(0.16, 0.482),
        new THREE.Vector2(0.148, 0.47),
        new THREE.Vector2(0.145, 0.38),
        new THREE.Vector2(0.0, 0.38),
      ];
      addMesh(group, new THREE.LatheGeometry(potProfile, 36), potMat, [0, 0, 0]);

      // Recessed continuous organic soil dome
      const soilTex = getProceduralTexture('soil', '#3A2E25', 3, 3);
      const soilMat = new THREE.MeshStandardMaterial({
        color: soilTex ? '#ffffff' : '#3A2E25',
        map: soilTex ?? undefined,
        roughness: 0.98,
      });
      const soilGeom = new THREE.SphereGeometry(0.152, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.4);
      soilGeom.scale(1, 0.24, 1);
      addMesh(group, soilGeom, soilMat, [0, 0.42, 0], [0, 0, 0], false, true);

      // 7 Grounded arching green stems + broad tropical leaf blades
      const stemMat = new THREE.MeshStandardMaterial({ color: '#456343', roughness: 0.8 });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#3F6642', roughness: 0.65, side: THREE.DoubleSide });
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + 0.25;
        const reach = 0.2 + (i % 3) * 0.06;
        const tipY = 0.78 + (i % 3) * 0.14;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * 0.02, 0.38, Math.sin(ang) * 0.02),
          new THREE.Vector3(Math.cos(ang) * (reach * 0.5), tipY * 0.82, Math.sin(ang) * (reach * 0.5)),
          new THREE.Vector3(Math.cos(ang) * reach, tipY, Math.sin(ang) * reach),
        ]);
        addMesh(group, new THREE.TubeGeometry(curve, 12, 0.008, 8, false), stemMat, [0, 0, 0]);
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), leafMat);
        leaf.scale.set(1.25, 0.9, 1);
        leaf.position.set(Math.cos(ang) * (reach + 0.04), tipY + 0.01, Math.sin(ang) * (reach + 0.04));
        leaf.rotation.set(-Math.PI / 2 + 0.42, -ang, 0);
        leaf.castShadow = true;
        group.add(leaf);
      }
      break;
    }

    case 'mirror_floor': {
      const frameMat = resolveSlot(materials, ['frame', 'metal', 'wood'], '#C2A05B', 0.34, 0.55, 2);
      const backingMat = new THREE.MeshStandardMaterial({ color: '#4A4E4A', roughness: 0.88, metalness: 0.04 });
      const glassMat = makeReflectiveMirrorMaterial(roomEnv);
      const bevelMat = new THREE.MeshStandardMaterial({ color: '#DCE5E9', roughness: 0.14, metalness: 0.65 });
      const t = 0.036;
      const border = 0.036;
      const innerW = w - border * 2;
      const innerH = h - border * 2;

      // Outer structural frame centered at z = 0 (occupies z = -0.018..+0.018)
      addMesh(group, new THREE.BoxGeometry(w, border, t), frameMat, [0, h - border / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, border, t), frameMat, [0, border / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(border, innerH, t), frameMat, [-w / 2 + border / 2, h / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(border, innerH, t), frameMat, [w / 2 - border / 2, h / 2, 0]);

      // Subtle inner silver glass bevel rim catching studio specular highlights
      const bev = 0.008;
      addMesh(group, new THREE.BoxGeometry(innerW, bev, 0.01), bevelMat, [0, h - border - bev / 2, 0.009], [0, 0, 0], false, false);
      addMesh(group, new THREE.BoxGeometry(innerW, bev, 0.01), bevelMat, [0, border + bev / 2, 0.009], [0, 0, 0], false, false);
      addMesh(group, new THREE.BoxGeometry(bev, innerH, 0.01), bevelMat, [-innerW / 2 + bev / 2, h / 2, 0.009], [0, 0, 0], false, false);
      addMesh(group, new THREE.BoxGeometry(bev, innerH, 0.01), bevelMat, [innerW / 2 - bev / 2, h / 2, 0.009], [0, 0, 0], false, false);

      // Polished reflective silvered mirror surface facing cleanly forward (+Z)
      addMesh(group, new THREE.BoxGeometry(innerW - bev, innerH - bev, 0.008), glassMat, [0, h / 2, 0.006], [0, 0, 0], false, true);
      // Solid protective rear backing panel sits cleanly behind the glass (-Z)
      addMesh(group, new THREE.BoxGeometry(innerW, innerH, 0.01), backingMat, [0, h / 2, -0.008]);

      // Structurally sound rear easel kickstand positioned strictly behind the rear face (z <= -0.022)
      const hingeY = h * 0.72;
      const zTop = -t / 2 - 0.012;
      const zBot = -Math.min(0.36, Math.max(0.22, h * 0.2));
      const dxZ = Math.abs(zBot - zTop);
      const legLen = Math.hypot(hingeY, dxZ);
      const tiltRad = Math.atan2(dxZ, hingeY);
      const legW = Math.min(w * 0.66, w - 0.14);
      const midY = hingeY / 2;
      const midZ = (zTop + zBot) / 2;

      addMesh(group, new THREE.BoxGeometry(legW + 0.02, 0.026, 0.02), frameMat, [0, hingeY, -t / 2 - 0.01]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.BoxGeometry(0.02, legLen, 0.018), frameMat, [side * (legW / 2), midY, midZ], [tiltRad, 0, 0]);
      }
      const crossFrac = 0.25;
      const crossY = hingeY * crossFrac;
      const crossZ = zBot + (zTop - zBot) * crossFrac;
      addMesh(group, new THREE.BoxGeometry(legW, 0.018, 0.016), frameMat, [0, crossY, crossZ]);
      const tieLen = Math.max(0.04, Math.abs(crossZ - (-t / 2)));
      addMesh(group, new THREE.BoxGeometry(0.012, 0.012, tieLen), frameMat, [0, crossY, -t / 2 - tieLen / 2]);
      break;
    }

    case 'curtains_linen': {
      const fabricMat = resolveSlot(materials, ['fabric'], '#F5F2EB', 0.92, 0, 3);
      const rodMat = resolveSlot(materials, ['frame', 'metal'], '#C2A05B', 0.3, 0.88, 2);

      // Curtain rod + end finials
      addMesh(group, new THREE.CylinderGeometry(0.012, 0.012, w + 0.12, 16), rodMat, [0, h - 0.04, 0], [0, 0, Math.PI / 2]);
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.SphereGeometry(0.024, 14, 14), rodMat, [side * (w / 2 + 0.06), h - 0.04, 0]);
      }
      // Left & right pleated drapery panels framing the window opening cleanly
      const panelW = w * 0.28;
      const pleats = 5;
      for (const side of [-1, 1]) {
        const panelCenter = side * (w / 2 - panelW / 2);
        for (let p = 0; p < pleats; p++) {
          const px = panelCenter - panelW / 2 + ((p + 0.5) / pleats) * panelW;
          const pz = (p % 2 === 0 ? 1 : -1) * 0.022;
          addMesh(group, new THREE.CylinderGeometry(panelW / (pleats * 1.4), panelW / (pleats * 1.3), h - 0.07, 12), fabricMat, [px, (h - 0.07) / 2, pz]);
        }
      }
      break;
    }

    case 'wall_art': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);
      const artMat = resolveSlot(materials, ['accent'], '#CC6B3D', 0.85, 0, 2);
      const frameDepth = Math.max(0.038, d);
      const border = 0.032;
      addMesh(group, new THREE.BoxGeometry(w, border, frameDepth), frameMat, [0, h - border / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, border, frameDepth), frameMat, [0, border / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(border, h - border * 2, frameDepth), frameMat, [-w / 2 + border / 2, h / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(border, h - border * 2, frameDepth), frameMat, [w / 2 - border / 2, h / 2, 0]);
      const innerW = w - border * 2;
      const innerH = h - border * 2;
      addMesh(group, new THREE.BoxGeometry(innerW, innerH, 0.012), new THREE.MeshStandardMaterial({ color: '#F8F4EC', roughness: 0.9 }), [0, h / 2, -0.006]);
      addMesh(group, new THREE.PlaneGeometry(innerW * 0.48, innerH * 0.54), artMat, [-innerW * 0.1, h * 0.54, 0.002], [0, 0, 0], false, true);
      addMesh(group, new THREE.CircleGeometry(Math.min(innerW, innerH) * 0.2, 32), new THREE.MeshStandardMaterial({ color: '#252C26', roughness: 0.85 }), [innerW * 0.15, h * 0.42, 0.003], [0, 0, 0], false, true);
      break;
    }

    case 'ottoman_pouf': {
      const uphMat = resolveSlot(materials, ['upholstery'], '#B45638', 0.86, 0, 3);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#C6A47C', 0.6, 0, 2);
      const r = Math.min(w, d) / 2;
      addMesh(group, new THREE.CylinderGeometry(r * 0.84, r * 0.86, 0.055, 32), baseMat, [0, 0.0275, 0]);
      addMesh(group, new THREE.CylinderGeometry(r, r * 0.98, h - 0.11, 36), uphMat, [0, 0.055 + (h - 0.11) / 2, 0]);
      const cap = new THREE.SphereGeometry(r, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.24);
      cap.scale(1, 0.38, 1);
      addMesh(group, cap, uphMat, [0, h - 0.145, 0]);
      break;
    }

    case 'bed_bunk': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);
      const duvetMat = resolveSlot(materials, ['fabric'], '#F5F2EB', 0.9, 0, 3);
      const pillowMat = resolveSlot(materials, ['pillows'], '#FAF8F2', 0.92, 0, 2);
      const throwMat = resolveSlot(materials, ['accent'], '#6F8670', 0.88, 0, 2);

      const post = 0.064;
      const postX = w / 2 - post / 2;
      const postZ = d / 2 - post / 2;
      // 4 full-height timber corner posts grounded cleanly at Y = 0
      for (const px of [-postX, postX]) {
        for (const pz of [-postZ, postZ]) {
          addMesh(group, new THREE.BoxGeometry(post, h, post), frameMat, [px, h / 2, pz]);
        }
      }

      const lowerDeckY = 0.28;
      const upperDeckY = Math.max(1.16, h - 0.56);
      const railH = 0.145;
      const mattH = 0.18;

      // Both lower and upper sleeping assemblies: full perimeter rails, slatted platform base, thick mattress, pillow & foot throw
      for (const deckY of [lowerDeckY, upperDeckY]) {
        // 4 perimeter box rails securely joining all 4 corner posts
        addMesh(group, new THREE.BoxGeometry(w - post, railH, 0.036), frameMat, [0, deckY, -postZ]);
        addMesh(group, new THREE.BoxGeometry(w - post, railH, 0.036), frameMat, [0, deckY, postZ]);
        addMesh(group, new THREE.BoxGeometry(0.036, railH, d - post), frameMat, [-postX, deckY, 0]);
        addMesh(group, new THREE.BoxGeometry(0.036, railH, d - post), frameMat, [postX, deckY, 0]);

        // Recessed solid slatted platform base under each mattress
        const deckBaseY = deckY - railH / 2 + 0.035;
        addMesh(group, new THREE.BoxGeometry(w - post * 1.6, 0.036, d - post * 1.6), frameMat, [0, deckBaseY, 0]);

        // Thick tailored mattress + quilted duvet layer
        const mattCenterY = deckBaseY + 0.018 + mattH / 2;
        const mattTopY = deckBaseY + 0.018 + mattH;
        addMesh(group, new THREE.BoxGeometry(w - post * 1.8, mattH, d - post * 1.8), duvetMat, [0, mattCenterY, 0]);
        // Pillow & folded foot blanket throw
        addMesh(group, new THREE.BoxGeometry(w * 0.62, 0.11, 0.34), pillowMat, [0, mattTopY + 0.045, -d / 2 + 0.3], [0.12, 0, 0]);
        addMesh(group, new THREE.BoxGeometry(w - post * 1.7, 0.032, d * 0.27), throwMat, [0, mattTopY + 0.012, d * 0.27]);
      }

      // Headboard & footboard slats connecting solidly into corner posts on both levels
      for (const endZ of [-postZ, postZ]) {
        addMesh(group, new THREE.BoxGeometry(w - post, 0.06, 0.03), frameMat, [0, lowerDeckY + 0.23, endZ]);
        addMesh(group, new THREE.BoxGeometry(w - post, 0.06, 0.03), frameMat, [0, lowerDeckY + 0.35, endZ]);
        addMesh(group, new THREE.BoxGeometry(w - post, 0.06, 0.03), frameMat, [0, upperDeckY + 0.26, endZ]);
        addMesh(group, new THREE.BoxGeometry(w - post, 0.06, 0.03), frameMat, [0, upperDeckY + 0.4, endZ]);
      }

      // Ladder geometry anchored flush to the foot-right bay
      const ladderGapZ = d / 2 - 0.48;
      const ladderZ1 = postZ; // aligns flush with the foot-right corner post
      const ladderZ2 = ladderGapZ;
      const ladderX = w / 2 + 0.016;
      const ladderH = upperDeckY + 0.24;

      // Upper safety guardrails along back + front (with vertical stanchion post at ladderGapZ so nothing floats!)
      addMesh(group, new THREE.BoxGeometry(0.032, 0.055, d - post), frameMat, [-postX, upperDeckY + 0.26, 0]);
      addMesh(group, new THREE.BoxGeometry(0.032, 0.055, d - post), frameMat, [-postX, upperDeckY + 0.4, 0]);

      const frontGuardLen = ladderGapZ - (-postZ);
      const frontGuardZ = (-postZ + ladderGapZ) / 2;
      addMesh(group, new THREE.BoxGeometry(0.032, 0.055, frontGuardLen), frameMat, [postX, upperDeckY + 0.26, frontGuardZ]);
      addMesh(group, new THREE.BoxGeometry(0.032, 0.055, frontGuardLen), frameMat, [postX, upperDeckY + 0.4, frontGuardZ]);
      // Vertical guardrail stanchion post connecting front guardrails solidly down to the upper right side rail
      addMesh(group, new THREE.BoxGeometry(0.038, 0.46, 0.038), frameMat, [postX, upperDeckY + 0.2, ladderGapZ]);

      // Climbing ladder rails grounded at Y = 0 and bolted into lower & upper side rails with mounting brackets
      addMesh(group, new THREE.BoxGeometry(0.032, ladderH, 0.044), frameMat, [ladderX, ladderH / 2, ladderZ1]);
      addMesh(group, new THREE.BoxGeometry(0.032, ladderH, 0.044), frameMat, [ladderX, ladderH / 2, ladderZ2]);
      // Horizontal mounting brackets joining both ladder rails directly into the lower and upper bed side rails
      for (const mountY of [lowerDeckY, upperDeckY]) {
        for (const mz of [ladderZ1, ladderZ2]) {
          addMesh(group, new THREE.BoxGeometry(0.065, 0.042, 0.042), frameMat, [w / 2 - 0.008, mountY, mz]);
        }
      }
      // 4 flat wide climbing rungs embedded solidly into both ladder rails (zero gaps)
      const rungSpan = Math.abs(ladderZ1 - ladderZ2) + 0.02;
      const rungMidZ = (ladderZ1 + ladderZ2) / 2;
      for (let r = 1; r <= 4; r++) {
        const ry = 0.26 + (r - 1) * ((upperDeckY - 0.16) / 3);
        addMesh(group, new THREE.BoxGeometry(0.028, 0.028, rungSpan), frameMat, [ladderX, ry, rungMidZ]);
      }
      break;
    }

    case 'bed_loft': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.6, 0, 2);
      const deskMat = resolveSlot(materials, ['desktop', 'wood'], '#DDD0BC', 0.58, 0, 2);
      const duvetMat = resolveSlot(materials, ['fabric'], '#F5F2EB', 0.9, 0, 3);
      const throwMat = resolveSlot(materials, ['accent'], '#CC6B3D', 0.88, 0, 2);

      const post = 0.064;
      const postX = w / 2 - post / 2;
      const postZ = d / 2 - post / 2;
      for (const px of [-postX, postX]) {
        for (const pz of [-postZ, postZ]) {
          addMesh(group, new THREE.BoxGeometry(post, h, post), frameMat, [px, h / 2, pz]);
        }
      }

      const upperY = Math.max(1.36, h - 0.52);
      const railH = 0.15;
      const mattH = 0.175;
      // Upper loft bed perimeter rails + solid bed deck + mattress + pillow + throw
      addMesh(group, new THREE.BoxGeometry(w - post, railH, 0.036), frameMat, [0, upperY, -postZ]);
      addMesh(group, new THREE.BoxGeometry(w - post, railH, 0.036), frameMat, [0, upperY, postZ]);
      addMesh(group, new THREE.BoxGeometry(0.036, railH, d - post), frameMat, [-postX, upperY, 0]);
      addMesh(group, new THREE.BoxGeometry(0.036, railH, d - post), frameMat, [postX, upperY, 0]);
      const deckBaseY = upperY - railH / 2 + 0.035;
      addMesh(group, new THREE.BoxGeometry(w - post * 1.6, 0.036, d - post * 1.6), frameMat, [0, deckBaseY, 0]);
      const mattCenterY = deckBaseY + 0.018 + mattH / 2;
      const mattTopY = deckBaseY + 0.018 + mattH;
      addMesh(group, new THREE.BoxGeometry(w - post * 1.8, mattH, d - post * 1.8), duvetMat, [0, mattCenterY, 0]);
      addMesh(group, new THREE.BoxGeometry(w * 0.62, 0.1, 0.34), new THREE.MeshStandardMaterial({ color: '#FAF8F2', roughness: 0.92 }), [0, mattTopY + 0.045, -d / 2 + 0.3], [0.12, 0, 0]);
      addMesh(group, new THREE.BoxGeometry(w - post * 1.7, 0.032, d * 0.28), throwMat, [0, mattTopY + 0.012, d * 0.26]);

      // Full-length guardrails + vertical guardrail stanchion at the ladder opening
      const ladderGapZ = d / 2 - 0.48;
      const frontGuardLen = ladderGapZ - (-postZ);
      const frontGuardZ = (-postZ + ladderGapZ) / 2;
      addMesh(group, new THREE.BoxGeometry(0.032, 0.052, d - post), frameMat, [-postX, upperY + 0.26, 0]);
      addMesh(group, new THREE.BoxGeometry(0.032, 0.052, d - post), frameMat, [-postX, upperY + 0.39, 0]);
      addMesh(group, new THREE.BoxGeometry(0.032, 0.052, frontGuardLen), frameMat, [postX, upperY + 0.26, frontGuardZ]);
      addMesh(group, new THREE.BoxGeometry(0.032, 0.052, frontGuardLen), frameMat, [postX, upperY + 0.39, frontGuardZ]);
      addMesh(group, new THREE.BoxGeometry(0.038, 0.45, 0.038), frameMat, [postX, upperY + 0.19, ladderGapZ]);
      addMesh(group, new THREE.BoxGeometry(w - post, 0.052, 0.032), frameMat, [0, upperY + 0.28, -postZ]);
      addMesh(group, new THREE.BoxGeometry(w - post, 0.052, 0.032), frameMat, [0, upperY + 0.28, postZ]);

      // Structurally grounded under-loft study desk with full side legs, rear stretcher & supported upper shelf
      const deskY = 0.74;
      const deskD = d * 0.5;
      const deskCenterZ = -d / 2 + post + deskD / 2;
      const deskFrontZ = -d / 2 + post + deskD - 0.025;
      addMesh(group, new THREE.BoxGeometry(w - post, 0.04, deskD), deskMat, [0, deskY, deskCenterZ]);
      // Grounded front desk legs + side stretcher rails connecting cleanly to rear corner posts
      for (const sx of [-postX, postX]) {
        addMesh(group, new THREE.BoxGeometry(0.042, deskY, 0.042), frameMat, [sx, deskY / 2, deskFrontZ]);
        addMesh(group, new THREE.BoxGeometry(0.032, 0.055, deskD), frameMat, [sx, deskY - 0.04, deskCenterZ]);
        addMesh(group, new THREE.BoxGeometry(0.032, 0.04, deskD), frameMat, [sx, 0.18, deskCenterZ]);
      }
      addMesh(group, new THREE.BoxGeometry(w - post, 0.12, 0.024), frameMat, [0, deskY - 0.08, -postZ]);
      // Supported study shelf mounted on vertical shelf uprights resting directly on the desktop
      const shelfY = deskY + 0.34;
      const shelfD = 0.24;
      const shelfZ = -d / 2 + post + shelfD / 2;
      addMesh(group, new THREE.BoxGeometry(w - post, 0.03, shelfD), deskMat, [0, shelfY, shelfZ]);
      for (const sx of [-postX, postX]) {
        addMesh(group, new THREE.BoxGeometry(0.032, 0.34, shelfD - 0.02), frameMat, [sx, deskY + 0.17, shelfZ]);
      }

      // Flush-mounted climbing ladder bolted into the upper rail & grounded at Y = 0
      const ladderX = w / 2 + 0.016;
      const lz1 = postZ;
      const lz2 = ladderGapZ;
      const ladderH = upperY + 0.22;
      addMesh(group, new THREE.BoxGeometry(0.032, ladderH, 0.044), frameMat, [ladderX, ladderH / 2, lz1]);
      addMesh(group, new THREE.BoxGeometry(0.032, ladderH, 0.044), frameMat, [ladderX, ladderH / 2, lz2]);
      for (const mountY of [0.3, upperY]) {
        for (const mz of [lz1, lz2]) {
          addMesh(group, new THREE.BoxGeometry(0.065, 0.042, 0.042), frameMat, [w / 2 - 0.008, mountY, mz]);
        }
      }
      const rungSpan = Math.abs(lz1 - lz2) + 0.02;
      const rungMidZ = (lz1 + lz2) / 2;
      for (let r = 1; r <= 5; r++) {
        const ry = 0.24 + (r - 1) * ((upperY - 0.12) / 4);
        addMesh(group, new THREE.BoxGeometry(0.028, 0.028, rungSpan), frameMat, [ladderX, ry, rungMidZ]);
      }
      break;
    }

    case 'chest_tall': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#F1EDE6', 0.5, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#252627', 0.42, 0.65, 2);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#644734', 0.58, 0, 2);

      const plinthH = 0.08;
      const bodyH = h - plinthH;
      addMesh(group, new THREE.BoxGeometry(w - 0.06, plinthH, d - 0.06), baseMat, [0, plinthH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.02), bodyMat, [0, plinthH + bodyH / 2, -0.01]);
      const rows = 5;
      const rowH = (bodyH - 0.08) / rows;
      for (let i = 0; i < rows; i++) {
        const cy = plinthH + 0.02 + (i + 0.5) * rowH + i * 0.01;
        addMesh(group, new THREE.BoxGeometry(w - 0.04, rowH - 0.008, 0.018), drawerMat, [0, cy, d / 2 - 0.004]);
        for (const side of [-1, 1]) {
          addMesh(group, new THREE.BoxGeometry(0.11, 0.014, 0.022), handleMat, [side * (w * 0.24), cy, d / 2 + 0.014]);
        }
      }
      break;
    }

    case 'bedroom_bench': {
      const seatMat = resolveSlot(materials, ['seat', 'upholstery'], '#DDD4C3', 0.92, 0, 3);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#644734', 0.56, 0, 2);
      const pillowMat = resolveSlot(materials, ['pillows', 'accent'], '#CC6B3D', 0.86, 0, 2);

      const legH = h - 0.16;
      addFourLegs(group, w, d, legH, 0.08, 0.07, 0.022, legMat, 0.035);
      // Timber apron & lower stretcher bar
      addMesh(group, new THREE.BoxGeometry(w - 0.08, 0.05, d - 0.08), legMat, [0, legH + 0.025, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.18, 0.024, 0.028), legMat, [0, 0.14, 0]);
      // Tailored upholstered bench cushion
      addMesh(group, new THREE.BoxGeometry(w, 0.115, d), seatMat, [0, legH + 0.105, 0]);
      // Twin cylindrical end bolsters
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.CylinderGeometry(0.065, 0.065, d - 0.06, 20), pillowMat, [side * (w / 2 - 0.09), h + 0.045, 0], [Math.PI / 2, 0, 0]);
      }
      break;
    }

    case 'dustbin_pedal': {
      const bodyMat = resolveSlot(materials, ['body', 'metal'], '#C8CCD0', 0.32, 0.65, 2);
      const lidMat = resolveSlot(materials, ['surface', 'metal'], '#252627', 0.45, 0.45, 2);
      const pedalMat = resolveSlot(materials, ['handles', 'metal'], '#252627', 0.35, 0.72, 2);
      const r = Math.min(w, d) / 2;
      const bodyH = h * 0.86;
      // Non-slip dark rubber base ring
      addMesh(group, new THREE.CylinderGeometry(r * 0.98, r, 0.024, 32), darkSeam, [0, 0.012, 0]);
      // Main cylindrical waste bin canister
      addMesh(group, new THREE.CylinderGeometry(r * 0.96, r * 0.93, bodyH, 32), bodyMat, [0, 0.024 + bodyH / 2, 0]);
      // Inner rim collar
      addMesh(group, new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.022, 32), darkSeam, [0, 0.024 + bodyH + 0.008, 0]);
      // Slightly domed hinged lid
      const lid = new THREE.SphereGeometry(r * 0.96, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.22);
      lid.scale(1, 0.45, 1);
      addMesh(group, lid, lidMat, [0, 0.024 + bodyH - 0.02, 0]);
      // Rear metal hinge knuckle
      addMesh(group, new THREE.BoxGeometry(0.055, 0.045, 0.032), pedalMat, [0, bodyH + 0.02, -r * 0.96]);
      // Projecting front foot pedal + recessed slot
      addMesh(group, new THREE.BoxGeometry(0.095, 0.048, 0.026), darkSeam, [0, 0.045, r * 0.92]);
      addMesh(group, new THREE.BoxGeometry(0.082, 0.016, 0.068), pedalMat, [0, 0.032, r + 0.022]);
      break;
    }

    case 'laundry_basket': {
      const weaveMat = resolveSlot(materials, ['body', 'wood'], '#C9B18F', 0.85, 0, 3);
      const linerMat = resolveSlot(materials, ['fabric'], '#F2ECE2', 0.94, 0, 3);
      const rTop = Math.min(w, d) / 2;
      const rBot = rTop * 0.78;
      // Tapered slatted hamper body
      addMesh(group, new THREE.CylinderGeometry(rTop, rBot, h - 0.05, 28, 1, false), weaveMat, [0, (h - 0.05) / 2, 0]);
      // Woven vertical ribs around exterior
      const ribs = 16;
      for (let i = 0; i < ribs; i++) {
        const ang = (i / ribs) * Math.PI * 2;
        const rMid = (rTop + rBot) / 2;
        addMesh(group, new THREE.CylinderGeometry(0.009, 0.008, h - 0.06, 6), weaveMat, [Math.cos(ang) * rMid, (h - 0.05) / 2, Math.sin(ang) * rMid]);
      }
      // Top rim collar + folded linen liner cuff peeking neatly at the top
      addMesh(group, new THREE.TorusGeometry(rTop * 0.98, 0.016, 10, 32), weaveMat, [0, h - 0.045, 0], [Math.PI / 2, 0, 0]);
      addMesh(group, new THREE.CylinderGeometry(rTop * 0.92, rTop * 0.88, 0.09, 28), linerMat, [0, h - 0.055, 0]);
      // Twin side rope/leather carry handles
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.TorusGeometry(0.048, 0.01, 8, 16, Math.PI), darkSeam, [side * (rTop + 0.005), h - 0.14, 0], [0, side * Math.PI / 2, 0]);
      }
      break;
    }

    case 'storage_cabinet': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#EFE9DD', 0.65, 0, 2);
      const doorMat = resolveSlot(materials, ['doors', 'wood'], '#8FA68B', 0.65, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#252627', 0.4, 0.7, 2);
      const baseMat = resolveSlot(materials, ['base', 'wood'], '#644734', 0.58, 0, 2);

      const plinthH = 0.08;
      const bodyH = h - plinthH;
      addMesh(group, new THREE.BoxGeometry(w - 0.05, plinthH, d - 0.05), baseMat, [0, plinthH / 2, -0.01]);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.02), bodyMat, [0, plinthH + bodyH / 2, -0.01]);
      const doorW = w / 2 - 0.012;
      for (const side of [-1, 1]) {
        const dx = side * (doorW / 2 + 0.006);
        addMesh(group, new THREE.BoxGeometry(doorW, bodyH - 0.03, 0.02), doorMat, [dx, plinthH + bodyH / 2, d / 2 - 0.006]);
        addMesh(group, new THREE.BoxGeometry(0.016, 0.24, 0.024), handleMat, [side * 0.045, h * 0.52, d / 2 + 0.014]);
      }
      addMesh(group, new THREE.BoxGeometry(0.008, bodyH - 0.03, 0.012), darkSeam, [0, plinthH + bodyH / 2, d / 2 + 0.001]);
      break;
    }

    case 'shoe_rack': {
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#252627', 0.45, 0.65, 2);
      const shelfMat = resolveSlot(materials, ['shelves', 'wood'], '#C6A47C', 0.6, 0, 2);

      // Left & right side frame uprights + cross braces
      for (const side of [-1, 1]) {
        const lx = side * (w / 2 - 0.018);
        addMesh(group, new THREE.BoxGeometry(0.024, h, 0.024), frameMat, [lx, h / 2, -d / 2 + 0.02]);
        addMesh(group, new THREE.BoxGeometry(0.024, h, 0.024), frameMat, [lx, h / 2, d / 2 - 0.02]);
        addMesh(group, new THREE.BoxGeometry(0.024, 0.022, d - 0.04), frameMat, [lx, 0.04, 0]);
        addMesh(group, new THREE.BoxGeometry(0.024, 0.022, d - 0.04), frameMat, [lx, h - 0.02, 0]);
      }
      // Solid top bench / tray cap
      addMesh(group, new THREE.BoxGeometry(w, 0.028, d), shelfMat, [0, h - 0.014, 0]);
      // 3 slatted shoe tiers with side steel support rails connecting front & rear posts so zero slats float
      for (let t = 0; t < 3; t++) {
        const ty = 0.14 + t * ((h - 0.28) / 2.2);
        for (const side of [-1, 1]) {
          addMesh(group, new THREE.BoxGeometry(0.02, 0.02, d - 0.04), frameMat, [side * (w / 2 - 0.018), ty - 0.008, 0], [0.08, 0, 0]);
        }
        for (const zFrac of [-0.28, 0, 0.28]) {
          addMesh(group, new THREE.BoxGeometry(w - 0.032, 0.014, 0.048), shelfMat, [0, ty - zFrac * d * Math.sin(0.08), zFrac * d], [0.08, 0, 0]);
        }
        addMesh(group, new THREE.BoxGeometry(w - 0.032, 0.026, 0.014), frameMat, [0, ty + 0.022, -d / 2 + 0.02]);
      }
      break;
    }

    case 'storage_boxes': {
      const boxMat = resolveSlot(materials, ['body', 'fabric'], '#DDD4C3', 0.86, 0, 3);
      const lidMat = resolveSlot(materials, ['accent', 'wood'], '#6F8670', 0.72, 0, 2);

      const singleW = w * 0.47;
      const singleH = h * 0.48;
      const singleD = d * 0.92;
      const positions: [number, number, number, number][] = [
        [-w * 0.25, singleH / 2, 0, 0],
        [w * 0.25, singleH / 2, 0, 0.04],
        [-w * 0.04, singleH + singleH / 2 + 0.008, -0.01, -0.05],
      ];
      for (const [bx, by, bz, rotY] of positions) {
        const boxGroup = new THREE.Group();
        boxGroup.position.set(bx, by, bz);
        boxGroup.rotation.y = rotY;
        addMesh(boxGroup, new THREE.BoxGeometry(singleW, singleH - 0.03, singleD), boxMat, [0, -0.01, 0]);
        addMesh(boxGroup, new THREE.BoxGeometry(singleW + 0.014, 0.036, singleD + 0.014), lidMat, [0, singleH / 2 - 0.012, 0]);
        addMesh(boxGroup, new THREE.BoxGeometry(0.085, 0.022, 0.012), darkSeam, [0, 0.02, singleD / 2 + 0.002]);
        group.add(boxGroup);
      }
      break;
    }

    case 'sideboard_buffet': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#644734', 0.56, 0, 2);
      const doorMat = resolveSlot(materials, ['doors', 'wood'], '#C6A47C', 0.6, 0, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.75, 2);
      const legMat = resolveSlot(materials, ['legs', 'metal'], '#252627', 0.45, 0.68, 2);

      const legH = 0.2;
      const bodyH = h - legH;
      addFourLegs(group, w, d, legH, 0.1, 0.08, 0.018, legMat, 0.04);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.018), bodyMat, [0, legH + bodyH / 2, -0.009]);
      const doorW = (w - 0.06) / 4;
      for (let i = 0; i < 4; i++) {
        const dx = -w / 2 + 0.03 + (i + 0.5) * doorW;
        addMesh(group, new THREE.BoxGeometry(doorW - 0.008, bodyH - 0.035, 0.018), doorMat, [dx, legH + bodyH / 2, d / 2 - 0.004]);
        addMesh(group, new THREE.BoxGeometry(0.11, 0.014, 0.022), handleMat, [dx, h - 0.09, d / 2 + 0.012]);
      }
      break;
    }

    case 'study_table': {
      const topMat = resolveSlot(materials, ['desktop', 'wood'], '#C6A47C', 0.6, 0, 2);
      const legMat = resolveSlot(materials, ['legs', 'wood'], '#C6A47C', 0.6, 0, 2);
      const accentMat = resolveSlot(materials, ['accent', 'metal'], '#4F6A52', 0.72, 0.1, 2);

      const topH = 0.032;
      const legH = h - topH - 0.12;
      const deskTopY = legH + topH / 2;
      addFourLegs(group, w, d, legH, 0.07, 0.07, 0.02, legMat, 0.045);
      addMesh(group, new THREE.BoxGeometry(w, topH, d), topMat, [0, deskTopY, 0]);
      // Modesty back rail + raised rear study organizer shelf
      addMesh(group, new THREE.BoxGeometry(w - 0.14, 0.09, 0.02), legMat, [0, legH - 0.045, -d / 2 + 0.07]);
      addMesh(group, new THREE.BoxGeometry(w - 0.04, 0.12, 0.02), accentMat, [0, deskTopY + topH / 2 + 0.06, -d / 2 + 0.02]);
      addMesh(group, new THREE.BoxGeometry(w - 0.04, 0.022, 0.16), topMat, [0, deskTopY + topH / 2 + 0.12, -d / 2 + 0.09]);
      break;
    }

    case 'filing_cabinet': {
      const bodyMat = resolveSlot(materials, ['body', 'metal'], '#3A423C', 0.45, 0.45, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'metal'], '#F1EDE6', 0.55, 0.15, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.78, 2);

      const wheelH = 0.05;
      const bodyH = h - wheelH;
      for (const cx of [-w / 2 + 0.06, w / 2 - 0.06]) {
        for (const cz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addMesh(group, new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), darkSeam, [cx, 0.024, cz], [0, 0, Math.PI / 2]);
        }
      }
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.02), bodyMat, [0, wheelH + bodyH / 2, -0.01]);
      // Top utility drawer + deep lower file drawer
      const topH = bodyH * 0.34;
      const botH = bodyH * 0.56;
      const botY = wheelH + 0.03 + botH / 2;
      const topY = wheelH + 0.05 + botH + topH / 2;
      addMesh(group, new THREE.BoxGeometry(w - 0.03, botH, 0.018), drawerMat, [0, botY, d / 2 - 0.004]);
      addMesh(group, new THREE.BoxGeometry(w - 0.03, topH, 0.018), drawerMat, [0, topY, d / 2 - 0.004]);
      addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.022), handleMat, [0, botY + 0.04, d / 2 + 0.014]);
      addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.022), handleMat, [0, topY, d / 2 + 0.014]);
      // Top-right cylinder key lock
      addMesh(group, new THREE.CylinderGeometry(0.012, 0.012, 0.014, 14), handleMat, [w / 2 - 0.055, h - 0.055, d / 2 + 0.006], [Math.PI / 2, 0, 0]);
      break;
    }

    case 'tv_console': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#5D402D', 0.56, 0, 2);
      const drawerMat = resolveSlot(materials, ['drawers', 'wood'], '#C6A47C', 0.6, 0, 2);
      const legMat = resolveSlot(materials, ['legs', 'metal'], '#252627', 0.45, 0.68, 2);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.78, 2);

      const legH = 0.15;
      const bodyH = h - legH;
      const wallT = 0.026;
      // Sled metal legs
      for (const side of [-1, 1]) {
        const lx = side * (w / 2 - 0.14);
        addMesh(group, new THREE.BoxGeometry(0.024, legH, 0.024), legMat, [lx, legH / 2, -d / 2 + 0.05]);
        addMesh(group, new THREE.BoxGeometry(0.024, legH, 0.024), legMat, [lx, legH / 2, d / 2 - 0.05]);
        addMesh(group, new THREE.BoxGeometry(0.024, 0.02, d - 0.08), legMat, [lx, 0.01, 0]);
      }
      // Open-center lowboard shell
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, h - wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w, wallT, d), bodyMat, [0, legH + wallT / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, bodyH, d), bodyMat, [-w / 2 + wallT / 2, legH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(wallT, bodyH, d), bodyMat, [w / 2 - wallT / 2, legH + bodyH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - wallT * 2, bodyH, wallT), bodyMat, [0, legH + bodyH / 2, -d / 2 + wallT / 2]);
      // Center open AV bay shelf
      const sideBayW = w * 0.31;
      addMesh(group, new THREE.BoxGeometry(w - sideBayW * 2 - 0.04, 0.02, d - 0.06), bodyMat, [0, legH + bodyH / 2, 0]);
      // Flanking left & right enclosed drawers
      for (const side of [-1, 1]) {
        const bx = side * (w / 2 - wallT - sideBayW / 2);
        addMesh(group, new THREE.BoxGeometry(sideBayW - 0.01, bodyH - wallT * 2 - 0.01, d - wallT), drawerMat, [bx, legH + bodyH / 2, 0.008]);
        addMesh(group, new THREE.BoxGeometry(0.14, 0.014, 0.022), handleMat, [bx, legH + bodyH * 0.56, d / 2 + 0.012]);
      }
      break;
    }

    case 'bathroom_vanity': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#C6A47C', 0.6, 0, 2);
      const topMat = resolveSlot(materials, ['surface'], '#F4F2EE', 0.25, 0.04, 2);
      const hardwareMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.28, 0.78, 2);
      const ceramicMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.14, metalness: 0.04 });

      const legH = 0.18;
      const topH = 0.036;
      const bodyH = h - legH - topH;
      addFourLegs(group, w, d, legH, 0.06, 0.06, 0.018, hardwareMat);
      addMesh(group, new THREE.BoxGeometry(w, bodyH, d - 0.02), bodyMat, [0, legH + bodyH / 2, -0.01]);
      // Twin drawer fronts with vertical flutes & pulls
      const halfH = (bodyH - 0.04) / 2;
      for (let i = 0; i < 2; i++) {
        const dy = legH + 0.015 + (i + 0.5) * halfH + i * 0.01;
        addMesh(group, new THREE.BoxGeometry(w - 0.03, halfH - 0.008, 0.018), bodyMat, [0, dy, d / 2 - 0.004]);
        addMesh(group, new THREE.BoxGeometry(0.16, 0.014, 0.022), hardwareMat, [0, dy, d / 2 + 0.014]);
      }
      // Honed stone countertop slab
      const counterY = h - topH / 2;
      addMesh(group, new THREE.BoxGeometry(w + 0.02, topH, d + 0.02), topMat, [0, counterY, 0]);
      // Sculpted ceramic vessel sink basin sitting cleanly on counter
      const basinR = Math.min(w * 0.24, d * 0.34, 0.22);
      addMesh(group, new THREE.CylinderGeometry(basinR, basinR * 0.78, 0.12, 32), ceramicMat, [0, h + 0.06, 0.03]);
      addMesh(group, new THREE.CylinderGeometry(basinR * 0.84, basinR * 0.64, 0.02, 28), new THREE.MeshStandardMaterial({ color: '#E8ECEF', roughness: 0.2 }), [0, h + 0.115, 0.03]);
      addMesh(group, new THREE.CylinderGeometry(0.02, 0.02, 0.01, 16), hardwareMat, [0, h + 0.122, 0.03]);
      // Curved gooseneck bathroom faucet behind basin
      const faucetZ = -d / 2 + 0.08;
      const spoutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, h, faucetZ),
        new THREE.Vector3(0, h + 0.22, faucetZ),
        new THREE.Vector3(0, h + 0.25, faucetZ + 0.09),
        new THREE.Vector3(0, h + 0.19, faucetZ + 0.13),
      ]);
      addMesh(group, new THREE.TubeGeometry(spoutCurve, 16, 0.011, 10, false), hardwareMat, [0, 0, 0]);
      addMesh(group, new THREE.CylinderGeometry(0.022, 0.024, 0.025, 16), hardwareMat, [0, h + 0.012, faucetZ]);
      addMesh(group, new THREE.BoxGeometry(0.065, 0.012, 0.016), hardwareMat, [0.04, h + 0.06, faucetZ]);
      break;
    }

    case 'bathroom_cabinet': {
      const bodyMat = resolveSlot(materials, ['body', 'wood'], '#F1EDE6', 0.55, 0, 2);
      const doorMat = resolveSlot(materials, ['doors', 'wood'], '#8FA68B', 0.65, 0, 2);
      const glassMat = resolveSlot(materials, ['glass'], '#DCE8EE', 0.12, 0.1, 1);
      const handleMat = resolveSlot(materials, ['handles', 'metal'], '#C2A05B', 0.3, 0.78, 2);

      const legH = 0.1;
      const bodyH = h - legH;
      const lowerH = bodyH * 0.4;
      const upperH = bodyH - lowerH;
      addFourLegs(group, w, d, legH, 0.045, 0.045, 0.014, handleMat);
      // Lower closed towel cabinet
      addMesh(group, new THREE.BoxGeometry(w, lowerH, d), bodyMat, [0, legH + lowerH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - 0.03, lowerH - 0.03, 0.018), doorMat, [0, legH + lowerH / 2, d / 2 + 0.002]);
      addMesh(group, new THREE.BoxGeometry(0.11, 0.014, 0.02), handleMat, [0, legH + lowerH - 0.07, d / 2 + 0.018]);
      // Upper open-front glazed linen cabinet
      const t = 0.024;
      addMesh(group, new THREE.BoxGeometry(w, t, d), bodyMat, [0, h - t / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(t, upperH, d), bodyMat, [-w / 2 + t / 2, legH + lowerH + upperH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(t, upperH, d), bodyMat, [w / 2 - t / 2, legH + lowerH + upperH / 2, 0]);
      addMesh(group, new THREE.BoxGeometry(w - t * 2, upperH, t), bodyMat, [0, legH + lowerH + upperH / 2, -d / 2 + t / 2]);
      for (let i = 1; i <= 2; i++) {
        addMesh(group, new THREE.BoxGeometry(w - t * 2 - 0.01, 0.02, d - 0.06), bodyMat, [0, legH + lowerH + (i * upperH) / 3, 0]);
      }
      addMesh(group, new THREE.BoxGeometry(w - t * 2, upperH - t * 2, 0.01), glassMat, [0, legH + lowerH + upperH / 2, d / 2 - 0.01]);
      addMesh(group, new THREE.CylinderGeometry(0.009, 0.009, 0.12, 10), handleMat, [w / 2 - 0.055, legH + lowerH + 0.16, d / 2 + 0.012]);
      break;
    }

    case 'bathroom_mirror': {
      const frameMat = resolveSlot(materials, ['frame', 'metal'], '#C2A05B', 0.3, 0.72, 2);
      const glassMat = makeReflectiveMirrorMaterial(roomEnv);
      const haloMat = new THREE.MeshStandardMaterial({
        color: '#FFF6E5',
        emissive: '#FFE5BD',
        emissiveIntensity: 0.9,
        roughness: 0.8,
      });
      const r = Math.min(w, h) / 2;
      // Warm backlit halo ring sitting flush against the rear wall
      addMesh(group, new THREE.TorusGeometry(r * 0.94, 0.012, 12, 48), haloMat, [0, h / 2, -0.014], [0, 0, 0], false, false);
      // Slim metallic circular frame ring
      addMesh(group, new THREE.TorusGeometry(r - 0.012, 0.015, 14, 48), frameMat, [0, h / 2, 0]);
      // Polished reflective silver mirror disc
      addMesh(group, new THREE.CylinderGeometry(r - 0.018, r - 0.018, 0.01, 48), glassMat, [0, h / 2, 0.005], [Math.PI / 2, 0, 0], false, true);
      // Rear mounting backing disc
      addMesh(group, new THREE.CylinderGeometry(r - 0.016, r - 0.016, 0.012, 40), new THREE.MeshStandardMaterial({ color: '#3F4340', roughness: 0.85 }), [0, h / 2, -0.006], [Math.PI / 2, 0, 0]);
      break;
    }

    case 'towel_rack': {
      const frameMat = resolveSlot(materials, ['frame', 'wood'], '#C6A47C', 0.58, 0, 2);
      const towelMat = resolveSlot(materials, ['fabric'], '#EDE7DB', 0.94, 0, 3);
      const accentTowelMat = resolveSlot(materials, ['accent'], '#7A907A', 0.94, 0, 3);

      // Lean backward (-Z at top, +Z at floor) so the ladder rests cleanly against a rear wall
      const leanRad = 0.14;
      const railLen = h / Math.cos(leanRad);
      const railX = w / 2 - 0.028;
      for (const side of [-1, 1]) {
        addMesh(group, new THREE.CylinderGeometry(0.016, 0.018, railLen, 14), frameMat, [side * railX, h / 2, 0], [-leanRad, 0, 0]);
        // Non-slip grounded foot cap at the bottom end of each rail
        const footZ = (railLen / 2) * Math.sin(leanRad);
        addMesh(group, new THREE.CylinderGeometry(0.019, 0.02, 0.018, 12), darkSeam, [side * railX, 0.009, footZ]);
      }

      // 4 horizontal ladder rungs mathematically locked onto the exact centerline of the leaned rails
      // Under rotation.x = -leanRad: local (0, t, 0) -> world (0, h/2 + t*cos(leanRad), -t*sin(leanRad))
      for (let i = 0; i < 4; i++) {
        const frac = 0.24 + i * 0.21;
        const t = (frac - 0.5) * railLen;
        const ry = h / 2 + t * Math.cos(leanRad);
        const rz = -t * Math.sin(leanRad);
        // Span slightly past rail centerlines so both ends embed cleanly into the side rails
        addMesh(group, new THREE.CylinderGeometry(0.013, 0.013, railX * 2 + 0.01, 14), frameMat, [0, ry, rz], [0, 0, Math.PI / 2]);

        if (i === 1 || i === 2) {
          const mat = i === 2 ? towelMat : accentTowelMat;
          const tw = (railX * 2 - 0.06) * 0.78;
          const tx = i === 2 ? -w * 0.05 : w * 0.05;
          addMesh(group, new THREE.CylinderGeometry(0.022, 0.022, tw, 14), mat, [tx, ry + 0.002, rz], [0, 0, Math.PI / 2]);
          addMesh(group, new THREE.BoxGeometry(tw, 0.26, 0.014), mat, [tx, ry - 0.13, rz + 0.016]);
          addMesh(group, new THREE.BoxGeometry(tw, 0.22, 0.014), mat, [tx, ry - 0.11, rz - 0.016]);
        }
      }
      break;
    }

    case 'decor_tray': {
      const trayMat = resolveSlot(materials, ['surface'], '#DFD4C2', 0.45, 0.04, 2);
      const vaseMat = resolveSlot(materials, ['accent'], '#CC6B3D', 0.72, 0.02, 2);
      const secondaryVaseMat = resolveSlot(materials, ['body'], '#4F6A52', 0.78, 0.02, 2);

      // Low beveled stone serving tray
      addMesh(group, new THREE.BoxGeometry(w, 0.024, d), trayMat, [0, 0.012, 0]);
      addMesh(group, new THREE.BoxGeometry(w, 0.018, 0.016), trayMat, [0, 0.03, -d / 2 + 0.008]);
      addMesh(group, new THREE.BoxGeometry(w, 0.018, 0.016), trayMat, [0, 0.03, d / 2 - 0.008]);
      addMesh(group, new THREE.BoxGeometry(0.016, 0.018, d), trayMat, [-w / 2 + 0.008, 0.03, 0]);
      addMesh(group, new THREE.BoxGeometry(0.016, 0.018, d), trayMat, [w / 2 - 0.008, 0.03, 0]);

      // Tall ceramic bottleneck vase
      const tallProfile = [
        new THREE.Vector2(0, 0.024),
        new THREE.Vector2(0.055, 0.024),
        new THREE.Vector2(0.072, h * 0.36),
        new THREE.Vector2(0.06, h * 0.65),
        new THREE.Vector2(0.026, h * 0.82),
        new THREE.Vector2(0.032, h),
        new THREE.Vector2(0.022, h),
        new THREE.Vector2(0.018, h * 0.8),
      ];
      addMesh(group, new THREE.LatheGeometry(tallProfile, 28), vaseMat, [-w * 0.18, 0, -0.01]);
      // Lower organic round bud vessel
      addMesh(group, new THREE.SphereGeometry(0.058, 24, 18), secondaryVaseMat, [w * 0.2, 0.078, 0.02]);
      addMesh(group, new THREE.CylinderGeometry(0.02, 0.026, 0.045, 18), secondaryVaseMat, [w * 0.2, 0.14, 0.02]);
      break;
    }

    default: {
      addMesh(
        group,
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: '#C8BFA8', roughness: 0.8, wireframe: true }),
        [0, h / 2, 0]
      );
      break;
    }
  }

  return group;
}

function disposeSingleMaterial(m: THREE.Material) {
  const std = m as THREE.MeshStandardMaterial;
  if (std.map) std.map.dispose();
  if (std.bumpMap) std.bumpMap.dispose();
  if (std.roughnessMap) std.roughnessMap.dispose();
  if (std.normalMap) std.normalMap.dispose();
  if (std.envMap) std.envMap.dispose();
  m.dispose();
}

export function disposeFurnitureGroup(group: THREE.Group) {
  const disposedMaterials = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!disposedMaterials.has(m)) {
          disposedMaterials.add(m);
          disposeSingleMaterial(m);
        }
      }
    }
  });
}
