import { afterAll, describe, expect, it } from 'vitest';
import prisma from '@/lib/prisma';
import { hashPassword, verifyPassword, generateSecureToken } from '@/lib/crypto';
import { createAuthToken, consumeAuthToken } from '@/lib/auth';
import { isShareRecordActive, serializeProject } from '@/lib/projectSerializer';
import { getAppBaseUrl, getSupportTeamEmails, sendTransactionalEmail } from '@/services/email/mailer';
import { buildContactTeamAlertEmail, buildProjectInvitationEmail } from '@/services/email/templates';
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '@/data/furnitureCatalog';
import {
  CUSTOM_FURNITURE_TEMPLATES,
  HEADBOARD_STYLE_OPTIONS,
  createAttachedPart,
} from '@/data/customFurnitureTemplates';
import { customFurnitureSchema, projectVariationSchema } from '@/lib/validation';

const TEST_EMAIL = `vitest_${Date.now()}@arqora.test`;
let createdUserId: string | null = null;

afterAll(async () => {
  if (createdUserId) {
    await prisma.user.deleteMany({ where: { id: createdUserId } });
  }
  await prisma.emailLog.deleteMany({ where: { recipientEmail: TEST_EMAIL } });
  await prisma.$disconnect();
});

describe('Backend Integration: Auth, Persistence, Sharing & Email', () => {
  it('hashes passwords with unique per-user salts and verifies timing-safely', async () => {
    const h1 = await hashPassword('StrongPass123!');
    const h2 = await hashPassword('StrongPass123!');
    expect(h1).not.toBe(h2);
    expect(await verifyPassword('StrongPass123!', h1)).toBe(true);
    expect(await verifyPassword('WrongPass123!', h1)).toBe(false);
  });

  it('executes full user -> token -> project -> share -> email -> cascade delete lifecycle', async () => {
    const passwordHash = await hashPassword('StudioTest2026!');
    const user = await prisma.user.create({
      data: {
        email: TEST_EMAIL,
        displayName: 'Integration Architect',
        passwordHash,
        emailPrefs: {
          create: {
            projectShareEmails: false, // Opted out of optional share emails
            projectActivityEmails: true,
            securityAlerts: true,
            productUpdates: false,
          },
        },
      },
    });
    createdUserId = user.id;

    // 1. Single-use verification token consumption (cannot be reused)
    const { rawToken } = await createAuthToken(user.id, 'EMAIL_VERIFICATION', 60);
    const firstUse = await consumeAuthToken(rawToken, 'EMAIL_VERIFICATION');
    expect(firstUse?.userId).toBe(user.id);
    const secondUse = await consumeAuthToken(rawToken, 'EMAIL_VERIFICATION');
    expect(secondUse).toBeNull();

    // 2. Create project with room, opening, and customized placed furniture
    const project = await prisma.project.create({
      data: {
        ownerId: user.id,
        name: 'Integration Test Lounge',
        roomType: 'living_room',
        unit: 'cm',
        room: {
          create: {
            shape: 'RECTANGLE',
            widthCm: 500,
            depthCm: 420,
            ceilingHeightCm: 280,
            openings: {
              create: [
                {
                  kind: 'DOOR',
                  wall: 'WEST',
                  offsetCm: 300,
                  widthCm: 90,
                  heightCm: 210,
                  sillHeightCm: 0,
                  swingDirection: 'INWARD_LEFT',
                  label: 'Hall Door',
                },
              ],
            },
          },
        },
        placedFurniture: {
          create: [
            {
              catalogItemId: 'cat_sofa_atelier_3',
              modelKey: 'sofa_3seat',
              fallbackName: 'Atelier 3-Seater Sofa',
              layer: 'SOLID',
              xCm: 250,
              yCm: 150,
              rotationDeg: 15,
              widthCm: 224,
              depthCm: 94,
              heightCm: 78,
              materialsJson: JSON.stringify({
                upholstery: {
                  optionId: 'forest_velvet',
                  hex: '#2F4D3E',
                  texture: 'velvet',
                  roughness: 0.84,
                  metalness: 0.02,
                },
              }),
            },
          ],
        },
      },
      include: {
        room: { include: { openings: true } },
        placedFurniture: true,
      },
    });

    // 3. Serialization round-trip preserves coordinates, rotation, and material customization
    const serialized = serializeProject(project);
    expect(serialized.room.widthCm).toBe(500);
    expect(serialized.room.openings).toHaveLength(1);
    expect(serialized.placedFurniture[0].rotationDeg).toBe(15);
    expect(serialized.placedFurniture[0].materials.upholstery?.hex).toBe('#2F4D3E');

    // 4. Share token & email preference opt-out enforcement
    const share = await prisma.projectShare.create({
      data: {
        projectId: project.id,
        token: generateSecureToken(32),
        permission: 'VIEW',
        expiresAt: new Date(Date.now() + 86400_000),
      },
    });
    expect(isShareRecordActive(share)).toBe(true);

    // Optional email respects user's opt-out preference
    const skipped = await sendTransactionalEmail({
      to: TEST_EMAIL,
      userId: user.id,
      template: 'project_shared_notice',
      optionalPreferenceKey: 'projectShareEmails',
      rendered: buildProjectInvitationEmail({
        senderName: 'Peer',
        projectName: project.name,
        shareUrl: `http://localhost:3000/share/${share.token}`,
        expiresAtLabel: 'Tomorrow',
      }),
    });
    expect(skipped.status).toBe('SKIPPED_PREFERENCE');

    // Mandatory transactional email still executes and logs cleanly in local outbox mode
    const logged = await sendTransactionalEmail({
      to: TEST_EMAIL,
      userId: user.id,
      template: 'project_invitation',
      rendered: buildProjectInvitationEmail({
        senderName: 'Peer',
        projectName: project.name,
        shareUrl: `http://localhost:3000/share/${share.token}`,
        expiresAtLabel: 'Tomorrow',
      }),
    });
    expect(['LOGGED_LOCAL', 'SENT']).toContain(logged.status);

    // 5. Cascade account deletion leaves zero orphaned projects or share tokens
    await prisma.user.delete({ where: { id: user.id } });
    createdUserId = null;

    const remainingProject = await prisma.project.findUnique({ where: { id: project.id } });
    const remainingShare = await prisma.projectShare.findUnique({ where: { id: share.id } });
    expect(remainingProject).toBeNull();
    expect(remainingShare).toBeNull();
  });

  it('validates expanded 62-item catalogue across 15 categories with granular component schemas', () => {
    expect(FURNITURE_CATEGORIES.length).toBeGreaterThanOrEqual(15);
    expect(FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(62);

    const requiredModels = [
      'wardrobe_double',
      'mirror_floor',
      'bed_bunk',
      'bed_loft',
      'dustbin_pedal',
      'laundry_basket',
      'shoe_rack',
      'tv_console',
      'filing_cabinet',
      'bathroom_vanity',
      'bathroom_cabinet',
      'bathroom_mirror',
      'towel_rack',
    ];
    for (const modelKey of requiredModels) {
      expect(FURNITURE_CATALOG.some((item) => item.modelKey === modelKey)).toBe(true);
    }

    const wardrobe = FURNITURE_CATALOG.find((i) => i.modelKey === 'wardrobe_double');
    expect(wardrobe).toBeDefined();
    const slotNames = wardrobe!.customizationSchema.map((s) => s.slot);
    expect(slotNames).toEqual(expect.arrayContaining(['body', 'doors', 'handles', 'base']));

    for (const item of FURNITURE_CATALOG) {
      expect(item.defaultWidthCm).toBeGreaterThan(0);
      expect(item.defaultDepthCm).toBeGreaterThan(0);
      expect(item.defaultHeightCm).toBeGreaterThan(0);
      expect(item.customizationSchema.length).toBeGreaterThan(0);
    }
  });

  it('builds unified custom templates with Single Bed scaling cleanly from single to king dimensions', () => {
    const bedTemplates = CUSTOM_FURNITURE_TEMPLATES.filter((t) => t.isBed);
    expect(bedTemplates).toHaveLength(1);
    expect(bedTemplates[0].id).toBe('single_bed');

    const tpl = bedTemplates[0];
    for (const [w, d, h] of [
      [100, 200, 104],
      [160, 210, 110],
      [185, 215, 114],
    ]) {
      for (const hb of HEADBOARD_STYLE_OPTIONS) {
        const parts = tpl.buildParts(w, d, h, { headboardStyle: hb.id });
        expect(parts.length).toBeGreaterThanOrEqual(6);
        const parsed = customFurnitureSchema.safeParse({
          name: `${tpl.label} ${w}x${d} (${hb.label})`,
          categoryId: tpl.category,
          description: tpl.description,
          layer: tpl.layer,
          widthCm: w,
          depthCm: d,
          heightCm: h,
          parts,
        });
        expect(parsed.success).toBe(true);
      }
    }
  });

  it('routes support emails to all three required team recipients and resolves dynamic production base URLs', async () => {
    const team = getSupportTeamEmails();
    expect(team).toEqual(
      expect.arrayContaining([
        'aqibjaved.pl@gmail.com',
        'muhammadmubeenasghar381@gmail.com',
        'ranafasih500@gmail.com',
      ])
    );

    const rendered = buildContactTeamAlertEmail({
      submissionId: 'test_sub_001',
      senderName: 'Test Client',
      senderEmail: TEST_EMAIL,
      topic: 'Support',
      subject: 'Mirror reflection feedback',
      message: 'Checking multi-recipient routing and replyTo support.',
    });
    const delivery = await sendTransactionalEmail({
      to: team,
      replyTo: TEST_EMAIL,
      template: 'contact_team_alert',
      rendered,
    });
    expect(['LOGGED_LOCAL', 'SENT']).toContain(delivery.status);
    expect(delivery.recipients).toEqual(team);
    await prisma.emailLog.deleteMany({ where: { id: delivery.logId } });

    const req = new Request('https://arqora.app/api/projects/1/shares', {
      headers: {
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'arqora.app',
      },
    });
    const prevUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    expect(getAppBaseUrl(req)).toBe('https://arqora.app');
    process.env.NEXT_PUBLIC_APP_URL = prevUrl;
  });

  it('persists custom parametric furniture, component materials, accent walls, variations & first-time user state', async () => {
    const email = `vitest_evo_${Date.now()}@arqora.test`;
    const passwordHash = await hashPassword('StudioEvo2026!');
    const user = await prisma.user.create({
      data: {
        email,
        displayName: 'New Designer',
        passwordHash,
      },
    });
    createdUserId = user.id;

    // Newly registered user starts with loginCount 0 and no onboardingCompletedAt
    expect(user.loginCount).toBe(0);
    expect(user.onboardingCompletedAt).toBeNull();

    // Build custom parametric wardrobe from template + attach an extra shelf
    const tpl = CUSTOM_FURNITURE_TEMPLATES[0];
    const parts = [
      ...tpl.buildParts(160, 60, 220),
      createAttachedPart('shelf', { widthCm: 160, depthCm: 60, heightCm: 220 }, 6),
    ];

    const parsedCustom = customFurnitureSchema.safeParse({
      name: 'Bespoke Hallway Wardrobe',
      categoryId: 'wardrobes',
      description: 'Walnut body with cream doors',
      layer: 'SOLID',
      widthCm: 160,
      depthCm: 60,
      heightCm: 220,
      parts,
    });
    expect(parsedCustom.success).toBe(true);

    const customRecord = await prisma.customFurniture.create({
      data: {
        ownerId: user.id,
        name: 'Bespoke Hallway Wardrobe',
        categoryId: 'wardrobes',
        description: 'Walnut body with cream doors',
        widthCm: 160,
        depthCm: 60,
        heightCm: 220,
        partsJson: JSON.stringify(parts),
      },
    });

    // Create project with accent wall, ceiling finish, component-customized wardrobe, and custom piece
    const project = await prisma.project.create({
      data: {
        ownerId: user.id,
        name: 'Studio Evolution Test Room',
        roomType: 'bedroom',
        unit: 'cm',
        room: {
          create: {
            shape: 'RECTANGLE',
            widthCm: 480,
            depthCm: 400,
            ceilingHeightCm: 275,
            accentWallsJson: JSON.stringify({ NORTH: '#4F6A52' }),
            ceilingColor: '#FAF7F0',
          },
        },
        placedFurniture: {
          create: [
            {
              catalogItemId: null,
              customFurnitureId: customRecord.id,
              customPartsJson: JSON.stringify(parts),
              modelKey: 'custom_parametric',
              fallbackName: customRecord.name,
              layer: 'SOLID',
              xCm: 240,
              yCm: 180,
              rotationDeg: 0,
              widthCm: 160,
              depthCm: 60,
              heightCm: 220,
              materialsJson: JSON.stringify({}),
            },
          ],
        },
      },
      include: {
        room: { include: { openings: true } },
        placedFurniture: true,
        variations: true,
      },
    });

    const serialized = serializeProject(project);
    expect(serialized.room.accentWalls?.NORTH).toBe('#4F6A52');
    expect(serialized.room.ceilingColor).toBe('#FAF7F0');
    expect(serialized.placedFurniture[0].customFurnitureId).toBe(customRecord.id);
    expect(serialized.placedFurniture[0].customParts?.length).toBe(parts.length);

    // Validate & persist a Design Variation snapshot
    const parsedVar = projectVariationSchema.safeParse({
      name: 'Sage Accent Option',
      notes: '1 item · natural oak',
      roomSnapshot: serialized.room,
      furnitureSnapshot: serialized.placedFurniture,
    });
    expect(parsedVar.success).toBe(true);

    const variation = await prisma.projectVariation.create({
      data: {
        projectId: project.id,
        name: 'Sage Accent Option',
        notes: '1 item · natural oak',
        roomSnapshotJson: JSON.stringify(serialized.room),
        furnitureSnapshotJson: JSON.stringify(serialized.placedFurniture),
      },
    });
    expect(variation.name).toBe('Sage Accent Option');

    // Clean up
    await prisma.user.delete({ where: { id: user.id } });
    createdUserId = null;

    const leftoverCustom = await prisma.customFurniture.findUnique({
      where: { id: customRecord.id },
    });
    const leftoverVar = await prisma.projectVariation.findUnique({
      where: { id: variation.id },
    });
    expect(leftoverCustom).toBeNull();
    expect(leftoverVar).toBeNull();
  });
});
