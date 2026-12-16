'use client';

import React, { useEffect, useState } from 'react';
import { renderFurnitureThumbnail } from '@/engine/three/thumbnailRenderer';
import type { FurnitureCatalogEntry } from '@/types/spatial';

interface FurnitureThumbnailProps {
  item: FurnitureCatalogEntry;
  className?: string;
}

/**
 * Renders a real cached 3D studio product thumbnail generated from the exact
 * Three.js furniture model (zero generic cubes, zero per-card WebGL contexts).
 */
export function FurnitureThumbnail({ item, className = '' }: FurnitureThumbnailProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Yield slightly to keep initial paint snappy while rendering thumbnails sequentially on the shared WebGL context
    const id = window.requestAnimationFrame(() => {
      if (cancelled) return;
      const rendered = renderFurnitureThumbnail(item);
      if (!cancelled && rendered) {
        setSrc(rendered);
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(id);
    };
  }, [item]);

  if (!src) {
    return (
      <div
        className={`animate-pulse bg-[#EFE8DC] flex items-center justify-center ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={item.name}
      loading="lazy"
      className={`object-contain w-full h-full select-none ${className}`}
    />
  );
}
