import type { CustomPartRole, CustomPartSpec, FurnitureLayer, SelectedMaterialValue } from '@/types/spatial';

export type HeadboardStyle = 'panel' | 'upholstered' | 'slatted' | 'wingback';

export const HEADBOARD_STYLE_OPTIONS: { id: HeadboardStyle; label: string }[] = [
  { id: 'panel', label: 'Solid Panel' },
  { id: 'upholstered', label: 'Upholstered' },
  { id: 'slatted', label: 'Vertical Slats' },
  { id: 'wingback', label: 'Wingback' },
];

export interface BedBuildOptions {
  headboardStyle?: HeadboardStyle;
  frameMaterial?: SelectedMaterialValue;
  headboardMaterial?: SelectedMaterialValue;
  beddingMaterial?: SelectedMaterialValue;
}

export interface CustomFurnitureTemplate {
  id: string;
  label: string;
  category: string;
  isBed?: boolean;
  description: string;
  layer: FurnitureLayer;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  buildParts: (w: number, d: number, h: number, opts?: BedBuildOptions) => CustomPartSpec[];
}

const OAK: SelectedMaterialValue = {
  optionId: 'natural_oak',
  hex: '#C69D72',
  texture: 'oak',
  roughness: 0.62,
  metalness: 0.04,
  grainDirection: 'vertical',
};

const WALNUT: SelectedMaterialValue = {
  optionId: 'american_walnut',
  hex: '#5D402D',
  texture: 'walnut',
  roughness: 0.56,
  metalness: 0.05,
  grainDirection: 'vertical',
};

const CREAM_MATTE: SelectedMaterialValue = {
  optionId: 'warm_cream',
  hex: '#EFE9DD',
  texture: 'matte',
  roughness: 0.78,
  metalness: 0.02,
};

const SAGE_MATTE: SelectedMaterialValue = {
  optionId: 'sage_lacquer',
  hex: '#8FA68B',
  texture: 'matte',
  roughness: 0.72,
  metalness: 0.02,
};

const MATTE_BLACK: SelectedMaterialValue = {
  optionId: 'matte_black',
  hex: '#282C29',
  texture: 'brushed_metal',
  roughness: 0.36,
  metalness: 0.82,
};

const BRUSHED_BRASS: SelectedMaterialValue = {
  optionId: 'brushed_brass',
  hex: '#C29F5E',
  texture: 'brushed_metal',
  roughness: 0.28,
  metalness: 0.88,
};

const LINEN_OAT: SelectedMaterialValue = {
  optionId: 'oat_linen',
  hex: '#DDD4C3',
  texture: 'linen',
  roughness: 0.9,
  metalness: 0.0,
};

const SMOKED_GLASS: SelectedMaterialValue = {
  optionId: 'smoked_glass',
  hex: '#8C9B94',
  texture: 'glass',
  roughness: 0.08,
  metalness: 0.1,
};

const IVORY_BEDDING: SelectedMaterialValue = {
  optionId: 'ivory_cotton',
  hex: '#F5F2EB',
  texture: 'linen',
  roughness: 0.9,
  metalness: 0.0,
};

const SAGE_THROW: SelectedMaterialValue = {
  optionId: 'sage_linen',
  hex: '#7C9379',
  texture: 'linen',
  roughness: 0.9,
  metalness: 0.0,
};

function buildStandardBedParts(
  w: number,
  d: number,
  h: number,
  singlePillow: boolean,
  opts?: BedBuildOptions
): CustomPartSpec[] {
  const frameMat = { ...(opts?.frameMaterial ?? OAK) };
  const headboardStyle: HeadboardStyle = opts?.headboardStyle ?? 'upholstered';
  const defaultHbMat =
    headboardStyle === 'upholstered' || headboardStyle === 'wingback' ? LINEN_OAT : frameMat;
  const hbMat = { ...(opts?.headboardMaterial ?? defaultHbMat) };
  const beddingMat = { ...(opts?.beddingMaterial ?? IVORY_BEDDING) };

  const legH = 18;
  const railH = 14;
  const mattressH = 22;
  const hbTopY = Math.max(76, h);
  const hbH = Math.max(42, hbTopY - legH);
  const parts: CustomPartSpec[] = [
    // 4 Corner Legs
    {
      id: 'part_frame_leg_fl',
      name: 'Front-Left Leg',
      role: 'leg',
      shape: 'cylinder',
      xCm: -(w / 2 - 7),
      yCm: 0,
      zCm: d / 2 - 7,
      widthCm: 6,
      heightCm: legH,
      depthCm: 6,
      material: { ...frameMat },
    },
    {
      id: 'part_frame_leg_fr',
      name: 'Front-Right Leg',
      role: 'leg',
      shape: 'cylinder',
      xCm: w / 2 - 7,
      yCm: 0,
      zCm: d / 2 - 7,
      widthCm: 6,
      heightCm: legH,
      depthCm: 6,
      material: { ...frameMat },
    },
    {
      id: 'part_frame_leg_bl',
      name: 'Back-Left Leg',
      role: 'leg',
      shape: 'cylinder',
      xCm: -(w / 2 - 7),
      yCm: 0,
      zCm: -(d / 2 - 7),
      widthCm: 6,
      heightCm: legH,
      depthCm: 6,
      material: { ...frameMat },
    },
    {
      id: 'part_frame_leg_br',
      name: 'Back-Right Leg',
      role: 'leg',
      shape: 'cylinder',
      xCm: w / 2 - 7,
      yCm: 0,
      zCm: -(d / 2 - 7),
      widthCm: 6,
      heightCm: legH,
      depthCm: 6,
      material: { ...frameMat },
    },
    // Platform Bed Base Frame
    {
      id: 'part_frame_base',
      name: 'Bed Frame Platform',
      role: 'carcass',
      shape: 'box',
      xCm: 0,
      yCm: legH,
      zCm: 0,
      widthCm: w,
      heightCm: railH,
      depthCm: d,
      material: { ...frameMat, grainDirection: 'horizontal' },
    },
    // Mattress
    {
      id: 'part_mattress',
      name: 'Mattress & Duvet',
      role: 'cushion',
      shape: 'box',
      xCm: 0,
      yCm: legH + railH - 2,
      zCm: 4,
      widthCm: Math.max(60, w - 8),
      heightCm: mattressH,
      depthCm: Math.max(120, d - 14),
      material: { ...beddingMat },
    },
    // Foot Throw Blanket
    {
      id: 'part_throw',
      name: 'Folded Foot Throw',
      role: 'cushion',
      shape: 'box',
      xCm: 0,
      yCm: legH + railH + mattressH - 3,
      zCm: Math.round(d * 0.25),
      widthCm: Math.max(60, w - 6),
      heightCm: 4,
      depthCm: Math.round(d * 0.28),
      material: { ...SAGE_THROW },
    },
  ];

  // Pillows adapt automatically when users widen the Single Bed into a Double/Queen/King size
  if (singlePillow && w < 125) {
    parts.push({
      id: 'part_pillow_1',
      name: 'Head Pillow',
      role: 'cushion',
      shape: 'box',
      xCm: 0,
      yCm: legH + railH + mattressH - 2,
      zCm: -(d / 2 - 28),
      widthCm: Math.round(w * 0.64),
      heightCm: 12,
      depthCm: 36,
      material: { ...CREAM_MATTE, texture: 'linen', roughness: 0.92 },
    });
  } else {
    const pw = Math.round((w - 28) / 2);
    parts.push(
      {
        id: 'part_pillow_l',
        name: 'Left Pillow',
        role: 'cushion',
        shape: 'box',
        xCm: -(pw / 2 + 4),
        yCm: legH + railH + mattressH - 2,
        zCm: -(d / 2 - 28),
        widthCm: pw,
        heightCm: 12,
        depthCm: 36,
        material: { ...CREAM_MATTE, texture: 'linen', roughness: 0.92 },
      },
      {
        id: 'part_pillow_r',
        name: 'Right Pillow',
        role: 'cushion',
        shape: 'box',
        xCm: pw / 2 + 4,
        yCm: legH + railH + mattressH - 2,
        zCm: -(d / 2 - 28),
        widthCm: pw,
        heightCm: 12,
        depthCm: 36,
        material: { ...CREAM_MATTE, texture: 'linen', roughness: 0.92 },
      }
    );
  }

  // Headboard construction driven by HeadboardStyle
  if (headboardStyle === 'panel') {
    parts.push({
      id: 'part_headboard_main',
      name: 'Solid Panel Headboard',
      role: 'side_panel',
      shape: 'box',
      xCm: 0,
      yCm: legH,
      zCm: -(d / 2 - 3),
      widthCm: w,
      heightCm: hbH,
      depthCm: 6,
      material: { ...hbMat, grainDirection: 'horizontal' },
    });
  } else if (headboardStyle === 'upholstered') {
    parts.push(
      {
        id: 'part_frame_hb_surround',
        name: 'Headboard Timber Surround',
        role: 'carcass',
        shape: 'box',
        xCm: 0,
        yCm: legH,
        zCm: -(d / 2 - 3),
        widthCm: w,
        heightCm: hbH,
        depthCm: 5,
        material: { ...frameMat },
      },
      {
        id: 'part_headboard_cushion',
        name: 'Headboard Upholstery Pad',
        role: 'side_panel',
        shape: 'box',
        xCm: 0,
        yCm: legH + railH + 6,
        zCm: -(d / 2 - 7),
        widthCm: w - 10,
        heightCm: Math.max(28, hbH - railH - 12),
        depthCm: 7,
        material: { ...hbMat },
      }
    );
  } else if (headboardStyle === 'slatted') {
    parts.push(
      {
        id: 'part_headboard_toprail',
        name: 'Headboard Top Rail',
        role: 'side_panel',
        shape: 'box',
        xCm: 0,
        yCm: hbTopY - 7,
        zCm: -(d / 2 - 3),
        widthCm: w,
        heightCm: 7,
        depthCm: 6,
        material: { ...hbMat, grainDirection: 'horizontal' },
      },
      {
        id: 'part_headboard_post_l',
        name: 'Headboard Left Post',
        role: 'side_panel',
        shape: 'box',
        xCm: -(w / 2 - 3),
        yCm: legH,
        zCm: -(d / 2 - 3),
        widthCm: 6,
        heightCm: hbH,
        depthCm: 6,
        material: { ...hbMat },
      },
      {
        id: 'part_headboard_post_r',
        name: 'Headboard Right Post',
        role: 'side_panel',
        shape: 'box',
        xCm: w / 2 - 3,
        yCm: legH,
        zCm: -(d / 2 - 3),
        widthCm: 6,
        heightCm: hbH,
        depthCm: 6,
        material: { ...hbMat },
      }
    );
    const slats = Math.max(5, Math.min(9, Math.round(w / 22)));
    for (let i = 0; i < slats; i++) {
      const sx = -(w / 2 - 14) + ((i + 0.5) / slats) * (w - 28);
      parts.push({
        id: `part_headboard_slat_${i + 1}`,
        name: `Headboard Slat ${i + 1}`,
        role: 'side_panel',
        shape: 'box',
        xCm: Math.round(sx),
        yCm: legH + railH,
        zCm: -(d / 2 - 3),
        widthCm: 5,
        heightCm: Math.max(24, hbH - railH - 6),
        depthCm: 3,
        material: { ...hbMat },
      });
    }
  } else {
    // Wingback headboard with upholstered center panel and flanking architectural wings
    parts.push(
      {
        id: 'part_headboard_main',
        name: 'Wingback Headboard Panel',
        role: 'side_panel',
        shape: 'box',
        xCm: 0,
        yCm: legH,
        zCm: -(d / 2 - 4),
        widthCm: w,
        heightCm: hbH,
        depthCm: 8,
        material: { ...hbMat },
      },
      {
        id: 'part_headboard_wing_l',
        name: 'Headboard Left Wing',
        role: 'side_panel',
        shape: 'box',
        xCm: -(w / 2 - 3),
        yCm: legH,
        zCm: -(d / 2 - 15),
        widthCm: 6,
        heightCm: hbH,
        depthCm: 22,
        material: { ...hbMat },
      },
      {
        id: 'part_headboard_wing_r',
        name: 'Headboard Right Wing',
        role: 'side_panel',
        shape: 'box',
        xCm: w / 2 - 3,
        yCm: legH,
        zCm: -(d / 2 - 15),
        widthCm: 6,
        heightCm: hbH,
        depthCm: 22,
        material: { ...hbMat },
      }
    );
  }

  return parts;
}

export const CUSTOM_FURNITURE_TEMPLATES: CustomFurnitureTemplate[] = [
  {
    id: 'wardrobe',
    label: 'Custom Wardrobe',
    category: 'Wardrobes',
    description: 'Two-door wardrobe with plinth base, walnut carcass, independent doors, and hardware.',
    layer: 'SOLID',
    widthCm: 150,
    depthCm: 60,
    heightCm: 215,
    buildParts: (w, d, h) => {
      const baseH = 10;
      const bodyH = h - baseH;
      const doorW = (w - 6) / 2;
      return [
        {
          id: 'part_base',
          name: 'Plinth Base',
          role: 'leg',
          shape: 'box',
          xCm: 0,
          yCm: 0,
          zCm: 0,
          widthCm: w - 4,
          heightCm: baseH,
          depthCm: d - 4,
          material: { ...WALNUT },
        },
        {
          id: 'part_body',
          name: 'Main Carcass',
          role: 'carcass',
          shape: 'box',
          xCm: 0,
          yCm: baseH,
          zCm: -2,
          widthCm: w,
          heightCm: bodyH,
          depthCm: d - 4,
          material: { ...WALNUT },
        },
        {
          id: 'part_door_l',
          name: 'Left Door',
          role: 'door',
          shape: 'box',
          xCm: -(doorW / 2 + 1),
          yCm: baseH + 1,
          zCm: d / 2 - 2,
          widthCm: doorW,
          heightCm: bodyH - 2,
          depthCm: 3,
          material: { ...CREAM_MATTE },
        },
        {
          id: 'part_door_r',
          name: 'Right Door',
          role: 'door',
          shape: 'box',
          xCm: doorW / 2 + 1,
          yCm: baseH + 1,
          zCm: d / 2 - 2,
          widthCm: doorW,
          heightCm: bodyH - 2,
          depthCm: 3,
          material: { ...CREAM_MATTE },
        },
        {
          id: 'part_handle_l',
          name: 'Left Handle',
          role: 'handle',
          shape: 'box',
          xCm: -6,
          yCm: Math.round(h * 0.44),
          zCm: d / 2 + 1,
          widthCm: 2,
          heightCm: 28,
          depthCm: 3,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_handle_r',
          name: 'Right Handle',
          role: 'handle',
          shape: 'box',
          xCm: 6,
          yCm: Math.round(h * 0.44),
          zCm: d / 2 + 1,
          widthCm: 2,
          heightCm: 28,
          depthCm: 3,
          material: { ...MATTE_BLACK },
        },
      ];
    },
  },
  {
    id: 'desk',
    label: 'Studio Desk',
    category: 'Desks',
    description: 'Work desk with independent top, steel legs, under-desk drawer, and brass pull.',
    layer: 'SOLID',
    widthCm: 150,
    depthCm: 72,
    heightCm: 75,
    buildParts: (w, d, h) => {
      const topH = 4;
      const legH = h - topH;
      return [
        {
          id: 'part_top',
          name: 'Desktop Surface',
          role: 'top_panel',
          shape: 'box',
          xCm: 0,
          yCm: legH,
          zCm: 0,
          widthCm: w,
          heightCm: topH,
          depthCm: d,
          material: { ...OAK, grainDirection: 'horizontal' },
        },
        {
          id: 'part_leg_l',
          name: 'Left Frame Leg',
          role: 'leg',
          shape: 'box',
          xCm: -(w / 2 - 6),
          yCm: 0,
          zCm: 0,
          widthCm: 4,
          heightCm: legH,
          depthCm: d - 10,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_leg_r',
          name: 'Right Frame Leg',
          role: 'leg',
          shape: 'box',
          xCm: w / 2 - 6,
          yCm: 0,
          zCm: 0,
          widthCm: 4,
          heightCm: legH,
          depthCm: d - 10,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_drawer',
          name: 'Under-Desk Drawer',
          role: 'drawer',
          shape: 'box',
          xCm: w * 0.22,
          yCm: legH - 14,
          zCm: 2,
          widthCm: Math.round(w * 0.36),
          heightCm: 14,
          depthCm: d - 14,
          material: { ...SAGE_MATTE },
        },
        {
          id: 'part_handle',
          name: 'Drawer Pull',
          role: 'handle',
          shape: 'box',
          xCm: w * 0.22,
          yCm: legH - 8,
          zCm: (d - 10) / 2 + 2,
          widthCm: 16,
          heightCm: 2,
          depthCm: 3,
          material: { ...BRUSHED_BRASS },
        },
      ];
    },
  },
  {
    id: 'credenza',
    label: 'Media Credenza',
    category: 'Cabinets',
    description: 'Low credenza with slatted cabinet body, twin doors, open shelf, and tapered legs.',
    layer: 'SOLID',
    widthCm: 170,
    depthCm: 45,
    heightCm: 64,
    buildParts: (w, d, h) => {
      const legH = 16;
      const bodyH = h - legH;
      return [
        {
          id: 'part_body',
          name: 'Cabinet Shell',
          role: 'carcass',
          shape: 'box',
          xCm: 0,
          yCm: legH,
          zCm: -1,
          widthCm: w,
          heightCm: bodyH,
          depthCm: d - 2,
          material: { ...OAK, grainDirection: 'horizontal' },
        },
        {
          id: 'part_door_l',
          name: 'Left Door Front',
          role: 'door',
          shape: 'box',
          xCm: -w * 0.31,
          yCm: legH + 2,
          zCm: d / 2 - 1,
          widthCm: Math.round(w * 0.34),
          heightCm: bodyH - 4,
          depthCm: 2.5,
          material: { ...SAGE_MATTE },
        },
        {
          id: 'part_door_r',
          name: 'Right Door Front',
          role: 'door',
          shape: 'box',
          xCm: w * 0.31,
          yCm: legH + 2,
          zCm: d / 2 - 1,
          widthCm: Math.round(w * 0.34),
          heightCm: bodyH - 4,
          depthCm: 2.5,
          material: { ...SAGE_MATTE },
        },
        {
          id: 'part_shelf',
          name: 'Center Shelf',
          role: 'shelf',
          shape: 'box',
          xCm: 0,
          yCm: legH + Math.round(bodyH * 0.45),
          zCm: 1,
          widthCm: Math.round(w * 0.26),
          heightCm: 3,
          depthCm: d - 6,
          material: { ...WALNUT },
        },
        {
          id: 'part_leg_fl',
          name: 'Front-Left Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: -(w / 2 - 10),
          yCm: 0,
          zCm: d / 2 - 8,
          widthCm: 4,
          heightCm: legH,
          depthCm: 4,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_leg_fr',
          name: 'Front-Right Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: w / 2 - 10,
          yCm: 0,
          zCm: d / 2 - 8,
          widthCm: 4,
          heightCm: legH,
          depthCm: 4,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_leg_bl',
          name: 'Back-Left Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: -(w / 2 - 10),
          yCm: 0,
          zCm: -(d / 2 - 8),
          widthCm: 4,
          heightCm: legH,
          depthCm: 4,
          material: { ...MATTE_BLACK },
        },
        {
          id: 'part_leg_br',
          name: 'Back-Right Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: w / 2 - 10,
          yCm: 0,
          zCm: -(d / 2 - 8),
          widthCm: 4,
          heightCm: legH,
          depthCm: 4,
          material: { ...MATTE_BLACK },
        },
      ];
    },
  },
  {
    id: 'bookcase',
    label: 'Open Shelving Unit',
    category: 'Shelving',
    description: 'Architectural bookcase with side uprights, four shelves, and lower cabinet.',
    layer: 'SOLID',
    widthCm: 110,
    depthCm: 36,
    heightCm: 195,
    buildParts: (w, d, h) => [
      {
        id: 'part_side_l',
        name: 'Left Side Upright',
        role: 'side_panel',
        shape: 'box',
        xCm: -(w / 2 - 2),
        yCm: 0,
        zCm: 0,
        widthCm: 4,
        heightCm: h,
        depthCm: d,
        material: { ...WALNUT },
      },
      {
        id: 'part_side_r',
        name: 'Right Side Upright',
        role: 'side_panel',
        shape: 'box',
        xCm: w / 2 - 2,
        yCm: 0,
        zCm: 0,
        widthCm: 4,
        heightCm: h,
        depthCm: d,
        material: { ...WALNUT },
      },
      {
        id: 'part_back',
        name: 'Back Panel',
        role: 'side_panel',
        shape: 'box',
        xCm: 0,
        yCm: 0,
        zCm: -(d / 2 - 1),
        widthCm: w - 4,
        heightCm: h,
        depthCm: 2,
        material: { ...CREAM_MATTE },
      },
      ...[10, 56, 102, 148, h - 3].map((yPos, i) => ({
        id: `part_shelf_${i + 1}`,
        name: i === 4 ? 'Top Cap Shelf' : `Shelf ${i + 1}`,
        role: 'shelf' as CustomPartRole,
        shape: 'box' as const,
        xCm: 0,
        yCm: yPos,
        zCm: 1,
        widthCm: w - 8,
        heightCm: 3,
        depthCm: d - 2,
        material: { ...OAK, grainDirection: 'horizontal' as const },
      })),
    ],
  },
  {
    id: 'bench',
    label: 'Upholstered Bench',
    category: 'Sofas',
    description: 'Entryway or bedroom bench with oak apron, four legs, and bouclé cushion.',
    layer: 'SOLID',
    widthCm: 130,
    depthCm: 44,
    heightCm: 46,
    buildParts: (w, d, h) => {
      const cushionH = 12;
      const apronH = 7;
      const legH = h - cushionH - apronH;
      return [
        {
          id: 'part_cushion',
          name: 'Seat Cushion',
          role: 'cushion',
          shape: 'box',
          xCm: 0,
          yCm: legH + apronH,
          zCm: 0,
          widthCm: w - 2,
          heightCm: cushionH,
          depthCm: d - 2,
          material: { ...LINEN_OAT },
        },
        {
          id: 'part_apron',
          name: 'Wood Frame Apron',
          role: 'carcass',
          shape: 'box',
          xCm: 0,
          yCm: legH,
          zCm: 0,
          widthCm: w - 4,
          heightCm: apronH,
          depthCm: d - 4,
          material: { ...OAK, grainDirection: 'horizontal' },
        },
        {
          id: 'part_leg_1',
          name: 'Front-Left Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: -(w / 2 - 8),
          yCm: 0,
          zCm: d / 2 - 7,
          widthCm: 5,
          heightCm: legH,
          depthCm: 5,
          material: { ...OAK },
        },
        {
          id: 'part_leg_2',
          name: 'Front-Right Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: w / 2 - 8,
          yCm: 0,
          zCm: d / 2 - 7,
          widthCm: 5,
          heightCm: legH,
          depthCm: 5,
          material: { ...OAK },
        },
        {
          id: 'part_leg_3',
          name: 'Back-Left Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: -(w / 2 - 8),
          yCm: 0,
          zCm: -(d / 2 - 7),
          widthCm: 5,
          heightCm: legH,
          depthCm: 5,
          material: { ...OAK },
        },
        {
          id: 'part_leg_4',
          name: 'Back-Right Leg',
          role: 'leg',
          shape: 'cylinder',
          xCm: w / 2 - 8,
          yCm: 0,
          zCm: -(d / 2 - 7),
          widthCm: 5,
          heightCm: legH,
          depthCm: 5,
          material: { ...OAK },
        },
      ];
    },
  },
  {
    id: 'single_bed',
    label: 'Single Bed',
    category: 'Beds',
    isBed: true,
    description: 'Customizable bed with adjustable dimensions, headboard style, timber frame, and bedding.',
    layer: 'SOLID',
    widthCm: 100,
    depthCm: 200,
    heightCm: 104,
    buildParts: (w, d, h, opts) => buildStandardBedParts(w, d, h, true, opts),
  },
];

/**
 * Creates a sensibly attached, aligned component part relative to the furniture bounding envelope
 * so newly added components snap directly onto the existing piece rather than floating randomly.
 */
export function createAttachedPart(
  role: CustomPartRole,
  bounds: { widthCm: number; depthCm: number; heightCm: number },
  existingCount: number
): CustomPartSpec {
  const id = `part_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const { widthCm: w, depthCm: d, heightCm: h } = bounds;

  switch (role) {
    case 'carcass':
      return {
        id,
        name: `Carcass Body ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: 10,
        zCm: 0,
        widthCm: w,
        heightCm: Math.max(20, h - 10),
        depthCm: d - 4,
        material: { ...OAK },
      };
    case 'side_panel':
      return {
        id,
        name: `Side / Divider Panel ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: 10,
        zCm: 0,
        widthCm: 3,
        heightCm: Math.max(20, h - 14),
        depthCm: d - 4,
        material: { ...WALNUT },
      };
    case 'bottom_panel':
      return {
        id,
        name: `Bottom Panel ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: 10,
        zCm: 0,
        widthCm: w,
        heightCm: 4,
        depthCm: d,
        material: { ...OAK, grainDirection: 'horizontal' },
      };
    case 'door':
      return {
        id,
        name: `Front Door ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: 12,
        zCm: d / 2 - 1,
        widthCm: Math.round(w * 0.48),
        heightCm: Math.max(24, h - 16),
        depthCm: 3,
        material: { ...CREAM_MATTE },
      };
    case 'shelf':
      return {
        id,
        name: `Shelf ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: Math.min(h - 10, Math.round(h * 0.5)),
        zCm: 0,
        widthCm: Math.max(12, w - 8),
        heightCm: 3,
        depthCm: Math.max(10, d - 6),
        material: { ...OAK, grainDirection: 'horizontal' },
      };
    case 'drawer':
      return {
        id,
        name: `Drawer ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: 12,
        zCm: 2,
        widthCm: Math.max(20, w - 10),
        heightCm: 18,
        depthCm: Math.max(14, d - 6),
        material: { ...SAGE_MATTE },
      };
    case 'leg':
      return {
        id,
        name: `Support Leg ${existingCount + 1}`,
        role,
        shape: 'cylinder',
        xCm: 0,
        yCm: 0,
        zCm: 0,
        widthCm: 5,
        heightCm: Math.min(20, Math.round(h * 0.25)),
        depthCm: 5,
        material: { ...MATTE_BLACK },
      };
    case 'handle':
      return {
        id,
        name: `Hardware Handle ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: Math.round(h * 0.5),
        zCm: d / 2 + 1.5,
        widthCm: 2,
        heightCm: 20,
        depthCm: 3,
        material: { ...BRUSHED_BRASS },
      };
    case 'cushion':
      return {
        id,
        name: `Cushion ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: Math.max(0, h - 14),
        zCm: 0,
        widthCm: Math.max(20, w - 4),
        heightCm: 12,
        depthCm: Math.max(20, d - 4),
        material: { ...LINEN_OAT },
      };
    case 'top_panel':
      return {
        id,
        name: `Top Panel ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: Math.max(0, h - 4),
        zCm: 0,
        widthCm: w,
        heightCm: 4,
        depthCm: d,
        material: { ...OAK, grainDirection: 'horizontal' },
      };
    case 'glass_panel':
      return {
        id,
        name: `Glass Insert ${existingCount + 1}`,
        role,
        shape: 'box',
        xCm: 0,
        yCm: Math.round(h * 0.45),
        zCm: d / 2 - 1,
        widthCm: Math.round(w * 0.42),
        heightCm: Math.round(h * 0.42),
        depthCm: 2,
        material: { ...SMOKED_GLASS },
      };
  }
}
