import * as THREE from 'three';
import type { BundleCategory } from '../types/game';
import {
  getTerrainHeight,
  RIVER_SAMPLES,
  setTerrainBridges,
  type BridgeTerrainDef,
  type RiverSample,
} from './terrain';

export { RIVER_CTRL, RIVER_SAMPLES, getTerrainHeight, getDriveHeight, getTerrainNormal, getBridgeDeckHeight, WATER_LEVEL, RIVER_BED } from './terrain';
export type { RiverSample };

export const WORLD_HALF = 600;
export const ROAD_WORLD_HALF = 620;

export const CATEGORY_COLORS: Record<BundleCategory, string> = {
  blankets: '#f59e0b',
  jackets: '#14b8a6',
  coats: '#fb7185',
};

export interface Pt2 {
  x: number;
  z: number;
}

export interface OBBCollider {
  x: number;
  z: number;
  hw: number;
  hd: number;
  rotY: number;
}

export type DistrictKey = 'pine' | 'market' | 'civic' | 'residential' | 'industrial' | 'ring';

/** Drivable Clock Tower roundabout (zero roads cut through C1 center!) */
export const ROUNDABOUT_C1 = {
  x: 215,
  z: -30,
  radius: 30,
  width: 12.5,
  islandRadius: 18,
} as const;

/**
 * Exact A1-F6 road & landmark coordinates matching reference-resources/road-map(1200x1200).jpeg
 * and map(1200x1200).png. North = -Z, South = +Z, West = -X, East = +X.
 *
 * Shelters S1, S2, S3 sit strictly OFF roads on dedicated side lots (synced with backend/client).
 */
export const NODES = {
  // Outer Ring Highway Bypass
  R0: { x: -455, z: -265 },
  R1: { x: -345, z: -425 },
  R2: { x: -135, z: -475 },
  R3: { x: 145, z: -475 },
  NB_W: { x: 334, z: -378 },
  NB_E: { x: 404, z: -308 },
  R4: { x: 470, z: -200 },
  R5: { x: 495, z: -55 },
  R6: { x: 495, z: 105 },
  R7: { x: 495, z: 270 },
  R8: { x: 430, z: 435 },
  R9: { x: 255, z: 485 },
  R10: { x: 25, z: 485 },
  R11: { x: -245, z: 470 },
  WB_E: { x: -408, z: 358 },
  WB_W: { x: -474, z: 272 },
  R12: { x: -505, z: 105 },
  R13: { x: -495, z: -85 },

  // Cross-River Bridges (strictly perpendicular to river spline!)
  CB_W: { x: -40, z: 4 },
  CB_E: { x: 22, z: 82 },
  EB_W: { x: 88, z: -124 },
  EB_E: { x: 156, z: -54 },

  // Outskirts & Pine Ridge (S1 off-road side plot at 52,-352; road anchor S1_RD!)
  PR_W: { x: -115, z: -330 },
  PR_N: { x: -85, z: -395 },
  PR_S: { x: 15, z: -240 },
  S1_RD: { x: 25, z: -405 },
  S1: { x: 52, z: -352 }, // OFF-ROAD landmark

  // Old Market / Chowk (curved outer loop + 4 clean perpendicular radial avenues)
  MK_NW: { x: -375, z: -145 },
  MK_N: { x: -225, z: -185 },
  MK_NE: { x: -85, z: -145 },
  MK_E: { x: -115, z: -45 },
  MK_S: { x: -225, z: 62 },
  MK_SW: { x: -345, z: 90 },
  MK_W: { x: -400, z: -30 },
  M1: { x: -250, z: -48 },

  // Town Center / Civic Square Grid + C1 Roundabout perimeter (6 evenly spaced nodes at r=30!)
  CV_NE: { x: 300, z: -190 },
  CV_W: { x: 135, z: 38 },
  CV_SW: { x: 135, z: 130 },
  C1: { x: 215, z: -30 }, // Clock Tower island center (OFF-ROAD!)
  CA_N: { x: 215, z: -60 },
  CA_NE: { x: 241, z: -45 },
  CA_SE: { x: 241, z: -15 },
  CA_S: { x: 215, z: 0 },
  CA_SW: { x: 189, z: -15 },
  CA_NW: { x: 189, z: -45 },
  CV_S: { x: 230, z: 125 },
  S2_RD: { x: 335, z: -105 },
  S2: { x: 382, z: -105 }, // OFF-ROAD landmark east of Civic East ave!
  CV_E: { x: 345, z: 25 },
  CV_SE: { x: 345, z: 130 },

  // Residential Societies Crescent + courtyard ring outside S3 lodge
  RS_NW: { x: 155, z: 240 },
  RS_W: { x: 155, z: 340 },
  RS_SW: { x: 225, z: 420 },
  RS_S: { x: 345, z: 430 },
  RS_SE: { x: 435, z: 375 },
  RS_E: { x: 445, z: 265 },
  RS_NE: { x: 420, z: 170 },
  S3_N: { x: 345, z: 251 },
  S3_E: { x: 389, z: 295 },
  S3_S: { x: 345, z: 339 },
  S3_W: { x: 301, z: 295 },
  S3: { x: 345, z: 295 }, // OFF-ROAD courtyard landmark

  // Riverfront & Industrial Hub (H0 off-road fenced compound + south gate anchor!)
  IND_W: { x: -310, z: 300 },
  IND_SW: { x: -245, z: 385 },
  IND_S: { x: -200, z: 428 },
  IND_E: { x: -45, z: 315 },
  IND_N: { x: -75, z: 185 },
  H0_GATE: { x: -200, z: 342 },
  H0: { x: -200, z: 290 }, // OFF-ROAD fenced logistics compound!
} as const;

export type NodeKey = keyof typeof NODES;

export interface RoadEdge {
  a: NodeKey;
  b: NodeKey;
  w: number;
  district: DistrictKey;
  isBridge?: boolean;
  bridgeLabel?: string;
  isRoundabout?: boolean;
  isCourtyard?: boolean;
}

export const ROAD_EDGES: RoadEdge[] = [
  // Outer Ring Highway Bypass
  { a: 'R0', b: 'R1', w: 16, district: 'ring' },
  { a: 'R1', b: 'R2', w: 16, district: 'ring' },
  { a: 'R2', b: 'R3', w: 16, district: 'ring' },
  { a: 'R3', b: 'NB_W', w: 16, district: 'ring' },
  { a: 'NB_W', b: 'NB_E', w: 16, district: 'ring', isBridge: true, bridgeLabel: 'NE Ring Bridge' },
  { a: 'NB_E', b: 'R4', w: 16, district: 'ring' },
  { a: 'R4', b: 'R5', w: 16, district: 'ring' },
  { a: 'R5', b: 'R6', w: 16, district: 'ring' },
  { a: 'R6', b: 'R7', w: 16, district: 'ring' },
  { a: 'R7', b: 'R8', w: 16, district: 'ring' },
  { a: 'R8', b: 'R9', w: 16, district: 'ring' },
  { a: 'R9', b: 'R10', w: 16, district: 'ring' },
  { a: 'R10', b: 'R11', w: 16, district: 'ring' },
  { a: 'R11', b: 'WB_E', w: 16, district: 'ring' },
  { a: 'WB_E', b: 'WB_W', w: 16, district: 'ring', isBridge: true, bridgeLabel: 'West Bridge' },
  { a: 'WB_W', b: 'R12', w: 16, district: 'ring' },
  { a: 'R12', b: 'R13', w: 16, district: 'ring' },
  { a: 'R13', b: 'R0', w: 16, district: 'ring' },

  // Cross-River Bridges
  { a: 'CB_W', b: 'CB_E', w: 15, district: 'civic', isBridge: true, bridgeLabel: 'Central Bridge' },
  { a: 'EB_W', b: 'EB_E', w: 15, district: 'civic', isBridge: true, bridgeLabel: 'East Bridge' },

  // Outskirts & Pine Ridge (passes beside S1 via S1_RD, zero acute ring forks!)
  { a: 'R2', b: 'PR_N', w: 10, district: 'pine' },
  { a: 'PR_N', b: 'S1_RD', w: 10, district: 'pine' },
  { a: 'PR_W', b: 'PR_N', w: 9.5, district: 'pine' },
  { a: 'PR_W', b: 'PR_S', w: 10.5, district: 'pine' },
  { a: 'PR_S', b: 'EB_W', w: 11, district: 'pine' },
  { a: 'PR_S', b: 'MK_NE', w: 10, district: 'pine' },
  { a: 'S1_RD', b: 'PR_S', w: 9.5, district: 'pine' },

  // Old Market / Chowk (clean 4-way M1 town square + dry outer loop!)
  { a: 'MK_NW', b: 'MK_N', w: 11, district: 'market' },
  { a: 'MK_N', b: 'MK_NE', w: 11, district: 'market' },
  { a: 'MK_NE', b: 'EB_W', w: 12, district: 'market' },
  { a: 'MK_NE', b: 'MK_E', w: 11, district: 'market' },
  { a: 'MK_E', b: 'CB_W', w: 12, district: 'market' },
  { a: 'MK_E', b: 'MK_S', w: 11, district: 'market' },
  { a: 'MK_S', b: 'MK_SW', w: 11, district: 'market' },
  { a: 'MK_SW', b: 'MK_W', w: 11, district: 'market' },
  { a: 'MK_W', b: 'MK_NW', w: 11, district: 'market' },
  { a: 'MK_W', b: 'M1', w: 10.5, district: 'market' },
  { a: 'M1', b: 'MK_N', w: 10.5, district: 'market' },
  { a: 'M1', b: 'MK_E', w: 11.5, district: 'market' },
  { a: 'M1', b: 'MK_S', w: 10.5, district: 'market' },
  { a: 'R0', b: 'MK_NW', w: 12, district: 'market' },
  { a: 'R13', b: 'MK_W', w: 12, district: 'market' },
  { a: 'R12', b: 'MK_SW', w: 11.5, district: 'market' },
  { a: 'MK_N', b: 'PR_W', w: 10.5, district: 'pine' },

  // Civic Square Grid (connects cleanly onto C1 Roundabout perimeter, dry land only!)
  { a: 'CV_W', b: 'CV_SW', w: 12.5, district: 'civic' },
  { a: 'CV_NE', b: 'NB_E', w: 13, district: 'civic' },
  { a: 'CV_NE', b: 'R4', w: 12.5, district: 'civic' },
  { a: 'CV_NE', b: 'CA_N', w: 13, district: 'civic' },
  { a: 'CA_S', b: 'CV_S', w: 13, district: 'civic' },
  { a: 'CV_NE', b: 'S2_RD', w: 13, district: 'civic' },
  { a: 'S2_RD', b: 'CV_E', w: 13, district: 'civic' },
  { a: 'CV_E', b: 'CV_SE', w: 12.5, district: 'civic' },
  { a: 'EB_E', b: 'CA_NW', w: 13, district: 'civic' },
  { a: 'CA_NE', b: 'S2_RD', w: 13, district: 'civic' },
  { a: 'CV_E', b: 'R5', w: 13, district: 'civic' },
  { a: 'CB_E', b: 'CV_W', w: 13.5, district: 'civic' },
  { a: 'CV_W', b: 'CA_SW', w: 13, district: 'civic' },
  { a: 'CA_SE', b: 'CV_E', w: 12.5, district: 'civic' },
  { a: 'CV_E', b: 'R6', w: 13, district: 'civic' },
  { a: 'CV_SW', b: 'CV_S', w: 12, district: 'civic' },
  { a: 'CV_S', b: 'CV_SE', w: 12, district: 'civic' },

  // C1 Clock Tower Roundabout Ring (for GPS routing & smooth 64-seg ring!)
  { a: 'CA_N', b: 'CA_NE', w: 12.5, district: 'civic', isRoundabout: true },
  { a: 'CA_NE', b: 'CA_SE', w: 12.5, district: 'civic', isRoundabout: true },
  { a: 'CA_SE', b: 'CA_S', w: 12.5, district: 'civic', isRoundabout: true },
  { a: 'CA_S', b: 'CA_SW', w: 12.5, district: 'civic', isRoundabout: true },
  { a: 'CA_SW', b: 'CA_NW', w: 12.5, district: 'civic', isRoundabout: true },
  { a: 'CA_NW', b: 'CA_N', w: 12.5, district: 'civic', isRoundabout: true },

  // Residential Societies Crescent + S3 Courtyard Loop (never cuts through S3 lodge!)
  { a: 'CV_SW', b: 'RS_NW', w: 11, district: 'residential' },
  { a: 'RS_NW', b: 'RS_W', w: 10.5, district: 'residential' },
  { a: 'RS_W', b: 'RS_SW', w: 10.5, district: 'residential' },
  { a: 'RS_SW', b: 'RS_S', w: 10.5, district: 'residential' },
  { a: 'RS_S', b: 'RS_SE', w: 10.5, district: 'residential' },
  { a: 'RS_SE', b: 'RS_E', w: 10.5, district: 'residential' },
  { a: 'RS_E', b: 'RS_NE', w: 10.5, district: 'residential' },
  { a: 'RS_NE', b: 'CV_SE', w: 11, district: 'residential' },
  { a: 'CV_SE', b: 'S3_N', w: 10.5, district: 'residential' },
  { a: 'RS_W', b: 'S3_W', w: 10, district: 'residential' },
  { a: 'RS_S', b: 'S3_S', w: 10, district: 'residential' },
  { a: 'RS_E', b: 'S3_E', w: 10, district: 'residential' },
  { a: 'S3_N', b: 'S3_E', w: 9.5, district: 'residential', isCourtyard: true },
  { a: 'S3_E', b: 'S3_S', w: 9.5, district: 'residential', isCourtyard: true },
  { a: 'S3_S', b: 'S3_W', w: 9.5, district: 'residential', isCourtyard: true },
  { a: 'S3_W', b: 'S3_N', w: 9.5, district: 'residential', isCourtyard: true },
  { a: 'RS_E', b: 'R7', w: 11, district: 'residential' },
  { a: 'RS_SW', b: 'R9', w: 11, district: 'residential' },

  // Riverfront & Industrial Hub (clean perimeter loop around fenced H0 compound!)
  { a: 'WB_E', b: 'IND_W', w: 13.5, district: 'industrial' },
  { a: 'IND_W', b: 'IND_SW', w: 12.5, district: 'industrial' },
  { a: 'IND_SW', b: 'R11', w: 12.5, district: 'industrial' },
  { a: 'H0_GATE', b: 'IND_S', w: 13.5, district: 'industrial' },
  { a: 'H0_GATE', b: 'IND_E', w: 14, district: 'industrial' },
  { a: 'IND_SW', b: 'IND_S', w: 12.5, district: 'industrial' },
  { a: 'IND_E', b: 'R10', w: 12.5, district: 'industrial' },
  { a: 'IND_E', b: 'IND_N', w: 13, district: 'industrial' },
  { a: 'IND_N', b: 'CB_E', w: 14, district: 'industrial' },
  { a: 'IND_E', b: 'CV_SW', w: 12.5, district: 'industrial' },
];

/** Rounded cobblestone courtyard plazas beneath off-road shelters S1, S2, S3 */
export const SHELTER_PLAZAS: Array<{ id: 'S1' | 'S2' | 'S3'; x: number; z: number; r: number; tint: string }> = [
  { id: 'S1', x: NODES.S1.x, z: NODES.S1.z, r: 24, tint: '#cbd5e1' },
  { id: 'S2', x: NODES.S2.x, z: NODES.S2.z, r: 26, tint: '#cbd5e1' },
  { id: 'S3', x: NODES.S3.x, z: NODES.S3.z, r: 25, tint: '#d6c5b3' },
];

/** 6 curving scenic highway exits matching reference-resources/road-map(1200x1200).jpeg */
export const EXIT_HIGHWAYS: Array<{ pts: Pt2[]; w: number }> = [
  { pts: [NODES.R1, { x: -455, z: -505 }, { x: -610, z: -555 }], w: 14 },
  { pts: [NODES.NB_W, { x: 395, z: -480 }, { x: 455, z: -615 }], w: 14 },
  { pts: [NODES.R4, { x: 560, z: -265 }, { x: 618, z: -325 }], w: 14 },
  { pts: [NODES.R8, { x: 525, z: 500 }, { x: 615, z: 565 }], w: 14 },
  { pts: [NODES.R10, { x: 25, z: 555 }, { x: 25, z: 618 }], w: 14 },
  { pts: [NODES.R12, { x: -575, z: 120 }, { x: -620, z: 145 }], w: 14 },
];

/** Winter barricades gating the 6 exit highways at the playable ±580 boundary */
export const BARRICADE_SPOTS: Array<{ x: number; z: number; rot: number; w: number }> = EXIT_HIGHWAYS.map((hw) => {
  const p0 = hw.pts[0];
  const p1 = hw.pts[1];
  const p2 = hw.pts[2];
  const x = (p1.x + p2.x) * 0.5;
  const z = (p1.z + p2.z) * 0.5;
  const clampScale = Math.min(1, 578 / Math.max(Math.abs(x), Math.abs(z), 1));
  return {
    x: x * clampScale,
    z: z * clampScale,
    rot: Math.atan2(p2.x - p1.x || p2.x - p0.x, p2.z - p1.z || p2.z - p0.z),
    w: hw.w + 2,
  };
});

export interface BridgeDef extends BridgeTerrainDef {
  label: string;
}

/**
 * Auto-derived from ROAD_EDGES with isBridge: true, trimmed cleanly back from intersection
 * centers (trim = 16) so arched stone decks span bank-to-bank with exact height matching!
 */
export const BRIDGE_DEFS: BridgeDef[] = ROAD_EDGES.filter((e) => e.isBridge).map((e, idx) => {
  const a = NODES[e.a];
  const b = NODES[e.b];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const fullLen = Math.hypot(dx, dz) || 1;
  const tx = dx / fullLen;
  const tz = dz / fullLen;
  const len = Math.max(48, fullLen - 16);
  const halfApproach = len * 0.5 + 8;
  const midX = (a.x + b.x) / 2;
  const midZ = (a.z + b.z) / 2;
  const hA = Math.max(0.4, getTerrainHeight(midX - tx * halfApproach, midZ - tz * halfApproach));
  const hB = Math.max(0.4, getTerrainHeight(midX + tx * halfApproach, midZ + tz * halfApproach));
  return {
    id: `B${idx + 1}`,
    label: e.bridgeLabel || `Bridge ${idx + 1}`,
    x: midX,
    z: midZ,
    rot: Math.atan2(dx, dz),
    w: e.w + 2.0,
    len,
    hA,
    hB,
    archHeight: 2.6,
  };
});

setTerrainBridges(BRIDGE_DEFS);

/** Wooden/concrete riverfront dock piers jutting NW from H0 quay */
export const PIER_DEFS: Array<{ x: number; z: number; rot: number; w: number; len: number }> = [
  { x: -242, z: 222, rot: -0.62, w: 6.5, len: 34 },
  { x: -215, z: 204, rot: -0.62, w: 7.5, len: 38 },
  { x: -186, z: 186, rot: -0.62, w: 6.5, len: 34 },
  { x: -158, z: 168, rot: -0.62, w: 6.0, len: 30 },
];

export function distPointToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}

export function districtNameAt(x: number, z: number): string {
  if (z < -215 && x < 240) return 'Pine Ridge';
  if (x < 20 && z < 140) return 'Old Market';
  if (x >= 20 && z < 145) return 'Civic Square';
  if (x >= 90 && z >= 145) return 'Residential';
  return 'Industrial Hub';
}

export function makeVariableRibbonGeometry(
  pts: RiverSample[],
  extraWidth: number,
  y: number,
  uvUnitLength = 42
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const count = pts.length;
  let accum = 0;

  for (let i = 0; i < count; i++) {
    if (i > 0) accum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = (pts[i].width + extraWidth) / 2;
    positions.push(pts[i].x + nx * hw, y, pts[i].z + nz * hw);
    positions.push(pts[i].x - nx * hw, y, pts[i].z - nz * hw);
    const v = accum / uvUnitLength;
    uvs.push(0, v, 1, v);
    if (i < count - 1) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function appendRibbonStrip(
  pts: Pt2[],
  width: number,
  yOffset: number,
  closed: boolean,
  uvUnitLength: number,
  positions: number[],
  uvs: number[],
  indices: number[]
) {
  const baseVert = positions.length / 3;
  const count = pts.length;
  let accum = 0;

  for (let i = 0; i < count; i++) {
    if (i > 0) accum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const prev = pts[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const next = pts[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = width * 0.5;
    const lx = pts[i].x + nx * hw;
    const lz = pts[i].z + nz * hw;
    const rx = pts[i].x - nx * hw;
    const rz = pts[i].z - nz * hw;
    // Clamp slightly above terrain so sloped road edges never sink under terrain triangles
    const cy = getTerrainHeight(pts[i].x, pts[i].z);
    const ly = Math.max(getTerrainHeight(lx, lz), cy - 0.15) + yOffset;
    const ry = Math.max(getTerrainHeight(rx, rz), cy - 0.15) + yOffset;
    positions.push(lx, ly, lz);
    positions.push(rx, ry, rz);
    const v = accum / uvUnitLength;
    uvs.push(0, v, 1, v);
    if (i < count - 1) {
      const a = baseVert + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (closed && count > 1) {
    const last = pts[count - 1];
    const first = pts[0];
    accum += Math.hypot(first.x - last.x, first.z - last.z);
    const next = pts[1];
    const dx = next.x - last.x;
    const dz = next.z - last.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = width * 0.5;
    const lx = first.x + nx * hw;
    const lz = first.z + nz * hw;
    const rx = first.x - nx * hw;
    const rz = first.z - nz * hw;
    const cy = getTerrainHeight(first.x, first.z);
    const ly = Math.max(getTerrainHeight(lx, lz), cy - 0.15) + yOffset;
    const ry = Math.max(getTerrainHeight(rx, rz), cy - 0.15) + yOffset;
    const a = baseVert + (count - 1) * 2;
    const b = a + 1;
    const c = baseVert + count * 2;
    const d = c + 1;
    positions.push(lx, ly, lz);
    positions.push(rx, ry, rz);
    const v = accum / uvUnitLength;
    uvs.push(0, v, 1, v);
    indices.push(a, c, b, b, c, d);
  }
}

function subdivideLine(a: Pt2, b: Pt2, step = 14): Pt2[] {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const segs = Math.max(1, Math.ceil(len / step));
  const out: Pt2[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  }
  return out;
}

function sampleQuadBezier(p0: Pt2, p1: Pt2, p2: Pt2, segs = 16): Pt2[] {
  const out: Pt2[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      z: u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z,
    });
  }
  return out;
}

function buildBuf(positions: number[], uvs: number[], indices: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const ROUNDABOUT_NODE_KEYS = new Set<NodeKey>([
  'CA_N',
  'CA_NE',
  'CA_SE',
  'CA_S',
  'CA_SW',
  'CA_NW',
]);

/**
 * Single-source-of-truth high-resolution procedural road geometry builder:
 * merges all straight roads, the 64-seg C1 roundabout, and 6 Bezier exit highways
 * into just 2 draw calls with razor-sharp arc-length UVs and clean roundabout T-flares!
 */
export function makeAllRoadsGeometries(): {
  shouldersGeo: THREE.BufferGeometry;
  asphaltGeo: THREE.BufferGeometry;
} {
  const shP: number[] = [], shU: number[] = [], shI: number[] = [];
  const asP: number[] = [], asU: number[] = [], asI: number[] = [];

  // Precompute max incoming width per node so asphalt strips pull cleanly back inside junction pads (zero overlap!)
  const nodeMaxW = new Map<NodeKey, number>();
  const nodeDeg = new Map<NodeKey, number>();
  for (const e of ROAD_EDGES) {
    if (e.isRoundabout) continue;
    nodeMaxW.set(e.a, Math.max(nodeMaxW.get(e.a) ?? 0, e.w));
    nodeMaxW.set(e.b, Math.max(nodeMaxW.get(e.b) ?? 0, e.w));
    nodeDeg.set(e.a, (nodeDeg.get(e.a) ?? 0) + 1);
    nodeDeg.set(e.b, (nodeDeg.get(e.b) ?? 0) + 1);
  }

  // Pull a road endpoint radially back to the outer curb of the C1 roundabout ring
  const pullToRoundaboutOuter = (fromKey: NodeKey, toKey: NodeKey): Pt2 => {
    const a = NODES[fromKey];
    const b = NODES[toKey];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    // Ray-circle intersection from a toward b against radius = ROUNDABOUT_C1.radius + 1.5
    const targetR = ROUNDABOUT_C1.radius + 1.5;
    const rx = a.x - ROUNDABOUT_C1.x;
    const rz = a.z - ROUNDABOUT_C1.z;
    const proj = rx * ux + rz * uz;
    const disc = proj * proj - (rx * rx + rz * rz - targetR * targetR);
    if (disc > 0) {
      const t = Math.max(0, Math.min(len - 4, -proj + Math.sqrt(disc)));
      return { x: a.x + ux * t, z: a.z + uz * t };
    }
    return { x: a.x + ux * 2.5, z: a.z + uz * 2.5 };
  };

  // 1) Straight non-bridge, non-roundabout road edges (pulled cleanly back inside pads & roundabout curb!)
  for (const e of ROAD_EDGES) {
    if (e.isBridge || e.isRoundabout) continue;
    const a = NODES[e.a];
    const b = NODES[e.b];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;

    const aIsRb = ROUNDABOUT_NODE_KEYS.has(e.a);
    const bIsRb = ROUNDABOUT_NODE_KEYS.has(e.b);

    // Shoulder trims outside roundabout inner island
    const shA = aIsRb ? pullToRoundaboutOuter(e.a, e.b) : a;
    const shB = bIsRb ? pullToRoundaboutOuter(e.b, e.a) : b;
    appendRibbonStrip(subdivideLine(shA, shB, 14), e.w + 5.2, 0.22, false, 22, shP, shU, shI);

    // Exact chord-flush pullback into circular junction pad (jR = 0.64 * maxW -> both road corners kiss circle edge!)
    const jRA = (nodeMaxW.get(e.a) ?? e.w) * 0.64;
    const jRB = (nodeMaxW.get(e.b) ?? e.w) * 0.64;
    const hw = e.w * 0.5;
    const pullA = aIsRb
      ? Math.hypot(shA.x - a.x, shA.z - a.z)
      : (nodeDeg.get(e.a) ?? 0) >= 2
        ? Math.sqrt(Math.max(0, jRA * jRA - hw * hw)) * 0.96
        : 0;
    const pullB = bIsRb
      ? Math.hypot(shB.x - b.x, shB.z - b.z)
      : (nodeDeg.get(e.b) ?? 0) >= 2
        ? Math.sqrt(Math.max(0, jRB * jRB - hw * hw)) * 0.96
        : 0;
    if (pullA + pullB < len - 2) {
      const pa = { x: a.x + tx * pullA, z: a.z + tz * pullA };
      const pb = { x: b.x - tx * pullB, z: b.z - tz * pullB };
      appendRibbonStrip(subdivideLine(pa, pb, 14), e.w, 0.30, false, 22, asP, asU, asI);
    } else {
      appendRibbonStrip(subdivideLine(a, b, 14), e.w, 0.30, false, 22, asP, asU, asI);
    }
  }

  // 2) Smooth 64-segment C1 Clock Tower Roundabout
  const rbPts: Pt2[] = [];
  const rbSegs = 64;
  for (let i = 0; i < rbSegs; i++) {
    const ang = (i / rbSegs) * Math.PI * 2;
    rbPts.push({
      x: ROUNDABOUT_C1.x + Math.cos(ang) * ROUNDABOUT_C1.radius,
      z: ROUNDABOUT_C1.z + Math.sin(ang) * ROUNDABOUT_C1.radius,
    });
  }
  appendRibbonStrip(rbPts, ROUNDABOUT_C1.width + 5.2, 0.22, true, 22, shP, shU, shI);
  appendRibbonStrip(rbPts, ROUNDABOUT_C1.width, 0.32, true, 22, asP, asU, asI);

  // 3) 6 smooth curving Exit Highways climbing smoothly into the outer foothills
  for (const hw of EXIT_HIGHWAYS) {
    const pts = sampleQuadBezier(hw.pts[0], hw.pts[1], hw.pts[2], 20);
    appendRibbonStrip(pts, hw.w + 5.2, 0.22, false, 22, shP, shU, shI);
    appendRibbonStrip(pts.slice(1), hw.w, 0.30, false, 22, asP, asU, asI);
  }

  return {
    shouldersGeo: buildBuf(shP, shU, shI),
    asphaltGeo: buildBuf(asP, asU, asI),
  };
}

function hashString(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type BuildingArchetype = 'woodsman' | 'alpine' | 'shop' | 'civic' | 'residential' | 'industrial';

export interface BuildingInstance {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  color: string;
  archetype: BuildingArchetype;
  variant: 0 | 1 | 2;
  hasWindow: boolean;
  awningColor: string | null;
}

export interface LampInstance {
  x: number;
  z: number;
  armAngle: number;
}

export interface WorldLayout {
  seed: string;
  colliders: OBBCollider[];
  buildings: BuildingInstance[];
  trees: Array<{ x: number; z: number; s: number; rot: number; tint: string }>;
  birches: Array<{ x: number; z: number; s: number; rot: number }>;
  shrubs: Array<{ x: number; z: number; s: number }>;
  boulders: Array<{ x: number; z: number; s: number; rot: number }>;
  iceFloes: Array<{ x: number; z: number; sx: number; sz: number; rot: number }>;
  hills: Array<{ x: number; z: number; rx: number; ry: number; rz: number; rot: number }>;
  drifts: Array<{ x: number; z: number; rx: number; ry: number; rz: number; rot: number }>;
  lamps: LampInstance[];
  chaiCoords: Array<{ x: number; z: number; rotY: number }>;
  icePatches: Array<{ x: number; z: number; r: number }>;
  spikeHazards: Array<{ x: number; z: number; rot: number; r: number }>;
  speedBreakers: Array<{ x: number; z: number; rot: number; r: number }>;
  trafficLightPositions: Array<{ x: number; z: number; rotY: number }>;
  aiCarPairs: Array<{ a: Pt2; b: Pt2; color: string; offset: number }>;
  pedestrianBases: Array<{ bx: number; bz: number; ph: number; rad: number; color: string }>;
}

function nearRiver(x: number, z: number, pad: number): boolean {
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    const r0 = RIVER_SAMPLES[i];
    const r1 = RIVER_SAMPLES[i + 1];
    const hw = Math.max(r0.width, r1.width) * 0.5 + 8;
    if (distPointToSeg(x, z, r0.x, r0.z, r1.x, r1.z) < hw + pad) return true;
  }
  return false;
}

function nearAnyRoad(x: number, z: number, pad: number, skipEdge?: RoadEdge): boolean {
  // Roundabout C1 island + road ring
  if (Math.hypot(x - ROUNDABOUT_C1.x, z - ROUNDABOUT_C1.z) < ROUNDABOUT_C1.radius + ROUNDABOUT_C1.width * 0.5 + pad) {
    return true;
  }
  for (const e of ROAD_EDGES) {
    if (e === skipEdge || e.isRoundabout) continue;
    const a = NODES[e.a];
    const b = NODES[e.b];
    if (distPointToSeg(x, z, a.x, a.z, b.x, b.z) < e.w * 0.5 + pad) return true;
  }
  for (const sp of SHELTER_PLAZAS) {
    if (Math.hypot(x - sp.x, z - sp.z) < sp.r + pad) return true;
  }
  for (const hw of EXIT_HIGHWAYS) {
    for (let i = 0; i < hw.pts.length - 1; i++) {
      if (distPointToSeg(x, z, hw.pts[i].x, hw.pts[i].z, hw.pts[i + 1].x, hw.pts[i + 1].z) < hw.w * 0.5 + pad) {
        return true;
      }
    }
  }
  return false;
}

function isInsideH0Campus(x: number, z: number, pad: number): boolean {
  // Full stepped riverfront campus: West core + East Annex / Container Terminal
  if (x >= -274 - pad && x <= -84 + pad && z >= 238 - pad && z <= 332 + pad) return true;
  if (x >= -174 - pad && x <= -84 + pad && z >= 194 - pad && z <= 332 + pad) return true;
  return false;
}

function isInsideS1Campus(x: number, z: number, pad: number): boolean {
  // Expanded S1 Pine Ridge Sanctuary (x∈[34,148], z∈[-414,-328])
  return x >= 30 - pad && x <= 152 + pad && z >= -418 - pad && z <= -324 + pad;
}

function nearLandmark(x: number, z: number, pad: number): boolean {
  if (isInsideH0Campus(x, z, pad)) return true;
  if (isInsideS1Campus(x, z, pad)) return true;
  const clears: Array<{ x: number; z: number; r: number }> = [
    { x: NODES.S1.x, z: NODES.S1.z, r: 26 },
    { x: NODES.S2.x, z: NODES.S2.z, r: 28 },
    { x: NODES.S3.x, z: NODES.S3.z, r: 26 },
    { x: ROUNDABOUT_C1.x, z: ROUNDABOUT_C1.z, r: ROUNDABOUT_C1.radius + 14 },
    { x: NODES.M1.x, z: NODES.M1.z, r: 20 },
  ];
  for (const c of clears) {
    if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
  }
  return false;
}

function isClear(x: number, z: number, pad: number): boolean {
  if (Math.abs(x) > WORLD_HALF - 22 || Math.abs(z) > WORLD_HALF - 22) return false;
  if (nearRiver(x, z, pad)) return false;
  if (nearAnyRoad(x, z, pad + 3.5)) return false;
  if (nearLandmark(x, z, pad)) return false;
  return true;
}

export function isSpotClearForYard(
  x: number,
  z: number,
  ownerIdx: number,
  buildings: BuildingInstance[],
  roadPad = 1.15
): boolean {
  if (Math.abs(x) > WORLD_HALF - 20 || Math.abs(z) > WORLD_HALF - 20) return false;
  if (nearRiver(x, z, 2.0)) return false;
  if (nearAnyRoad(x, z, roadPad)) return false;
  if (nearLandmark(x, z, 1.5)) return false;
  for (let i = 0; i < buildings.length; i++) {
    if (i === ownerIdx) continue;
    const b = buildings[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(b.rotY);
    const s = Math.sin(b.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < b.w * 0.5 + 0.55 && Math.abs(lz) < b.d * 0.5 + 0.55) return false;
  }
  return true;
}

export function generateWorldLayout(seedStr: string): WorldLayout {
  const rng = mulberry32(hashString(seedStr)());
  const rand = (min: number, max: number) => min + rng() * (max - min);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const colliders: OBBCollider[] = [
    // H0 West Logistics Core — Main Sorting Warehouse, Raised Loading Dock, Dispatch Office, Maintenance Bay walls & NW Containers
    { x: NODES.H0.x - 9, z: NODES.H0.z - 18, hw: 12.2, hd: 7.2, rotY: 0 }, // Main Sorting Warehouse
    { x: NODES.H0.x - 9, z: NODES.H0.z - 7.5, hw: 12.2, hd: 3.3, rotY: 0 }, // Raised Loading Dock Platform
    { x: NODES.H0.x + 6.5, z: NODES.H0.z - 16, hw: 3.9, hd: 4.7, rotY: 0 }, // Dispatch & Control Office Tower
    { x: NODES.H0.x + 24.2, z: NODES.H0.z - 2, hw: 0.6, hd: 5.8, rotY: 0 }, // Maintenance Bay east back wall
    { x: NODES.H0.x + 18.5, z: NODES.H0.z - 7.6, hw: 6.2, hd: 0.6, rotY: 0 }, // Maintenance Bay north wall
    { x: NODES.H0.x - 25.5, z: NODES.H0.z - 19, hw: 3.2, hd: 5.8, rotY: 0 }, // NW Shipping containers
    // H0 East Riverfront Annex — Overflow Storage Annex, Container Terminal & Parked Support Van
    { x: NODES.H0.x + 82, z: NODES.H0.z - 24, hw: 13.2, hd: 7.2, rotY: 0 }, // Annex B — Overflow Warehouse
    { x: NODES.H0.x + 58, z: NODES.H0.z - 68, hw: 5.6, hd: 3.8, rotY: 0 }, // Container Cluster A
    { x: NODES.H0.x + 86, z: NODES.H0.z - 66, hw: 5.6, hd: 3.8, rotY: 0 }, // Container Cluster B
    { x: NODES.H0.x - 48, z: NODES.H0.z - 18, hw: 3.8, hd: 5.6, rotY: 0 }, // West Yard Container Stack
    { x: NODES.H0.x + 68, z: NODES.H0.z + 4, hw: 2.2, hd: 3.6, rotY: 0 }, // Parked Support Fleet Van
    // Expanded Stepped Perimeter Chain-Link Fence (wide 26u South Gate & West Service Gate left OPEN!)
    { x: NODES.H0.x - 18, z: NODES.H0.z - 48, hw: 50, hd: 0.6, rotY: 0 }, // North-West fence
    { x: NODES.H0.x + 32, z: NODES.H0.z - 67, hw: 0.6, hd: 19, rotY: 0 }, // Step fence to riverfront
    { x: NODES.H0.x + 72, z: NODES.H0.z - 86, hw: 40, hd: 0.6, rotY: 0 }, // North-East riverfront fence
    { x: NODES.H0.x + 112, z: NODES.H0.z - 31, hw: 0.6, hd: 55, rotY: 0 }, // East fence
    { x: NODES.H0.x - 68, z: NODES.H0.z - 28, hw: 0.6, hd: 20, rotY: 0 }, // West-North fence
    { x: NODES.H0.x - 68, z: NODES.H0.z + 15, hw: 0.6, hd: 9, rotY: 0 }, // West-South fence (gap z∈[-8,6])
    { x: NODES.H0.x - 40.5, z: NODES.H0.z + 24, hw: 27.5, hd: 0.6, rotY: 0 }, // South-West fence
    { x: NODES.H0.x + 62.5, z: NODES.H0.z + 24, hw: 49.5, hd: 0.6, rotY: 0 }, // South-East fence (gap x∈[-13,13])
    // Off-road Shelter Campuses S1, S2, S3 (Lodge, Generator Shed & Side Container; front delivery apron wide open!)
    ...[NODES.S1, NODES.S2, NODES.S3].flatMap((sh) => [
      { x: sh.x, z: sh.z - 4.0, hw: 10.2, hd: 5.2, rotY: 0 }, // Main 2-story Lodge
      { x: sh.x - 12.6, z: sh.z - 2.5, hw: 2.3, hd: 2.5, rotY: 0 }, // Generator Shed
      { x: sh.x + 13.4, z: sh.z + 2.8, hw: 1.7, hd: 3.3, rotY: 0 }, // Side Shipping Container
    ]),
    // Expanded S1 Pine Ridge Sanctuary Wing (East & North)
    { x: NODES.S1.x + 38, z: NODES.S1.z - 28, hw: 10.2, hd: 5.2, rotY: 0 }, // Dormitory Cabin
    { x: NODES.S1.x + 68, z: NODES.S1.z - 26, hw: 11.2, hd: 6.2, rotY: 0 }, // Soup Kitchen / Dining Hall
    { x: NODES.S1.x + 36, z: NODES.S1.z + 4, hw: 6.7, hd: 4.7, rotY: 0 }, // Medical First-Aid Tent
    { x: NODES.S1.x + 74, z: NODES.S1.z + 4, hw: 8.2, hd: 5.2, rotY: 0 }, // Wood-Storage Barn
    { x: NODES.S1.x + 84, z: NODES.S1.z - 46, hw: 3.8, hd: 3.8, rotY: 0 }, // Water Tower
    { x: NODES.S1.x + 18, z: NODES.S1.z - 46, hw: 5.2, hd: 2.6, rotY: 0 }, // Fuel Tank
    // S1 outer sanctuary perimeter fence (wide south gate open: local x∈[-6, 12]!)
    { x: NODES.S1.x + 39, z: NODES.S1.z - 62, hw: 57, hd: 0.6, rotY: 0 }, // North fence
    { x: NODES.S1.x - 18, z: NODES.S1.z - 19, hw: 0.6, hd: 43, rotY: 0 }, // West fence
    { x: NODES.S1.x + 96, z: NODES.S1.z - 19, hw: 0.6, hd: 43, rotY: 0 }, // East fence
    { x: NODES.S1.x + 54, z: NODES.S1.z + 24, hw: 42, hd: 0.6, rotY: 0 }, // South-East fence
    // C1 Clock Tower (inside spacious roundabout island)
    { x: ROUNDABOUT_C1.x, z: ROUNDABOUT_C1.z, hw: 4.8, hd: 4.8, rotY: 0 },
  ];

  const buildings: BuildingInstance[] = [];
  const overlapsExistingBuilding = (x: number, z: number, rad: number) =>
    buildings.some((b) => Math.hypot(x - b.x, z - b.z) < Math.max(b.w, b.d) * 0.52 + rad);

  const palByArch: Record<BuildingArchetype, string[]> = {
    woodsman: ['#8b694a', '#7c5d41', '#947456'],
    alpine: ['#c2b4a0', '#a9b5be', '#b8a08e'],
    shop: ['#d6b394', '#c9a398', '#b8b2a6', '#c29b82', '#d2b8a3'],
    civic: ['#b5bcc6', '#c4b8ac', '#a8b2c0', '#b8a298'],
    residential: ['#c9bca8', '#b9ad9e', '#c2b4a3', '#d0c4b2'],
    industrial: ['#64748b', '#52657a', '#708090'],
  };

  const heightForVariant = (arch: BuildingArchetype, variant: 0 | 1 | 2): number => {
    if (arch === 'woodsman') return variant === 1 ? rand(5.8, 6.8) : rand(5.4, 6.4);
    if (arch === 'alpine') return variant === 1 ? rand(7.2, 8.6) : rand(6.8, 8.2);
    if (arch === 'shop') return variant === 1 ? rand(8.6, 10.6) : rand(7.4, 9.6);
    if (arch === 'civic') return variant === 1 ? rand(10.5, 13.0) : variant === 0 ? rand(10.0, 12.2) : rand(9.2, 11.4);
    if (arch === 'residential') {
      if (variant === 0) return rand(7.8, 9.4); // 2-story Duplex
      if (variant === 1) return rand(11.6, 14.0); // 4-story Society Apartment
      return rand(9.4, 11.4); // 3-story Walk-up
    }
    return variant === 1 ? rand(7.4, 9.2) : rand(6.6, 8.4); // industrial warehouses
  };

  // 1) Street-aligned lot stamper
  for (const e of ROAD_EDGES) {
    if (e.isBridge || e.district === 'ring' || e.isRoundabout || e.isCourtyard) continue;
    const a = NODES[e.a];
    const b = NODES[e.b];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 38) continue;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;

    const baseArch: BuildingArchetype =
      e.district === 'market'
        ? 'shop'
        : e.district === 'civic'
          ? 'civic'
          : e.district === 'industrial'
            ? 'industrial'
            : e.district === 'residential'
              ? 'residential'
              : 'alpine';

    const wRange: [number, number] =
      baseArch === 'shop'
        ? [9.5, 13.5]
        : baseArch === 'civic'
          ? [12, 16.5]
          : baseArch === 'industrial'
            ? [15, 21]
            : baseArch === 'residential'
              ? [11, 14.5]
              : [9.2, 12.2];
    const dRange: [number, number] =
      baseArch === 'shop'
        ? [8.5, 11.5]
        : baseArch === 'civic'
          ? [10, 13.2]
          : baseArch === 'industrial'
            ? [11, 14.5]
            : baseArch === 'residential'
              ? [8.4, 10.6]
              : [8.0, 10.4];
    const gap = baseArch === 'shop' ? 2.5 : baseArch === 'residential' ? 4.4 : baseArch === 'alpine' ? 4.2 : 4.0;
    const setback = baseArch === 'shop' ? 3.4 : baseArch === 'industrial' ? 6.0 : 4.6;

    for (const side of [-1, 1]) {
      let s = 26;
      while (s < len - 26) {
        const arch: BuildingArchetype =
          e.district === 'pine' ? (rng() < 0.52 ? 'woodsman' : 'alpine') : baseArch;
        const variant = Math.floor(rng() * 3) as 0 | 1 | 2;
        const w = rand(wRange[0], wRange[1]);
        const d = rand(dRange[0], dRange[1]);
        const h = heightForVariant(arch, variant);
        if (e.district === 'pine' && rng() > 0.45) {
          s += w + 24;
          continue;
        }
        const bx = a.x + tx * s + nx * side * (e.w * 0.5 + setback + d * 0.5);
        const bz = a.z + tz * s + nz * side * (e.w * 0.5 + setback + d * 0.5);
        const rad = Math.max(w, d) * 0.5;

        const clear =
          Math.abs(bx) < WORLD_HALF - 30 &&
          Math.abs(bz) < WORLD_HALF - 30 &&
          !nearRiver(bx, bz, d * 0.5 + 3) &&
          !nearAnyRoad(bx, bz, d * 0.46 + 1.8, e) &&
          !nearLandmark(bx, bz, rad * 0.5) &&
          !overlapsExistingBuilding(bx, bz, rad + 1.5);

        if (clear) {
          const rotY = Math.atan2(-side * nx, -side * nz);
          buildings.push({
            x: bx,
            z: bz,
            w,
            h,
            d,
            rotY,
            color: pick(palByArch[arch]),
            archetype: arch,
            variant,
            hasWindow: rng() > 0.15,
            awningColor: arch === 'shop' && rng() > 0.18 ? pick(['#f59e0b', '#e11d48', '#14b8a6', '#0284c7']) : null,
          });
          colliders.push({ x: bx, z: bz, hw: w / 2 + 0.4, hd: d / 2 + 0.4, rotY });
        }
        s += w + gap + (e.district === 'pine' ? 20 : 0);
      }
    }
  }

  // 2) Inner pockets for fullness (including empty interior Residential, Civic & South blocks!)
  const pocketConfigs: Array<{ x1: number; z1: number; x2: number; z2: number; n: number; arch: BuildingArchetype }> = [
    { x1: -410, z1: -165, x2: -90, z2: 115, n: 26, arch: 'shop' },
    { x1: 145, z1: -175, x2: 430, z2: 135, n: 22, arch: 'civic' },
    { x1: -400, z1: -430, x2: 200, z2: -240, n: 14, arch: 'alpine' },
    { x1: 185, z1: 165, x2: 425, z2: 405, n: 16, arch: 'residential' },
    { x1: 0, z1: 140, x2: 175, z2: 390, n: 14, arch: 'residential' },
    { x1: -65, z1: 345, x2: 195, z2: 465, n: 10, arch: 'industrial' },
  ];
  for (const pc of pocketConfigs) {
    let placed = 0;
    for (let att = 0; att < pc.n * 6 && placed < pc.n; att++) {
      const arch: BuildingArchetype =
        pc.arch === 'alpine' ? (rng() < 0.5 ? 'woodsman' : 'alpine') : pc.arch;
      const variant = Math.floor(rng() * 3) as 0 | 1 | 2;
      const w = pc.arch === 'civic' ? rand(12, 16) : rand(8.8, 12.2);
      const d = pc.arch === 'civic' ? rand(10, 13.2) : rand(8.0, 10.6);
      const h = heightForVariant(arch, variant);
      const x = rand(pc.x1, pc.x2);
      const z = rand(pc.z1, pc.z2);
      const rad = Math.max(w, d) * 0.52;
      if (!isClear(x, z, rad + 1.5) || overlapsExistingBuilding(x, z, rad + 2)) continue;
      const rotY = Math.floor(rng() * 4) * (Math.PI / 2) + rand(-0.22, 0.22);
      buildings.push({
        x,
        z,
        w,
        h,
        d,
        rotY,
        color: pick(palByArch[arch]),
        archetype: arch,
        variant,
        hasWindow: rng() > 0.2,
        awningColor: arch === 'shop' && rng() > 0.25 ? pick(['#f59e0b', '#e11d48', '#14b8a6', '#0284c7']) : null,
      });
      colliders.push({ x, z, hw: w / 2 + 0.4, hd: d / 2 + 0.4, rotY });
      placed++;
    }
  }

  // 3) Perpendicular roadside streetlights with inward horizontal arm
  const lamps: LampInstance[] = [];
  const nearBridgeDeck = (x: number, z: number, pad: number) =>
    BRIDGE_DEFS.some((bd) => {
      const dx = x - bd.x;
      const dz = z - bd.z;
      const c = Math.cos(bd.rot);
      const s = Math.sin(bd.rot);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      return Math.abs(lx) < bd.w * 0.5 + pad && Math.abs(lz) < bd.len * 0.5 + pad;
    });

  for (const e of ROAD_EDGES) {
    if (e.isBridge || e.isRoundabout || e.isCourtyard) continue;
    const a = NODES[e.a];
    const b = NODES[e.b];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 65) continue;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;
    const spacing = e.district === 'ring' ? 78 : 58;
    const count = Math.max(1, Math.floor((len - 42) / spacing));

    for (let i = 0; i < count; i++) {
      const sDist = 30 + i * ((len - 60) / Math.max(1, count - 1 || 1));
      const side = i % 2 === 0 ? 1 : -1;
      const lx = a.x + tx * sDist + nx * side * (e.w * 0.5 + 2.4);
      const lz = a.z + tz * sDist + nz * side * (e.w * 0.5 + 2.4);

      if (nearRiver(lx, lz, 2)) continue;
      if (nearBridgeDeck(lx, lz, 8)) continue;
      if (nearAnyRoad(lx, lz, 2.0, e)) continue;
      if (lamps.some((l) => Math.hypot(l.x - lx, l.z - lz) < 26)) continue;
      if (buildings.some((bd) => Math.hypot(bd.x - lx, bd.z - lz) < Math.max(bd.w, bd.d) * 0.46 + 1.2)) continue;

      const armAngle = Math.atan2(-side * nx, -side * nz);
      lamps.push({ x: lx, z: lz, armAngle });
    }
  }

  // 4) Trees, birches, river boulders, ice floes, hills, drifts
  const pineTints = ['#166534', '#14532d', '#1b5e43', '#1f4f3c', '#0f5132'];
  const nearAnyBuilding = (x: number, z: number, pad: number) =>
    buildings.some((b) => Math.hypot(x - b.x, z - b.z) < Math.max(b.w, b.d) * 0.56 + pad);

  const trees: WorldLayout['trees'] = [];
  for (let i = 0; i < 420; i++) {
    const outer = i < 240;
    const x = outer ? rand(-585, 585) : rand(-460, 260);
    const z = outer ? rand(-585, 585) : rand(-490, -210);
    if (outer && Math.abs(x) < 445 && Math.abs(z) < 425) continue;
    if (!isClear(x, z, 6.5) || nearAnyBuilding(x, z, 4.5)) continue;
    trees.push({ x, z, s: rand(0.9, 1.85), rot: rng() * Math.PI * 2, tint: pick(pineTints) });
  }
  for (let i = 0; i < 160; i++) {
    const x = rand(-460, 490);
    const z = rand(-220, 460);
    if (!isClear(x, z, 6.0) || nearAnyBuilding(x, z, 5.0)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 12)) continue;
    trees.push({ x, z, s: rand(0.8, 1.35), rot: rng() * Math.PI * 2, tint: pick(pineTints) });
  }

  const birches: WorldLayout['birches'] = [];
  const boulders: WorldLayout['boulders'] = [];
  const iceFloes: WorldLayout['iceFloes'] = [];
  for (let i = 3; i < RIVER_SAMPLES.length - 3; i += 2) {
    const p = RIVER_SAMPLES[i];
    const next = RIVER_SAMPLES[i + 1];
    const dx = next.x - p.x;
    const dz = next.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = p.width * 0.5;

    if (i % 4 === 0) {
      const fx = p.x + nx * rand(-hw * 0.55, hw * 0.55);
      const fz = p.z + nz * rand(-hw * 0.55, hw * 0.55);
      if (!nearBridgeDeck(fx, fz, 12)) {
        iceFloes.push({ x: fx, z: fz, sx: rand(2.5, 6.2), sz: rand(2.0, 5.0), rot: rng() * Math.PI * 2 });
      }
    }

    for (const side of [-1, 1]) {
      if (rng() > 0.35) {
        const bx = p.x + nx * side * rand(hw + 2, hw + 9);
        const bz = p.z + nz * side * rand(hw + 2, hw + 9);
        if (!nearAnyRoad(bx, bz, 5.5) && !nearBridgeDeck(bx, bz, 10)) {
          boulders.push({ x: bx, z: bz, s: rand(1.0, 2.5), rot: rng() * Math.PI * 2 });
        }
      }
      if (rng() > 0.38) {
        const tx = p.x + nx * side * rand(hw + 14, hw + 26);
        const tz = p.z + nz * side * rand(hw + 14, hw + 26);
        if (
          Math.abs(tx) < WORLD_HALF - 26 &&
          Math.abs(tz) < WORLD_HALF - 26 &&
          !nearAnyRoad(tx, tz, 6.5) &&
          !nearBridgeDeck(tx, tz, 14) &&
          !nearAnyBuilding(tx, tz, 5.5) &&
          !nearLandmark(tx, tz, 8)
        ) {
          if (rng() > 0.45) {
            trees.push({ x: tx, z: tz, s: rand(0.85, 1.35), rot: rng() * Math.PI * 2, tint: pick(pineTints) });
          } else {
            birches.push({ x: tx, z: tz, s: rand(0.8, 1.25), rot: rng() * Math.PI * 2 });
          }
        }
      }
    }
  }

  for (let i = 0; i < 65; i++) {
    const x = rand(-180, 470);
    const z = rand(-190, 440);
    if (!isClear(x, z, 6.0) || nearAnyBuilding(x, z, 5.0)) continue;
    birches.push({ x, z, s: rand(0.8, 1.2), rot: rng() * Math.PI * 2 });
  }

  // Extra interior pine/birch mini-parks for circled interior snow blocks (zero extra draw calls!)
  for (let i = 0; i < 260; i++) {
    const x = rand(-90, 440);
    const z = rand(-150, 455);
    if (!isClear(x, z, 5.2) || nearAnyBuilding(x, z, 3.8)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 9.5)) continue;
    if (rng() > 0.34) {
      trees.push({ x, z, s: rand(0.75, 1.3), rot: rng() * Math.PI * 2, tint: pick(pineTints) });
    } else {
      birches.push({ x, z, s: rand(0.75, 1.18), rot: rng() * Math.PI * 2 });
    }
  }

  const hills: WorldLayout['hills'] = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + rand(-0.08, 0.08);
    const dist = rand(650, 810);
    hills.push({
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      rx: rand(75, 145),
      ry: rand(28, 72),
      rz: rand(65, 130),
      rot: rng() * Math.PI * 2,
    });
  }

  const drifts: WorldLayout['drifts'] = [];
  for (let i = 0; i < 90; i++) {
    const x = rand(-540, 540);
    const z = rand(-540, 540);
    if (!isClear(x, z, 3.5) || nearAnyBuilding(x, z, 2.5)) continue;
    drifts.push({ x, z, rx: rand(4.5, 11), ry: rand(0.6, 1.4), rz: rand(3.5, 8.5), rot: rng() * Math.PI * 2 });
  }

  const shrubs: WorldLayout['shrubs'] = [];
  for (let i = 0; i < 130; i++) {
    const x = rand(-520, 520);
    const z = rand(-520, 520);
    if (!isClear(x, z, 4.0) || nearAnyBuilding(x, z, 3.0)) continue;
    shrubs.push({ x, z, s: rand(0.65, 1.25) });
  }

  const pedestrianBases: WorldLayout['pedestrianBases'] = [];
  const pedColors = ['#f97316', '#38bdf8', '#a855f7', '#ec4899', '#10b981'];
  for (let i = 0; i < 14; i++) {
    pedestrianBases.push({
      bx: i < 8 ? rand(-320, -140) : rand(150, 310),
      bz: i < 8 ? rand(-110, 45) : rand(-110, 80),
      ph: rng() * Math.PI * 2,
      rad: rand(5, 13),
      color: pick(pedColors),
    });
  }

  // Verified strictly-off-road Chai/Tea Stalls near cozy intersections
  const chaiTargets: Array<{ x: number; z: number; faceX: number; faceZ: number }> = [
    { x: -245, z: -20, faceX: -250, faceZ: -48 }, // Old Market Chowk
    { x: -165, z: -68, faceX: -115, faceZ: -45 }, // East Old Market
    { x: -295, z: 38, faceX: -225, faceZ: 62 }, // South Old Market
    { x: 265, z: 45, faceX: 215, faceZ: -30 }, // Civic Square
  ];
  const chaiCoords: Array<{ x: number; z: number; rotY: number }> = [];
  for (const ct of chaiTargets) {
    let placed = false;
    for (let rad = 6; rad <= 46 && !placed; rad += 4) {
      for (let aIdx = 0; aIdx < 16 && !placed; aIdx++) {
        const ang = (aIdx / 16) * Math.PI * 2;
        const cx = ct.x + Math.cos(ang) * rad;
        const cz = ct.z + Math.sin(ang) * rad;
        if (
          Math.abs(cx) < WORLD_HALF - 30 &&
          Math.abs(cz) < WORLD_HALF - 30 &&
          !nearRiver(cx, cz, 4.5) &&
          !nearAnyRoad(cx, cz, 4.2) &&
          !nearLandmark(cx, cz, 4.0) &&
          !nearAnyBuilding(cx, cz, 3.0) &&
          !chaiCoords.some((o) => Math.hypot(o.x - cx, o.z - cz) < 28)
        ) {
          chaiCoords.push({ x: cx, z: cz, rotY: Math.atan2(ct.faceX - cx, ct.faceZ - cz) });
          placed = true;
        }
      }
    }
  }

  // Curbside traffic lights placed strictly along perpendicular road shoulders facing oncoming traffic
  const trafficLightPositions: Array<{ x: number; z: number; rotY: number }> = [];
  const signalSpecs: Array<{ a: NodeKey; b: NodeKey; atStart: boolean; side: 1 | -1 }> = [
    { a: 'CB_W', b: 'MK_E', atStart: true, side: 1 },
    { a: 'CB_E', b: 'IND_N', atStart: true, side: -1 },
    { a: 'EB_E', b: 'CA_NW', atStart: true, side: 1 },
    { a: 'S2_RD', b: 'CV_E', atStart: true, side: -1 },
  ];
  for (const spec of signalSpecs) {
    const edge = ROAD_EDGES.find(
      (e) => !e.isBridge && ((e.a === spec.a && e.b === spec.b) || (e.a === spec.b && e.b === spec.a))
    );
    if (!edge) continue;
    const pStart = NODES[spec.a];
    const pEnd = NODES[spec.b];
    const dx = pEnd.x - pStart.x;
    const dz = pEnd.z - pStart.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;
    for (const sDist of [20, 26, 32]) {
      const lx = pStart.x + tx * sDist + nx * spec.side * (edge.w * 0.5 + 2.4);
      const lz = pStart.z + tz * sDist + nz * spec.side * (edge.w * 0.5 + 2.4);
      if (!nearRiver(lx, lz, 2.0) && !nearAnyRoad(lx, lz, 1.35, edge)) {
        // Faces oncoming drivers traveling from pEnd -> pStart
        trafficLightPositions.push({ x: lx, z: lz, rotY: Math.atan2(tx, tz) });
        break;
      }
    }
  }

  // Low-profile single-lane road spike strips aligned strictly perpendicular to road lanes
  const spikeSpecs: Array<{ a: NodeKey; b: NodeKey; t: number; laneSide: 1 | -1 }> = [
    { a: 'IND_E', b: 'IND_N', t: 0.52, laneSide: 1 },
    { a: 'PR_N', b: 'S1_RD', t: 0.48, laneSide: -1 },
    { a: 'S2_RD', b: 'CV_E', t: 0.55, laneSide: 1 },
    { a: 'IND_W', b: 'IND_SW', t: 0.5, laneSide: -1 },
  ];
  const spikeHazards: Array<{ x: number; z: number; rot: number; r: number }> = [];
  for (const sp of spikeSpecs) {
    const edge = ROAD_EDGES.find(
      (e) => !e.isBridge && ((e.a === sp.a && e.b === sp.b) || (e.a === sp.b && e.b === sp.a))
    );
    if (!edge) continue;
    const pA = NODES[sp.a];
    const pB = NODES[sp.b];
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const lat = sp.laneSide * (edge.w * 0.22);
    spikeHazards.push({
      x: pA.x + dx * sp.t + nx * lat,
      z: pA.z + dz * sp.t + nz * lat,
      rot: Math.atan2(dx, dz),
      r: 2.2,
    });
  }

  return {
    seed: seedStr,
    colliders,
    buildings,
    trees,
    birches,
    shrubs,
    boulders,
    iceFloes,
    hills,
    drifts,
    lamps,
    chaiCoords,
    icePatches: [
      { x: -55, z: -345, r: 15 },
      { x: 145, z: -315, r: 14 },
      { x: -350, z: -295, r: 15 },
      { x: 260, z: -130, r: 12 },
      { x: -305, z: 365, r: 13 },
    ],
    spikeHazards,
    speedBreakers: [
      { x: 285, z: 185, rot: 0.4, r: 4.8 },
      { x: 345, z: 385, rot: 1.5, r: 4.8 },
      { x: 425, z: 295, rot: 0.0, r: 4.8 },
    ],
    trafficLightPositions,
    aiCarPairs: [
      { a: NODES.H0_GATE, b: NODES.IND_E, color: '#60a5fa', offset: 0.0 },
      { a: NODES.CB_E, b: NODES.CV_W, color: '#34d399', offset: 0.25 },
      { a: NODES.R2, b: NODES.R3, color: '#a78bfa', offset: 0.45 },
      { a: NODES.RS_W, b: NODES.RS_S, color: '#f472b6', offset: 0.65 },
      { a: NODES.MK_W, b: NODES.MK_E, color: '#94a3b8', offset: 0.8 },
    ],
    pedestrianBases,
  };
}
