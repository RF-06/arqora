import { z } from 'zod';

export const registerSchema = z.object({
  displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const openingSchema = z.object({
  id: z.string().optional(),
  kind: z.enum(['DOOR', 'WINDOW']),
  wall: z.enum(['NORTH', 'SOUTH', 'EAST', 'WEST']),
  offsetCm: z.number().finite().min(0).max(2400),
  widthCm: z.number().finite().min(40).max(600),
  heightCm: z.number().finite().min(40).max(400),
  sillHeightCm: z.number().finite().min(0).max(250).default(0),
  swingDirection: z
    .enum(['INWARD_LEFT', 'INWARD_RIGHT', 'OUTWARD_LEFT', 'OUTWARD_RIGHT', 'SLIDING', 'FIXED'])
    .default('INWARD_LEFT'),
  label: z.string().max(60).default(''),
});

export const roomConfigSchema = z
  .object({
    shape: z.enum(['RECTANGLE', 'L_SHAPE']).default('RECTANGLE'),
    widthCm: z.number().finite().min(120, 'Room width must be at least 120 cm').max(2500, 'Room width cannot exceed 2500 cm'),
    depthCm: z.number().finite().min(120, 'Room depth must be at least 120 cm').max(2500, 'Room depth cannot exceed 2500 cm'),
    ceilingHeightCm: z.number().finite().min(180, 'Ceiling height must be at least 180 cm').max(800),
    wallThicknessCm: z.number().finite().min(6).max(50).default(16),
    cutoutWidthCm: z.number().finite().min(0).max(2000).default(0),
    cutoutDepthCm: z.number().finite().min(0).max(2000).default(0),
    cutoutCorner: z.enum(['TOP_RIGHT', 'TOP_LEFT', 'BOTTOM_RIGHT', 'BOTTOM_LEFT']).default('TOP_RIGHT'),
    floorMaterial: z
      .enum([
        'natural_oak',
        'smoked_walnut',
        'bleached_ash',
        'honed_travertine',
        'warm_terrazzo',
        'polished_concrete',
      ])
      .default('natural_oak'),
    floorColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#C7A782'),
    wallColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#F4EFE6'),
    trimColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#EAE3D7'),
    accentWalls: z
      .object({
        NORTH: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
        SOUTH: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
        EAST: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
        WEST: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      })
      .optional()
      .default({}),
    ceilingColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#FAF7F0'),
    openings: z.array(openingSchema).max(24).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.shape === 'L_SHAPE') {
      if (data.cutoutWidthCm < 40 || data.cutoutWidthCm > data.widthCm - 80) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cutoutWidthCm'],
          message: 'Cutout width must leave at least 80 cm of remaining room width.',
        });
      }
      if (data.cutoutDepthCm < 40 || data.cutoutDepthCm > data.depthCm - 80) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cutoutDepthCm'],
          message: 'Cutout depth must leave at least 80 cm of remaining room depth.',
        });
      }
    }
    for (let i = 0; i < data.openings.length; i++) {
      const op = data.openings[i];
      const wallSpan = op.wall === 'NORTH' || op.wall === 'SOUTH' ? data.widthCm : data.depthCm;
      if (op.offsetCm + op.widthCm > wallSpan + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['openings', i, 'offsetCm'],
          message: `${op.kind} extends past the ${op.wall} wall length (${wallSpan} cm).`,
        });
      }
      if (op.sillHeightCm + op.heightCm > data.ceilingHeightCm + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['openings', i, 'heightCm'],
          message: `${op.kind} exceeds room ceiling height (${data.ceilingHeightCm} cm).`,
        });
      }
    }
  });

export const customPartSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  role: z.enum([
    'carcass',
    'top_panel',
    'bottom_panel',
    'side_panel',
    'door',
    'shelf',
    'drawer',
    'leg',
    'handle',
    'cushion',
    'glass_panel',
  ]),
  shape: z.enum(['box', 'cylinder']).default('box'),
  xCm: z.number().finite().min(-500).max(500),
  yCm: z.number().finite().min(0).max(500),
  zCm: z.number().finite().min(-500).max(500),
  widthCm: z.number().finite().min(1).max(600),
  heightCm: z.number().finite().min(1).max(400),
  depthCm: z.number().finite().min(1).max(600),
  rotationYDeg: z.number().finite().min(-360).max(360).optional().default(0),
  material: z.object({
    optionId: z.string().default('custom'),
    hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    texture: z.enum([
      'matte',
      'boucle',
      'linen',
      'velvet',
      'leather',
      'oak',
      'walnut',
      'ash',
      'travertine',
      'marble',
      'brushed_metal',
      'glass',
      'woven_wool',
    ]),
    roughness: z.number().min(0).max(1),
    metalness: z.number().min(0).max(1),
    grainDirection: z.enum(['horizontal', 'vertical']).optional(),
  }),
});

export const customFurnitureSchema = z.object({
  name: z.string().trim().min(2, 'Give your furniture piece a name').max(100),
  categoryId: z.string().trim().min(1).max(60).default('storage'),
  description: z.string().trim().max(400).default(''),
  layer: z.enum(['SOLID', 'FLOOR_RUG', 'WALL_MOUNTED', 'DECOR']).default('SOLID'),
  widthCm: z.number().finite().min(10).max(600),
  depthCm: z.number().finite().min(10).max(600),
  heightCm: z.number().finite().min(5).max(400),
  parts: z.array(customPartSchema).min(1, 'Add at least one component part').max(48),
});

export const placedFurnitureSchema = z.object({
  id: z.string().min(1),
  catalogItemId: z.string().nullable().optional(),
  customFurnitureId: z.string().nullable().optional(),
  modelKey: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  layer: z.enum(['SOLID', 'FLOOR_RUG', 'WALL_MOUNTED', 'DECOR']).default('SOLID'),
  xCm: z.number().finite().min(-1000).max(4000),
  yCm: z.number().finite().min(-1000).max(4000),
  elevationCm: z.number().finite().min(0).max(600).default(0),
  rotationDeg: z.number().finite().min(-3600).max(3600).default(0),
  widthCm: z.number().finite().min(5).max(1200),
  depthCm: z.number().finite().min(2).max(1200),
  heightCm: z.number().finite().min(1).max(500),
  locked: z.boolean().default(false),
  materials: z.record(z.unknown()).default({}),
  customParts: z.array(customPartSchema).max(48).optional(),
  notes: z.string().max(400).default(''),
});

export const projectVariationSchema = z.object({
  name: z.string().trim().min(1, 'Name this design variation').max(80),
  notes: z.string().trim().max(240).default(''),
  roomSnapshot: roomConfigSchema,
  furnitureSnapshot: z.array(placedFurnitureSchema).max(200),
});

export const editorPrefsSchema = z.object({
  snapToGrid: z.boolean().default(true),
  gridStepCm: z.number().finite().min(1).max(100).default(10),
  showDimensions: z.boolean().default(true),
  showClearanceZones: z.boolean().default(true),
  showAlignmentGuides: z.boolean().default(true),
  minWalkwayCm: z.number().finite().min(30).max(150).default(75),
  viewMode: z.enum(['2d', '3d', 'split']).default('2d'),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(120),
  description: z.string().trim().max(500).default(''),
  roomType: z.string().trim().min(1).max(60).default('living_room'),
  unit: z.enum(['cm', 'm', 'ft']).default('cm'),
  room: roomConfigSchema,
});

export const saveProjectSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  roomType: z.string().trim().min(1).max(60).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
  unit: z.enum(['cm', 'm', 'ft']).optional(),
  expectedVersion: z.number().int().positive().optional(),
  thumbnailDataUrl: z.string().max(350000).nullable().optional(),
  editorPrefs: editorPrefsSchema.optional(),
  room: roomConfigSchema.optional(),
  placedFurniture: z.array(placedFurnitureSchema).max(200).optional(),
});

export const createShareSchema = z.object({
  label: z.string().trim().min(1).max(80).default('Client preview link'),
  expiresInDays: z.number().int().min(1).max(90).nullable().default(14),
});

export const inviteByEmailSchema = z.object({
  recipientEmail: z.string().trim().toLowerCase().email('Please provide a valid recipient email'),
  message: z.string().trim().max(400).default(''),
  expiresInDays: z.number().int().min(1).max(90).default(7),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Please provide your name').max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(160),
  topic: z.enum(['general', 'technical', 'architecture', 'enterprise', 'privacy']).default('general'),
  subject: z.string().trim().max(140).optional().default(''),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2500),
  website: z.string().max(0).optional(), // Honeypot field for bot deterrence
});

export const updateAccountSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  unitPreference: z.enum(['cm', 'm', 'ft']).optional(),
  themePreference: z.enum(['light', 'dark']).optional(),
  clearanceGuidelinesEnabled: z.boolean().optional(),
  minWalkwayCm: z.number().int().min(40).max(140).optional(),
  savedColors: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).max(24).optional(),
  emailPreferences: z
    .object({
      projectShareEmails: z.boolean().optional(),
      projectActivityEmails: z.boolean().optional(),
      securityAlerts: z.boolean().optional(),
      productUpdates: z.boolean().optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});
