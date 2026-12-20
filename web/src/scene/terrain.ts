import type * as THREE from 'three';

export const WATER_LEVEL = -3.4;
export const RIVER_BED = -5.6;

export interface RiverSample {
  x: number;
  z: number;
  width: number;
}

export interface BridgeTerrainDef {
  id: string;
  x: number;
  z: number;
  rot: number;
  w: number;
  len: number;
  hA: number;
  hB: number;
  archHeight: number;
}

export const RIVER_CTRL: Array<{ x: number; z: number; width: number }> = [
  { x: -640, z: 465, width: 42 },
  { x: -440, z: 315, width: 46 }, // West Bridge
  { x: -240, z: 165, width: 66 }, // Wide H0 Riverfront Basin
  { x: -10, z: 45, width: 48 },   // Central Bridge
  { x: 122, z: -89, width: 46 },  // East Bridge
  { x: 265, z: -240, width: 52 }, // Upper Bend
  { x: 369, z: -343, width: 44 }, // NE Ring Bridge
  { x: 635, z: -560, width: 48 },
];

function sampleRiverSpline(pts: typeof RIVER_CTRL, segs = 22): RiverSample[] {
  const out: RiverSample[] = [];
  const n = pts.length;
  const get = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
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
        width: p1.width + (p2.width - p1.width) * t,
      });
    }
  }
  out.push(pts[n - 1]);
  return out;
}

export const RIVER_SAMPLES: RiverSample[] = sampleRiverSpline(RIVER_CTRL, 22);

// Registered once by worldGen.ts after BRIDGE_DEFS is computed (keeps imports strictly acyclic!)
let registeredBridges: BridgeTerrainDef[] = [];

export function setTerrainBridges(bridges: BridgeTerrainDef[]) {
  registeredBridges = bridges;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

/** Returns distance & local river half-width for carving embankments cleanly */
function sampleRiverDist(x: number, z: number): { dist: number; halfW: number } {
  let minD2 = Infinity;
  let bestHW = 24;
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    const a = RIVER_SAMPLES[i];
    const b = RIVER_SAMPLES[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const len2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / len2));
    const px = a.x + t * abx;
    const pz = a.z + t * abz;
    const dx = x - px;
    const dz = z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) {
      minD2 = d2;
      bestHW = (a.width + (b.width - a.width) * t) * 0.5;
    }
  }
  return { dist: Math.sqrt(minD2), halfW: bestHW };
}

const FLAT_APRONS: Array<{ x: number; z: number; y: number; rInner: number; rOuter: number }> = [
  { x: -178, z: 266, y: 0.6, rInner: 96, rOuter: 132 }, // Expanded H0 Riverfront Campus
  { x: -250, z: -48, y: 3.6, rInner: 30, rOuter: 74 },  // M1 Old Market Plaza
  { x: 215, z: -30, y: 4.2, rInner: 46, rOuter: 88 },   // C1 Clock Tower Roundabout
  { x: 92, z: -368, y: 14.5, rInner: 62, rOuter: 98 },  // Expanded S1 Pine Ridge Sanctuary Campus
  { x: 382, z: -105, y: 4.8, rInner: 32, rOuter: 74 },  // S2 Civic East Shelter Campus
  { x: 345, z: 295, y: 5.8, rInner: 34, rOuter: 82 },   // S3 Residential Shelter Campus
];

/**
 * Natural Alpine Valley heightfield:
 * - River carved down to -5.6 u (water at -3.4 u)
 * - H0 quay low (+0.6 u)
 * - Old Market & Civic gently terraced (+2..+5 u)
 * - Residential rolling (+3..+9 u)
 * - Pine Ridge bold northern overlook (+12..+22 u)
 * - Outer perimeter foothills sweeping upward (+18..+42 u)
 */
export function getTerrainHeight(x: number, z: number): number {
  // Base gentle rolling alpine valley
  let h = 2.6;

  // Pine Ridge elevation (bold rise across northern hillside)
  const ridgeDx = (x + 25) / 290;
  const ridgeDz = (z + 375) / 185;
  const ridge = Math.exp(-(ridgeDx * ridgeDx + ridgeDz * ridgeDz)) * 16.5;
  h += ridge;

  // Secondary NW pine shelf
  const nwDx = (x + 280) / 220;
  const nwDz = (z + 320) / 190;
  h += Math.exp(-(nwDx * nwDx + nwDz * nwDz)) * 9.5;

  // Residential gentle rolling SE hillside
  const resDx = (x - 355) / 240;
  const resDz = (z - 310) / 220;
  h += Math.exp(-(resDx * resDx + resDz * resDz)) * 4.8;

  // Industrial Hub H0 basin dips gently low near river
  const indDx = (x + 210) / 230;
  const indDz = (z - 300) / 190;
  h -= Math.exp(-(indDx * indDx + indDz * indDz)) * 2.2;

  // Subtle natural terrain undulation
  h += Math.sin(x * 0.011 + 0.5) * Math.cos(z * 0.013 - 0.3) * 1.15;
  h += Math.sin((x + z) * 0.022) * 0.42;

  // Sweeping outer foothills rim past playable ring highway
  const rad = Math.hypot(x, z);
  if (rad > 480) {
    const t = smoothstep(480, 680, rad);
    h += t * (16 + Math.sin(Math.atan2(z, x) * 5.0) * 6.5);
  }

  // Smoothly flatten key gameplay aprons (roundabout, plazas, shelters, dock yard)
  for (let i = 0; i < FLAT_APRONS.length; i++) {
    const ap = FLAT_APRONS[i];
    const d = Math.hypot(x - ap.x, z - ap.z);
    if (d < ap.rOuter) {
      const w = 1 - smoothstep(ap.rInner, ap.rOuter, d);
      h = h + (ap.y - h) * w;
    }
  }

  // Carve river gorge cleanly down to RIVER_BED (-5.6 u) with sloped embankments
  const { dist, halfW } = sampleRiverDist(x, z);
  const bankOuter = halfW + 24;
  if (dist < bankOuter) {
    const bedEdge = Math.max(4, halfW - 3);
    const carve = 1 - smoothstep(bedEdge, bankOuter, dist);
    // Keep H0 dock apron dry right along its concrete edge
    const h0Dist = Math.hypot(x + 200, z - 290);
    const h0Protect = smoothstep(32, 54, h0Dist);
    h = h + (RIVER_BED - h) * carve * h0Protect;
  }

  return h;
}

/** Smooth parabolic stone bridge deck height when (x, z) lies on one of the 4 bridges. */
export function getBridgeDeckHeight(x: number, z: number): number | null {
  for (let i = 0; i < registeredBridges.length; i++) {
    const bd = registeredBridges[i];
    const dx = x - bd.x;
    const dz = z - bd.z;
    const c = Math.cos(bd.rot);
    const s = Math.sin(bd.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const halfLen = bd.len * 0.5 + 8; // include sloped approach transition
    if (Math.abs(lx) <= bd.w * 0.5 + 1.0 && Math.abs(lz) <= halfLen) {
      const t = Math.max(0, Math.min(1, (lz + halfLen) / (halfLen * 2)));
      const linear = bd.hA + (bd.hB - bd.hA) * t;
      return linear + Math.sin(t * Math.PI) * bd.archHeight;
    }
  }
  return null;
}

/** Authoritative drivable/walkable ground height (bridge arches supersede river gorge below). */
export function getDriveHeight(x: number, z: number): number {
  const bh = getBridgeDeckHeight(x, z);
  const th = getTerrainHeight(x, z);
  return bh !== null && bh > th ? bh : th;
}

/** Zero-allocation finite-difference terrain normal written into `out`. */
export function getTerrainNormal(x: number, z: number, out: THREE.Vector3, eps = 2.0): THREE.Vector3 {
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}
