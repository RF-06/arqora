'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  Columns2,
  Download,
  Grid3X3,
  LayoutGrid,
  Loader2,
  Redo2,
  Ruler,
  Save,
  Share2,
  Sliders,
  Sofa,
  Undo2,
} from 'lucide-react';
import { ArqoraLogo } from '@/components/brand/ArqoraLogo';
import { Canvas2D } from '@/components/editor/Canvas2D';
import { CatalogueSidebar } from '@/components/editor/CatalogueSidebar';
import { InspectorSidebar } from '@/components/editor/InspectorSidebar';
import { ShareDialog } from '@/components/editor/ShareDialog';
import { ExportDialog } from '@/components/editor/ExportDialog';
import { Badge, Button } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { useEditorStore } from '@/store/useEditorStore';
import type {
  FurnitureCatalogEntry,
  FurnitureMaterialMap,
  MeasurementUnit,
  ProjectPayload,
} from '@/types/spatial';

const Canvas3D = dynamic(
  () => import('@/components/editor/Canvas3D').then((m) => m.Canvas3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#EAE3D6] text-xs text-[var(--ink-secondary)]">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Initializing WebGL 3D studio...
      </div>
    ),
  }
);

const FurniturePreviewModal = dynamic(
  () => import('@/components/furniture/FurniturePreviewModal').then((m) => m.FurniturePreviewModal),
  { ssr: false }
);

export function StudioWorkspace({
  initialProject,
  readOnly = false,
  sharedOwnerName,
}: {
  initialProject: ProjectPayload;
  readOnly?: boolean;
  sharedOwnerName?: string;
}) {
  const { toast } = useToast();
  const store = useEditorStore();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [inspectCatalogItem, setInspectCatalogItem] = useState<FurnitureCatalogEntry | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'canvas' | 'catalogue' | 'inspector'>('canvas');

  // Hydrate store once with server-loaded project
  useEffect(() => {
    store.loadProject(initialProject, { readOnly });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProject.id, readOnly]);

  // Debounced autosave when dirty
  useEffect(() => {
    if (readOnly || store.saveStatus !== 'dirty') return;
    const timer = setTimeout(() => {
      store.saveToServer();
    }, 2200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.saveStatus, store.room, store.placedFurniture, store.projectName, store.unit, readOnly]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (readOnly) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (store.saveStatus === 'dirty' || store.saveStatus === 'error') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [store.saveStatus, readOnly]);

  const handleManualSave = async (force = false) => {
    const ok = await store.saveToServer({ force });
    if (ok) {
      toast({ title: 'Project saved', variant: 'success' });
    } else if (store.saveError) {
      toast({ title: 'Save failed', description: store.saveError, variant: 'error' });
    }
  };

  const handlePlaceCustomized = (
    entry: FurnitureCatalogEntry,
    customMaterials: FurnitureMaterialMap
  ) => {
    const placed = store.addFurnitureFromCatalog(entry);
    store.updateItem(placed.id, { materials: customMaterials }, false);
    toast({ title: `Placed ${entry.name}`, variant: 'success' });
  };

  const viewMode = store.editorPrefs.viewMode;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg-canvas)] select-none [-webkit-touch-callout:none] [-webkit-user-select:none]">
      {/* Studio Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={readOnly ? '/' : '/dashboard'}
            title={readOnly ? 'ARQORA Home' : 'Back to Dashboard'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <ArqoraLogo size="sm" showWordmark={false} className="hidden sm:inline-flex shrink-0" />

          {readOnly ? (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="truncate text-xs sm:text-sm font-semibold text-[var(--ink-primary)]">
                  {store.projectName}
                </h1>
                <Badge tone="accent" className="hidden sm:inline-flex shrink-0">
                  View-Only Shared Design
                </Badge>
                <Badge tone="accent" className="inline-flex sm:hidden shrink-0">
                  View-Only
                </Badge>
              </div>
              {sharedOwnerName && (
                <p className="truncate text-[10px] text-[var(--ink-muted)]">
                  Shared by {sharedOwnerName}
                </p>
              )}
            </div>
          ) : (
            <input
              type="text"
              aria-label="Project name"
              value={store.projectName}
              onChange={(e) => store.setProjectMeta({ name: e.target.value })}
              className="w-24 xs:w-32 sm:w-40 lg:w-52 rounded-lg border border-transparent bg-transparent px-1.5 sm:px-2 py-1 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:border-[var(--border-subtle)] focus:border-[var(--brand-deep-sage)] focus:bg-[var(--bg-elevated)]"
            />
          )}
        </div>

        {/* Center: View Mode Switcher (2D | Split | 3D) */}
        <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5">
          {(
            [
              ['2d', '2D Plan', LayoutGrid],
              ['split', 'Split', Columns2],
              ['3d', '3D Room', Box],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => store.updatePrefs({ viewMode: mode })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === mode
                  ? 'bg-[var(--brand-deep-sage)] text-[#FAF8F2] shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              } ${mode === 'split' ? 'hidden md:inline-flex' : ''}`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Right: Undo/Redo, Tools, Save Status, Share & Export */}
        <div className="flex items-center gap-1.5">
          {!readOnly && (
            <div className="hidden lg:flex items-center gap-0.5 border-r border-[var(--border-subtle)] pr-2 mr-1">
              <button
                type="button"
                onClick={() => store.undo()}
                disabled={store.past.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => store.redo()}
                disabled={store.future.length === 0}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => store.updatePrefs({ snapToGrid: !store.editorPrefs.snapToGrid })}
                title="Toggle grid snapping"
                aria-label="Toggle grid snapping"
                className={`rounded-lg p-1.5 ${
                  store.editorPrefs.snapToGrid
                    ? 'bg-[var(--brand-sage-50)] text-[var(--brand-deep-sage)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  store.updatePrefs({ showDimensions: !store.editorPrefs.showDimensions })
                }
                title="Toggle dimension lines"
                aria-label="Toggle dimension lines"
                className={`rounded-lg p-1.5 ${
                  store.editorPrefs.showDimensions
                    ? 'bg-[var(--brand-sage-50)] text-[var(--brand-deep-sage)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                <Ruler className="h-4 w-4" />
              </button>
              <select
                aria-label="Measurement unit"
                value={store.unit}
                onChange={(e) => store.setProjectMeta({ unit: e.target.value as MeasurementUnit })}
                className="ml-1 h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 font-mono-measure text-[11px]"
              >
                <option value="cm">cm</option>
                <option value="m">m</option>
                <option value="ft">ft/in</option>
              </select>
            </div>
          )}

          {/* Save Status Indicator */}
          {!readOnly && (
            <button
              type="button"
              onClick={() => handleManualSave(store.saveStatus === 'conflict')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                store.saveStatus === 'error' || store.saveStatus === 'conflict'
                  ? 'border-[var(--state-error)] bg-[var(--state-error-bg)] text-[var(--state-error)]'
                  : store.saveStatus === 'dirty'
                    ? 'border-[var(--brand-terracotta)] bg-[var(--brand-terracotta)]/18 text-[var(--ink-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
              }`}
            >
              {store.saveStatus === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : store.saveStatus === 'error' || store.saveStatus === 'conflict' ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : store.saveStatus === 'saved' ? (
                <Check className="h-3.5 w-3.5 text-[var(--state-success)]" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {store.saveStatus === 'saving'
                  ? 'Saving...'
                  : store.saveStatus === 'saved'
                    ? 'Saved'
                    : store.saveStatus === 'conflict'
                      ? 'Overwrite'
                      : store.saveStatus === 'error'
                        ? 'Retry Save'
                        : 'Save'}
              </span>
            </button>
          )}

          <Button size="xs" variant="secondary" onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Export</span>
          </Button>

          {!readOnly && store.projectId && (
            <Button size="xs" variant="accent" onClick={() => setShareOpen(true)}>
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Share</span>
            </Button>
          )}
        </div>
      </header>

      {/* Save Error / Conflict Recovery Banner */}
      {(store.saveStatus === 'error' || store.saveStatus === 'conflict') && store.saveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 bg-[var(--state-error-bg)] border-b border-[var(--state-error)]/30 px-4 py-2 text-xs text-[var(--state-error)]"
        >
          <span>{store.saveError}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="underline font-semibold"
            >
              Reload Server Version
            </button>
            <button
              type="button"
              onClick={() => handleManualSave(true)}
              className="rounded-lg bg-[var(--state-error)] px-2.5 py-1 font-semibold text-white"
            >
              Retry Save
            </button>
          </div>
        </div>
      )}

      {/* Compact Mobile & Tablet Quick Tools Bar (Undo/Redo, Grid Snap, Dimensions, Unit) */}
      {!readOnly && (
        <div className="flex lg:hidden h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => store.undo()}
              disabled={store.past.length === 0}
              aria-label="Undo"
              className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => store.redo()}
              disabled={store.future.length === 0}
              aria-label="Redo"
              className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => store.updatePrefs({ snapToGrid: !store.editorPrefs.snapToGrid })}
              aria-label="Toggle grid snapping"
              className={`rounded-lg px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                store.editorPrefs.snapToGrid
                  ? 'bg-[var(--brand-sage-50)] text-[var(--brand-deep-sage)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" /> Snap
            </button>
            <button
              type="button"
              onClick={() =>
                store.updatePrefs({ showDimensions: !store.editorPrefs.showDimensions })
              }
              aria-label="Toggle dimension lines"
              className={`rounded-lg px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                store.editorPrefs.showDimensions
                  ? 'bg-[var(--brand-sage-50)] text-[var(--brand-deep-sage)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" /> Dims
            </button>
          </div>
          <select
            aria-label="Measurement unit"
            value={store.unit}
            onChange={(e) => store.setProjectMeta({ unit: e.target.value as MeasurementUnit })}
            className="h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono-measure text-[11px]"
          >
            <option value="cm">cm</option>
            <option value="m">m</option>
            <option value="ft">ft/in</option>
          </select>
        </div>
      )}

      {/* Main Studio Body (Desktop 3-pane / Mobile Tabbed) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Furniture Catalogue Sidebar */}
        {!readOnly && (
          <div
            className={`${
              mobilePanel === 'catalogue' ? 'flex w-full' : 'hidden'
            } lg:flex lg:w-[270px] shrink-0 flex-col min-h-0`}
          >
            <CatalogueSidebar onInspectItem={setInspectCatalogItem} />
          </div>
        )}

        {/* Center: Primary 2D / 3D Spatial Viewport */}
        <main
          className={`${
            mobilePanel === 'canvas' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-w-0 min-h-0 relative`}
        >
          {viewMode === '2d' && <Canvas2D svgRefExternal={svgRef} />}
          {viewMode === '3d' && (
            <Canvas3D
              onCanvasReady={(c) => {
                webglCanvasRef.current = c;
              }}
              onSwitchTo2D={() => store.updatePrefs({ viewMode: '2d' })}
            />
          )}
          {viewMode === 'split' && (
            <div className="grid h-full w-full grid-cols-1 md:grid-cols-2 divide-x divide-[var(--border-subtle)]">
              <div className="relative h-full min-h-0">
                <Canvas2D svgRefExternal={svgRef} />
                <span className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#333B35]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F2]">
                  2D Floor Plan
                </span>
              </div>
              <div className="relative h-full min-h-0">
                <Canvas3D
                  onCanvasReady={(c) => {
                    webglCanvasRef.current = c;
                  }}
                  onSwitchTo2D={() => store.updatePrefs({ viewMode: '2d' })}
                />
                <span className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#333B35]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F2]">
                  3D Live Sync
                </span>
              </div>
            </div>
          )}
        </main>

        {/* Right: Inspector, Spatial Validation & Object List */}
        <div
          className={`${
            mobilePanel === 'inspector' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[310px] shrink-0 flex-col min-h-0`}
        >
          <InspectorSidebar onInspectCatalog={setInspectCatalogItem} />
        </div>
      </div>

      {/* Mobile / Tablet Bottom Navigation Bar */}
      <nav
        aria-label="Mobile studio panels"
        className="flex lg:hidden h-12 shrink-0 items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2"
      >
        <button
          type="button"
          onClick={() => setMobilePanel('canvas')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
            mobilePanel === 'canvas' ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)]' : 'text-[var(--ink-secondary)]'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" /> Room
        </button>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setMobilePanel('catalogue')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mobilePanel === 'catalogue'
                ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <Sofa className="h-3.5 w-3.5" /> Library
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobilePanel('inspector')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
            mobilePanel === 'inspector'
              ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)]'
              : 'text-[var(--ink-secondary)]'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" /> Inspector
        </button>
      </nav>

      {/* Modals */}
      {store.projectId && !readOnly && (
        <ShareDialog
          projectId={store.projectId}
          projectName={store.projectName}
          open={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      )}

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        svgRef={svgRef}
        webglCanvasRef={webglCanvasRef}
      />

      <FurniturePreviewModal
        item={inspectCatalogItem}
        open={Boolean(inspectCatalogItem)}
        onClose={() => setInspectCatalogItem(null)}
        unit={store.unit}
        onPlaceInRoom={!readOnly ? handlePlaceCustomized : undefined}
      />
    </div>
  );
}
