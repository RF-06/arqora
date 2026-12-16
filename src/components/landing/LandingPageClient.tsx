'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Hammer,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { ArqoraLogo, ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { SplitHeadline, SpotlightPanel } from '@/components/landing/LandingMotion';
import { RoomTransformationScroll } from '@/components/landing/RoomTransformationScroll';
import { AnimatedFaq } from '@/components/landing/AnimatedFaq';
import { Button, Skeleton } from '@/components/ui/Primitives';

const HeroInteractive3DRoom = dynamic(
  () => import('@/components/landing/HeroInteractive3DRoom').then((m) => m.HeroInteractive3DRoom),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[480px] w-full rounded-3xl border border-[var(--border-subtle)]" />
    ),
  }
);

const FurnitureCustomizerShowcase = dynamic(
  () =>
    import('@/components/landing/FurnitureCustomizerShowcase').then(
      (m) => m.FurnitureCustomizerShowcase
    ),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[420px] w-full rounded-3xl border border-[var(--border-subtle)]" />
    ),
  }
);

const FAQS = [
  {
    q: 'Are 2D floor plans and 3D room scenes truly synchronized?',
    a: 'Yes. Both views share one centimeter-accurate spatial model. Dragging, rotating, resizing, or re-styling a furniture component in either view updates the other immediately.',
  },
  {
    q: 'Can I customize individual parts of a furniture piece?',
    a: 'Yes. Furniture models expose independent structural parts—such as wardrobe bodies, doors, handles, and bases, or sofa seat cushions, pillows, and timber legs—each with preset materials, custom HEX colours, sheen, and wood grain controls.',
  },
  {
    q: 'What if I cannot find a piece I need in the catalogue?',
    a: 'Open the Parametric Furniture Builder to create your own wardrobes, desks, shelving units, benches, or credenzas from attached components, save them to your personal library, and place them in any room.',
  },
  {
    q: 'Can I compare different room colours and layouts without losing my original design?',
    a: 'Yes. Save named Design Variations inside the studio to snapshot your room paint, accent walls, flooring, and furniture arrangement, then switch between variations in a single click.',
  },
];

export function LandingPageClient({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <div className="overflow-x-hidden">
      {/* HERO SECTION — Interactive 3D Room Showcase */}
      <section id="showcase" className="relative border-b border-[var(--border-subtle)] bg-architectural-grid">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-6">
              <SplitHeadline
                text="Design rooms and tailor every piece until it feels"
                highlight="just right"
                className="text-3xl sm:text-5xl lg:text-[3.25rem] font-medium leading-[1.18] tracking-tight text-[var(--ink-primary)] pb-1"
              />

              <p className="max-w-lg text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)]">
                Plan measured spaces in 2D and 3D, customize individual furniture components, build
                your own pieces from scratch, and compare room finishes before committing.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href={isAuthenticated ? '/dashboard' : '/register'}>
                  <Button size="lg" variant="accent">
                    {isAuthenticated ? 'Open Your Studio' : 'Start Designing'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/catalogue">
                  <Button size="lg" variant="secondary">
                    Browse Models
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[var(--border-subtle)] max-w-md">
                <div>
                  <p className="font-mono-measure text-xl font-semibold text-[var(--brand-deep-sage)]">
                    60+
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">3D furniture pieces</p>
                </div>
                <div>
                  <p className="font-mono-measure text-xl font-semibold text-[var(--ink-primary)]">
                    2D ↔ 3D
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">Live studio sync</p>
                </div>
                <div>
                  <p className="font-mono-measure text-xl font-semibold text-[var(--brand-orange-strong)]">
                    Custom
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">Parametric builder</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroInteractive3DRoom />
            </div>
          </div>
        </div>
      </section>

      {/* COMPONENT-LEVEL 3D CUSTOMISATION SHOWCASE */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
          <FurnitureCustomizerShowcase />
        </div>
      </section>

      {/* SCROLL-DRIVEN ROOM TRANSFORMATION */}
      <RoomTransformationScroll />

      {/* CUSTOM FURNITURE BUILDER + SPATIAL VALIDATION BAND */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SpotlightPanel className="rounded-3xl border border-[var(--brand-sage-200)] bg-[var(--brand-sage-soft)]/55 p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep-sage)]">
                Custom Furniture Builder
              </p>
              <h2 className="text-2xl sm:text-3xl font-medium text-[var(--ink-primary)]">
                Create furniture that doesn&apos;t exist in the catalogue yet.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Start from a wardrobe, desk, shelving unit, or credenza template—or assemble your
                own from aligned carcasses, doors, shelves, drawers, legs, and glass panels. Save
                custom pieces to your library and place them in any room.
              </p>
              <ul className="space-y-2 pt-2 text-sm text-[var(--ink-primary)]">
                {[
                  'Attached component alignment relative to piece bounds',
                  'Independent wood, matte, stone, fabric, glass, and metal finishes',
                  'Reusable across every room project in both 2D and 3D',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2">
              <Link href={isAuthenticated ? '/builder' : '/register'}>
                <Button variant="primary" size="md">
                  <Hammer className="h-4 w-4" /> Open Furniture Builder
                </Button>
              </Link>
            </div>
          </SpotlightPanel>

          <SpotlightPanel className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-orange-strong)]">
                Spatial Fit &amp; Variations
              </p>
              <h2 className="text-2xl sm:text-3xl font-medium text-[var(--ink-primary)]">
                Experiment freely while keeping every measurement honest.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Try bold accent walls, switch timber flooring, and save snapshots of your favourite
                layouts while spatial fit checks catch boundary overruns, rotated overlaps, and
                blocked doorways automatically.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <ShieldCheck className="h-5 w-5 text-[var(--brand-deep-sage)] mb-2" />
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Measured Fit Checks
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Rotated bounding boxes, door swing arcs, and configurable walkways.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <Layers className="h-5 w-5 text-[var(--brand-orange)] mb-2" />
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Saved Variations
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Compare colour schemes and furniture layouts in one click with Undo.
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-2">
              <Link href={isAuthenticated ? '/projects/new' : '/register'}>
                <Button variant="accent" size="md">
                  {isAuthenticated ? 'Configure a New Room' : 'Create Your First Room'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </SpotlightPanel>
        </div>
      </section>

      {/* FAQ — Collapsed by default with Motion spring accordion */}
      <AnimatedFaq items={FAQS} />

      {/* FOOTER */}
      <footer className="border-t border-[var(--border-subtle)] bg-[#222823] text-[#FAF8F2]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-10 border-b border-white/10">
            <div>
              <ArqoraLogo size="md" inverted />
              <p className="mt-3 max-w-md text-sm text-[#C5C0B5]">
                Interactive room planning, component-level furniture customisation, and real-time 3D visualization.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={isAuthenticated ? '/projects/new' : '/register'}>
                <Button variant="accent" size="lg">
                  {isAuthenticated ? 'Create a Room Plan' : 'Start Designing'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link
                href="/catalogue"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 text-base font-medium text-[#FAF8F2] transition-colors hover:bg-white/20 hover:border-white/50"
              >
                Explore Catalogue
              </Link>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9AA39B]">
            <p className="inline-flex items-baseline gap-1.5">
              <span>© {new Date().getFullYear()}</span>
              <ArqoraWordmark inline tone="inverted" />
              <span>Studio</span>
            </p>
            <div className="flex items-center gap-6">
              <Link href="/catalogue" className="hover:text-white">
                Furniture Catalogue
              </Link>
              <Link href="/builder" className="hover:text-white">
                Custom Builder
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact &amp; Support
              </Link>
              <Link href="/login" className="hover:text-white">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
