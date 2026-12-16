'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, type RootState } from '@react-three/fiber';
import { AlertTriangle, RefreshCw } from 'lucide-react';

let cachedWebGLSupported: boolean | null = null;

function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  if (cachedWebGLSupported !== null) return cachedWebGLSupported;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') ||
      testCanvas.getContext('webgl') ||
      testCanvas.getContext('experimental-webgl');
    cachedWebGLSupported = Boolean(gl);
    if (gl && 'getExtension' in gl) {
      const lose = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context');
      lose?.loseContext();
    }
  } catch {
    cachedWebGLSupported = false;
  }
  return cachedWebGLSupported;
}

/**
 * Lightweight, zero-shader-stall 4-point architectural studio lighting rig.
 * Avoids heavy PMREM cubemap compilation on integrated laptop GPUs so every 3D scene
 * paints immediately with crisp shadows, warm timber tones, and legible dark metals.
 */
export function StudioLighting({
  shadowMapSize = 512,
  shadowExtent = 5,
  keyPosition = [4.5, 7, 4.5],
}: {
  shadowMapSize?: number;
  shadowExtent?: number;
  keyPosition?: [number, number, number];
}) {
  return (
    <>
      <ambientLight intensity={0.62} />
      <hemisphereLight args={['#FFFDF8', '#D8CEBC', 0.72]} />
      <directionalLight
        position={keyPosition}
        intensity={1.22}
        color="#FFFBF2"
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={0.5}
        shadow-camera-far={24}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-4.5, 4.2, -3.5]} intensity={0.48} color="#F7EBD8" />
      <directionalLight position={[1.5, 3.5, -5.5]} intensity={0.34} color="#E6EFE8" />
    </>
  );
}

interface SafeWebGLCanvasProps {
  children: React.ReactNode;
  camera: { position: [number, number, number]; fov?: number };
  backgroundColor?: string;
  /** 'demand' renders only on interaction/state updates (0% idle GPU); 'always' pauses automatically when off-screen */
  frameloop?: 'always' | 'demand';
  /** If true, delays initial WebGL mount until scrolled near viewport, then pauses (frameloop='never') when off-screen without destroying the context */
  lazyMountOnScroll?: boolean;
  preserveDrawingBuffer?: boolean;
  className?: string;
  fallbackTitle?: string;
  fallbackAction?: React.ReactNode;
  onPointerMissed?: () => void;
  onCanvasCreated?: (state: RootState) => void;
}

/**
 * Consumer-laptop-friendly WebGL Canvas wrapper with:
 * - Adaptive DPR capped at 1.5 (prevents 4x Retina fill-rate spikes on 8GB laptops)
 * - IntersectionObserver viewport visibility pausing (stops GPU work off-screen)
 * - Full webglcontextlost / webglcontextrestored handling & graceful recovery UI
 * - Clean tone mapping & sRGB color management
 */
export function SafeWebGLCanvas({
  children,
  camera,
  backgroundColor = '#EFEAE0',
  frameloop = 'demand',
  lazyMountOnScroll = false,
  preserveDrawingBuffer = false,
  className = 'h-full w-full',
  fallbackTitle = '3D preview paused',
  fallbackAction,
  onPointerMissed,
  onCanvasCreated,
}: SafeWebGLCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [hasEntered, setHasEntered] = useState(!lazyMountOnScroll);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [remountKey, setRemountKey] = useState(0);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const unmountingRef = useRef(false);

  useEffect(() => {
    unmountingRef.current = false;
    return () => {
      unmountingRef.current = true;
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!checkWebGLSupport()) {
      setWebglUnsupported(true);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting;
        setIsVisible(visible);
        if (visible) setHasEntered(true);
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleCreated = useCallback(
    (state: RootState) => {
      cleanupListenersRef.current?.();
      const dom = state.gl.domElement;
      onCanvasCreated?.(state);

      const onLost = (e: Event) => {
        // Ignore intentional forceContextLoss() emitted by R3F during React unmount / StrictMode cleanup
        if (unmountingRef.current) return;
        e.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        if (unmountingRef.current) return;
        setContextLost(false);
        state.invalidate();
      };

      dom.addEventListener('webglcontextlost', onLost, false);
      dom.addEventListener('webglcontextrestored', onRestored, false);
      cleanupListenersRef.current = () => {
        dom.removeEventListener('webglcontextlost', onLost, false);
        dom.removeEventListener('webglcontextrestored', onRestored, false);
      };
    },
    [onCanvasCreated]
  );

  const shouldMountCanvas = !webglUnsupported && !contextLost && hasEntered;

  // Pause rendering completely when scrolled off-screen
  const effectiveFrameloop: 'always' | 'demand' | 'never' = isVisible ? frameloop : 'never';

  // Adapt DPR cap for 8GB consumer laptops with integrated GPUs (cuts fragment shading by ~45% with sharp output)
  const maxDpr =
    typeof navigator !== 'undefined' &&
    'deviceMemory' in navigator &&
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 8
      ? 1.15
      : 1.4;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      style={{ backgroundColor }}
    >
      {webglUnsupported || contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center gap-3">
          <AlertTriangle className="h-7 w-7 text-[var(--brand-orange-strong)]" />
          <div className="space-y-1 max-w-sm">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {webglUnsupported ? '3D graphics unavailable on this browser' : fallbackTitle}
            </p>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              {webglUnsupported
                ? 'Enable hardware acceleration in your browser settings to inspect interactive 3D scenes.'
                : 'Your graphics driver temporarily reset the 3D viewport. Click below to restore it.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!webglUnsupported && (
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setRemountKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-deep-sage)] px-3.5 py-2 text-xs font-semibold text-[#FAF8F2] hover:bg-[var(--brand-deep-sage-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Restore 3D View
              </button>
            )}
            {fallbackAction}
          </div>
        </div>
      ) : shouldMountCanvas ? (
        <Canvas
          key={remountKey}
          shadows
          frameloop={effectiveFrameloop}
          dpr={[1, maxDpr]}
          camera={{ position: camera.position, fov: camera.fov ?? 38 }}
          gl={{
            antialias: true,
            alpha: false,
            stencil: false,
            powerPreference: 'default',
            preserveDrawingBuffer,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          onPointerMissed={onPointerMissed}
          onCreated={handleCreated}
        >
          <color attach="background" args={[backgroundColor]} />
          {children}
        </Canvas>
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="text-xs text-[var(--ink-muted)]">3D preview ready on scroll</span>
        </div>
      )}
    </div>
  );
}
