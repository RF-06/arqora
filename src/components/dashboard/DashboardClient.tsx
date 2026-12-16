'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  Copy,
  Edit3,
  FolderOpen,
  Mail,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sofa,
  Trash2,
} from 'lucide-react';
import type { ProjectPayload } from '@/types/spatial';
import { formatArea, formatDimension } from '@/engine/geometry/units';
import { computeRoomAreaSqM } from '@/engine/geometry/obb';
import { ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { MiniFloorPlanPreview } from '@/components/dashboard/MiniFloorPlanPreview';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

interface DashboardProject extends ProjectPayload {
  activeShareCount: number;
  furnitureCount: number;
}

const ROOM_TYPE_LABELS: Record<string, string> = {
  living_room: 'Living Room',
  bedroom: 'Bedroom',
  dining_room: 'Dining Room',
  home_office: 'Studio / Office',
  open_plan: 'Open-Plan Loft',
  other: 'Custom Space',
};

export function DashboardClient({
  user,
}: {
  user: {
    id: string;
    displayName: string;
    email: string;
    emailVerifiedAt: string | null;
    isFirstTimeUser?: boolean;
  };
}) {
  const { toast } = useToast();
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('updated_desc');

  const [renameTarget, setRenameTarget] = useState<DashboardProject | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DashboardProject | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [localVerifyLink, setLocalVerifyLink] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        roomType: roomFilter,
        sort: sortBy,
        ...(search.trim() ? { q: search.trim() } : {}),
      });
      const res = await fetch(`/api/projects?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roomFilter, sortBy, search]);

  useEffect(() => {
    const timer = setTimeout(fetchProjects, 150);
    return () => clearTimeout(timer);
  }, [fetchProjects]);

  const handleDuplicate = async (project: DashboardProject) => {
    setBusyId(project.id);
    const res = await fetch(`/api/projects/${project.id}/duplicate`, { method: 'POST' });
    setBusyId(null);
    if (res.ok) {
      toast({ title: 'Project duplicated', description: `Created copy of "${project.name}".`, variant: 'success' });
      fetchProjects();
    } else {
      toast({ title: 'Could not duplicate project', variant: 'error' });
    }
  };

  const handleToggleArchive = async (project: DashboardProject) => {
    setBusyId(project.id);
    const nextStatus = project.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    setBusyId(null);
    if (res.ok) {
      toast({
        title: nextStatus === 'ARCHIVED' ? 'Project archived' : 'Project restored',
        variant: 'info',
      });
      fetchProjects();
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setBusyId(renameTarget.id);
    const res = await fetch(`/api/projects/${renameTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: renameValue.trim() }),
    });
    setBusyId(null);
    if (res.ok) {
      toast({ title: 'Project renamed', variant: 'success' });
      setRenameTarget(null);
      fetchProjects();
    } else {
      toast({ title: 'Rename failed', variant: 'error' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await fetch(`/api/projects/${deleteTarget.id}`, { method: 'DELETE' });
    setBusyId(null);
    if (res.ok) {
      toast({ title: 'Project deleted', description: `"${deleteTarget.name}" was permanently removed.`, variant: 'info' });
      setDeleteTarget(null);
      fetchProjects();
    } else {
      toast({ title: 'Failed to delete project', variant: 'error' });
    }
  };

  const handleResendVerify = async () => {
    setResendingVerify(true);
    const res = await fetch('/api/auth/verify-email', { method: 'POST' });
    const data = await res.json();
    setResendingVerify(false);
    if (res.ok) {
      if (data.localPreviewVerifyUrl) {
        setLocalVerifyLink(data.localPreviewVerifyUrl);
      }
      toast({
        title: data.mode === 'local' ? 'Verification email logged locally' : 'Verification email sent',
        variant: 'success',
      });
    } else {
      toast({ title: data.error || 'Unable to resend verification email', variant: 'error' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Unverified email reminder */}
      {!user.emailVerifiedAt && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--state-warning)]/40 bg-[var(--state-warning-bg)] px-5 py-3.5 text-sm">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-[var(--state-warning)] shrink-0" />
            <div>
              <p className="font-semibold text-[var(--ink-primary)]">Verify your email address</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Confirm <strong>{user.email}</strong> to secure your studio account.
              </p>
              {localVerifyLink && (
                <Link
                  href={localVerifyLink.replace(/^https?:\/\/[^/]+/, '')}
                  className="mt-1 inline-block text-xs font-semibold text-[var(--brand-deep-sage)] underline"
                >
                  Open local dev verification link &rarr;
                </Link>
              )}
            </div>
          </div>
          <Button size="sm" variant="secondary" loading={resendingVerify} onClick={handleResendVerify}>
            Resend Verification
          </Button>
        </div>
      )}

      {/* Welcome Header — Accurate First-Time vs Returning Greeting */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-deep-sage)]">
            Studio Workspace
          </p>
          {user.isFirstTimeUser ? (
            <>
              <h1 className="mt-1.5 text-3xl sm:text-4xl font-medium leading-tight text-[var(--ink-primary)]">
                Welcome to <ArqoraWordmark inline />, {user.displayName.split(' ')[0]}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                Start your first room, explore customizable furniture, or craft a custom piece in the builder.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-1 text-3xl sm:text-4xl font-medium text-[var(--ink-primary)]">
                Welcome back, {user.displayName.split(' ')[0]}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Continue styling your rooms, compare layout variations, or build custom furniture.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/builder">
            <Button variant="secondary" size="md">
              Custom Builder
            </Button>
          </Link>
          <Link href="/catalogue">
            <Button variant="secondary" size="md">
              <Sofa className="h-4 w-4" /> Browse Furniture
            </Button>
          </Link>
          <Link href="/projects/new">
            <Button variant="accent" size="md">
              <Plus className="h-4 w-4" /> New Room Project
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="md:col-span-5 relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by name or description..."
            aria-label="Search projects"
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-10 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Project status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ACTIVE' | 'ARCHIVED')}
          >
            <option value="ACTIVE">Active Projects</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filter by room type"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
          >
            <option value="ALL">All Room Types</option>
            {Object.entries(ROOM_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="updated_desc">Last Edited</option>
            <option value="created_desc">Newest First</option>
            <option value="name_asc">Name (A–Z)</option>
          </Select>
        </div>
      </div>

      {/* Project Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title={
            search || roomFilter !== 'ALL'
              ? 'No matching projects found'
              : statusFilter === 'ARCHIVED'
                ? 'No archived projects'
                : 'Start your first spatial design'
          }
          description={
            search || roomFilter !== 'ALL'
              ? 'Try clearing your search query or switching room filters.'
              : 'Configure accurate room dimensions, add doors and windows, and arrange customizable 3D furniture in minutes.'
          }
          action={
            search || roomFilter !== 'ALL' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setRoomFilter('ALL');
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Link href="/projects/new">
                <Button size="lg">
                  <Plus className="h-4 w-4" /> Create Your First Room
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => {
            const area = computeRoomAreaSqM(project.room);
            return (
              <article
                key={project.id}
                className="group flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden transition-all hover:border-[var(--brand-deep-sage)] hover:shadow-[var(--shadow-card)]"
              >
                {/* Live Floor-Plan Preview */}
                <Link
                  href={`/editor/${project.id}`}
                  className="relative block h-52 bg-architectural-grid pt-11 pb-4 px-5 border-b border-[var(--border-subtle)]"
                >
                  <MiniFloorPlanPreview room={project.room} furniture={project.placedFurniture} />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <Badge tone="neutral">
                      {ROOM_TYPE_LABELS[project.roomType] || project.roomType}
                    </Badge>
                    {project.room.shape === 'L_SHAPE' && <Badge tone="sage">L-Shape</Badge>}
                  </div>
                  {project.activeShareCount > 0 && (
                    <div className="absolute top-3 right-3">
                      <Badge tone="accent">
                        <Share2 className="h-3 w-3" /> Shared
                      </Badge>
                    </div>
                  )}
                </Link>

                {/* Metadata & Actions */}
                <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <Link
                      href={`/editor/${project.id}`}
                      className="text-lg font-medium text-[var(--ink-primary)] hover:text-[var(--brand-deep-sage)] transition-colors line-clamp-1"
                    >
                      {project.name}
                    </Link>
                    {project.description && (
                      <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2">
                        {project.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)] font-mono-measure">
                      <span>
                        {formatDimension(project.room.widthCm, project.unit)} ×{' '}
                        {formatDimension(project.room.depthCm, project.unit)}
                      </span>
                      <span>·</span>
                      <span>{formatArea(area, project.unit)}</span>
                      <span>·</span>
                      <span>{project.furnitureCount} items</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Edited{' '}
                      {new Date(project.updatedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <div className="flex items-center gap-1">
                      <Link href={`/editor/${project.id}`}>
                        <Button size="xs" variant="primary">
                          Open Studio
                        </Button>
                      </Link>
                      <button
                        type="button"
                        title="Rename project"
                        aria-label={`Rename ${project.name}`}
                        onClick={() => {
                          setRenameTarget(project);
                          setRenameValue(project.name);
                        }}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate project"
                        aria-label={`Duplicate ${project.name}`}
                        disabled={busyId === project.id}
                        onClick={() => handleDuplicate(project)}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={project.status === 'ACTIVE' ? 'Archive' : 'Restore'}
                        aria-label={project.status === 'ACTIVE' ? `Archive ${project.name}` : `Restore ${project.name}`}
                        disabled={busyId === project.id}
                        onClick={() => handleToggleArchive(project)}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
                      >
                        {project.status === 'ACTIVE' ? (
                          <Archive className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Delete project"
                        aria-label={`Delete ${project.name}`}
                        onClick={() => setDeleteTarget(project)}
                        className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--state-error-bg)] hover:text-[var(--state-error)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename project"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            label="Project name"
            required
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busyId === renameTarget?.id}>
              Save Name
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete project permanently?"
        description="This deletes the room configuration, placed furniture, and any active share links."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink-secondary)]">
            Are you sure you want to permanently delete{' '}
            <strong className="text-[var(--ink-primary)]">{deleteTarget?.name}</strong>? This action
            cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busyId === deleteTarget?.id} onClick={handleDeleteConfirm}>
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
