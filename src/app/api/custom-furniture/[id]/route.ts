import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { customFurnitureSchema } from '@/lib/validation';
import { safeJsonParse } from '@/lib/projectSerializer';
import type { CustomPartSpec, FurnitureLayer } from '@/types/spatial';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const row = await prisma.customFurniture.findUnique({ where: { id } });
  if (!row || row.ownerId !== user.id) {
    return NextResponse.json({ error: 'Custom furniture not found' }, { status: 404 });
  }

  return NextResponse.json({
    item: {
      id: row.id,
      ownerId: row.ownerId,
      name: row.name,
      categoryId: row.categoryId,
      description: row.description,
      layer: (row.layer as FurnitureLayer) || 'SOLID',
      widthCm: row.widthCm,
      depthCm: row.depthCm,
      heightCm: row.heightCm,
      parts: safeJsonParse<CustomPartSpec[]>(row.partsJson, []),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  });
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
  const existing = await prisma.customFurniture.findUnique({ where: { id } });
  if (!existing || existing.ownerId !== user.id) {
    return NextResponse.json({ error: 'Custom furniture not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = customFurnitureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid furniture data' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updated = await prisma.customFurniture.update({
    where: { id },
    data: {
      name: data.name,
      categoryId: data.categoryId,
      description: data.description,
      layer: data.layer,
      widthCm: data.widthCm,
      depthCm: data.depthCm,
      heightCm: data.heightCm,
      partsJson: JSON.stringify(data.parts),
    },
  });

  return NextResponse.json({
    item: {
      id: updated.id,
      ownerId: updated.ownerId,
      name: updated.name,
      categoryId: updated.categoryId,
      description: updated.description,
      layer: (updated.layer as FurnitureLayer) || 'SOLID',
      widthCm: updated.widthCm,
      depthCm: updated.depthCm,
      heightCm: updated.heightCm,
      parts: safeJsonParse<CustomPartSpec[]>(updated.partsJson, []),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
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
  const existing = await prisma.customFurniture.findUnique({ where: { id } });
  if (!existing || existing.ownerId !== user.id) {
    return NextResponse.json({ error: 'Custom furniture not found' }, { status: 404 });
  }

  await prisma.customFurniture.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
