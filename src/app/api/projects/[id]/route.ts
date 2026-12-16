import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { saveProjectSchema } from '@/lib/validation';
import { canUserManageProject, serializeProject } from '@/lib/projectSerializer';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
      variations: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!project || !canUserManageProject(project.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ project: serializeProject(project) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.project.findUnique({
    where: { id },
    include: { room: true },
  });

  if (!existing || !canUserManageProject(existing.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = saveProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid project payload' },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Optimistic concurrency protection against silent overwrites across stale tabs
  if (
    typeof data.expectedVersion === 'number' &&
    data.expectedVersion !== existing.version
  ) {
    return NextResponse.json(
      {
        error: 'Project was modified in another session. Reload latest changes before saving.',
        code: 'VERSION_CONFLICT',
        serverVersion: existing.version,
        serverUpdatedAt: existing.updatedAt.toISOString(),
      },
      { status: 409 }
    );
  }

  // Validate existing catalog references BEFORE opening the transaction so no read queries block the write lock
  let validCatalogSet = new Set<string>();
  if (data.placedFurniture && data.placedFurniture.length > 0) {
    const catalogIds = Array.from(
      new Set(
        data.placedFurniture
          .map((item) => item.catalogItemId)
          .filter((cid): cid is string => Boolean(cid))
      )
    );
    if (catalogIds.length > 0) {
      const validCatalogRows = await prisma.furnitureCatalogItem.findMany({
        where: { id: { in: catalogIds } },
        select: { id: true },
      });
      validCatalogSet = new Set(validCatalogRows.map((r) => r.id));
    }
  }

  const txOps: Prisma.PrismaPromise<unknown>[] = [];

  if (data.room && existing.room) {
    txOps.push(prisma.opening.deleteMany({ where: { roomId: existing.room.id } }));
    txOps.push(
      prisma.room.update({
        where: { id: existing.room.id },
        data: {
          shape: data.room.shape,
          widthCm: data.room.widthCm,
          depthCm: data.room.depthCm,
          ceilingHeightCm: data.room.ceilingHeightCm,
          wallThicknessCm: data.room.wallThicknessCm,
          cutoutWidthCm: data.room.shape === 'L_SHAPE' ? data.room.cutoutWidthCm : 0,
          cutoutDepthCm: data.room.shape === 'L_SHAPE' ? data.room.cutoutDepthCm : 0,
          cutoutCorner: data.room.cutoutCorner,
          floorMaterial: data.room.floorMaterial,
          floorColor: data.room.floorColor,
          wallColor: data.room.wallColor,
          trimColor: data.room.trimColor,
          accentWallsJson: JSON.stringify(data.room.accentWalls ?? {}),
          ceilingColor: data.room.ceilingColor ?? '#FAF7F0',
        },
      })
    );
    if (data.room.openings.length > 0) {
      txOps.push(
        prisma.opening.createMany({
          data: data.room.openings.map((op) => ({
            roomId: existing.room!.id,
            kind: op.kind,
            wall: op.wall,
            offsetCm: op.offsetCm,
            widthCm: op.widthCm,
            heightCm: op.heightCm,
            sillHeightCm: op.sillHeightCm,
            swingDirection: op.swingDirection,
            label: op.label,
          })),
        })
      );
    }
  }

  if (data.placedFurniture) {
    txOps.push(prisma.placedFurniture.deleteMany({ where: { projectId: id } }));
    if (data.placedFurniture.length > 0) {
      txOps.push(
        prisma.placedFurniture.createMany({
          data: data.placedFurniture.map((item) => ({
            id: item.id,
            projectId: id,
            catalogItemId:
              item.catalogItemId && validCatalogSet.has(item.catalogItemId)
                ? item.catalogItemId
                : null,
            customFurnitureId: item.customFurnitureId ?? null,
            modelKey: item.modelKey,
            fallbackName: item.name,
            layer: item.layer,
            xCm: item.xCm,
            yCm: item.yCm,
            elevationCm: item.elevationCm,
            rotationDeg: item.rotationDeg,
            widthCm: item.widthCm,
            depthCm: item.depthCm,
            heightCm: item.heightCm,
            locked: item.locked,
            materialsJson: JSON.stringify(item.materials ?? {}),
            customPartsJson: item.customParts ? JSON.stringify(item.customParts) : null,
            notes: item.notes ?? '',
          })),
        })
      );
    }
  }

  txOps.push(
    prisma.project.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.roomType !== undefined ? { roomType: data.roomType } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.unit !== undefined ? { unit: data.unit } : {}),
        ...(data.thumbnailDataUrl !== undefined
          ? { thumbnailDataUrl: data.thumbnailDataUrl }
          : {}),
        ...(data.editorPrefs !== undefined
          ? { editorPrefsJson: JSON.stringify(data.editorPrefs) }
          : {}),
        version: { increment: 1 },
      },
      include: {
        room: { include: { openings: true } },
        placedFurniture: true,
        variations: { orderBy: { createdAt: 'desc' } },
      },
    })
  );

  // Atomic batch transaction (100% Supavisor/PgBouncer transaction-pooler safe & single round-trip pipeline)
  await prisma.$transaction(txOps);

  const updated = await prisma.project.findUnique({
    where: { id },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
      variations: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!updated) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({ project: serializeProject(updated) });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing || !canUserManageProject(existing.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
