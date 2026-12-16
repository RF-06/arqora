import React from 'react';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { safeJsonParse } from '@/lib/projectSerializer';
import { CustomFurnitureBuilder } from '@/components/builder/CustomFurnitureBuilder';
import type { CustomFurnitureBlueprint, CustomPartSpec, FurnitureLayer } from '@/types/spatial';

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login?next=/builder');
  }

  const sp = await searchParams;
  const rows = await prisma.customFurniture.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: 'desc' },
  });

  const initialSaved: CustomFurnitureBlueprint[] = rows.map((r) => ({
    id: r.id,
    ownerId: r.ownerId,
    name: r.name,
    categoryId: r.categoryId,
    description: r.description,
    layer: (r.layer as FurnitureLayer) || 'SOLID',
    widthCm: r.widthCm,
    depthCm: r.depthCm,
    heightCm: r.heightCm,
    parts: safeJsonParse<CustomPartSpec[]>(r.partsJson, []),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return <CustomFurnitureBuilder initialSaved={initialSaved} editId={sp.edit} />;
}
