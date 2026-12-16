import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isShareRecordActive, serializeProject } from '@/lib/projectSerializer';

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: 'Invalid share link' }, { status: 404 });
  }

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

  if (!share) {
    return NextResponse.json({ error: 'Share link not found' }, { status: 404 });
  }

  if (!isShareRecordActive(share)) {
    return NextResponse.json(
      { error: 'This share link has expired or been revoked by the owner.' },
      { status: 410 }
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

  return NextResponse.json({
    permission: share.permission,
    ownerName: share.project.owner.displayName,
    expiresAt: share.expiresAt?.toISOString() ?? null,
    project: serializeProject(share.project),
  });
}
