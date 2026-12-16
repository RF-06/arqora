'use client';

import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { motion } from 'motion/react';

gsap.registerPlugin(ScrollTrigger);

const STAGES = [
  {
    step: '01',
    title: 'Draft the Blank Room',
    detail:
      'Set exact rectangular or L-shaped dimensions, wall thicknesses, ceiling height, and swinging doors or daylight windows.',
    metric: '5.2 m × 4.2 m · 21.8 m²',
  },
  {
    step: '02',
    title: 'Paint Walls & Choose Flooring',
    detail:
      'Experiment with natural oak, smoked walnut, or travertine floors and assign independent accent colours to any wall.',
    metric: 'Sage Accent · Oak Parquet',
  },
  {
    step: '03',
    title: 'Place Catalogue & Custom Pieces',
    detail:
      'Drag from our customizable furniture library—or build bespoke wardrobes, desks, and shelving in the Parametric Furniture Builder.',
    metric: 'Live 2D ↔ 3D Sync',
  },
  {
    step: '04',
    title: 'Validate Fit & Compare Variations',
    detail:
      'Check rotated collisions, door-swing clearance, and walkways—then save named design variations to compare room styles.',
    metric: '0 Conflicts · 75 cm Passages',
  },
];

export function RoomTransformationScroll() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;

      STAGES.forEach((_, idx) => {
        const el = sectionRef.current?.querySelector(`[data-stage="${idx}"]`);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 62%',
          end: 'bottom 42%',
          onEnter: () => setActiveStage(idx),
          onEnterBack: () => setActiveStage(idx),
        });
      });
    },
    { scope: sectionRef }
  );

  const showSurfaces = activeStage >= 1;
  const showFurniture = activeStage >= 2;
  const showValidation = activeStage >= 3;

  return (
    <section
      ref={sectionRef}
      id="workflow"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
        <div className="max-w-2xl">
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-[var(--ink-primary)]">
            Watch a blank floor plan evolve into a tailored studio.
          </h2>
        </div>
        <p className="max-w-sm text-sm text-[var(--ink-secondary)]">
          Scroll or select any stage to see how room geometry, surfaces, furniture, and spatial fit work as one system.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Scrollable / Clickable Narrative Steps */}
        <div className="lg:col-span-5 space-y-3">
          {STAGES.map((st, idx) => {
            const active = activeStage === idx;
            return (
              <button
                key={st.step}
                data-stage={idx}
                type="button"
                onClick={() => setActiveStage(idx)}
                className={`w-full text-left rounded-2xl border p-5 transition-all ${
                  active
                    ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-sage-soft)]/70 shadow-[var(--shadow-card)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--brand-sage)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`font-mono-measure text-xs font-semibold ${
                      active ? 'text-[var(--brand-orange-strong)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    STAGE {st.step}
                  </span>
                  <span className="font-mono-measure text-[11px] text-[var(--brand-deep-sage)]">
                    {st.metric}
                  </span>
                </div>
                <h3 className="text-lg font-medium text-[var(--ink-primary)]">{st.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {st.detail}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right: Sticky Architectural Transformation Viewport */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
                Stage {STAGES[activeStage].step} · {STAGES[activeStage].title}
              </span>
              <span className="rounded-full bg-[var(--brand-sage-soft)] px-2.5 py-0.5 font-mono-measure text-[11px] font-medium text-[var(--brand-deep-sage)]">
                {STAGES[activeStage].metric}
              </span>
            </div>

            <div className="relative rounded-2xl border border-[var(--border-subtle)] bg-architectural-grid overflow-hidden">
              <svg viewBox="0 0 600 400" className="w-full h-auto block" role="img" aria-label="Room transformation diagram">
                {/* Floor Surface */}
                <motion.rect
                  x={70}
                  y={55}
                  width={460}
                  height={290}
                  rx={4}
                  animate={{
                    fill: showSurfaces ? '#E6D6BC' : '#FAF8F2',
                  }}
                  transition={{ duration: 0.45 }}
                  stroke="#333B35"
                  strokeWidth={8}
                />

                {/* Subtle Floor Planks when surfaces active */}
                {showSurfaces && (
                  <g opacity={0.28} stroke="#8B6E4B" strokeWidth={1}>
                    {[105, 145, 185, 225, 265, 305].map((y) => (
                      <line key={y} x1={74} y1={y} x2={526} y2={y} />
                    ))}
                  </g>
                )}

                {/* North Accent Wall Highlight */}
                <motion.rect
                  x={66}
                  y={50}
                  width={468}
                  height={12}
                  animate={{
                    fill: showSurfaces ? '#4F6A52' : '#333B35',
                  }}
                  transition={{ duration: 0.4 }}
                />

                {/* Window on West Wall */}
                <line x1={70} y1={130} x2={70} y2={250} stroke="#A8C7CE" strokeWidth={8} />
                {/* Door + Swing Arc on South Wall */}
                <line x1={120} y1={345} x2={195} y2={345} stroke="#FAF8F2" strokeWidth={9} />
                <path
                  d="M 120 345 L 120 270 A 75 75 0 0 1 195 345"
                  fill="rgba(79,106,82,0.08)"
                  stroke="#687D68"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                />

                {/* Dimension Annotations */}
                <text x={300} y={36} textAnchor="middle" fontSize={12} fontFamily="monospace" fill="#4F6A52">
                  520 cm
                </text>
                <text x={38} y={205} textAnchor="middle" fontSize={12} fontFamily="monospace" fill="#4F6A52" transform="rotate(-90 38 205)">
                  420 cm
                </text>

                {/* Furniture Layer (Stage 2+) */}
                <motion.g
                  initial={false}
                  animate={{ opacity: showFurniture ? 1 : 0, scale: showFurniture ? 1 : 0.96 }}
                  transition={{ duration: 0.45 }}
                  style={{ transformOrigin: '300px 200px' }}
                >
                  {/* Woven Rug */}
                  <rect x={165} y={125} width={255} height={170} rx={4} fill="#F2ECE1" fillOpacity={0.85} stroke="#CC6B3D" strokeWidth={2} />
                  {/* 3-Seat Sofa */}
                  <g transform="translate(295, 118)">
                    <rect x={-95} y={-36} width={190} height={72} rx={8} fill="#DDD4C3" stroke="#333B35" strokeWidth={2} />
                    <rect x={-88} y={-31} width={176} height={18} rx={4} fill="rgba(51,59,53,0.12)" />
                    <rect x={-78} y={-18} width={22} height={14} rx={4} fill="#CC6B3D" />
                    <rect x={56} y={-18} width={22} height={14} rx={4} fill="#4F6A52" />
                  </g>
                  {/* Coffee Table */}
                  <rect x={245} y={195} width={100} height={48} rx={6} fill="#C69D72" stroke="#333B35" strokeWidth={1.8} />
                  {/* Lounge Armchair */}
                  <g transform="translate(150, 210) rotate(22)">
                    <rect x={-32} y={-32} width={64} height={64} rx={9} fill="#768E77" stroke="#333B35" strokeWidth={1.8} />
                  </g>
                  {/* Custom Walnut Credenza / Wardrobe */}
                  <rect x={448} y={132} width={56} height={150} rx={4} fill="#5D402D" stroke="#333B35" strokeWidth={2} />
                  <line x1={452} y1={136} x2={452} y2={278} stroke="#EFE9DD" strokeWidth={3} />
                  {/* Olive Tree Planter */}
                  <circle cx={485} cy={95} r={22} fill="#5E7B58" fillOpacity={0.85} stroke="#333B35" strokeWidth={1.5} />
                  <circle cx={485} cy={95} r={8} fill="#CC6B3D" />
                </motion.g>

                {/* Spatial Validation Overlay (Stage 3) */}
                <motion.g
                  initial={false}
                  animate={{ opacity: showValidation ? 1 : 0 }}
                  transition={{ duration: 0.35 }}
                >
                  {/* Verified Walkway Corridor */}
                  <rect
                    x={355}
                    y={165}
                    width={82}
                    height={145}
                    rx={4}
                    fill="rgba(79,106,82,0.14)"
                    stroke="#4F6A52"
                    strokeWidth={1.6}
                    strokeDasharray="6 4"
                  />
                  <rect x={364} y={226} width={64} height={22} rx={6} fill="#4F6A52" />
                  <text x={396} y={241} textAnchor="middle" fontSize={10} fontFamily="monospace" fill="#FAF8F2">
                    82 cm OK
                  </text>
                  {/* Verified Badge */}
                  <rect x={396} y={310} width={120} height={24} rx={8} fill="#2D362F" />
                  <text x={456} y={326} textAnchor="middle" fontSize={10} fontWeight="bold" fill="#FAF8F2">
                    ✓ Fit Verified
                  </text>
                </motion.g>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
