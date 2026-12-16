'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Link2, Mail, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

interface ShareItem {
  id: string;
  label: string;
  permission: string;
  shareUrl: string;
  active: boolean;
  accessCount: number;
  expiresAt: string | null;
  revokedAt: string | null;
}

interface InvitationItem {
  id: string;
  shareId: string;
  recipientEmail: string;
  message: string;
  status: string;
  sentAt: string;
  acceptedAt: string | null;
  expiresAt: string | null;
  shareUrl: string;
}

function getInvitationBadge(status: string): {
  label: string;
  tone: 'success' | 'warning' | 'error' | 'sage' | 'neutral';
} {
  switch (status) {
    case 'ACCEPTED':
      return { label: 'Opened', tone: 'success' };
    case 'SENT':
      return { label: 'Sent', tone: 'sage' };
    case 'FAILED':
    case 'LOCAL_OUTBOX':
      return { label: 'Not Sent', tone: 'warning' };
    case 'EXPIRED':
      return { label: 'Expired', tone: 'neutral' };
    case 'REVOKED':
      return { label: 'Revoked', tone: 'error' };
    case 'SKIPPED_PREFERENCE':
      return { label: 'Link Ready', tone: 'neutral' };
    default:
      return { label: 'Pending', tone: 'neutral' };
  }
}

export function ShareDialog({
  projectId,
  projectName,
  open,
  onClose,
}: {
  projectId: string;
  projectName: string;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [shares, setShares] = useState<ShareItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [recipientEmail, setRecipientEmail] = useState('');
  const [message, setMessage] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [linkLabel, setLinkLabel] = useState('Client Preview');
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/projects/${projectId}/shares`);
    if (res.ok) {
      const data = await res.json();
      setShares(data.shares ?? []);
      setInvitations(data.invitations ?? []);
    }
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    if (open) loadShares();
  }, [open, loadShares]);

  const copyUrl = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
    toast({ title: 'Share link copied', variant: 'info' });
  };

  const handleCreateLink = async () => {
    setCreatingLink(true);
    const res = await fetch(`/api/projects/${projectId}/shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'link', label: linkLabel, expiresInDays }),
    });
    const data = await res.json();
    setCreatingLink(false);
    if (res.ok) {
      toast({ title: 'View-only share link created', variant: 'success' });
      loadShares();
    } else {
      toast({ title: data.error || 'Could not create share link', variant: 'error' });
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingInvite) return;
    setSendingInvite(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'invite',
          recipientEmail,
          message,
          expiresInDays,
        }),
      });
      const data = await res.json();

      if (res.ok && data.emailSent) {
        setRecipientEmail('');
        setMessage('');
        toast({
          title: 'Invitation sent successfully',
          description: 'The recipient can access your shared room using the link in their email.',
          variant: 'success',
        });
        loadShares();
      } else if (res.ok && data.optedOut) {
        setRecipientEmail('');
        setMessage('');
        toast({
          title: 'Share link created',
          description:
            'This recipient has opted out of email notifications. Copy the share link below to send it directly.',
          variant: 'info',
        });
        loadShares();
      } else if (res.status === 502 && data.invitation?.shareUrl) {
        setRecipientEmail('');
        setMessage('');
        toast({
          title: "We couldn't send the invitation email right now",
          description:
            'Your share link was created below so you can copy it manually, or try resending the email.',
          variant: 'error',
        });
        loadShares();
      } else {
        toast({
          title: data.error || "We couldn't send the invitation right now. Please try again.",
          variant: 'error',
        });
      }
    } catch {
      toast({
        title: "We couldn't send the invitation right now. Please try again.",
        variant: 'error',
      });
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRetryInvite = async (invitationId: string) => {
    setRetryingId(invitationId);
    try {
      const res = await fetch(`/api/projects/${projectId}/shares`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId }),
      });
      const data = await res.json();
      if (res.ok && data.emailSent) {
        toast({
          title: 'Invitation sent successfully',
          description: 'The recipient can access your shared room using the link in their email.',
          variant: 'success',
        });
      } else {
        toast({
          title: "We couldn't send the invitation right now",
          description: 'Please try again shortly, or copy the share link directly.',
          variant: 'error',
        });
      }
      loadShares();
    } catch {
      toast({
        title: "We couldn't send the invitation right now. Please try again.",
        variant: 'error',
      });
    } finally {
      setRetryingId(null);
    }
  };

  const handleRevoke = async (shareId: string) => {
    const res = await fetch(`/api/projects/${projectId}/shares?shareId=${shareId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      toast({ title: 'Access revoked immediately', variant: 'info' });
      loadShares();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share "${projectName}"`}
      description="Shared links grant view-only access strictly to this room project."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Invite by Email */}
        <form
          onSubmit={handleSendInvite}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
              <Mail className="h-4 w-4 text-[var(--brand-deep-sage)]" /> Invite via Email
            </h3>
            <span className="text-[11px] font-medium text-[var(--brand-deep-sage)]">
              View-Only Access
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Recipient email"
                type="email"
                required
                placeholder="client@example.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </div>
            <Select
              label="Expires in"
              value={String(expiresInDays)}
              onChange={(e) => setExpiresInDays(Number(e.target.value))}
            >
              <option value="1">24 Hours</option>
              <option value="7">7 Days</option>
              <option value="14">14 Days</option>
              <option value="30">30 Days</option>
            </Select>
          </div>
          <Input
            label="Personal note (optional)"
            placeholder="Here is the living room layout option we discussed."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button type="submit" loading={sendingInvite} disabled={sendingInvite} size="sm">
            <Mail className="h-3.5 w-3.5" /> Send Email Invitation
          </Button>
        </form>

        {/* Generate Direct Link */}
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex-1 min-w-[180px]">
            <Input
              label="Generate standalone share link"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
            />
          </div>
          <Button variant="secondary" size="md" loading={creatingLink} onClick={handleCreateLink}>
            <Link2 className="h-4 w-4" /> Create Link
          </Button>
        </div>

        {/* Active & Past Links */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Share Links &amp; Access Control
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-deep-sage)]" /> View-only links
            </span>
          </div>

          {loading ? (
            <p className="text-xs text-[var(--ink-muted)] py-3">Loading share links...</p>
          ) : shares.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--ink-muted)]">
              No share links exist yet.
            </p>
          ) : (
            <div className="space-y-2">
              {shares.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--ink-primary)] truncate">
                        {s.label}
                      </span>
                      <Badge tone={s.active ? 'success' : 'error'}>
                        {s.active ? 'Active · View-Only' : s.revokedAt ? 'Revoked' : 'Expired'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] font-mono-measure truncate">
                      {s.shareUrl}
                    </p>
                    <p className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                      {s.accessCount} {s.accessCount === 1 ? 'view' : 'views'}
                      {s.expiresAt ? ` · Expires ${new Date(s.expiresAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {s.active && (
                      <>
                        <Button size="xs" variant="secondary" onClick={() => copyUrl(s.id, s.shareUrl)}>
                          {copiedId === s.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedId === s.id ? 'Copied' : 'Copy'}
                        </Button>
                        <Button size="xs" variant="danger" onClick={() => handleRevoke(s.id)}>
                          <Trash2 className="h-3 w-3" /> Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {invitations.length > 0 && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-1.5">
                Email Invitation History
              </p>
              <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                {invitations.map((inv) => {
                  const badge = getInvitationBadge(inv.status);
                  const canRetry = inv.status === 'FAILED' || inv.status === 'LOCAL_OUTBOX';
                  return (
                    <li
                      key={inv.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[var(--ink-primary)] truncate">
                          {inv.recipientEmail}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {canRetry && (
                            <Button
                              size="xs"
                              variant="secondary"
                              loading={retryingId === inv.id}
                              onClick={() => handleRetryInvite(inv.id)}
                            >
                              <RefreshCw className="h-3 w-3" /> Retry
                            </Button>
                          )}
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
