'use client';

import * as THREE from 'three';
import type { MaterialTextureType } from '@/types/spatial';

export type ExtendedTextureType = MaterialTextureType | 'soil' | 'bark';

/**
 * Cache 2D HTMLCanvasElement sources rather than THREE.CanvasTexture GPU handles.
 * Why: A WebGLTexture uploaded in Canvas A cannot be bound in Canvas B (causes pitch-black
 * materials or flickering across multiple viewports/contexts). Caching the CPU 2D canvas
 * keeps texture generation near-instant while giving each material/context its own safe,
 * independently disposable THREE.CanvasTexture wrapper.
 */
const canvasSourceCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHED_CANVASES = 96;

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(num)) return { r: 200, g: 190, b: 175 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function getOrDrawTextureCanvas(
  textureType: ExtendedTextureType,
  hex: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const key = `${textureType}_${hex.toLowerCase()}`;
  const cached = canvasSourceCache.get(key);
  if (cached) return cached;

  // 128px procedural patterns look crisp with linear filtering + repeat while using 75% less RAM/VRAM
  // than 256px textures — important on 8GB consumer laptops with integrated GPUs.
  const size = textureType === 'soil' || textureType === 'oak' || textureType === 'walnut' ? 192 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { r, g, b } = hexToRgb(hex);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  let seed = 1337 + r * 31 + g * 17 + b * 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (textureType === 'soil') {
    for (let i = 0; i < 2200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const radius = 0.7 + rand() * 2.1;
      const tone = (rand() - 0.5) * 44;
      ctx.fillStyle = `rgba(${clampByte(r + tone)}, ${clampByte(g + tone * 0.9)}, ${clampByte(b + tone * 0.8)}, 0.72)`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 110; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const isMineral = rand() > 0.85;
      ctx.fillStyle = isMineral ? 'rgba(175, 165, 150, 0.32)' : 'rgba(92, 68, 48, 0.55)';
      ctx.fillRect(x, y, isMineral ? 2 : 3, 2);
    }
  } else if (textureType === 'bark') {
    for (let x = 0; x < size; x += 2) {
      const wave = Math.sin(x * 0.16) * 10 + (rand() - 0.5) * 18;
      ctx.fillStyle = `rgba(${clampByte(r + wave)}, ${clampByte(g + wave * 0.9)}, ${clampByte(b + wave * 0.8)}, 0.55)`;
      ctx.fillRect(x, 0, 2, size);
    }
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = `rgba(${clampByte(r - 28)}, ${clampByte(g - 24)}, ${clampByte(b - 20)}, 0.38)`;
      ctx.fillRect(rand() * size, rand() * size, 2, 8 + rand() * 14);
    }
  } else if (textureType === 'oak' || textureType === 'walnut' || textureType === 'ash') {
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.1) * 8 + (rand() - 0.5) * 14;
      ctx.fillStyle = `rgba(${clampByte(r + wave)}, ${clampByte(g + wave * 0.85)}, ${clampByte(b + wave * 0.7)}, 0.45)`;
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = `rgba(${clampByte(r - 35)}, ${clampByte(g - 35)}, ${clampByte(b - 35)}, 0.25)`;
    ctx.lineWidth = 1;
    for (let p = 48; p < size; p += 48) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  } else if (textureType === 'boucle' || textureType === 'linen' || textureType === 'woven_wool') {
    const step = textureType === 'boucle' ? 4 : 3;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const delta = (rand() - 0.5) * (textureType === 'boucle' ? 28 : 18);
        ctx.fillStyle = `rgba(${clampByte(r + delta)}, ${clampByte(g + delta)}, ${clampByte(b + delta)}, 0.65)`;
        ctx.fillRect(x, y, step - 0.5, step - 0.5);
      }
    }
    if (textureType === 'linen' || textureType === 'woven_wool') {
      ctx.strokeStyle = `rgba(${clampByte(r - 18)}, ${clampByte(g - 18)}, ${clampByte(b - 18)}, 0.14)`;
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
      }
    }
  } else if (textureType === 'travertine' || textureType === 'marble') {
    for (let i = 0; i < 12; i++) {
      const y0 = rand() * size;
      const amp = textureType === 'marble' ? 18 : 6;
      ctx.strokeStyle =
        textureType === 'marble'
          ? `rgba(${clampByte(r - 36)}, ${clampByte(g - 34)}, ${clampByte(b - 30)}, 0.22)`
          : `rgba(${clampByte(r - 22)}, ${clampByte(g - 20)}, ${clampByte(b - 18)}, 0.24)`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= size; x += 12) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.04 + i) * amp);
      }
      ctx.stroke();
    }
  } else if (textureType === 'brushed_metal') {
    for (let y = 0; y < size; y += 2) {
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgba(${clampByte(r + delta)}, ${clampByte(g + delta)}, ${clampByte(b + delta)}, 0.25)`;
      ctx.fillRect(0, y, size, 1);
    }
  } else if (textureType === 'leather' || textureType === 'velvet') {
    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const delta = (rand() - 0.5) * 16;
      ctx.fillStyle = `rgba(${clampByte(r + delta)}, ${clampByte(g + delta)}, ${clampByte(b + delta)}, 0.28)`;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  if (canvasSourceCache.size >= MAX_CACHED_CANVASES) {
    const oldestKey = canvasSourceCache.keys().next().value;
    if (oldestKey) canvasSourceCache.delete(oldestKey);
  }
  canvasSourceCache.set(key, canvas);
  return canvas;
}

/**
 * Creates a context-safe THREE.CanvasTexture backed by a cached offscreen 2D canvas.
 * Safe to dispose on material cleanup without affecting any other WebGL context.
 */
export function getProceduralTexture(
  textureType: ExtendedTextureType,
  hex: string,
  repeatX = 2,
  repeatY = 2
): THREE.CanvasTexture | null {
  const sourceCanvas = getOrDrawTextureCanvas(textureType, hex);
  if (!sourceCanvas) return null;

  const tex = new THREE.CanvasTexture(sourceCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  return tex;
}

/**
 * Generates a bright, high-contrast studio/architectural room equirectangular reflection map
 * for silvered mirrors (`MeshPhysicalMaterial` with `envMap`).
 * Uses a cached 2D offscreen canvas so it incurs zero extra WebGL render passes or PMREM stalls
 * on 8GB laptops while delivering unmistakably reflective, polished silver mirror glass.
 */
export function getMirrorReflectionTexture(opts?: {
  wallHex?: string;
  accentHex?: string;
  floorHex?: string;
  ceilingHex?: string;
}): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const wallHex = (opts?.wallHex || '#F3EFE6').toLowerCase();
  const accentHex = (opts?.accentHex || '#6E856F').toLowerCase();
  const floorHex = (opts?.floorHex || '#C4A47D').toLowerCase();
  const ceilingHex = (opts?.ceilingHex || '#FCFBF7').toLowerCase();
  const key = `mirror_env_${wallHex}_${accentHex}_${floorHex}_${ceilingHex}`;

  let sourceCanvas = canvasSourceCache.get(key);
  if (!sourceCanvas) {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // 1. Ceiling upper hemisphere (bright warm architectural plaster)
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, h * 0.44);
    ceilGrad.addColorStop(0, ceilingHex);
    ceilGrad.addColorStop(1, wallHex);
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, w, h * 0.44);

    // 2. Mid-band interior room walls + subtle sage accent wall reflection
    const wallGrad = ctx.createLinearGradient(0, h * 0.44, w, h * 0.44);
    wallGrad.addColorStop(0, wallHex);
    wallGrad.addColorStop(0.28, '#E6E2D8');
    wallGrad.addColorStop(0.55, accentHex);
    wallGrad.addColorStop(0.82, wallHex);
    wallGrad.addColorStop(1, wallHex);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, h * 0.42, w, h * 0.24);

    // 3. Lower hemisphere floor reflection (warm oak parquet band)
    const floorGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
    floorGrad.addColorStop(0, floorHex);
    floorGrad.addColorStop(1, '#8C7254');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    // 4. Crisp architectural daylight window reflections + dark mullions (gives unmistakable mirror gleam!)
    const drawWindow = (wx: number, wy: number, ww: number, wh: number) => {
      const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      winGrad.addColorStop(0, '#FFFFFF');
      winGrad.addColorStop(0.6, '#F4F9FC');
      winGrad.addColorStop(1, '#DCEAF0');
      ctx.fillStyle = winGrad;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(42, 48, 44, 0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.52);
      ctx.lineTo(wx + ww, wy + wh * 0.52);
      ctx.stroke();
    };
    drawWindow(44, 52, 108, 102);
    drawWindow(312, 46, 128, 108);

    // 5. Overhead linear gallery light strip + subtle diagonal specular gloss streaks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(110, 14, 290, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(185, 0);
    ctx.lineTo(250, 0);
    ctx.lineTo(175, h);
    ctx.lineTo(125, h);
    ctx.closePath();
    ctx.fill();

    // 6. Subtle interior furniture silhouette horizon cue so angled views read as a real room reflection
    ctx.fillStyle = 'rgba(54, 62, 56, 0.24)';
    ctx.fillRect(182, 134, 96, 36);
    ctx.fillStyle = 'rgba(196, 112, 72, 0.28)';
    ctx.fillRect(194, 140, 22, 16);
    ctx.fillRect(246, 140, 22, 16);

    if (canvasSourceCache.size >= MAX_CACHED_CANVASES) {
      const oldestKey = canvasSourceCache.keys().next().value;
      if (oldestKey) canvasSourceCache.delete(oldestKey);
    }
    canvasSourceCache.set(key, canvas);
    sourceCanvas = canvas;
  }

  const tex = new THREE.CanvasTexture(sourceCanvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
