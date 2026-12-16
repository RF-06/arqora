import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import prisma from '@/lib/prisma';
import { isShareRecordActive, serializeProject } from '@/lib/projectSerializer';
import { ArqoraLogo, ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { StudioWorkspace } from '@/components/editor/StudioWorkspace';

export default async function SharedProjectPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const share = await prisma.projectShare.findUnique({
    where: { token },
    include: {
      project: {
        include: {
          owner: { select: { displayName: true } },
          room: { include: { openings: true } },
          placedFurniture: true,
        },
      },
    },
  });

  if (!share || !isShareRecordActive(share)) {
    const isRevoked = Boolean(share?.revokedAt);
    const isExpired = Boolean(share?.expiresAt && share.expiresAt.getTime() <= Date.now());
    const heading = isRevoked
      ? 'This share link was revoked'
      : isExpired
        ? 'This share link has expired'
        : 'Shared design unavailable';
    const detail = isRevoked
      ? 'The project owner revoked access for this link. Ask them to generate a new invitation if you still need view-only access.'
      : isExpired
        ? 'This view-only invitation link passed its expiration date. Ask the project owner to send a fresh link.'
        : 'This shared design link is invalid or no longer exists.';

    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="max-w-md w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-4 shadow-[var(--shadow-card)]">
          <div className="flex justify-center">
            <ArqoraLogo size="md" />
          </div>
          <ShieldAlert className="mx-auto h-10 w-10 text-[var(--state-error)]" />
          <h1 className="text-2xl font-medium text-[var(--ink-primary)]">{heading}</h1>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{detail}</p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-deep-sage)] px-5 py-2.5 text-sm font-medium text-[#FAF8F2]"
          >
            Return to <ArqoraWordmark inline tone="inverted" />
          </Link>
        </div>
      </div>
    );
  }

  await Promise.all([
    prisma.projectShare.update({
      where: { id: share.id },
      data: { accessCount: { increment: 1 } },
    }),
    prisma.projectInvitation.updateMany({
      where: { shareId: share.id, acceptedAt: null },
      data: { status: 'ACCEPTED', acceptedAt: new Date() },
    }),
  ]);

  return (
    <StudioWorkspace
      initialProject={serializeProject(share.project)}
      readOnly
      sharedOwnerName={share.project.owner.displayName}
    />
  );
}
