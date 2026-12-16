'use client';

import { create } from 'zustand';
import { cloneMaterials } from '@/data/furnitureCatalog';
import { normalizeAngleDeg } from '@/engine/geometry/units';
import { validateRoomLayout } from '@/engine/geometry/validator';
import type {
  CustomFurnitureBlueprint,
  EditorPreferences,
  FurnitureCatalogEntry,
  MaterialSlotKind,
  MeasurementUnit,
  PlacedFurnitureItem,
  ProjectPayload,
  ProjectVariationEntry,
  RoomConfig,
  RoomOpening,
  SelectedMaterialValue,
  SpatialValidationResult,
} from '@/types/spatial';

interface HistorySnapshot {
  room: RoomConfig;
  placedFurniture: PlacedFurnitureItem[];
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'conflict';

interface EditorState {
  projectId: string | null;
  projectName: string;
  description: string;
  roomType: string;
  status: 'ACTIVE' | 'ARCHIVED';
  version: number;
  unit: MeasurementUnit;
  readOnly: boolean;

  room: RoomConfig;
  placedFurniture: PlacedFurnitureItem[];
  variations: ProjectVariationEntry[];
  editorPrefs: EditorPreferences;

  selectedItemId: string | null;
  hoveredItemId: string | null;
  validation: SpatialValidationResult;

  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  saveError: string | null;

  past: HistorySnapshot[];
  future: HistorySnapshot[];

  // Lifecycle
  loadProject: (project: ProjectPayload, opts?: { readOnly?: boolean }) => void;
  setProjectMeta: (patch: { name?: string; description?: string; unit?: MeasurementUnit }) => void;
  updatePrefs: (patch: Partial<EditorPreferences>) => void;

  // Selection
  selectItem: (id: string | null) => void;
  setHoveredItem: (id: string | null) => void;

  // History
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Furniture mutations (shared by 2D & 3D)
  addFurnitureFromCatalog: (entry: FurnitureCatalogEntry, pos?: { xCm: number; yCm: number }) => PlacedFurnitureItem;
  addCustomFurniture: (blueprint: CustomFurnitureBlueprint, pos?: { xCm: number; yCm: number }) => PlacedFurnitureItem;
  updateItem: (id: string, patch: Partial<PlacedFurnitureItem>, commitHistory?: boolean) => void;
  updateItemMaterial: (id: string, slot: MaterialSlotKind, value: SelectedMaterialValue) => void;
  duplicateItem: (id: string) => void;
  deleteItem: (id: string) => void;

  // Room & Opening mutations
  updateRoom: (patch: Partial<RoomConfig>) => void;
  addOpening: (opening: RoomOpening) => void;
  updateOpening: (id: string, patch: Partial<RoomOpening>) => void;
  removeOpening: (id: string) => void;

  // Saved design variations
  setVariations: (variations: ProjectVariationEntry[]) => void;
  applyVariation: (variation: ProjectVariationEntry) => void;

  // Persistence
  saveToServer: (opts?: { force?: boolean }) => Promise<boolean>;
}

const DEFAULT_ROOM: RoomConfig = {
  shape: 'RECTANGLE',
  widthCm: 520,
  depthCm: 420,
  ceilingHeightCm: 280,
  wallThicknessCm: 16,
  cutoutWidthCm: 0,
  cutoutDepthCm: 0,
  cutoutCorner: 'TOP_RIGHT',
  floorMaterial: 'natural_oak',
  floorColor: '#C8A984',
  wallColor: '#F5F0E6',
  trimColor: '#EAE2D4',
  openings: [],
};

const DEFAULT_PREFS: EditorPreferences = {
  snapToGrid: true,
  gridStepCm: 10,
  showDimensions: true,
  showClearanceZones: true,
  showAlignmentGuides: true,
  minWalkwayCm: 75,
  viewMode: '2d',
};

function cloneSnapshot(room: RoomConfig, items: PlacedFurnitureItem[]): HistorySnapshot {
  return {
    room: JSON.parse(JSON.stringify(room)) as RoomConfig,
    placedFurniture: JSON.parse(JSON.stringify(items)) as PlacedFurnitureItem[],
  };
}

function computeValidation(room: RoomConfig, items: PlacedFurnitureItem[], prefs: EditorPreferences) {
  return validateRoomLayout(room, items, {
    enableClearanceGuidelines: true,
    minWalkwayCm: prefs.minWalkwayCm,
  });
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  projectName: 'Untitled Room',
  description: '',
  roomType: 'living_room',
  status: 'ACTIVE',
  version: 1,
  unit: 'cm',
  readOnly: false,

  room: DEFAULT_ROOM,
  placedFurniture: [],
  variations: [],
  editorPrefs: DEFAULT_PREFS,

  selectedItemId: null,
  hoveredItemId: null,
  validation: computeValidation(DEFAULT_ROOM, [], DEFAULT_PREFS),

  saveStatus: 'idle',
  lastSavedAt: null,
  saveError: null,

  past: [],
  future: [],

  loadProject: (project, opts) => {
    const prefs = { ...DEFAULT_PREFS, ...project.editorPrefs };
    const validation = computeValidation(project.room, project.placedFurniture, prefs);
    set({
      projectId: project.id,
      projectName: project.name,
      description: project.description,
      roomType: project.roomType,
      status: project.status,
      version: project.version,
      unit: project.unit,
      readOnly: Boolean(opts?.readOnly),
      room: project.room,
      placedFurniture: project.placedFurniture,
      variations: project.variations ?? [],
      editorPrefs: prefs,
      selectedItemId: null,
      hoveredItemId: null,
      validation,
      saveStatus: 'saved',
      lastSavedAt: project.updatedAt,
      saveError: null,
      past: [],
      future: [],
    });
  },

  setProjectMeta: (patch) => {
    if (get().readOnly) return;
    set((s) => ({
      projectName: patch.name ?? s.projectName,
      description: patch.description ?? s.description,
      unit: patch.unit ?? s.unit,
      saveStatus: 'dirty',
    }));
  },

  updatePrefs: (patch) => {
    set((s) => {
      const nextPrefs = { ...s.editorPrefs, ...patch };
      return {
        editorPrefs: nextPrefs,
        validation: computeValidation(s.room, s.placedFurniture, nextPrefs),
        saveStatus: s.readOnly ? s.saveStatus : 'dirty',
      };
    });
  },

  selectItem: (id) => set({ selectedItemId: id }),
  setHoveredItem: (id) => set({ hoveredItemId: id }),

  pushHistory: () => {
    const s = get();
    if (s.readOnly) return;
    const snap = cloneSnapshot(s.room, s.placedFurniture);
    set({
      past: [...s.past.slice(-39), snap],
      future: [],
    });
  },

  undo: () => {
    const s = get();
    if (s.readOnly || s.past.length === 0) return;
    const prev = s.past[s.past.length - 1];
    const current = cloneSnapshot(s.room, s.placedFurniture);
    set({
      room: prev.room,
      placedFurniture: prev.placedFurniture,
      past: s.past.slice(0, -1),
      future: [current, ...s.future.slice(0, 39)],
      validation: computeValidation(prev.room, prev.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  redo: () => {
    const s = get();
    if (s.readOnly || s.future.length === 0) return;
    const next = s.future[0];
    const current = cloneSnapshot(s.room, s.placedFurniture);
    set({
      room: next.room,
      placedFurniture: next.placedFurniture,
      past: [...s.past, current],
      future: s.future.slice(1),
      validation: computeValidation(next.room, next.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  addFurnitureFromCatalog: (entry, pos) => {
    const s = get();
    s.pushHistory();

    const defaultX = pos?.xCm ?? Math.round(s.room.widthCm / 2);
    const defaultY = pos?.yCm ?? Math.round(s.room.depthCm / 2);
    const elevationCm = entry.layer === 'WALL_MOUNTED' ? 125 : 0;

    const newItem: PlacedFurnitureItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      catalogItemId: entry.id,
      modelKey: entry.modelKey,
      name: entry.name,
      layer: entry.layer,
      xCm: defaultX,
      yCm: defaultY,
      elevationCm,
      rotationDeg: 0,
      widthCm: entry.defaultWidthCm,
      depthCm: entry.defaultDepthCm,
      heightCm: entry.defaultHeightCm,
      locked: false,
      materials: cloneMaterials(entry.defaultMaterials),
      notes: '',
    };

    const nextItems = [...s.placedFurniture, newItem];
    set({
      placedFurniture: nextItems,
      selectedItemId: newItem.id,
      validation: computeValidation(s.room, nextItems, s.editorPrefs),
      saveStatus: 'dirty',
    });
    return newItem;
  },

  addCustomFurniture: (blueprint, pos) => {
    const s = get();
    s.pushHistory();

    const defaultX = pos?.xCm ?? Math.round(s.room.widthCm / 2);
    const defaultY = pos?.yCm ?? Math.round(s.room.depthCm / 2);
    const elevationCm = blueprint.layer === 'WALL_MOUNTED' ? 125 : 0;

    const newItem: PlacedFurnitureItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      catalogItemId: null,
      customFurnitureId: blueprint.id,
      modelKey: 'custom_parametric',
      name: blueprint.name,
      layer: blueprint.layer,
      xCm: defaultX,
      yCm: defaultY,
      elevationCm,
      rotationDeg: 0,
      widthCm: blueprint.widthCm,
      depthCm: blueprint.depthCm,
      heightCm: blueprint.heightCm,
      locked: false,
      materials: {},
      customParts: JSON.parse(JSON.stringify(blueprint.parts)),
      notes: blueprint.description || '',
    };

    const nextItems = [...s.placedFurniture, newItem];
    set({
      placedFurniture: nextItems,
      selectedItemId: newItem.id,
      validation: computeValidation(s.room, nextItems, s.editorPrefs),
      saveStatus: 'dirty',
    });
    return newItem;
  },

  updateItem: (id, patch, commitHistory = false) => {
    const s = get();
    if (s.readOnly) return;
    if (commitHistory) s.pushHistory();

    const nextItems = s.placedFurniture.map((item) => {
      if (item.id !== id) return item;
      if (item.locked && patch.locked === undefined) return item;
      return {
        ...item,
        ...patch,
        rotationDeg:
          patch.rotationDeg !== undefined
            ? normalizeAngleDeg(patch.rotationDeg)
            : item.rotationDeg,
      };
    });

    set({
      placedFurniture: nextItems,
      validation: computeValidation(s.room, nextItems, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  updateItemMaterial: (id, slot, value) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();

    const nextItems = s.placedFurniture.map((item) =>
      item.id === id
        ? {
            ...item,
            materials: {
              ...item.materials,
              [slot]: value,
            },
          }
        : item
    );

    set({
      placedFurniture: nextItems,
      saveStatus: 'dirty',
    });
  },

  duplicateItem: (id) => {
    const s = get();
    if (s.readOnly) return;
    const source = s.placedFurniture.find((i) => i.id === id);
    if (!source) return;
    s.pushHistory();

    const copy: PlacedFurnitureItem = {
      ...JSON.parse(JSON.stringify(source)),
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      xCm: Math.min(s.room.widthCm - 30, source.xCm + 30),
      yCm: Math.min(s.room.depthCm - 30, source.yCm + 30),
      locked: false,
    };

    const nextItems = [...s.placedFurniture, copy];
    set({
      placedFurniture: nextItems,
      selectedItemId: copy.id,
      validation: computeValidation(s.room, nextItems, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  deleteItem: (id) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const nextItems = s.placedFurniture.filter((i) => i.id !== id);
    set({
      placedFurniture: nextItems,
      selectedItemId: s.selectedItemId === id ? null : s.selectedItemId,
      validation: computeValidation(s.room, nextItems, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  updateRoom: (patch) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const nextRoom = { ...s.room, ...patch };
    set({
      room: nextRoom,
      validation: computeValidation(nextRoom, s.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  addOpening: (opening) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const nextRoom = { ...s.room, openings: [...s.room.openings, opening] };
    set({
      room: nextRoom,
      validation: computeValidation(nextRoom, s.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  updateOpening: (id, patch) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const nextRoom = {
      ...s.room,
      openings: s.room.openings.map((op) => (op.id === id ? { ...op, ...patch } : op)),
    };
    set({
      room: nextRoom,
      validation: computeValidation(nextRoom, s.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  removeOpening: (id) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const nextRoom = {
      ...s.room,
      openings: s.room.openings.filter((op) => op.id !== id),
    };
    set({
      room: nextRoom,
      validation: computeValidation(nextRoom, s.placedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  setVariations: (variations) => set({ variations }),

  applyVariation: (variation) => {
    const s = get();
    if (s.readOnly) return;
    s.pushHistory();
    const clonedRoom = JSON.parse(JSON.stringify(variation.roomSnapshot)) as RoomConfig;
    const clonedFurniture = JSON.parse(
      JSON.stringify(variation.furnitureSnapshot)
    ) as PlacedFurnitureItem[];
    set({
      room: clonedRoom,
      placedFurniture: clonedFurniture,
      selectedItemId: null,
      validation: computeValidation(clonedRoom, clonedFurniture, s.editorPrefs),
      saveStatus: 'dirty',
    });
  },

  saveToServer: async (opts) => {
    const s = get();
    if (!s.projectId || s.readOnly) return false;
    set({ saveStatus: 'saving', saveError: null });
    try {
      const res = await fetch(`/api/projects/${s.projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: s.projectName,
          description: s.description,
          roomType: s.roomType,
          unit: s.unit,
          expectedVersion: opts?.force ? undefined : s.version,
          editorPrefs: s.editorPrefs,
          room: s.room,
          placedFurniture: s.placedFurniture,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        set({
          saveStatus: 'conflict',
          saveError: data.error || 'Project modified in another tab.',
        });
        return false;
      }
      if (!res.ok) {
        set({
          saveStatus: 'error',
          saveError: data.error || 'Failed to save changes.',
        });
        return false;
      }

      set({
        version: data.project.version,
        saveStatus: 'saved',
        lastSavedAt: data.project.updatedAt,
        saveError: null,
      });
      return true;
    } catch {
      set({
        saveStatus: 'error',
        saveError: 'Network disconnected while saving. Changes remain in memory—retry when online.',
      });
      return false;
    }
  },
}));
