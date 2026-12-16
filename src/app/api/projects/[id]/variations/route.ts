import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canUserManageProject, safeJsonParse } from '@/lib/projectSerializer';
import { projectVariationSchema } from '@/lib/validation';
import type { PlacedFurnitureItem, ProjectVariationEntry, RoomConfig } from '@/types/spatial';

function serializeVariation(row: {
  id: string;
  projectId: string;
  name: string;
  notes: string;
  roomSnapshotJson: string;
  furnitureSnapshotJson: string;
  createdAt: Date;
}): ProjectVariationEntry {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    notes: row.notes,
    roomSnapshot: safeJsonParse<RoomConfig>(row.roomSnapshotJson, {
      shape: 'RECTANGLE',
      widthCm: 500,
      depthCm: 400,
      ceilingHeightCm: 280,
      wallThicknessCm: 16,
      cutoutWidthCm: 0,
      cutoutDepthCm: 0,
      cutoutCorner: 'TOP_RIGHT',
      floorMaterial: 'natural_oak',
      floorColor: '#C7A782',
      wallColor: '#F4EFE6',
      trimColor: '#EAE3D7',
      accentWalls: {},
      ceilingColor: '#FAF7F0',
      openings: [],
    }),
    furnitureSnapshot: safeJsonParse<PlacedFurnitureItem[]>(row.furnitureSnapshotJson, []),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const variations = await prisma.projectVariation.findMany({
    where: { projectId: id },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({
    variations: variations.map(serializeVariation),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = projectVariationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid design variation' },
      { status: 400 }
    );
  }

  const created = await prisma.projectVariation.create({
    data: {
      projectId: id,
      name: parsed.data.name,
      notes: parsed.data.notes,
      roomSnapshotJson: JSON.stringify(parsed.data.roomSnapshot),
      furnitureSnapshotJson: JSON.stringify(parsed.data.furnitureSnapshot),
    },
  });

  return NextResponse.json({ variation: serializeVariation(created) }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const variationId = searchParams.get('variationId');
  if (!variationId) {
    return NextResponse.json({ error: 'variationId query parameter required' }, { status: 400 });
  }

  await prisma.projectVariation.deleteMany({
    where: { id: variationId, projectId: id },
  });

  return NextResponse.json({ deleted: true });
}
