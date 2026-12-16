'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Eye, Hammer, Search, SlidersHorizontal, Sofa } from 'lucide-react';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { FurnitureThumbnail } from '@/components/furniture/FurnitureThumbnail';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui/Primitives';
import type { CustomFurnitureBlueprint, FurnitureCatalogEntry } from '@/types/spatial';

const FurniturePreviewModal = dynamic(
  () => import('@/components/furniture/FurniturePreviewModal').then((m) => m.FurniturePreviewModal),
  { ssr: false }
);

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
}

const STYLE_FILTERS = [
  'All Styles',
  'Organic Modern',
  'Scandinavian',
  'Japandi',
  'Mid-Century Modern',
  'Minimalist',
  'Industrial',
  'Traditional Modern',
];

export default function CataloguePage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [items, setItems] = useState<FurnitureCatalogEntry[]>([]);
  const [customItems, setCustomItems] = useState<CustomFurnitureBlueprint[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeStyle, setActiveStyle] = useState('All Styles');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [inspectItem, setInspectItem] = useState<FurnitureCatalogEntry | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (query.trim()) params.set('q', query.trim());

    fetch(`/api/furniture?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        setCategories(data.categories ?? []);
        setItems(data.items ?? []);
      })
      .finally(() => setLoading(false));
  }, [activeCategory, query]);

  useEffect(() => {
    fetch('/api/custom-furniture')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (Array.isArray(data.items)) setCustomItems(data.items);
      })
      .catch(() => {
        // Guest browsing
      });
  }, []);

  const visibleItems = useMemo(() => {
    if (activeStyle === 'All Styles') return items;
    const styleKey = activeStyle.toLowerCase();
    return items.filter((item) => {
      const tagMatch = item.tags.some((t) => styleKey.includes(t.toLowerCase()) || t.toLowerCase().includes(styleKey.split(' ')[0]));
      const styleField = (item.style || '').toLowerCase() === styleKey;
      return styleField || tagMatch;
    });
  }, [items, activeStyle]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-medium text-[var(--ink-primary)]">
              Furniture Library
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-secondary)] max-w-2xl">
              Explore pieces to scale, compare proportions, and customize individual parts—frames,
              cushions, doors, drawers, and hardware—before placing them in your room.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sofas, wardrobes, desks..."
                aria-label="Search furniture catalogue"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-10 pr-3 text-sm text-[var(--ink-primary)]"
              />
            </div>
            <Link href="/builder">
              <Button variant="accent" size="md" className="w-full sm:w-auto">
                <Hammer className="h-4 w-4" /> Build Custom Piece
              </Button>
            </Link>
          </div>
        </div>

        {/* Category Pills — Sage-Lead structure */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeCategory === 'all'
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--brand-sage)] hover:text-[var(--ink-primary)]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === cat.id
                    ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--brand-sage)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Style Filter Row + Subtle Model Count */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mr-1">
                Style:
              </span>
              {STYLE_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setActiveStyle(st)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activeStyle === st
                      ? 'bg-[var(--brand-sage-soft)] text-[var(--brand-deep-sage)] font-semibold border border-[var(--brand-sage-200)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {!loading && (
              <span className="font-mono-measure text-xs text-[var(--ink-muted)]">
                {visibleItems.length} {visibleItems.length === 1 ? 'piece' : 'pieces'}
              </span>
            )}
          </div>
        </div>

        {/* User's Saved Custom Furniture (if any) */}
        {customItems.length > 0 && activeCategory === 'all' && !query && activeStyle === 'All Styles' && (
          <section className="rounded-2xl border border-[var(--brand-sage-200)] bg-[var(--brand-sage-soft)]/50 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  Your Custom Furniture Collection ({customItems.length})
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Created in the Parametric Furniture Builder — ready to place inside any room project.
                </p>
              </div>
              <Link href="/builder">
                <Button size="xs" variant="secondary">
                  <Hammer className="h-3.5 w-3.5" /> Open Builder
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {customItems.map((piece) => (
                <Link
                  key={piece.id}
                  href={`/builder?edit=${piece.id}`}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 hover:border-[var(--brand-deep-sage)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="accent">{piece.categoryId}</Badge>
                    <span className="font-mono-measure text-[10px] text-[var(--ink-muted)]">
                      {piece.parts.length} parts
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--ink-primary)] truncate">
                    {piece.name}
                  </p>
                  <p className="mt-0.5 font-mono-measure text-[11px] text-[var(--ink-secondary)]">
                    {piece.widthCm} × {piece.depthCm} × {piece.heightCm} cm
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Catalogue Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-80 w-full" />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon={<Sofa className="h-6 w-6" />}
            title="No furniture items match your filter"
            description="Try a different search keyword, style, or reset the category selection."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  setActiveCategory('all');
                  setActiveStyle('All Styles');
                  setQuery('');
                }}
              >
                Show All Furniture
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item) => {
              const firstSwatches = item.customizationSchema[0]?.options.slice(0, 6) ?? [];
              const slotCount = item.customizationSchema.length;

              return (
                <article
                  key={item.id}
                  className="group flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--brand-sage)] hover:shadow-[var(--shadow-card)] transition-all"
                >
                  {/* Real 3D Studio Rendered Product Preview — Clean, unencumbered viewport */}
                  <button
                    type="button"
                    onClick={() => setInspectItem(item)}
                    className="relative h-56 w-full bg-[#F3EDE2] overflow-hidden border-b border-[var(--border-subtle)] cursor-pointer"
                  >
                    <FurnitureThumbnail
                      item={item}
                      className="transition-transform duration-300 group-hover:scale-[1.04]"
                    />

                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-[var(--brand-deep-sage)] px-3 py-1 text-[11px] font-semibold text-[#FAF8F2] shadow-xs opacity-95 group-hover:bg-[var(--brand-orange)] transition-colors">
                      <Eye className="h-3 w-3" /> Customize in 3D
                    </span>
                  </button>

                  <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                    <div>
                      {/* Understated Non-Interactive Metadata Row (clearly NOT buttons) */}
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--brand-deep-sage)] truncate">
                          {item.categoryName}
                        </span>
                        <span className="font-mono-measure text-[11px] text-[var(--ink-muted)] shrink-0">
                          {item.defaultWidthCm} × {item.defaultDepthCm} × {item.defaultHeightCm} cm
                        </span>
                      </div>

                      <h2 className="text-lg font-medium text-[var(--ink-primary)] group-hover:text-[var(--brand-deep-sage)] transition-colors">
                        {item.name}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1 text-[var(--brand-deep-sage)] font-medium">
                          <SlidersHorizontal className="h-3 w-3" />
                          {slotCount} independent {slotCount === 1 ? 'part' : 'parts'}
                        </span>
                        <span>·</span>
                        <span>{item.resizable ? 'Resizable' : 'Fixed spec'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-1.5" aria-label="Available material options">
                        {firstSwatches.map((sw) => (
                          <span
                            key={sw.id}
                            title={sw.label}
                            className="h-4 w-4 rounded-full border border-black/15"
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                      <Button size="xs" variant="secondary" onClick={() => setInspectItem(item)}>
                        Inspect Parts
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <FurniturePreviewModal
        item={inspectItem}
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
      />
    </div>
  );
}
