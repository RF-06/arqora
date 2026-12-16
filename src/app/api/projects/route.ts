import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { createProjectSchema } from '@/lib/validation';
import { DEFAULT_EDITOR_PREFS, serializeProject } from '@/lib/projectSerializer';

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim().toLowerCase();
  const status = searchParams.get('status') || 'ACTIVE';
  const roomType = searchParams.get('roomType') || 'ALL';
  const sort = searchParams.get('sort') || 'updated_desc';

  const where: Record<string, unknown> = { ownerId: user.id };
  if (status === 'ACTIVE' || status === 'ARCHIVED') {
    where.status = status;
  }
  if (roomType && roomType !== 'ALL') {
    where.roomType = roomType;
  }

  const orderBy =
    sort === 'name_asc'
      ? { name: 'asc' as const }
      : sort === 'created_desc'
        ? { createdAt: 'desc' as const }
        : { updatedAt: 'desc' as const };

  const rows = await prisma.project.findMany({
    where,
    orderBy,
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
      _count: { select: { shares: { where: { revokedAt: null } } } },
    },
  });

  const filtered = query
    ? rows.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.roomType.toLowerCase().includes(query)
      )
    : rows;

  return NextResponse.json({
    projects: filtered.map((p) => ({
      ...serializeProject(p),
      activeShareCount: p._count.shares,
      furnitureCount: p.placedFurniture.length,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid project configuration',
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { name, description, roomType, unit, room } = parsed.data;

  const created = await prisma.project.create({
    data: {
      ownerId: user.id,
      name,
      description,
      roomType,
      unit,
      editorPrefsJson: JSON.stringify({
        ...DEFAULT_EDITOR_PREFS,
        minWalkwayCm: user.minWalkwayCm,
      }),
      room: {
        create: {
          shape: room.shape,
          widthCm: room.widthCm,
          depthCm: room.depthCm,
          ceilingHeightCm: room.ceilingHeightCm,
          wallThicknessCm: room.wallThicknessCm,
          cutoutWidthCm: room.shape === 'L_SHAPE' ? room.cutoutWidthCm : 0,
          cutoutDepthCm: room.shape === 'L_SHAPE' ? room.cutoutDepthCm : 0,
          cutoutCorner: room.cutoutCorner,
          floorMaterial: room.floorMaterial,
          floorColor: room.floorColor,
          wallColor: room.wallColor,
          trimColor: room.trimColor,
          openings: {
            create: room.openings.map((op) => ({
              kind: op.kind,
              wall: op.wall,
              offsetCm: op.offsetCm,
              widthCm: op.widthCm,
              heightCm: op.heightCm,
              sillHeightCm: op.sillHeightCm,
              swingDirection: op.swingDirection,
              label: op.label,
            })),
          },
        },
      },
    },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
    },
  });

  if (!user.onboardingCompletedAt) {
    await prisma.user.update({
      where: { id: user.id },
      data: { onboardingCompletedAt: new Date() },
    });
  }

  return NextResponse.json({ project: serializeProject(created) }, { status: 201 });
}
