import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { customFurnitureSchema } from '@/lib/validation';
import { safeJsonParse } from '@/lib/projectSerializer';
import type { CustomFurnitureBlueprint, CustomPartSpec, FurnitureLayer } from '@/types/spatial';

function serializeCustomFurniture(row: {
  id: string;
  ownerId: string;
  name: string;
  categoryId: string;
  description: string;
  layer: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  partsJson: string;
  createdAt: Date;
  updatedAt: Date;
}): CustomFurnitureBlueprint {
  return {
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
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const rows = await prisma.customFurniture.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: 'desc' },
  });

  return NextResponse.json({
    items: rows.map(serializeCustomFurniture),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = customFurnitureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid custom furniture definition' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const created = await prisma.customFurniture.create({
    data: {
      ownerId: user.id,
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

  return NextResponse.json({ item: serializeCustomFurniture(created) }, { status: 201 });
}
