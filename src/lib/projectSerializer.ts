import type {
  CustomPartSpec,
  CutoutCorner,
  EditorPreferences,
  FloorMaterialId,
  FurnitureLayer,
  FurnitureMaterialMap,
  MeasurementUnit,
  OpeningKind,
  PlacedFurnitureItem,
  ProjectPayload,
  ProjectVariationEntry,
  RoomConfig,
  RoomShape,
  SwingDirection,
  WallSide,
} from '@/types/spatial';

export const DEFAULT_EDITOR_PREFS: EditorPreferences = {
  snapToGrid: true,
  gridStepCm: 10,
  showDimensions: true,
  showClearanceZones: true,
  showAlignmentGuides: true,
  minWalkwayCm: 75,
  viewMode: '2d',
};

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface DbProjectWithRelations {
  id: string;
  name: string;
  description: string;
  roomType: string;
  status: string;
  version: number;
  unit: string;
  thumbnailDataUrl: string | null;
  editorPrefsJson: string;
  createdAt: Date;
  updatedAt: Date;
  room: {
    id: string;
    shape: string;
    widthCm: number;
    depthCm: number;
    ceilingHeightCm: number;
    wallThicknessCm: number;
    cutoutWidthCm: number;
    cutoutDepthCm: number;
    cutoutCorner: string;
    floorMaterial: string;
    floorColor: string;
    wallColor: string;
    trimColor: string;
    accentWallsJson?: string;
    ceilingColor?: string;
    openings: {
      id: string;
      kind: string;
      wall: string;
      offsetCm: number;
      widthCm: number;
      heightCm: number;
      sillHeightCm: number;
      swingDirection: string;
      label: string;
    }[];
  } | null;
  placedFurniture: {
    id: string;
    catalogItemId: string | null;
    customFurnitureId?: string | null;
    modelKey: string;
    fallbackName: string;
    layer: string;
    xCm: number;
    yCm: number;
    elevationCm: number;
    rotationDeg: number;
    widthCm: number;
    depthCm: number;
    heightCm: number;
    locked: boolean;
    materialsJson: string;
    customPartsJson?: string | null;
    notes: string;
  }[];
  variations?: {
    id: string;
    projectId: string;
    name: string;
    notes: string;
    roomSnapshotJson: string;
    furnitureSnapshotJson: string;
    createdAt: Date;
  }[];
}

export function serializeProject(dbProject: DbProjectWithRelations): ProjectPayload {
  const prefs = {
    ...DEFAULT_EDITOR_PREFS,
    ...safeJsonParse<Partial<EditorPreferences>>(dbProject.editorPrefsJson, {}),
  };

  const room = dbProject.room;

  return {
    id: dbProject.id,
    name: dbProject.name,
    description: dbProject.description,
    roomType: dbProject.roomType,
    status: dbProject.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
    version: dbProject.version,
    unit: (['cm', 'm', 'ft'].includes(dbProject.unit) ? dbProject.unit : 'cm') as MeasurementUnit,
    thumbnailDataUrl: dbProject.thumbnailDataUrl,
    editorPrefs: prefs,
    room: room
      ? {
          id: room.id,
          shape: (room.shape === 'L_SHAPE' ? 'L_SHAPE' : 'RECTANGLE') as RoomShape,
          widthCm: room.widthCm,
          depthCm: room.depthCm,
          ceilingHeightCm: room.ceilingHeightCm,
          wallThicknessCm: room.wallThicknessCm,
          cutoutWidthCm: room.cutoutWidthCm,
          cutoutDepthCm: room.cutoutDepthCm,
          cutoutCorner: room.cutoutCorner as CutoutCorner,
          floorMaterial: room.floorMaterial as FloorMaterialId,
          floorColor: room.floorColor,
          wallColor: room.wallColor,
          trimColor: room.trimColor,
          accentWalls: safeJsonParse<Partial<Record<WallSide, string>>>(room.accentWallsJson, {}),
          ceilingColor: room.ceilingColor || '#FAF7F0',
          openings: room.openings.map((op) => ({
            id: op.id,
            kind: op.kind as OpeningKind,
            wall: op.wall as WallSide,
            offsetCm: op.offsetCm,
            widthCm: op.widthCm,
            heightCm: op.heightCm,
            sillHeightCm: op.sillHeightCm,
            swingDirection: op.swingDirection as SwingDirection,
            label: op.label,
          })),
        }
      : {
          shape: 'RECTANGLE',
          widthCm: 500,
          depthCm: 400,
          ceilingHeightCm: 280,
          wallThicknessCm: 16,
          cutoutWidthCm: 0,
          cutoutDepthCm: 0,
          cutoutCorner: 'TOP_RIGHT',
          floorMaterial: 'natural_oak',
          floorColor: '#C7A782',
          wallColor: '#F4EFE6',
          trimColor: '#EAE3D7',
          accentWalls: {},
          ceilingColor: '#FAF7F0',
          openings: [],
        },
    placedFurniture: dbProject.placedFurniture.map(
      (item): PlacedFurnitureItem => ({
        id: item.id,
        catalogItemId: item.catalogItemId,
        customFurnitureId: item.customFurnitureId ?? null,
        modelKey: item.modelKey,
        name: item.fallbackName,
        layer: item.layer as FurnitureLayer,
        xCm: item.xCm,
        yCm: item.yCm,
        elevationCm: item.elevationCm,
        rotationDeg: item.rotationDeg,
        widthCm: item.widthCm,
        depthCm: item.depthCm,
        heightCm: item.heightCm,
        locked: item.locked,
        materials: safeJsonParse<FurnitureMaterialMap>(item.materialsJson, {}),
        customParts: item.customPartsJson
          ? safeJsonParse<CustomPartSpec[]>(item.customPartsJson, [])
          : undefined,
        notes: item.notes,
      })
    ),
    variations: (dbProject.variations ?? []).map(
      (v): ProjectVariationEntry => ({
        id: v.id,
        projectId: v.projectId,
        name: v.name,
        notes: v.notes,
        roomSnapshot: safeJsonParse<RoomConfig>(v.roomSnapshotJson, {
          shape: 'RECTANGLE',
          widthCm: 500,
          depthCm: 400,
          ceilingHeightCm: 280,
          wallThicknessCm: 16,
          cutoutWidthCm: 0,
          cutoutDepthCm: 0,
          cutoutCorner: 'TOP_RIGHT',
          floorMaterial: 'natural_oak',
          floorColor: '#C7A782',
          wallColor: '#F4EFE6',
          trimColor: '#EAE3D7',
          accentWalls: {},
          ceilingColor: '#FAF7F0',
          openings: [],
        }),
        furnitureSnapshot: safeJsonParse<PlacedFurnitureItem[]>(v.furnitureSnapshotJson, []),
        createdAt: v.createdAt.toISOString(),
      })
    ),
    createdAt: dbProject.createdAt.toISOString(),
    updatedAt: dbProject.updatedAt.toISOString(),
  };
}

export function isShareRecordActive(
  share: { revokedAt: Date | null; expiresAt: Date | null },
  now = new Date()
): boolean {
  if (share.revokedAt) return false;
  if (share.expiresAt && share.expiresAt.getTime() <= now.getTime()) return false;
  return true;
}

export function canUserManageProject(projectOwnerId: string, userId: string | null | undefined): boolean {
  return Boolean(userId) && projectOwnerId === userId;
}
