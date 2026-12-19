import * as THREE from 'three';
import type { BundleCategory } from '../types/game';

export const WORLD_HALF = 600;

export const CATEGORY_COLORS: Record<BundleCategory, string> = {
  blankets: '#f59e0b',
  jackets: '#14b8a6',
  coats: '#fb7185',
};

export interface Pt2 {
  x: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const NODES = {
  R1: { x: -330, z: -390 },
  R2: { x: 180, z: -420 },
  R3: { x: 460, z: -180 },
  R4: { x: 490, z: 180 },
  R5: { x: 280, z: 440 },
  R6: { x: -120, z: 460 },
  R7: { x: -440, z: 220 },
  R8: { x: -470, z: -120 },
  B1: { x: -280, z: 190 },
  B2: { x: -20, z: 110 },
  B3: { x: 240, z: 30 },
  H0: { x: -140, z: 320 },
  C1: { x: 180, z: -60 },
  M1: { x: -110, z: -40 },
  M2: { x: -80, z: -240 },
  S1: { x: -260, z: -320 },
  S2: { x: 330, z: -90 },
  S3: { x: 360, z: 300 },
} as const;

export type NodeKey = keyof typeof NODES;

export const ROAD_EDGES: Array<{ a: NodeKey; b: NodeKey; w: number }> = [
  { a: 'H0', b: 'R6', w: 14 },
  { a: 'H0', b: 'B1', w: 13 },
  { a: 'B1', b: 'R8', w: 13 },
  { a: 'H0', b: 'B2', w: 14 },
  { a: 'B2', b: 'M1', w: 13 },
  { a: 'M1', b: 'M2', w: 13 },
  { a: 'M2', b: 'R2', w: 13 },
  { a: 'R5', b: 'B3', w: 13 },
  { a: 'B3', b: 'C1', w: 14 },
  { a: 'C1', b: 'M2', w: 13 },
  { a: 'M1', b: 'C1', w: 13 },
  { a: 'C1', b: 'S2', w: 13 },
  { a: 'S2', b: 'R3', w: 13 },
  { a: 'S1', b: 'R1', w: 9 },
  { a: 'S1', b: 'M2', w: 9 },
  { a: 'S3', b: 'B3', w: 9 },
  { a: 'S3', b: 'R4', w: 9 },
  { a: 'S3', b: 'R5', w: 9 },
  { a: 'M1', b: 'B1', w: 7.5 },
];

export const RIVER_CTRL: Pt2[] = [
  { x: -640, z: 430 },
  { x: -340, z: 220 },
  { x: -60, z: 120 },
  { x: 190, z: 30 },
  { x: 390, z: -140 },
  { x: 640, z: -420 },
];

export const RING_PTS: Pt2[] = [
  NODES.R1,
  NODES.R2,
  NODES.R3,
  NODES.R4,
  NODES.R5,
  NODES.R6,
  NODES.R7,
  NODES.R8,
];

export const BRIDGE_DEFS = [
  { id: 'B1', x: -280, z: 190, rot: -0.32, w: 18, len: 74 },
  { id: 'B2', x: -20, z: 110, rot: -0.32, w: 18, len: 72 },
  { id: 'B3', x: 240, z: 30, rot: -0.45, w: 18, len: 72 },
];

/** Road-following Auto-Drive waypoints from town roads into each shelter drop-off */
export const SHELTER_AUTO_ROUTES: Record<string, Pt2[]> = {
  'shelter-a': [NODES.B2, NODES.M1, NODES.M2, { x: NODES.S1.x, z: NODES.S1.z + 10 }],
  'shelter-b': [NODES.B2, NODES.M1, NODES.C1, { x: NODES.S2.x, z: NODES.S2.z + 10 }],
  'shelter-c': [NODES.H0, NODES.R6, NODES.R5, { x: NODES.S3.x, z: NODES.S3.z + 10 }],
};

export function sampleCatmullRom(pts: Pt2[], closed = false, segs = 18): Pt2[] {
  const out: Pt2[] = [];
  const n = pts.length;
  const get = (i: number) =>
    closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z:
          0.5 *
          (2 * p1.z +
            (-p0.z + p2.z) * t +
            (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
            (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
      });
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export const RIVER_SAMPLES = sampleCatmullRom(RIVER_CTRL, false, 24);
export const RING_SAMPLES = sampleCatmullRom(RING_PTS, true, 18);

export function distPointToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}

export function districtNameAt(x: number, z: number): string {
  if (z < -200) return 'Pine Ridge';
  if (x < 40 && z < 140) return 'Old Market';
  if (x >= 40 && z < 90) return 'Civic Square';
  if (x >= 140 && z >= 90) return 'Residential';
  return 'Industrial Hub';
}

export function makeRibbonGeometry(pts: Pt2[], width: number, y: number, closed = false): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const count = pts.length;
  for (let i = 0; i < count; i++) {
    const prev = pts[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const next = pts[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    positions.push(pts[i].x + (nx * width) / 2, y, pts[i].z + (nz * width) / 2);
    positions.push(pts[i].x - (nx * width) / 2, y, pts[i].z - (nz * width) / 2);
    uvs.push(0, i / count, 1, i / count);
    if (i < count - 1 || closed) {
      const a = i * 2;
      const b = i * 2 + 1;
      const nextI = closed ? (i + 1) % count : i + 1;
      const c = nextI * 2;
      const d = nextI * 2 + 1;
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

export interface BuildingInstance {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  hasWindow: boolean;
  awningColor: string | null;
}

export interface WorldLayout {
  seed: string;
  colliders: AABB[];
  buildings: BuildingInstance[];
  trees: Array<{ x: number; z: number; s: number; rot: number }>;
  shrubs: Array<{ x: number; z: number; s: number }>;
  lamps: Pt2[];
  chaiCoords: Pt2[];
  icePatches: Array<{ x: number; z: number; r: number }>;
  spikeHazards: Array<{ x: number; z: number; r: number }>;
  speedBreakers: Array<{ x: number; z: number; rot: number; r: number }>;
  trafficLightPositions: Pt2[];
  aiCarPairs: Array<{ a: Pt2; b: Pt2; color: string; offset: number }>;
  pedestrianBases: Array<{ bx: number; bz: number; ph: number; rad: number; color: string }>;
}

function isClear(x: number, z: number, pad: number): boolean {
  if (Math.abs(x) > WORLD_HALF - 22 || Math.abs(z) > WORLD_HALF - 22) return false;
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    if (
      distPointToSeg(
        x,
        z,
        RIVER_SAMPLES[i].x,
        RIVER_SAMPLES[i].z,
        RIVER_SAMPLES[i + 1].x,
        RIVER_SAMPLES[i + 1].z
      ) <
      34 + pad
    ) {
      return false;
    }
  }
  for (const e of ROAD_EDGES) {
    const a = NODES[e.a];
    const b = NODES[e.b];
    if (distPointToSeg(x, z, a.x, a.z, b.x, b.z) < e.w * 0.8 + pad) return false;
  }
  for (let i = 0; i < RING_SAMPLES.length; i++) {
    const p = RING_SAMPLES[i];
    const q = RING_SAMPLES[(i + 1) % RING_SAMPLES.length];
    if (distPointToSeg(x, z, p.x, p.z, q.x, q.z) < 14 + pad) return false;
  }
  for (const k of ['H0', 'S1', 'S2', 'S3', 'C1', 'M1'] as const) {
    if (Math.hypot(x - NODES[k].x, z - NODES[k].z) < 30 + pad) return false;
  }
  return true;
}

export function generateWorldLayout(seedStr: string): WorldLayout {
  const rng = mulberry32(hashString(seedStr)());
  const rand = (min: number, max: number) => min + rng() * (max - min);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const colliders: AABB[] = [
    // H0 Warehouse
    { minX: NODES.H0.x - 30.5, maxX: NODES.H0.x - 5.5, minZ: NODES.H0.z + 3.5, maxZ: NODES.H0.z + 20.5 },
    // S1, S2, S3 Shelters
    { minX: NODES.S1.x - 6.8, maxX: NODES.S1.x + 6.8, minZ: NODES.S1.z - 5.8, maxZ: NODES.S1.z + 5.8 },
    { minX: NODES.S2.x - 6.8, maxX: NODES.S2.x + 6.8, minZ: NODES.S2.z - 5.8, maxZ: NODES.S2.z + 5.8 },
    { minX: NODES.S3.x - 6.8, maxX: NODES.S3.x + 6.8, minZ: NODES.S3.z - 5.8, maxZ: NODES.S3.z + 5.8 },
    // C1 Clock Tower
    { minX: NODES.C1.x + 14.5, maxX: NODES.C1.x + 21.5, minZ: NODES.C1.z + 14.5, maxZ: NODES.C1.z + 21.5 },
  ];

  const bldgConfigs = [
    { x1: -270, z1: -180, x2: 30, z2: 120, n: 28, minW: 9, maxW: 16, minH: 8, maxH: 18, pal: ['#4b4453', '#524b5c', '#5b4e4c'], awn: true },
    { x1: 70, z1: -195, x2: 325, z2: 95, n: 18, minW: 14, maxW: 24, minH: 12, maxH: 26, pal: ['#3b495e', '#334155', '#475569'], awn: false },
    { x1: 175, z1: 75, x2: 515, z2: 470, n: 24, minW: 11, maxW: 18, minH: 8, maxH: 16, pal: ['#475569', '#3f4e63', '#525e70'], awn: false },
    { x1: -470, z1: 210, x2: 120, z2: 490, n: 12, minW: 18, maxW: 32, minH: 9, maxH: 16, pal: ['#2f3e4f', '#364556'], awn: false },
    { x1: -530, z1: -520, x2: 120, z2: -240, n: 14, minW: 8, maxW: 13, minH: 5, maxH: 9, pal: ['#5c4738', '#4f3f36'], awn: false },
  ];

  const buildings: BuildingInstance[] = [];
  for (const cfg of bldgConfigs) {
    let count = 0;
    for (let att = 0; att < cfg.n * 5 && count < cfg.n; att++) {
      const w = rand(cfg.minW, cfg.maxW);
      const d = rand(cfg.minW, cfg.maxW);
      const h = rand(cfg.minH, cfg.maxH);
      const x = rand(cfg.x1, cfg.x2);
      const z = rand(cfg.z1, cfg.z2);
      if (!isClear(x, z, Math.max(w, d) * 0.6)) continue;
      if (buildings.some((b) => Math.abs(x - b.x) < (w + b.w) * 0.55 + 4 && Math.abs(z - b.z) < (d + b.d) * 0.55 + 4)) {
        continue;
      }

      buildings.push({
        x,
        z,
        w,
        h,
        d,
        color: pick(cfg.pal),
        hasWindow: rng() > 0.25,
        awningColor: cfg.awn && rng() > 0.35 ? pick(['#f59e0b', '#e11d48', '#14b8a6']) : null,
      });
      colliders.push({
        minX: x - w / 2 - 0.5,
        maxX: x + w / 2 + 0.5,
        minZ: z - d / 2 - 0.5,
        maxZ: z + d / 2 + 0.5,
      });
      count++;
    }
  }

  const trees: WorldLayout['trees'] = [];
  for (let i = 0; i < 340; i++) {
    const outer = i < 200;
    const x = outer ? rand(-580, 580) : rand(-530, 140);
    const z = outer ? rand(-580, 580) : rand(-530, -220);
    if (outer && Math.abs(x) < 475 && Math.abs(z) < 445) continue;
    if (!isClear(x, z, 8)) continue;
    if (buildings.some((b) => Math.abs(x - b.x) < b.w * 0.6 + 6 && Math.abs(z - b.z) < b.d * 0.6 + 6)) continue;
    trees.push({ x, z, s: rand(0.9, 1.8), rot: rng() * Math.PI * 2 });
  }

  const shrubs: WorldLayout['shrubs'] = [];
  for (let i = 0; i < 160; i++) {
    const x = rand(-520, 520);
    const z = rand(-520, 520);
    if (!isClear(x, z, 4)) continue;
    if (buildings.some((b) => Math.abs(x - b.x) < b.w * 0.6 + 3 && Math.abs(z - b.z) < b.d * 0.6 + 3)) continue;
    shrubs.push({ x, z, s: rand(0.7, 1.4) });
  }

  const lamps: Pt2[] = [];
  for (const e of ROAD_EDGES) {
    const a = NODES[e.a];
    const b = NODES[e.b];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.floor(len / 95));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      lamps.push({ x: a.x + (b.x - a.x) * t + 8, z: a.z + (b.z - a.z) * t + 8 });
    }
  }

  const pedestrianBases: WorldLayout['pedestrianBases'] = [];
  const pedColors = ['#f97316', '#38bdf8', '#a855f7', '#ec4899', '#10b981'];
  for (let i = 0; i < 14; i++) {
    pedestrianBases.push({
      bx: i < 8 ? rand(-190, -25) : rand(95, 270),
      bz: i < 8 ? rand(-110, 60) : rand(-140, 40),
      ph: rng() * Math.PI * 2,
      rad: rand(6, 16),
      color: pick(pedColors),
    });
  }

  return {
    seed: seedStr,
    colliders,
    buildings,
    trees,
    shrubs,
    lamps,
    chaiCoords: [
      { x: -135, z: -65 },
      { x: -65, z: -15 },
      { x: -175, z: 25 },
    ],
    icePatches: [
      { x: -165, z: -290, r: 16 },
      { x: -65, z: -165, r: 14 },
      { x: -20, z: 110, r: 12 },
      { x: 245, z: -115, r: 14 },
      { x: -295, z: 325, r: 14 },
    ],
    spikeHazards: [
      { x: -115, z: 240, r: 3.6 },
      { x: 75, z: -210, r: 3.6 },
      { x: 210, z: -60, r: 3.6 },
      { x: -225, z: 160, r: 3.6 },
    ],
    speedBreakers: [
      { x: 300, z: 165, rot: 0.5, r: 4.8 },
      { x: 320, z: 365, rot: 1.2, r: 4.8 },
      { x: 425, z: 240, rot: -0.6, r: 4.8 },
    ],
    trafficLightPositions: [
      { x: 180, z: -60 },
      { x: -80, z: -240 },
      { x: -20, z: 68 },
    ],
    aiCarPairs: [
      { a: NODES.H0, b: NODES.B2, color: '#60a5fa', offset: 0.0 },
      { a: NODES.C1, b: NODES.M2, color: '#34d399', offset: 0.2 },
      { a: NODES.R1, b: NODES.R2, color: '#a78bfa', offset: 0.4 },
      { a: NODES.R4, b: NODES.R5, color: '#f472b6', offset: 0.6 },
      { a: NODES.B3, b: NODES.C1, color: '#94a3b8', offset: 0.8 },
    ],
    pedestrianBases,
  };
}
