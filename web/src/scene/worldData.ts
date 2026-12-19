import type { BundleCategory } from '../types/game';

export const HUB_POS = { x: -24, z: 22 } as const;
export const HUB_DOCK = { x: -16, z: 20 } as const;

export const CATEGORY_COLORS: Record<BundleCategory, string> = {
  blankets: '#f59e0b', // Warm Amber
  jackets: '#14b8a6', // Teal
  coats: '#fb7185', // Coral
};

export interface BuildingBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Simple AABB collision boxes for the Hub, 3 Shelters, and Town Center tree */
export const BUILDING_BOXES: BuildingBox[] = [
  { minX: -29, maxX: -19, minZ: 17, maxZ: 27 }, // Hub
  { minX: -29, maxX: -19, minZ: -27, maxZ: -17 }, // Shelter A
  { minX: 19, maxX: 29, minZ: -25, maxZ: -15 }, // Shelter B
  { minX: 19, maxX: 29, minZ: 17, maxZ: 27 }, // Shelter C
  { minX: -3.5, maxX: 3.5, minZ: -3.5, maxZ: 3.5 }, // Central Festive Tree Plaza
];

/** Preset road waypoints from Hub Dock -> Shelters for 1-click Auto-Drive */
export const SHELTER_ROUTES: Record<string, Array<{ x: number; z: number }>> = {
  'shelter-a': [
    { x: -14, z: 14 },
    { x: -14, z: 0 },
    { x: -14, z: -18 },
    { x: -19, z: -22 },
  ],
  'shelter-b': [
    { x: -14, z: 14 },
    { x: -14, z: 0 },
    { x: 14, z: 0 },
    { x: 14, z: -18 },
    { x: 19, z: -20 },
  ],
  'shelter-c': [
    { x: -14, z: 14 },
    { x: 14, z: 14 },
    { x: 19, z: 22 },
  ],
};

export const TREE_POSITIONS: Array<[number, number, number]> = [
  [-34, 0, -30],
  [-35, 0, -10],
  [-34, 0, 8],
  [-34, 0, 32],
  [-10, 0, -33],
  [8, 0, -33],
  [34, 0, -30],
  [35, 0, -6],
  [34, 0, 10],
  [34, 0, 32],
  [10, 0, 33],
  [-8, 0, 33],
  [-6, 0, -10],
  [8, 0, 8],
  [-8, 0, 8],
  [8, 0, -8],
];

export const LAMP_POSITIONS: Array<[number, number, number]> = [
  [-12, 0, 18],
  [-12, 0, 4],
  [-12, 0, -14],
  [12, 0, -14],
  [12, 0, 4],
  [12, 0, 18],
  [0, 0, 12],
  [0, 0, -12],
];
