import React from 'react';
import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canUserManageProject, serializeProject } from '@/lib/projectSerializer';
import { StudioWorkspace } from '@/components/editor/StudioWorkspace';

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
      variations: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    notFound();
  }

  return <StudioWorkspace initialProject={serializeProject(project)} />;
}
