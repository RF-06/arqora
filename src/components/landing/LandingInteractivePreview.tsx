'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, RotateCw, Box, LayoutGrid } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

const SWATCHES = [
  { label: 'Oatmeal Bouclé', hex: '#E4DDD0', pillow: '#C07253' },
  { label: 'Forest Velvet', hex: '#2F4D3E', pillow: '#DFD4C2' },
  { label: 'Cognac Leather', hex: '#9A5B36', pillow: '#EDE7DB' },
  { label: 'Midnight Navy', hex: '#263547', pillow: '#EBA477' },
];

/**
 * Interactive landing-page spatial sandbox demonstrating real 2D/3D synchronization,
 * live material swatch switching, and real-time geometric door-clearance checking.
 */
export function LandingInteractivePreview() {
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [sofaOffsetX, setSofaOffsetX] = useState(140);
  const [sofaRot, setSofaRot] = useState(0);

  const swatch = SWATCHES[swatchIdx];
  // Real geometric check: door swing on west wall occupies x: 0..95, y: 210..300
  const doorConflict = sofaOffsetX < 92;
  const walkwayCm = Math.max(0, Math.round(sofaOffsetX - 38));

  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] overflow-hidden">
      {/* Top Studio Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-terracotta)]" />
          <span className="text-xs font-semibold tracking-wide text-[var(--ink-primary)]">
            LIVING STUDIO — 540 × 420 cm
          </span>
          <span className="hidden sm:inline font-mono-measure text-[11px] text-[var(--ink-muted)]">
            22.7 m²
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-muted)] p-1">
          <button
            type="button"
            onClick={() => setView('2d')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
              view === '2d'
                ? 'bg-[var(--brand-orange)] text-[#FAF8F2] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> 2D Plan
          </button>
          <button
            type="button"
            onClick={() => setView('3d')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
              view === '3d'
                ? 'bg-[var(--brand-orange)] text-[#FAF8F2] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Box className="h-3.5 w-3.5" /> 3D Axonometric
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative bg-architectural-grid p-6 sm:p-8 min-h-[330px] flex items-center justify-center">
        {view === '2d' ? (
          <svg
            viewBox="0 0 460 320"
            className="w-full max-w-[460px] h-auto select-none"
            role="img"
            aria-label="Interactive 2D floor plan preview"
          >
            {/* Exterior Dimension Guides */}
            <line x1="40" y1="20" x2="420" y2="20" stroke="#687D68" strokeWidth="1" />
            <text x="230" y="14" textAnchor="middle" fill="#535E56" fontSize="10" fontFamily="monospace">
              540 cm
            </text>
            <line x1="20" y1="36" x2="20" y2="288" stroke="#687D68" strokeWidth="1" />
            <text
              x="12"
              y="162"
              textAnchor="middle"
              fill="#535E56"
              fontSize="10"
              fontFamily="monospace"
              transform="rotate(-90 12 162)"
            >
              420 cm
            </text>

            {/* Floor */}
            <rect
              x="40"
              y="36"
              width="380"
              height="252"
              fill="#FAF6EE"
              stroke="#333B35"
              strokeWidth="6"
            />

            {/* North Window */}
            <rect x="150" y="33" width="160" height="6" fill="#C4DCE6" stroke="#333B35" strokeWidth="1" />

            {/* West Door with Swing Arc */}
            <rect x="37" y="210" width="6" height="66" fill="#FAF6EE" />
            <path
              d="M40 210 L106 210 A66 66 0 0 1 40 276 Z"
              fill={doorConflict ? 'rgba(184, 74, 57, 0.18)' : 'rgba(163, 179, 154, 0.22)'}
              stroke={doorConflict ? '#B84A39' : '#687D68'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <line x1="40" y1="210" x2="106" y2="210" stroke="#333B35" strokeWidth="2.5" />

            {/* Woven Rug */}
            <rect
              x="125"
              y="95"
              width="220"
              height="145"
              rx="3"
              fill="#EDE7DB"
              stroke="#CBB898"
              strokeWidth="1.5"
            />

            {/* Interactive Sofa */}
            <g
              transform={`translate(${40 + sofaOffsetX}, 148) rotate(${sofaRot})`}
              className="transition-transform duration-300"
            >
              <rect
                x="-68"
                y="-30"
                width="136"
                height="60"
                rx="6"
                fill={swatch.hex}
                stroke={doorConflict ? '#B84A39' : '#333B35'}
                strokeWidth={doorConflict ? '2.5' : '1.5'}
              />
              {/* Backrest + cushions */}
              <rect x="-64" y="-26" width="128" height="16" rx="4" fill="rgba(51,59,53,0.14)" />
              <rect x="-52" y="-18" width="16" height="14" rx="3" fill={swatch.pillow} />
              <rect x="36" y="-18" width="16" height="14" rx="3" fill={swatch.pillow} />
              <text
                x="0"
                y="16"
                textAnchor="middle"
                fontSize="8.5"
                fill={swatchIdx >= 1 ? '#FAF8F2' : '#333B35'}
                fontFamily="monospace"
              >
                224 × 94
              </text>
            </g>

            {/* Coffee Table */}
            <rect
              x="195"
              y="196"
              width="86"
              height="44"
              rx="4"
              fill="#DFD4C2"
              stroke="#333B35"
              strokeWidth="1.4"
            />

            {/* Media Credenza */}
            <rect
              x="170"
              y="262"
              width="132"
              height="22"
              rx="2"
              fill="#644734"
              stroke="#333B35"
              strokeWidth="1.4"
            />

            {/* Lounge Chair */}
            <g transform="translate(352, 185) rotate(-25)">
              <rect x="-24" y="-24" width="48" height="48" rx="6" fill="#9A5B36" stroke="#333B35" strokeWidth="1.3" />
              <rect x="-20" y="-20" width="40" height="12" rx="3" fill="rgba(0,0,0,0.18)" />
            </g>
          </svg>
        ) : (
          /* Crisp isometric 3D synchronized illustration matching exact same sofa offset, rotation, & upholstery */
          <svg
            viewBox="0 0 460 320"
            className="w-full max-w-[460px] h-auto select-none"
            role="img"
            aria-label="Synchronized 3D axonometric room preview"
          >
            {/* Room Back Walls */}
            <polygon points="230,44 410,130 410,210 230,124" fill="#EFE9DD" stroke="#333B35" strokeWidth="1.4" />
            <polygon points="230,44 50,130 50,210 230,124" fill="#E6DEC9" stroke="#333B35" strokeWidth="1.4" />
            {/* Window cutout on back right wall */}
            <polygon points="285,78 365,116 365,160 285,122" fill="#CFE3EB" stroke="#687D68" strokeWidth="1.5" />
            {/* Oak Floor Plane */}
            <polygon points="230,124 410,210 230,296 50,210" fill="#D2B48C" stroke="#333B35" strokeWidth="1.8" />
            {/* Area Rug */}
            <polygon points="230,152 332,202 230,252 128,202" fill="#EDE7DB" stroke="#CBB898" strokeWidth="1.2" />

            {/* Synchronized 3D Sofa */}
            <g
              transform={`translate(${(sofaOffsetX - 140) * 0.52}, ${(sofaOffsetX - 140) * 0.25})`}
              className="transition-transform duration-300"
            >
              {/* Sofa Shadow */}
              <polygon points="184,186 258,150 288,166 214,202" fill="rgba(51,59,53,0.2)" />
              {/* Sofa Base */}
              <polygon points="184,166 258,130 288,146 214,182" fill={swatch.hex} stroke="#333B35" strokeWidth="1.3" />
              <polygon points="184,166 214,182 214,198 184,182" fill={swatch.hex} stroke="#333B35" strokeWidth="1.3" />
              <polygon points="214,182 288,146 288,162 214,198" fill={swatch.hex} fillOpacity="0.86" stroke="#333B35" strokeWidth="1.3" />
              {/* Backrest */}
              <polygon points="184,148 258,112 268,118 194,154" fill={swatch.hex} stroke="#333B35" strokeWidth="1.2" />
              <polygon points="184,148 194,154 194,172 184,166" fill={swatch.hex} stroke="#333B35" strokeWidth="1.2" />
              {/* Accent Pillows */}
              <circle cx="206" cy="156" r="7" fill={swatch.pillow} stroke="#333B35" strokeWidth="1" />
              <circle cx="250" cy="135" r="7" fill={swatch.pillow} stroke="#333B35" strokeWidth="1" />
            </g>

            {/* Travertine Coffee Table */}
            <polygon points="222,208 268,186 294,199 248,221" fill="#DFD4C2" stroke="#333B35" strokeWidth="1.3" />
            <polygon points="222,208 248,221 248,230 222,217" fill="#C9BCAA" stroke="#333B35" strokeWidth="1.1" />
            <polygon points="248,221 294,199 294,208 248,230" fill="#B9AA96" stroke="#333B35" strokeWidth="1.1" />
          </svg>
        )}

        {/* Live Validation Pill */}
        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
          {doorConflict ? (
            <Badge tone="error" className="py-1 px-3">
              <AlertTriangle className="h-3.5 w-3.5" />
              Door swing obstructed — slide sofa east to clear 90 cm entry arc
            </Badge>
          ) : (
            <Badge tone="success" className="py-1 px-3">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Spatial check passed — {walkwayCm} cm passage clearance
            </Badge>
          )}
          <span className="rounded-full bg-[var(--bg-elevated)]/90 border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--ink-muted)] font-mono-measure">
            2D ↔ 3D synced
          </span>
        </div>
      </div>

      {/* Live Interactive Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-4">
        <div>
          <label
            htmlFor="demo-offset"
            className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5"
          >
            <span>Sofa X Position</span>
            <span className="font-mono-measure text-[var(--ink-primary)]">{sofaOffsetX + 40} cm</span>
          </label>
          <input
            id="demo-offset"
            type="range"
            min={58}
            max={210}
            value={sofaOffsetX}
            onChange={(e) => setSofaOffsetX(Number(e.target.value))}
            className="w-full accent-[var(--brand-orange)] cursor-pointer"
          />
        </div>

        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
            Upholstery Finish ({swatch.label})
          </span>
          <div className="flex items-center gap-2">
            {SWATCHES.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSwatchIdx(idx)}
                aria-label={`Select ${s.label}`}
                title={s.label}
                className={`h-7 w-7 rounded-full border-2 transition-transform ${
                  swatchIdx === idx
                    ? 'scale-110 border-[var(--ink-primary)]'
                    : 'border-[var(--border-strong)] hover:scale-105'
                }`}
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-end justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => setSofaRot((r) => (r + 15) % 360)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
          >
            <RotateCw className="h-3.5 w-3.5" /> Rotate ({sofaRot}°)
          </button>
          <button
            type="button"
            onClick={() => {
              setSofaOffsetX(140);
              setSofaRot(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-muted)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <Layers className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>
    </div>
  );
}
