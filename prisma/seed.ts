import { PrismaClient } from '@prisma/client';
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '../src/data/furnitureCatalog';
import { hashPassword } from '../src/lib/crypto';

const prisma = new PrismaClient();

async function seed() {
  console.log('Seeding ARQORA database...');

  // 1. Seed furniture categories
  for (const cat of FURNITURE_CATEGORIES) {
    await prisma.furnitureCategory.upsert({
      where: { id: cat.id },
      update: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
  }

  // 2. Seed furniture catalog items
  for (const item of FURNITURE_CATALOG) {
    await prisma.furnitureCatalogItem.upsert({
      where: { id: item.id },
      update: {
        categoryId: item.categoryId,
        name: item.name,
        slug: item.slug,
        description: item.description,
        modelKey: item.modelKey,
        assetType: item.assetType,
        assetUrl: item.assetUrl ?? null,
        license: item.license,
        attribution: item.attribution,
        layer: item.layer,
        defaultWidthCm: item.defaultWidthCm,
        defaultDepthCm: item.defaultDepthCm,
        defaultHeightCm: item.defaultHeightCm,
        minWidthCm: item.minWidthCm,
        maxWidthCm: item.maxWidthCm,
        minDepthCm: item.minDepthCm,
        maxDepthCm: item.maxDepthCm,
        resizable: item.resizable,
        frontClearanceCm: item.frontClearanceCm,
        clearanceNote: item.clearanceNote,
        defaultMaterialsJson: JSON.stringify(item.defaultMaterials),
        customizationSchemaJson: JSON.stringify(item.customizationSchema),
        tagsJson: JSON.stringify(item.tags),
      },
      create: {
        id: item.id,
        categoryId: item.categoryId,
        name: item.name,
        slug: item.slug,
        description: item.description,
        modelKey: item.modelKey,
        assetType: item.assetType,
        assetUrl: item.assetUrl ?? null,
        license: item.license,
        attribution: item.attribution,
        layer: item.layer,
        defaultWidthCm: item.defaultWidthCm,
        defaultDepthCm: item.defaultDepthCm,
        defaultHeightCm: item.defaultHeightCm,
        minWidthCm: item.minWidthCm,
        maxWidthCm: item.maxWidthCm,
        minDepthCm: item.minDepthCm,
        maxDepthCm: item.maxDepthCm,
        resizable: item.resizable,
        frontClearanceCm: item.frontClearanceCm,
        clearanceNote: item.clearanceNote,
        defaultMaterialsJson: JSON.stringify(item.defaultMaterials),
        customizationSchemaJson: JSON.stringify(item.customizationSchema),
        tagsJson: JSON.stringify(item.tags),
      },
    });
  }

  // 3. Seed demo studio account (explicitly marked development seed data)
  const demoEmail = 'demo@arqora.studio';
  const existingDemo = await prisma.user.findUnique({ where: { email: demoEmail } });

  let demoUserId: string;
  if (!existingDemo) {
    const passwordHash = await hashPassword('ArqoraStudio2026!');
    const demoUser = await prisma.user.create({
      data: {
        email: demoEmail,
        passwordHash,
        displayName: 'Clara Lindqvist',
        emailVerifiedAt: new Date(),
        loginCount: 3,
        onboardingCompletedAt: new Date(),
        unitPreference: 'cm',
        themePreference: 'light',
        emailPrefs: {
          create: {
            projectShareEmails: true,
            projectActivityEmails: true,
            securityAlerts: true,
            productUpdates: false,
          },
        },
      },
    });
    demoUserId = demoUser.id;
  } else {
    demoUserId = existingDemo.id;
  }

  // 4. Seed sample projects if demo user has none
  const existingProjects = await prisma.project.count({ where: { ownerId: demoUserId } });
  if (existingProjects === 0) {
    const byId = (id: string) => FURNITURE_CATALOG.find((c) => c.id === id)!;

    await prisma.project.create({
      data: {
        ownerId: demoUserId,
        name: 'Sunlit Atelier Living Room',
        description: 'Open-plan organic modernist lounge configured with travertine coffee table, oatmeal bouclé sofa, and walnut media credenza.',
        roomType: 'living_room',
        unit: 'cm',
        editorPrefsJson: JSON.stringify({
          snapToGrid: true,
          gridStepCm: 10,
          showDimensions: true,
          showClearanceZones: true,
          showAlignmentGuides: true,
          minWalkwayCm: 75,
          viewMode: '2d',
        }),
        room: {
          create: {
            shape: 'RECTANGLE',
            widthCm: 540,
            depthCm: 430,
            ceilingHeightCm: 285,
            wallThicknessCm: 16,
            floorMaterial: 'natural_oak',
            floorColor: '#C8A984',
            wallColor: '#F5F0E6',
            trimColor: '#EAE2D4',
            openings: {
              create: [
                {
                  kind: 'WINDOW',
                  wall: 'NORTH',
                  offsetCm: 140,
                  widthCm: 240,
                  heightCm: 155,
                  sillHeightCm: 75,
                  swingDirection: 'FIXED',
                  label: 'North Garden Window',
                },
                {
                  kind: 'DOOR',
                  wall: 'WEST',
                  offsetCm: 315,
                  widthCm: 90,
                  heightCm: 210,
                  sillHeightCm: 0,
                  swingDirection: 'INWARD_LEFT',
                  label: 'Hallway Entry Door',
                },
              ],
            },
          },
        },
        placedFurniture: {
          create: [
            {
              catalogItemId: 'cat_rug_woven',
              modelKey: 'area_rug',
              fallbackName: byId('cat_rug_woven').name,
              layer: 'FLOOR_RUG',
              xCm: 265,
              yCm: 215,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 280,
              depthCm: 200,
              heightCm: 2,
              materialsJson: JSON.stringify(byId('cat_rug_woven').defaultMaterials),
            },
            {
              catalogItemId: 'cat_sofa_atelier_3',
              modelKey: 'sofa_3seat',
              fallbackName: byId('cat_sofa_atelier_3').name,
              layer: 'SOLID',
              xCm: 265,
              yCm: 120,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 224,
              depthCm: 94,
              heightCm: 78,
              materialsJson: JSON.stringify(byId('cat_sofa_atelier_3').defaultMaterials),
            },
            {
              catalogItemId: 'cat_coffee_table_travertine',
              modelKey: 'coffee_table',
              fallbackName: byId('cat_coffee_table_travertine').name,
              layer: 'SOLID',
              xCm: 265,
              yCm: 235,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 130,
              depthCm: 72,
              heightCm: 36,
              materialsJson: JSON.stringify(byId('cat_coffee_table_travertine').defaultMaterials),
            },
            {
              catalogItemId: 'cat_armchair_lounge',
              modelKey: 'armchair_lounge',
              fallbackName: byId('cat_armchair_lounge').name,
              layer: 'SOLID',
              xCm: 435,
              yCm: 220,
              elevationCm: 0,
              rotationDeg: 75,
              widthCm: 78,
              depthCm: 82,
              heightCm: 76,
              materialsJson: JSON.stringify(byId('cat_armchair_lounge').defaultMaterials),
            },
            {
              catalogItemId: 'cat_credenza_media',
              modelKey: 'credenza_media',
              fallbackName: byId('cat_credenza_media').name,
              layer: 'SOLID',
              xCm: 265,
              yCm: 400,
              elevationCm: 0,
              rotationDeg: 180,
              widthCm: 180,
              depthCm: 44,
              heightCm: 64,
              materialsJson: JSON.stringify(byId('cat_credenza_media').defaultMaterials),
            },
            {
              catalogItemId: 'cat_lamp_arc_floor',
              modelKey: 'floor_lamp',
              fallbackName: byId('cat_lamp_arc_floor').name,
              layer: 'DECOR',
              xCm: 112,
              yCm: 100,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 42,
              depthCm: 42,
              heightCm: 164,
              materialsJson: JSON.stringify(byId('cat_lamp_arc_floor').defaultMaterials),
            },
            {
              catalogItemId: 'cat_plant_olive',
              modelKey: 'potted_plant',
              fallbackName: byId('cat_plant_olive').name,
              layer: 'DECOR',
              xCm: 485,
              yCm: 78,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 48,
              depthCm: 48,
              heightCm: 148,
              materialsJson: JSON.stringify(byId('cat_plant_olive').defaultMaterials),
            },
          ],
        },
      },
    });

    await prisma.project.create({
      data: {
        ownerId: demoUserId,
        name: 'L-Shape Studio & Bedroom Suite',
        description: 'Architectural L-shaped bedroom with integrated drafting workstation and full-height wardrobe.',
        roomType: 'bedroom',
        unit: 'cm',
        editorPrefsJson: JSON.stringify({
          snapToGrid: true,
          gridStepCm: 10,
          showDimensions: true,
          showClearanceZones: true,
          showAlignmentGuides: true,
          minWalkwayCm: 75,
          viewMode: '2d',
        }),
        room: {
          create: {
            shape: 'L_SHAPE',
            widthCm: 520,
            depthCm: 440,
            ceilingHeightCm: 275,
            wallThicknessCm: 16,
            cutoutWidthCm: 160,
            cutoutDepthCm: 150,
            cutoutCorner: 'TOP_RIGHT',
            floorMaterial: 'bleached_ash',
            floorColor: '#DDD0BC',
            wallColor: '#FAF8F2',
            trimColor: '#E5DDD0',
            openings: {
              create: [
                {
                  kind: 'DOOR',
                  wall: 'SOUTH',
                  offsetCm: 390,
                  widthCm: 88,
                  heightCm: 210,
                  sillHeightCm: 0,
                  swingDirection: 'INWARD_LEFT',
                  label: 'Suite Entrance',
                },
                {
                  kind: 'WINDOW',
                  wall: 'WEST',
                  offsetCm: 130,
                  widthCm: 160,
                  heightCm: 145,
                  sillHeightCm: 85,
                  swingDirection: 'FIXED',
                  label: 'West Courtyard Window',
                },
              ],
            },
          },
        },
        placedFurniture: {
          create: [
            {
              catalogItemId: 'cat_bed_queen',
              modelKey: 'bed_queen',
              fallbackName: byId('cat_bed_queen').name,
              layer: 'SOLID',
              xCm: 180,
              yCm: 112,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 174,
              depthCm: 214,
              heightCm: 108,
              materialsJson: JSON.stringify(byId('cat_bed_queen').defaultMaterials),
            },
            {
              catalogItemId: 'cat_nightstand',
              modelKey: 'nightstand',
              fallbackName: byId('cat_nightstand').name,
              layer: 'SOLID',
              xCm: 56,
              yCm: 30,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 50,
              depthCm: 42,
              heightCm: 54,
              materialsJson: JSON.stringify(byId('cat_nightstand').defaultMaterials),
            },
            {
              catalogItemId: 'cat_wardrobe_double',
              modelKey: 'wardrobe_double',
              fallbackName: byId('cat_wardrobe_double').name,
              layer: 'SOLID',
              xCm: 170,
              yCm: 406,
              elevationCm: 0,
              rotationDeg: 180,
              widthCm: 120,
              depthCm: 60,
              heightCm: 215,
              materialsJson: JSON.stringify(byId('cat_wardrobe_double').defaultMaterials),
            },
            {
              catalogItemId: 'cat_desk_studio',
              modelKey: 'desk_studio',
              fallbackName: byId('cat_desk_studio').name,
              layer: 'SOLID',
              xCm: 438,
              yCm: 194,
              elevationCm: 0,
              rotationDeg: 0,
              widthCm: 150,
              depthCm: 72,
              heightCm: 74,
              materialsJson: JSON.stringify(byId('cat_desk_studio').defaultMaterials),
            },
            {
              catalogItemId: 'cat_chair_dining',
              modelKey: 'chair_dining',
              fallbackName: byId('cat_chair_dining').name,
              layer: 'SOLID',
              xCm: 438,
              yCm: 266,
              elevationCm: 0,
              rotationDeg: 180,
              widthCm: 50,
              depthCm: 52,
              heightCm: 80,
              materialsJson: JSON.stringify(byId('cat_chair_dining').defaultMaterials),
            },
          ],
        },
      },
    });
  }

  console.log('ARQORA seed complete.');
}

seed()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
