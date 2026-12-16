export type MeasurementUnit = 'cm' | 'm' | 'ft';

export type RoomShape = 'RECTANGLE' | 'L_SHAPE';
export type CutoutCorner = 'TOP_RIGHT' | 'TOP_LEFT' | 'BOTTOM_RIGHT' | 'BOTTOM_LEFT';
export type WallSide = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST';
export type OpeningKind = 'DOOR' | 'WINDOW';
export type SwingDirection =
  | 'INWARD_LEFT'
  | 'INWARD_RIGHT'
  | 'OUTWARD_LEFT'
  | 'OUTWARD_RIGHT'
  | 'SLIDING'
  | 'FIXED';

export type FurnitureLayer = 'SOLID' | 'FLOOR_RUG' | 'WALL_MOUNTED' | 'DECOR';
export type AssetType = 'PROCEDURAL_ARCHITECTURAL' | 'GLB' | 'CUSTOM_PARAMETRIC';

export type FloorMaterialId =
  | 'natural_oak'
  | 'smoked_walnut'
  | 'bleached_ash'
  | 'honed_travertine'
  | 'warm_terrazzo'
  | 'polished_concrete';

export interface RoomOpening {
  id: string;
  kind: OpeningKind;
  wall: WallSide;
  offsetCm: number;
  widthCm: number;
  heightCm: number;
  sillHeightCm: number;
  swingDirection: SwingDirection;
  label: string;
}

export interface RoomConfig {
  id?: string;
  shape: RoomShape;
  widthCm: number;
  depthCm: number;
  ceilingHeightCm: number;
  wallThicknessCm: number;
  cutoutWidthCm: number;
  cutoutDepthCm: number;
  cutoutCorner: CutoutCorner;
  floorMaterial: FloorMaterialId;
  floorColor: string;
  wallColor: string;
  trimColor: string;
  ceilingColor?: string;
  accentWalls?: Partial<Record<WallSide, string>>;
  openings: RoomOpening[];
}

/**
 * Component-level material slots supporting granular independent part customisation
 * (e.g., wardrobe body vs doors vs door frames vs handles vs base; sofa seat vs back vs armrests vs legs).
 */
export type MaterialSlotKind =
  | 'upholstery'
  | 'wood'
  | 'metal'
  | 'surface'
  | 'fabric'
  | 'accent'
  | 'body'
  | 'doors'
  | 'door_frames'
  | 'handles'
  | 'base'
  | 'frame'
  | 'legs'
  | 'seat_cushions'
  | 'back_cushions'
  | 'armrests'
  | 'pillows'
  | 'desktop'
  | 'drawers'
  | 'seat'
  | 'backrest'
  | 'glass'
  | 'shade'
  | 'shelves';

export type MaterialTextureType =
  | 'matte'
  | 'boucle'
  | 'linen'
  | 'velvet'
  | 'leather'
  | 'oak'
  | 'walnut'
  | 'ash'
  | 'travertine'
  | 'marble'
  | 'brushed_metal'
  | 'glass'
  | 'woven_wool';

export type GrainDirection = 'horizontal' | 'vertical';

export interface MaterialOption {
  id: string;
  label: string;
  hex: string;
  texture: MaterialTextureType;
  roughness: number;
  metalness: number;
}

export interface MaterialSlotSchema {
  slot: MaterialSlotKind;
  label: string;
  options: MaterialOption[];
  allowCustomColor: boolean;
  allowSurfaceTuning?: boolean;
}

export interface SelectedMaterialValue {
  optionId: string;
  hex: string;
  texture: MaterialTextureType;
  roughness: number;
  metalness: number;
  grainDirection?: GrainDirection;
}

export type FurnitureMaterialMap = Partial<Record<MaterialSlotKind, SelectedMaterialValue>>;

export type CustomPartRole =
  | 'carcass'
  | 'top_panel'
  | 'bottom_panel'
  | 'side_panel'
  | 'door'
  | 'shelf'
  | 'drawer'
  | 'leg'
  | 'handle'
  | 'cushion'
  | 'glass_panel';

export type CustomPartShape = 'box' | 'cylinder';

export interface CustomPartSpec {
  id: string;
  name: string;
  role: CustomPartRole;
  shape: CustomPartShape;
  /** Relative offset in cm from the furniture piece's horizontal center (0,0) and floor (y=0) */
  xCm: number;
  yCm: number;
  zCm: number;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  rotationYDeg?: number;
  material: SelectedMaterialValue;
}

export interface CustomFurnitureBlueprint {
  id: string;
  ownerId: string;
  name: string;
  categoryId: string;
  description: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  layer: FurnitureLayer;
  parts: CustomPartSpec[];
  createdAt: string;
  updatedAt: string;
}

export interface FurnitureCatalogEntry {
  id: string;
  categoryId: string;
  categoryName: string;
  style?: string;
  name: string;
  slug: string;
  description: string;
  modelKey: string;
  assetType: AssetType;
  assetUrl?: string | null;
  license: string;
  attribution: string;
  layer: FurnitureLayer;
  defaultWidthCm: number;
  defaultDepthCm: number;
  defaultHeightCm: number;
  minWidthCm: number;
  maxWidthCm: number;
  minDepthCm: number;
  maxDepthCm: number;
  resizable: boolean;
  frontClearanceCm: number;
  clearanceNote: string;
  defaultMaterials: FurnitureMaterialMap;
  customizationSchema: MaterialSlotSchema[];
  tags: string[];
  customParts?: CustomPartSpec[];
}

export interface PlacedFurnitureItem {
  id: string;
  catalogItemId: string | null;
  customFurnitureId?: string | null;
  customParts?: CustomPartSpec[];
  modelKey: string;
  name: string;
  layer: FurnitureLayer;
  xCm: number;
  yCm: number;
  elevationCm: number;
  rotationDeg: number;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  locked: boolean;
  materials: FurnitureMaterialMap;
  notes: string;
}

export interface ProjectVariationEntry {
  id: string;
  projectId: string;
  name: string;
  notes: string;
  roomSnapshot: RoomConfig;
  furnitureSnapshot: PlacedFurnitureItem[];
  createdAt: string;
}

export interface EditorPreferences {
  snapToGrid: boolean;
  gridStepCm: number;
  showDimensions: boolean;
  showClearanceZones: boolean;
  showAlignmentGuides: boolean;
  minWalkwayCm: number;
  viewMode: '2d' | '3d' | 'split';
}

export interface ProjectPayload {
  id: string;
  name: string;
  description: string;
  roomType: string;
  status: 'ACTIVE' | 'ARCHIVED';
  version: number;
  unit: MeasurementUnit;
  thumbnailDataUrl?: string | null;
  editorPrefs: EditorPreferences;
  room: RoomConfig;
  placedFurniture: PlacedFurnitureItem[];
  variations?: ProjectVariationEntry[];
  updatedAt: string;
  createdAt: string;
}

export type ValidationSeverity = 'error' | 'warning' | 'info';
export type ValidationBasis =
  | 'MEASURED_GEOMETRY'
  | 'USER_CLEARANCE_PREFERENCE'
  | 'USABILITY_GUIDELINE';

export type ValidationCode =
  | 'OUT_OF_BOUNDS'
  | 'FURNITURE_OVERLAP'
  | 'DOOR_SWING_BLOCKED'
  | 'WINDOW_OBSTRUCTED'
  | 'ACCESS_CLEARANCE_BLOCKED'
  | 'NARROW_WALKWAY';

export interface SpatialValidationIssue {
  id: string;
  code: ValidationCode;
  severity: ValidationSeverity;
  basis: ValidationBasis;
  itemIds: string[];
  openingId?: string;
  title: string;
  message: string;
  suggestion: string;
  measuredValueCm?: number;
  recommendedValueCm?: number;
}

export interface SpatialValidationResult {
  issues: SpatialValidationIssue[];
  errorCount: number;
  warningCount: number;
  floorAreaSqM: number;
  occupiedAreaSqM: number;
  coveragePercent: number;
}
