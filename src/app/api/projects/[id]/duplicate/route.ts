import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canUserManageProject, serializeProject } from '@/lib/projectSerializer';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const source = await prisma.project.findUnique({
    where: { id },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
    },
  });

  if (!source || !canUserManageProject(source.ownerId, user.id)) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const copy = await prisma.project.create({
    data: {
      ownerId: user.id,
      name: `${source.name} (Copy)`,
      description: source.description,
      roomType: source.roomType,
      unit: source.unit,
      thumbnailDataUrl: source.thumbnailDataUrl,
      editorPrefsJson: source.editorPrefsJson,
      room: source.room
        ? {
            create: {
              shape: source.room.shape,
              widthCm: source.room.widthCm,
              depthCm: source.room.depthCm,
              ceilingHeightCm: source.room.ceilingHeightCm,
              wallThicknessCm: source.room.wallThicknessCm,
              cutoutWidthCm: source.room.cutoutWidthCm,
              cutoutDepthCm: source.room.cutoutDepthCm,
              cutoutCorner: source.room.cutoutCorner,
              floorMaterial: source.room.floorMaterial,
              floorColor: source.room.floorColor,
              wallColor: source.room.wallColor,
              trimColor: source.room.trimColor,
              openings: {
                create: source.room.openings.map((op) => ({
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
          }
        : undefined,
      placedFurniture: {
        create: source.placedFurniture.map((f) => ({
          catalogItemId: f.catalogItemId,
          modelKey: f.modelKey,
          fallbackName: f.fallbackName,
          layer: f.layer,
          xCm: f.xCm,
          yCm: f.yCm,
          elevationCm: f.elevationCm,
          rotationDeg: f.rotationDeg,
          widthCm: f.widthCm,
          depthCm: f.depthCm,
          heightCm: f.heightCm,
          locked: f.locked,
          materialsJson: f.materialsJson,
          notes: f.notes,
        })),
      },
    },
    include: {
      room: { include: { openings: true } },
      placedFurniture: true,
    },
  });

  return NextResponse.json({ project: serializeProject(copy) }, { status: 201 });
}
