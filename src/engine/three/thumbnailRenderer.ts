'use client';

import * as THREE from 'three';
import { buildFurnitureGroup, disposeFurnitureGroup } from '@/engine/three/buildFurnitureGroup';
import type { FurnitureCatalogEntry } from '@/types/spatial';

const thumbnailCache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let studioRoot: THREE.Group | null = null;
let idleCleanupTimer: number | null = null;

function releaseStudioContext() {
  if (sharedRenderer) {
    try {
      sharedRenderer.dispose();
      sharedRenderer.forceContextLoss();
    } catch {
      // ignore if already lost
    }
  }
  sharedRenderer = null;
  sharedScene = null;
  sharedCamera = null;
  studioRoot = null;
  idleCleanupTimer = null;
}

function scheduleIdleRelease() {
  if (typeof window === 'undefined') return;
  if (idleCleanupTimer !== null) {
    window.clearTimeout(idleCleanupTimer);
  }
  // Free the offscreen thumbnail WebGL context 2.5s after a batch finishes so
  // 8GB laptops don't keep an idle extra WebGL context allocated while browsing.
  idleCleanupTimer = window.setTimeout(releaseStudioContext, 2500);
}

function ensureStudio() {
  if (sharedRenderer && sharedScene && sharedCamera && studioRoot) {
    return {
      renderer: sharedRenderer,
      scene: sharedScene,
      camera: sharedCamera,
      root: studioRoot,
    };
  }

  const width = 360;
  const height = 270;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'default',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#F3EDE2');

  const hemi = new THREE.HemisphereLight('#FFFDF9', '#D8CEBC', 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFFBF2', 1.32);
  keyLight.position.set(3.2, 5.4, 3.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -3.2;
  keyLight.shadow.camera.right = 3.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#EDE4D4', 0.55);
  fillLight.position.set(-3.5, 2.8, -2.5);
  scene.add(fillLight);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  scene.add(floor);

  const root = new THREE.Group();
  scene.add(root);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);

  sharedRenderer = renderer;
  sharedScene = scene;
  sharedCamera = camera;
  studioRoot = root;

  return { renderer, scene, camera, root };
}

/**
 * Renders a crisp 3/4 studio PNG preview directly from the item's authoritative 3D model.
 * Uses ONE temporary offscreen WebGL context + in-memory PNG cache, releasing the GPU context
 * automatically once thumbnail generation finishes so 8GB consumer laptops stay fast.
 */
export function renderFurnitureThumbnail(item: FurnitureCatalogEntry): string | null {
  if (typeof window === 'undefined') return null;

  const cacheKey = `${item.id}_${item.modelKey}_${item.defaultWidthCm}_${item.defaultDepthCm}_${item.defaultHeightCm}_${item.customParts ? item.customParts.length : 0}`;
  const cached = thumbnailCache.get(cacheKey);
  if (cached) return cached;

  try {
    const { renderer, scene, camera, root } = ensureStudio();

    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      if (child instanceof THREE.Group) disposeFurnitureGroup(child);
    }

    const model = buildFurnitureGroup(
      item.modelKey,
      item.defaultWidthCm,
      item.defaultDepthCm,
      item.defaultHeightCm,
      item.defaultMaterials,
      item.customParts
    );
    root.add(model);

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxSpan = Math.max(size.x, size.y, size.z, 0.4);
    const fovRad = (camera.fov * Math.PI) / 180;
    const dist = (maxSpan / (2 * Math.tan(fovRad / 2))) * 1.48;

    if (item.modelKey === 'area_rug' || item.modelKey === 'rug_round') {
      camera.position.set(center.x + dist * 0.55, center.y + dist * 1.05, center.z + dist * 0.72);
    } else if (
      item.modelKey === 'wall_art' ||
      item.modelKey === 'curtains_linen' ||
      item.modelKey === 'mirror_floor' ||
      item.modelKey === 'bathroom_mirror'
    ) {
      camera.position.set(center.x + dist * 0.32, center.y + dist * 0.1, center.z + dist * 1.12);
    } else if (
      item.modelKey === 'potted_plant' ||
      item.modelKey === 'plant_monstera' ||
      item.modelKey === 'floor_lamp' ||
      item.modelKey === 'towel_rack'
    ) {
      camera.position.set(center.x + dist * 0.62, center.y + dist * 0.32, center.z + dist * 0.92);
    } else {
      camera.position.set(center.x + dist * 0.76, center.y + dist * 0.52, center.z + dist * 0.84);
    }

    camera.lookAt(center.x, center.y, center.z);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');

    root.remove(model);
    disposeFurnitureGroup(model);

    thumbnailCache.set(cacheKey, dataUrl);
    scheduleIdleRelease();
    return dataUrl;
  } catch {
    return null;
  }
}
