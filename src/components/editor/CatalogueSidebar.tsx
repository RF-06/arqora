'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Hammer, Plus, Search, Sparkles } from 'lucide-react';
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '@/data/furnitureCatalog';
import { FurnitureThumbnail } from '@/components/furniture/FurnitureThumbnail';
import { useEditorStore } from '@/store/useEditorStore';
import type { CustomFurnitureBlueprint, FurnitureCatalogEntry } from '@/types/spatial';

export function CatalogueSidebar({
  onInspectItem,
}: {
  onInspectItem: (item: FurnitureCatalogEntry) => void;
}) {
  const addFurnitureFromCatalog = useEditorStore((s) => s.addFurnitureFromCatalog);
  const addCustomFurniture = useEditorStore((s) => s.addCustomFurniture);
  const readOnly = useEditorStore((s) => s.readOnly);

  const [source, setSource] = useState<'library' | 'custom'>('library');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [customItems, setCustomItems] = useState<CustomFurnitureBlueprint[]>([]);
  const [loadingCustom, setLoadingCustom] = useState(false);

  useEffect(() => {
    if (readOnly) return;
    setLoadingCustom(true);
    fetch('/api/custom-furniture')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (Array.isArray(data.items)) {
          setCustomItems(data.items);
        }
      })
      .catch(() => {
        // Ignore unauthenticated shared view
      })
      .finally(() => setLoadingCustom(false));
  }, [readOnly]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FURNITURE_CATALOG.filter((item) => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        (item.style || '').toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, categoryId]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customItems;
    return customItems.filter(
      (c) => c.name.toLowerCase().includes(q) || c.categoryId.toLowerCase().includes(q)
    );
  }, [customItems, query]);

  return (
    <aside
      aria-label="Furniture library"
      className="flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="border-b border-[var(--border-subtle)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-deep-sage)]">
            Furniture Library
          </h2>
          <span className="font-mono-measure text-[11px] text-[var(--ink-muted)]">
            {source === 'library' ? `${filtered.length} items` : `${filteredCustom.length} custom`}
          </span>
        </div>

        {/* Library vs My Custom Pieces Toggle */}
        {!readOnly && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-muted)]/70 p-1">
            <button
              type="button"
              onClick={() => setSource('library')}
              className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                source === 'library'
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Catalogue ({FURNITURE_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setSource('custom')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition-colors ${
                source === 'custom'
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Hammer className="h-3 w-3" /> My Custom ({customItems.length})
            </button>
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={source === 'library' ? 'Search furniture or style...' : 'Search my custom pieces...'}
            aria-label="Search studio furniture"
            className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-xs text-[var(--ink-primary)]"
          />
        </div>

        {source === 'library' && (
          <select
            aria-label="Filter category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--ink-primary)]"
          >
            <option value="all">All {FURNITURE_CATEGORIES.length} Categories</option>
            {FURNITURE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {source === 'library' ? (
          filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
              No matching furniture items.
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                draggable={!readOnly}
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/arqora-furniture', JSON.stringify(item));
                }}
                className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 transition-all hover:border-[var(--brand-sage)]"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    title={`Inspect ${item.name} in 3D`}
                    className="h-14 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[#F3EDE2] overflow-hidden cursor-pointer"
                  >
                    <FurnitureThumbnail item={item} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-[var(--ink-muted)] mt-0.5 truncate">
                      {item.categoryName} · {item.customizationSchema.length} parts
                    </p>
                    <p className="text-[10px] text-[var(--ink-secondary)] font-mono-measure mt-0.5">
                      {item.defaultWidthCm} × {item.defaultDepthCm} × {item.defaultHeightCm} cm
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => addFurnitureFromCatalog(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--brand-deep-sage)] px-2 py-1.5 text-[11px] font-semibold text-[#FAF8F2] hover:bg-[var(--brand-deep-sage-hover)] transition-colors"
                    >
                      <Plus className="h-3 w-3" /> Place
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    title="Inspect and customize in 3D"
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--brand-sage)] hover:text-[var(--brand-deep-sage)]"
                  >
                    <Eye className="h-3 w-3" /> 3D
                  </button>
                </div>
              </div>
            ))
          )
        ) : loadingCustom ? (
          <p className="py-8 text-center text-xs text-[var(--ink-muted)]">Loading custom pieces...</p>
        ) : filteredCustom.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-center space-y-2.5">
            <Sparkles className="mx-auto h-5 w-5 text-[var(--brand-orange)]" />
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              Build your own furniture
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              Design custom wardrobes, desks, tables, or shelving in the Parametric Builder and reuse them in any room.
            </p>
            <Link
              href="/builder"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-orange)] px-3 py-1.5 text-[11px] font-semibold text-[#FAF8F2] hover:bg-[var(--brand-orange-strong)]"
            >
              <Hammer className="h-3.5 w-3.5" /> Open Furniture Builder
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredCustom.map((piece) => (
              <div
                key={piece.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 space-y-2 hover:border-[var(--brand-sage)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {piece.name}
                    </p>
                    <p className="text-[10px] text-[var(--ink-muted)]">
                      {piece.categoryId} · {piece.parts.length} parts
                    </p>
                    <p className="font-mono-measure text-[10px] text-[var(--ink-secondary)] mt-0.5">
                      {piece.widthCm} × {piece.depthCm} × {piece.heightCm} cm
                    </p>
                  </div>
                  <div className="flex -space-x-1 shrink-0">
                    {piece.parts.slice(0, 4).map((p) => (
                      <span
                        key={p.id}
                        className="h-4 w-4 rounded-full border border-white/80"
                        style={{ backgroundColor: p.material.hex }}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => addCustomFurniture(piece)}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--brand-orange)] px-2 py-1.5 text-[11px] font-semibold text-[#FAF8F2] hover:bg-[var(--brand-orange-strong)]"
                >
                  <Plus className="h-3 w-3" /> Place Custom Piece
                </button>
              </div>
            ))}
            <Link
              href="/builder"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 text-[11px] font-semibold text-[var(--brand-deep-sage)] hover:bg-[var(--brand-sage-soft)]"
            >
              <Hammer className="h-3.5 w-3.5" /> Create Another Piece
            </Link>
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="border-t border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
          <span>Click Place or drag onto plan</span>
          <Link href="/builder" className="font-semibold text-[var(--brand-deep-sage)] hover:underline">
            + Builder
          </Link>
        </div>
      )}
    </aside>
  );
}
