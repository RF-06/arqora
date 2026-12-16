import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '@/data/furnitureCatalog';
import { safeJsonParse } from '@/lib/projectSerializer';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = (searchParams.get('category') || '').trim();
  const q = (searchParams.get('q') || '').trim().toLowerCase();

  try {
    const [categories, items] = await Promise.all([
      prisma.furnitureCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
      prisma.furnitureCatalogItem.findMany({
        where: category && category !== 'all' ? { categoryId: category } : undefined,
        include: { category: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (items.length === 0 && !category && !q) {
      return NextResponse.json({
        categories: FURNITURE_CATEGORIES,
        items: FURNITURE_CATALOG,
      });
    }

    const mapped = items.map((it) => ({
      id: it.id,
      categoryId: it.categoryId,
      categoryName: it.category.name,
      name: it.name,
      slug: it.slug,
      description: it.description,
      modelKey: it.modelKey,
      assetType: it.assetType,
      assetUrl: it.assetUrl,
      license: it.license,
      attribution: it.attribution,
      layer: it.layer,
      defaultWidthCm: it.defaultWidthCm,
      defaultDepthCm: it.defaultDepthCm,
      defaultHeightCm: it.defaultHeightCm,
      minWidthCm: it.minWidthCm,
      maxWidthCm: it.maxWidthCm,
      minDepthCm: it.minDepthCm,
      maxDepthCm: it.maxDepthCm,
      resizable: it.resizable,
      frontClearanceCm: it.frontClearanceCm,
      clearanceNote: it.clearanceNote,
      defaultMaterials: safeJsonParse(it.defaultMaterialsJson, {}),
      customizationSchema: safeJsonParse(it.customizationSchemaJson, []),
      tags: safeJsonParse<string[]>(it.tagsJson, []),
    }));

    const filtered = q
      ? mapped.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.categoryName.toLowerCase().includes(q) ||
            item.tags.some((t) => t.toLowerCase().includes(q))
        )
      : mapped;

    return NextResponse.json({ categories, items: filtered });
  } catch (err) {
    console.error('Catalogue fetch error:', err);
    return NextResponse.json({ error: 'Unable to load furniture catalogue' }, { status: 500 });
  }
}
