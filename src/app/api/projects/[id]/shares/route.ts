import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { generateSecureToken } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { createShareSchema, inviteByEmailSchema } from '@/lib/validation';
import { canUserManageProject, isShareRecordActive } from '@/lib/projectSerializer';
import {
  getAppBaseUrl,
  sendTransactionalEmail,
} from '@/services/email/mailer';
import { buildProjectInvitationEmail } from '@/services/email/templates';

function resolveInvitationStatus(inv: {
  status: string;
  acceptedAt: Date | null;
  share: { revokedAt: Date | null; expiresAt: Date | null; accessCount: number };
}): string {
  if (inv.share.revokedAt) return 'REVOKED';
  if (inv.share.expiresAt && inv.share.expiresAt.getTime() <= Date.now()) return 'EXPIRED';
  if (inv.acceptedAt || inv.status === 'ACCEPTED' || inv.share.accessCount > 0) return 'ACCEPTED';
  return inv.status;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const [shares, invitations] = await Promise.all([
    prisma.projectShare.findMany({
      where: { projectId: id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.projectInvitation.findMany({
      where: { projectId: id },
      orderBy: { sentAt: 'desc' },
      include: { share: true },
    }),
  ]);

  const baseUrl = getAppBaseUrl(request);
  return NextResponse.json({
    shares: shares.map((s) => ({
      id: s.id,
      label: s.label,
      permission: s.permission,
      shareUrl: `${baseUrl}/share/${s.token}`,
      active: isShareRecordActive(s),
      accessCount: s.accessCount,
      expiresAt: s.expiresAt?.toISOString() ?? null,
      revokedAt: s.revokedAt?.toISOString() ?? null,
      createdAt: s.createdAt.toISOString(),
    })),
    invitations: invitations.map((inv) => ({
      id: inv.id,
      shareId: inv.shareId,
      recipientEmail: inv.recipientEmail,
      message: inv.message,
      status: resolveInvitationStatus(inv),
      sentAt: inv.sentAt.toISOString(),
      acceptedAt: inv.acceptedAt?.toISOString() ?? null,
      expiresAt: inv.share.expiresAt?.toISOString() ?? null,
      shareUrl: `${baseUrl}/share/${inv.share.token}`,
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const mode = body?.mode === 'invite' ? 'invite' : 'link';
  const baseUrl = getAppBaseUrl(request);

  if (mode === 'invite') {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`invite:${user.id}:${ip}`, 12, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Invitation rate limit reached. Try again in ${rate.retryAfterSec} seconds.` },
        { status: 429 }
      );
    }

    const parsed = inviteByEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid email invitation' },
        { status: 400 }
      );
    }

    const { recipientEmail, message, expiresInDays } = parsed.data;
    if (recipientEmail === user.email) {
      return NextResponse.json(
        { error: 'You already own this project—enter another person’s email address.' },
        { status: 400 }
      );
    }

    // Duplicate invitation guard (within last 10 minutes for same project + recipient unless previous failed or was revoked)
    const recentInvite = await prisma.projectInvitation.findFirst({
      where: {
        projectId: id,
        recipientEmail,
        status: { notIn: ['FAILED', 'REVOKED'] },
        sentAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
      },
      include: { share: true },
    });
    if (recentInvite && !recentInvite.share.revokedAt) {
      return NextResponse.json(
        { error: 'An active invitation was already sent to this address recently.' },
        { status: 409 }
      );
    }

    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    const token = generateSecureToken(32);

    const share = await prisma.projectShare.create({
      data: {
        projectId: id,
        token,
        permission: 'VIEW',
        label: `Invited: ${recipientEmail}`,
        expiresAt,
      },
    });

    const invitation = await prisma.projectInvitation.create({
      data: {
        projectId: id,
        shareId: share.id,
        invitedById: user.id,
        recipientEmail,
        message,
        status: 'PENDING',
      },
    });

    const shareUrl = `${baseUrl}/share/${token}`;

    // Check if recipient is an existing user for in-app notification + preference respect
    const recipientUser = await prisma.user.findUnique({ where: { email: recipientEmail } });
    if (recipientUser) {
      await prisma.notification.create({
        data: {
          userId: recipientUser.id,
          kind: 'PROJECT_SHARED',
          title: `${user.displayName} shared "${project.name}"`,
          body: message || 'Open this view-only spatial layout in Arqora.',
          actionUrl: `/share/${token}`,
        },
      });
    }

    const delivery = await sendTransactionalEmail({
      to: recipientEmail,
      replyTo: user.email,
      userId: recipientUser?.id ?? null,
      template: recipientUser ? 'project_shared_notice' : 'project_invitation',
      optionalPreferenceKey: recipientUser ? 'projectShareEmails' : undefined,
      rendered: buildProjectInvitationEmail({
        senderName: user.displayName,
        projectName: project.name,
        shareUrl,
        personalMessage: message,
        expiresAtLabel: expiresAt.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      }),
    });

    // Record exact delivery state truthfully: only mark SENT when the external email provider accepted it.
    const persistedStatus =
      delivery.status === 'SENT'
        ? 'SENT'
        : delivery.status === 'SKIPPED_PREFERENCE'
          ? 'SKIPPED_PREFERENCE'
          : 'FAILED';

    if (persistedStatus === 'FAILED') {
      console.error('[ARQORA Share Invitation] Email delivery not completed', {
        projectId: id,
        invitationId: invitation.id,
        status: delivery.status,
        mode: delivery.deliveryMode,
        error: delivery.errorMessage ?? 'External email provider is not configured',
      });
    }

    await prisma.projectInvitation.update({
      where: { id: invitation.id },
      data: { status: persistedStatus },
    });

    return NextResponse.json(
      {
        invitation: {
          id: invitation.id,
          recipientEmail,
          status: persistedStatus,
          shareUrl,
          expiresAt: expiresAt.toISOString(),
        },
        emailSent: persistedStatus === 'SENT',
        optedOut: persistedStatus === 'SKIPPED_PREFERENCE',
      },
      { status: persistedStatus === 'FAILED' ? 502 : 201 }
    );
  }

  // Create standalone shareable link
  const parsed = createShareSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid share link settings' },
      { status: 400 }
    );
  }

  const token = generateSecureToken(32);
  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const share = await prisma.projectShare.create({
    data: {
      projectId: id,
      token,
      permission: 'VIEW',
      label: parsed.data.label,
      expiresAt,
    },
  });

  return NextResponse.json(
    {
      share: {
        id: share.id,
        label: share.label,
        permission: share.permission,
        shareUrl: `${baseUrl}/share/${share.token}`,
        active: true,
        expiresAt: share.expiresAt?.toISOString() ?? null,
      },
    },
    { status: 201 }
  );
}

/**
 * Safely retries email delivery for a FAILED or LOCAL_OUTBOX invitation without duplicating tokens.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`invite-retry:${user.id}:${ip}`, 8, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many retry attempts. Wait ${rate.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const invitationId = typeof body?.invitationId === 'string' ? body.invitationId : '';
  if (!invitationId) {
    return NextResponse.json({ error: 'invitationId is required' }, { status: 400 });
  }

  const invitation = await prisma.projectInvitation.findFirst({
    where: { id: invitationId, projectId: id },
    include: { share: true },
  });
  if (!invitation) {
    return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
  }
  if (!isShareRecordActive(invitation.share)) {
    return NextResponse.json(
      { error: 'Cannot resend an expired or revoked invitation. Create a new invitation instead.' },
      { status: 400 }
    );
  }

  const baseUrl = getAppBaseUrl(request);
  const shareUrl = `${baseUrl}/share/${invitation.share.token}`;
  const expiresLabel = invitation.share.expiresAt
    ? invitation.share.expiresAt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'No expiration';

  const delivery = await sendTransactionalEmail({
    to: invitation.recipientEmail,
    replyTo: user.email,
    template: 'project_invitation',
    rendered: buildProjectInvitationEmail({
      senderName: user.displayName,
      projectName: project.name,
      shareUrl,
      personalMessage: invitation.message,
      expiresAtLabel: expiresLabel,
    }),
  });

  const nextStatus = delivery.status === 'SENT' ? 'SENT' : 'FAILED';

  if (nextStatus === 'FAILED') {
    console.error('[ARQORA Share Invitation] Retry delivery failed', {
      projectId: id,
      invitationId: invitation.id,
      status: delivery.status,
      mode: delivery.deliveryMode,
      error: delivery.errorMessage ?? 'External email provider is not configured',
    });
  }

  await prisma.projectInvitation.update({
    where: { id: invitation.id },
    data: { status: nextStatus, sentAt: new Date() },
  });

  return NextResponse.json(
    {
      invitationId: invitation.id,
      status: nextStatus,
      emailSent: nextStatus === 'SENT',
    },
    { status: nextStatus === 'FAILED' ? 502 : 200 }
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const shareId = searchParams.get('shareId');
  if (!shareId) {
    return NextResponse.json({ error: 'shareId is required' }, { status: 400 });
  }

  const updated = await prisma.projectShare.updateMany({
    where: { id: shareId, projectId: id },
    data: { revokedAt: new Date() },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: 'Share link not found' }, { status: 404 });
  }

  await prisma.projectInvitation.updateMany({
    where: { shareId },
    data: { status: 'REVOKED' },
  });

  return NextResponse.json({ revoked: true });
}
