'use client';

import React from 'react';
import { Camera, FileCode2, FileJson, FileText, Info } from 'lucide-react';
import {
  export3DSnapshotPNG,
  exportFloorPlanSVG,
  exportProjectJSON,
  exportProjectPDF,
} from '@/lib/exportProject';
import { useEditorStore } from '@/store/useEditorStore';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

export function ExportDialog({
  open,
  onClose,
  svgRef,
  webglCanvasRef,
}: {
  open: boolean;
  onClose: () => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  webglCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
}) {
  const { toast } = useToast();
  const store = useEditorStore();

  const handleSvg = () => {
    const ok = exportFloorPlanSVG(svgRef.current, store.projectName);
    if (ok) {
      toast({ title: '2D Floor Plan SVG downloaded', variant: 'success' });
    } else {
      toast({
        title: 'Switch to 2D or Split view first',
        description: 'The 2D floor-plan SVG must be mounted to export.',
        variant: 'warning',
      });
    }
  };

  const handlePng3D = () => {
    const ok = export3DSnapshotPNG(webglCanvasRef.current, store.projectName);
    if (ok) {
      toast({ title: '3D Viewport PNG downloaded', variant: 'success' });
    } else {
      toast({
        title: 'Switch to 3D or Split view first',
        description: 'Open the 3D scene to capture a live WebGL render.',
        variant: 'warning',
      });
    }
  };

  const handlePdf = () => {
    let snapshot: string | null = null;
    try {
      snapshot = webglCanvasRef.current?.toDataURL('image/png') ?? null;
    } catch {
      snapshot = null;
    }
    exportProjectPDF({
      projectName: store.projectName,
      description: store.description,
      unit: store.unit,
      room: store.room,
      furniture: store.placedFurniture,
      validation: store.validation,
      snapshotDataUrl: snapshot,
    });
    toast({ title: 'PDF Project Summary downloaded', variant: 'success' });
  };

  const handleJson = () => {
    exportProjectJSON(
      {
        name: store.projectName,
        description: store.description,
        unit: store.unit,
        room: store.room,
        placedFurniture: store.placedFurniture,
      },
      store.projectName
    );
    toast({ title: 'Project JSON backup exported', variant: 'success' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export Design Deliverables"
      description="Download measured blueprints, architectural PDF briefs, 3D snapshots, or raw spatial data."
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-start gap-3">
            <FileText className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">PDF Project Summary</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Dimensions, furniture &amp; material schedule, validation report, plus 3D render if active.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={handlePdf}>
            Download PDF
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-start gap-3">
            <FileCode2 className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">2D Vector Floor Plan (SVG)</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Scalable vector architectural plan with wall dimensions and door swings.
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={handleSvg}>
            Export SVG
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-start gap-3">
            <Camera className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">3D Scene Preview (PNG)</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Captures the current WebGL camera viewpoint directly from the 3D viewport.
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={handlePng3D}>
            Capture PNG
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-start gap-3">
            <FileJson className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">Spatial Data Backup (JSON)</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Canonical centimeter coordinates, openings, and material selections.
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={handleJson}>
            Export JSON
          </Button>
        </div>

        {/* Clearly labeled unsupported format per Part 9.4 & 17.6 */}
        <div className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-muted)]/60 p-3.5 text-xs text-[var(--ink-muted)]">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[var(--ink-secondary)]">3D Mesh Export (GLB / USDZ):</span>{' '}
            <Badge tone="neutral" className="ml-1">Planned</Badge> Direct scene-graph GLTF export is not
            yet enabled in this release.
          </div>
        </div>
      </div>
    </Modal>
  );
}
