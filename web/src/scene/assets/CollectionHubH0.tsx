import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useGameStore } from '../../store/gameStore';
import type { BundleCategory } from '../../types/game';
import { CATEGORY_COLORS, getTerrainHeight, NODES } from '../worldGen';
import { DeliveryVan } from './DeliveryVan';
import { drawOfficeScreen, getHubTextures } from './hubTextures';
import { getVanTextures } from './vanTextures';

interface HubGeos {
  iron: THREE.BufferGeometry;
  snow: THREE.BufferGeometry;
  amberAccent: THREE.BufferGeometry;
  craneYellow: THREE.BufferGeometry;
  glowWindows: THREE.BufferGeometry;
  floodlightHeads: THREE.BufferGeometry;
  spareTires: THREE.BufferGeometry;
  toolRed: THREE.BufferGeometry;
  fencePosts: THREE.BufferGeometry;
  gableRoof: THREE.BufferGeometry;
  annexRoof: THREE.BufferGeometry;
  cardboardBase: THREE.BufferGeometry;
  cardboardWave: THREE.BufferGeometry;
}

let cachedGeos: HubGeos | null = null;

function prep(
  g: THREE.BufferGeometry,
  pos?: [number, number, number],
  rot?: [number, number, number]
): THREE.BufferGeometry {
  if (rot) {
    if (rot[0]) g.rotateX(rot[0]);
    if (rot[1]) g.rotateY(rot[1]);
    if (rot[2]) g.rotateZ(rot[2]);
  }
  if (pos) g.translate(pos[0], pos[1], pos[2]);
  const out = g.index ? g.toNonIndexed() : g;
  if (out !== g) g.dispose();
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  if (out.getAttribute('uv')) out.deleteAttribute('uv');
  return out;
}

function mergeBucket(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!m) throw new Error('Failed to merge H0 geometry bucket');
  return m;
}

function makeGableRoof(w: number, h: number, d: number, pos: [number, number, number]): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(w * 0.5, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.translate(pos[0], pos[1], pos[2]);
  geo.computeVertexNormals();
  return geo;
}

const FLOODLIGHT_POS: ReadonlyArray<[number, number]> = [
  [-62, 20],
  [-62, -44],
  [-26, 20],
  [27, 20],
  [36, -82],
  [108, -82],
  [108, 20],
  [54, 20],
];

const FENCE_SEGMENTS: ReadonlyArray<{ pos: [number, number, number]; size: [number, number]; rotY: number }> = [
  { pos: [-18, 1.9, -48], size: [100, 3.8], rotY: 0 }, // NW fence
  { pos: [32, 1.9, -67], size: [38, 3.8], rotY: Math.PI / 2 }, // Step N to riverfront
  { pos: [72, 1.9, -86], size: [80, 3.8], rotY: 0 }, // NE riverfront fence
  { pos: [112, 1.9, -31], size: [110, 3.8], rotY: Math.PI / 2 }, // East fence
  { pos: [-68, 1.9, -28], size: [40, 3.8], rotY: Math.PI / 2 }, // West-N fence
  { pos: [-68, 1.9, 15], size: [18, 3.8], rotY: Math.PI / 2 }, // West-S fence (service gate open)
  { pos: [-40.5, 1.9, 24], size: [55, 3.8], rotY: 0 }, // South-W fence
  { pos: [62.5, 1.9, 24], size: [99, 3.8], rotY: 0 }, // South-E fence (wide 26u main gate open!)
];

function getHubGeos(): HubGeos {
  if (cachedGeos) return cachedGeos;

  const ironParts: THREE.BufferGeometry[] = [
    // Main warehouse vents
    prep(new THREE.CylinderGeometry(0.45, 0.55, 2.2, 8), [-16, 13.8, -18]),
    prep(new THREE.CylinderGeometry(0.6, 0.65, 1.4, 8), [-9, 13.6, -18]),
    prep(new THREE.CylinderGeometry(0.45, 0.55, 2.0, 8), [-2, 13.8, -18]),
    // Annex B vents
    prep(new THREE.CylinderGeometry(0.5, 0.58, 2.0, 8), [76, 13.2, -24]),
    prep(new THREE.CylinderGeometry(0.5, 0.58, 2.0, 8), [88, 13.2, -24]),
    // Warehouse canopy bracket + dock handrails
    prep(new THREE.BoxGeometry(24.6, 0.25, 0.25), [-9, 6.2, -9.1]),
    prep(new THREE.BoxGeometry(0.14, 1.2, 6.4), [-20.8, 2.2, -7.5]),
    prep(new THREE.BoxGeometry(0.14, 1.2, 6.4), [2.8, 2.2, -7.5]),
    prep(new THREE.BoxGeometry(24.0, 0.14, 0.14), [-9, 2.75, -10.6]),
    // Maintenance Bay beams & workbench
    prep(new THREE.BoxGeometry(12.2, 0.45, 0.45), [18.5, 6.1, 3.4]),
    prep(new THREE.BoxGeometry(0.4, 6.2, 0.4), [12.6, 3.1, 3.4]),
    prep(new THREE.BoxGeometry(0.4, 6.2, 0.4), [24.2, 3.1, 3.4]),
    prep(new THREE.BoxGeometry(0.4, 6.2, 0.4), [12.6, 3.1, -7.4]),
    prep(new THREE.BoxGeometry(4.2, 1.1, 1.4), [18.2, 0.55, -6.2]),
    // Dispatch Office radio mast & stairs
    prep(new THREE.CylinderGeometry(0.14, 0.48, 8.6, 4), [8.2, 13.4, -17.5]),
    prep(new THREE.BoxGeometry(2.2, 0.12, 0.12), [8.2, 16.5, -17.5]),
    prep(new THREE.BoxGeometry(1.4, 0.1, 0.1), [8.2, 17.5, -17.5]),
    prep(new THREE.BoxGeometry(1.6, 4.6, 0.18), [11.2, 2.4, -14.2], [0.55, 0, 0]),
    // Wheel stops in BAY 1 & BAY 2
    prep(new THREE.BoxGeometry(4.2, 0.35, 0.5), [-15, 0.3, -2.6]),
    prep(new THREE.BoxGeometry(4.2, 0.35, 0.5), [-4, 0.3, -2.6]),
    // Gantry crane hook cable & dark cab glass
    prep(new THREE.CylinderGeometry(0.1, 0.1, 9.0, 6), [52, 13.5, -78]),
    prep(new THREE.BoxGeometry(1.4, 1.2, 1.2), [52, 8.8, -78]),
    // Forklift roll cage & mast
    prep(new THREE.BoxGeometry(0.18, 3.2, 0.18), [39.3, 1.8, -16.6]),
    prep(new THREE.BoxGeometry(0.18, 3.2, 0.18), [40.7, 1.8, -16.6]),
    prep(new THREE.BoxGeometry(1.6, 0.15, 1.9), [40.0, 3.1, -18.2]),
    prep(new THREE.BoxGeometry(0.18, 0.12, 1.8), [39.4, 0.42, -15.6]),
    prep(new THREE.BoxGeometry(0.18, 0.12, 1.8), [40.6, 0.42, -15.6]),
    prep(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10), [39.1, 0.42, -17.2], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10), [40.9, 0.42, -17.2], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10), [39.1, 0.32, -19.2], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10), [40.9, 0.32, -19.2], [0, 0, Math.PI / 2]),
  ];

  // Floodlight poles + twin heads
  const floodHeadParts: THREE.BufferGeometry[] = [
    prep(new THREE.CylinderGeometry(0.3, 0.7, 0.4, 8), [18.5, 5.2, -1.8]), // Maintenance Bay work lamp
  ];
  for (const [lx, lz] of FLOODLIGHT_POS) {
    ironParts.push(prep(new THREE.CylinderGeometry(0.24, 0.36, 16.5, 6), [lx, 8.25, lz]));
    ironParts.push(prep(new THREE.BoxGeometry(3.0, 0.3, 0.38), [lx, 16.5, lz]));
    floodHeadParts.push(prep(new THREE.BoxGeometry(1.05, 0.58, 0.78), [lx - 0.95, 16.3, lz]));
    floodHeadParts.push(prep(new THREE.BoxGeometry(1.05, 0.58, 0.78), [lx + 0.95, 16.3, lz]));
  }

  // Yellow industrial steel: Riverfront Gantry Crane + Forklift body!
  const craneParts: THREE.BufferGeometry[] = [
    // 4 Gantry legs at [52, 0, -76]
    prep(new THREE.BoxGeometry(1.1, 18.5, 1.1), [44, 9.25, -72]),
    prep(new THREE.BoxGeometry(1.1, 18.5, 1.1), [60, 9.25, -72]),
    prep(new THREE.BoxGeometry(1.1, 18.5, 1.1), [44, 9.25, -80]),
    prep(new THREE.BoxGeometry(1.1, 18.5, 1.1), [60, 9.25, -80]),
    // Horizontal cross-ties + upper bridge girder extending NW toward piers
    prep(new THREE.BoxGeometry(24, 1.8, 3.6), [52, 18.6, -76]),
    prep(new THREE.BoxGeometry(1.2, 1.0, 8.5), [44, 11.0, -76]),
    prep(new THREE.BoxGeometry(1.2, 1.0, 8.5), [60, 11.0, -76]),
    prep(new THREE.BoxGeometry(3.2, 2.2, 2.4), [52, 16.4, -76]), // operator cab
    // Forklift body
    prep(new THREE.BoxGeometry(1.6, 1.2, 2.6), [40.0, 1.0, -18.2]),
  ];

  // Safety amber accents (dock bollards + office stair rails + awning trim)
  const amberParts: THREE.BufferGeometry[] = [
    prep(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8), [-20.4, 2.35, -4.5]),
    prep(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8), [-11.8, 2.35, -4.5]),
    prep(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8), [-6.2, 2.35, -4.5]),
    prep(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8), [2.4, 2.35, -4.5]),
    prep(new THREE.BoxGeometry(24.6, 0.24, 0.3), [-9, 6.05, -7.2]),
    prep(new THREE.BoxGeometry(0.12, 1.2, 5.2), [11.9, 3.0, -14.2], [0.55, 0, 0]),
    // South gate guide bollards
    prep(new THREE.CylinderGeometry(0.28, 0.32, 1.8, 8), [-13.5, 0.9, 24]),
    prep(new THREE.CylinderGeometry(0.28, 0.32, 1.8, 8), [13.5, 0.9, 24]),
  ];

  // Snow caps on roofs & shipping containers
  const snowParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(24.8, 0.32, 4.4), [-9, 6.45, -9.2], [0.18, 0, 0]),
    prep(new THREE.BoxGeometry(8.1, 0.42, 9.6), [6.5, 9.45, -16]),
    prep(new THREE.BoxGeometry(12.8, 0.36, 11.8), [18.5, 6.62, -2]),
    prep(new THREE.BoxGeometry(3.2, 0.28, 10.8), [-25.5, 6.3, -19]),
    prep(new THREE.BoxGeometry(3.2, 0.28, 10.8), [-48, 6.3, -18]),
    prep(new THREE.BoxGeometry(10.8, 0.28, 3.2), [58, 6.3, -68]),
    prep(new THREE.BoxGeometry(10.8, 0.28, 3.2), [86, 6.3, -66]),
    prep(new THREE.BoxGeometry(24.4, 0.2, 3.8), [52, 19.6, -76]), // crane snow dusting
  ];

  // Warm glowing interior office & warehouse clerestory windows
  const winParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(22.4, 0.9, 0.14), [-9, 9.3, -10.95]),
    prep(new THREE.BoxGeometry(0.14, 0.9, 12.2), [-21.05, 9.3, -18]),
    prep(new THREE.BoxGeometry(24.0, 0.9, 0.14), [82, 8.8, -16.95]), // Annex B clerestory
    prep(new THREE.BoxGeometry(5.6, 2.0, 0.18), [6.5, 7.2, -11.45]),
    prep(new THREE.BoxGeometry(0.18, 2.0, 6.4), [10.28, 7.2, -16]),
    prep(new THREE.BoxGeometry(4.2, 1.5, 0.18), [6.5, 3.2, -11.45]),
  ];

  // Spare tires inside Maintenance Bay
  const tireParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    tireParts.push(prep(new THREE.TorusGeometry(0.55, 0.22, 8, 14), [22.2, 0.24 + i * 0.44, -4.5], [Math.PI / 2, 0, 0]));
  }
  for (let i = 0; i < 3; i++) {
    tireParts.push(prep(new THREE.TorusGeometry(0.55, 0.22, 8, 14), [13.8, 0.24 + i * 0.44, -5.2], [Math.PI / 2, 0, 0]));
  }
  tireParts.push(prep(new THREE.TorusGeometry(0.52, 0.2, 8, 14), [12.3, 0.68, 2.8], [0, Math.PI / 2, 0]));

  // Red tool chest + jack inside Maintenance Bay
  const toolRed = mergeBucket([
    prep(new THREE.BoxGeometry(1.9, 1.6, 1.1), [15.0, 0.8, -6.3]),
    prep(new THREE.BoxGeometry(1.4, 0.5, 0.6), [21.0, 0.25, 0.6]),
  ]);

  // Expanded Fence Posts & Top Rails
  const postParts: THREE.BufferGeometry[] = [];
  for (let x = -68; x <= 32; x += 10) postParts.push(prep(new THREE.CylinderGeometry(0.12, 0.12, 4.1, 6), [x, 2.05, -48]));
  for (let z = -86; z <= -48; z += 9.5) postParts.push(prep(new THREE.CylinderGeometry(0.12, 0.12, 4.1, 6), [32, 2.05, z]));
  for (let x = 32; x <= 112; x += 10) postParts.push(prep(new THREE.CylinderGeometry(0.12, 0.12, 4.1, 6), [x, 2.05, -86]));
  for (let z = -86; z <= 24; z += 11) postParts.push(prep(new THREE.CylinderGeometry(0.12, 0.12, 4.1, 6), [112, 2.05, z]));
  for (const z of [-48, -36, -24, -12, 6, 15, 24]) postParts.push(prep(new THREE.CylinderGeometry(0.12, 0.12, 4.1, 6), [-68, 2.05, z]));
  for (const x of [-56, -44, -30, -13, 13, 28, 44, 62, 80, 96]) postParts.push(prep(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 6), [x, 2.1, 24]));
  // Top rails
  postParts.push(prep(new THREE.BoxGeometry(100, 0.14, 0.14), [-18, 3.85, -48]));
  postParts.push(prep(new THREE.BoxGeometry(0.14, 0.14, 38), [32, 3.85, -67]));
  postParts.push(prep(new THREE.BoxGeometry(80, 0.14, 0.14), [72, 3.85, -86]));
  postParts.push(prep(new THREE.BoxGeometry(0.14, 0.14, 110), [112, 3.85, -31]));
  postParts.push(prep(new THREE.BoxGeometry(0.14, 0.14, 40), [-68, 3.85, -28]));
  postParts.push(prep(new THREE.BoxGeometry(0.14, 0.14, 18), [-68, 3.85, 15]));
  postParts.push(prep(new THREE.BoxGeometry(55, 0.14, 0.14), [-40.5, 3.85, 24]));
  postParts.push(prep(new THREE.BoxGeometry(99, 0.14, 0.14), [62.5, 3.85, 24]));

  // Raw cardboard donation intake stacks (normal + Cold Wave expansion + forklift load!)
  const cbBase: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(2.2, 1.8, 2.0), [-24.0, 1.1, -13.0]),
    prep(new THREE.BoxGeometry(1.9, 1.6, 1.9), [-24.2, 1.0, -10.4]),
    prep(new THREE.BoxGeometry(2.0, 1.5, 1.8), [-24.1, 2.75, -12.6]),
    prep(new THREE.BoxGeometry(2.2, 1.7, 2.1), [-24.2, 1.05, -4.5]),
    prep(new THREE.BoxGeometry(1.8, 1.5, 1.8), [-24.0, 1.0, -1.8]),
    // West intake lot extra boxes
    prep(new THREE.BoxGeometry(2.4, 2.0, 2.2), [-42.0, 1.1, 6.0]),
    prep(new THREE.BoxGeometry(2.2, 1.8, 2.0), [-44.5, 1.0, 6.2]),
    prep(new THREE.BoxGeometry(2.0, 1.6, 2.0), [-43.0, 2.8, 6.1]),
    // Forklift pallet box
    prep(new THREE.BoxGeometry(1.5, 1.3, 1.4), [40.0, 1.15, -15.4]),
  ];
  const cbWave: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(2.0, 1.6, 1.9), [-24.0, 2.6, -4.3]),
    prep(new THREE.BoxGeometry(1.8, 1.5, 1.8), [-24.1, 4.15, -4.4]),
    prep(new THREE.BoxGeometry(2.1, 1.7, 1.9), [-24.1, 4.35, -12.4]),
    prep(new THREE.BoxGeometry(2.0, 1.5, 2.0), [-26.4, 0.95, -8.0]),
    prep(new THREE.BoxGeometry(1.9, 1.5, 1.8), [-26.3, 2.45, -8.1]),
    prep(new THREE.BoxGeometry(2.4, 2.0, 2.2), [-38.0, 1.1, 8.5]),
    prep(new THREE.BoxGeometry(2.2, 1.8, 2.0), [-38.0, 3.0, 8.4]),
  ];

  cachedGeos = {
    iron: mergeBucket(ironParts),
    snow: mergeBucket(snowParts),
    amberAccent: mergeBucket(amberParts),
    craneYellow: mergeBucket(craneParts),
    glowWindows: mergeBucket(winParts),
    floodlightHeads: mergeBucket(floodHeadParts),
    spareTires: mergeBucket(tireParts),
    toolRed,
    fencePosts: mergeBucket(postParts),
    gableRoof: makeGableRoof(15.2, 3.0, 25.4, [-9, 10.4, -18]),
    annexRoof: makeGableRoof(15.2, 2.8, 27.4, [82, 9.9, -24]),
    cardboardBase: mergeBucket(cbBase),
    cardboardWave: mergeBucket(cbWave),
  };
  return cachedGeos;
}

const PAD_X: Record<BundleCategory, number> = {
  blankets: -16.0,
  jackets: -9.0,
  coats: -2.0,
};

type WorkerRole = 'dockPlacer' | 'annexCarrier' | 'inspector';

interface WorkerConfig {
  role: WorkerRole;
  vest: string;
  baseY: number;
  waypoints: ReadonlyArray<[number, number]>;
}

const CATS: ReadonlyArray<BundleCategory> = ['blankets', 'jackets', 'coats'];
const DOCK_DOORS: ReadonlyArray<[number, number]> = [[-14.8, -9.8], [-3.2, -9.8]];
const DOCK_PADS: ReadonlyArray<[number, number]> = [[-16.0, -6.4], [-9.0, -6.4], [-2.0, -6.4]];
const ANNEX_DOORS: ReadonlyArray<[number, number]> = [[75.5, -14.5], [88.5, -14.5]];
const MAIN_DROPOFFS: ReadonlyArray<[number, number]> = [[4.6, -5.8], [-22.6, -5.8], [-23.5, -11.5]];

const YARD_WORKERS: ReadonlyArray<WorkerConfig> = [
  // 2 Dock Supply Placers (pick up at bay doors -> place on 3 staging pads!)
  { role: 'dockPlacer', vest: '#f97316', baseY: 1.6, waypoints: DOCK_PADS },
  { role: 'dockPlacer', vest: '#eab308', baseY: 1.6, waypoints: DOCK_PADS },
  // 2 Overflow (ANNEX B) Carriers (carry supply from Annex B -> Main Warehouse!)
  { role: 'annexCarrier', vest: '#f97316', baseY: 0.14, waypoints: MAIN_DROPOFFS },
  { role: 'annexCarrier', vest: '#38bdf8', baseY: 0.14, waypoints: MAIN_DROPOFFS },
  // 4 Randomized Yard Inspectors (Maintenance Bay, Intake, Gantry/Containers, River Piers)
  { role: 'inspector', vest: '#eab308', baseY: 0.14, waypoints: [[14, -4], [21, -4], [21, 2], [14, 4], [18, 8]] },
  { role: 'inspector', vest: '#f97316', baseY: 0.14, waypoints: [[-26, -12], [-28, -2], [-38, 4], [-42, -10], [-36, -24]] },
  { role: 'inspector', vest: '#38bdf8', baseY: 0.14, waypoints: [[42, -62], [58, -60], [74, -60], [88, -58], [62, -48]] },
  { role: 'inspector', vest: '#f97316', baseY: 0.14, waypoints: [[38, -78], [52, -78], [68, -76], [48, -70]] },
];

interface WorkerRuntime {
  x: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  phase: 'walk' | 'pause';
  timer: number;
  speed: number;
  hasCargo: boolean;
  carryingOut: boolean;
  catIdx: number;
  idleYawBase: number;
}

function pickRandom<T>(arr: ReadonlyArray<T>): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shortestAngleLerp(c: number, t: number, a: number): number {
  let d = (t - c) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return c + d * a;
}

export function CollectionHubH0() {
  const tex = useMemo(() => getHubTextures(), []);
  const vanTex = useMemo(() => getVanTextures(), []);
  const geos = useMemo(() => getHubGeos(), []);
  const dockBundleGeo = useMemo(() => new RoundedBoxGeometry(1.56, 1.06, 1.52, 2, 0.12), []);
  const carryBundleGeo = useMemo(() => new RoundedBoxGeometry(0.84, 0.62, 0.78, 2, 0.08), []);

  const bundles = useGameStore((s) => s.bundles);
  const shelters = useGameStore((s) => s.shelters);
  const coldWaveActive = useGameStore((s) => s.meta?.coldWaveActive ?? false);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);

  const beaconRef = useRef<THREE.Mesh>(null);
  const beaconGlowRef = useRef<THREE.Sprite>(null);
  const workerRefs = useRef<Array<THREE.Group | null>>([]);
  const workerBoxRefs = useRef<Array<THREE.Mesh | null>>([]);
  const h0Y = getTerrainHeight(NODES.H0.x, NODES.H0.z);

  const workerStatesRef = useRef<WorkerRuntime[]>(
    YARD_WORKERS.map((w, i) => {
      const start =
        w.role === 'dockPlacer'
          ? DOCK_DOORS[i % DOCK_DOORS.length]
          : w.role === 'annexCarrier'
            ? ANNEX_DOORS[i % ANNEX_DOORS.length]
            : w.waypoints[0];
      const tgt = pickRandom(w.waypoints);
      return {
        x: start[0],
        z: start[1],
        tx: tgt[0],
        tz: tgt[1],
        yaw: 0,
        phase: 'pause',
        timer: Math.random() * 2.5,
        speed: w.role === 'inspector' ? 2.2 + Math.random() * 1.6 : 2.8 + Math.random() * 1.5,
        hasCargo: w.role !== 'inspector',
        carryingOut: true,
        catIdx: i % 3,
        idleYawBase: 0,
      };
    })
  );

  const readyByCat = useMemo(() => {
    const out: Record<BundleCategory, typeof bundles> = { blankets: [], jackets: [], coats: [] };
    for (const b of bundles) {
      if (b.status === 'ready') out[b.category].push(b);
    }
    return out;
  }, [bundles]);

  useEffect(() => {
    const readyCount = readyByCat.blankets.length + readyByCat.jackets.length + readyByCat.coats.length;
    let urgentLabel = 'S1';
    let urgentWarmth = 100;
    for (const s of shelters) {
      if (s.status !== 'full' && s.warmth < urgentWarmth) {
        urgentWarmth = s.warmth;
        urgentLabel = s.id === 'shelter-a' ? 'S1' : s.id === 'shelter-b' ? 'S2' : 'S3';
      }
    }
    drawOfficeScreen(tex, readyCount, urgentLabel, urgentWarmth, coldWaveActive);
  }, [tex, readyByCat, shelters, coldWaveActive]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (beaconRef.current) beaconRef.current.rotation.y = t * 2.2;
    if (beaconGlowRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      const s = 2.4 + pulse * 1.4;
      beaconGlowRef.current.scale.set(s, s, 1);
    }

    // 8 Stateful Randomized Supply-Flow Workers (zero allocations!)
    for (let i = 0; i < YARD_WORKERS.length; i++) {
      const grp = workerRefs.current[i];
      const box = workerBoxRefs.current[i];
      const cfg = YARD_WORKERS[i];
      const st = workerStatesRef.current[i];
      if (!grp) continue;

      if (st.phase === 'pause') {
        st.timer -= dt;
        // Subtle crouch when placing/picking a supply bundle, otherwise gentle look-around
        const placing = cfg.role !== 'inspector' && !st.carryingOut;
        grp.position.set(st.x, cfg.baseY - (placing ? 0.16 : 0), st.z);
        grp.rotation.y = st.idleYawBase + Math.sin(t * 1.3 + i * 2.1) * 0.25;

        if (st.timer <= 0) {
          st.phase = 'walk';
          st.speed = cfg.role === 'inspector' ? 2.1 + Math.random() * 1.6 : 2.7 + Math.random() * 1.4;
          if (cfg.role === 'dockPlacer') {
            if (st.carryingOut) {
              const padIdx = Math.floor(Math.random() * DOCK_PADS.length);
              st.tx = DOCK_PADS[padIdx][0] + (Math.random() - 0.5) * 1.2;
              st.tz = DOCK_PADS[padIdx][1] + (Math.random() - 0.5) * 0.8;
              st.hasCargo = true;
              st.catIdx = padIdx;
            } else {
              const door = pickRandom(DOCK_DOORS);
              st.tx = door[0] + (Math.random() - 0.5) * 1.0;
              st.tz = door[1];
              st.hasCargo = false;
            }
          } else if (cfg.role === 'annexCarrier') {
            if (st.carryingOut) {
              const drop = pickRandom(MAIN_DROPOFFS);
              st.tx = drop[0];
              st.tz = drop[1];
              st.hasCargo = true;
              st.catIdx = Math.floor(Math.random() * 3);
            } else {
              const door = pickRandom(ANNEX_DOORS);
              st.tx = door[0] + (Math.random() - 0.5) * 1.2;
              st.tz = door[1];
              st.hasCargo = false;
            }
          } else {
            const pt = pickRandom(cfg.waypoints);
            st.tx = pt[0] + (Math.random() - 0.5) * 2.4;
            st.tz = pt[1] + (Math.random() - 0.5) * 2.4;
            st.hasCargo = false;
          }
        }
      } else {
        const dx = st.tx - st.x;
        const dz = st.tz - st.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.65) {
          st.phase = 'pause';
          st.idleYawBase = st.yaw;
          if (cfg.role === 'dockPlacer') {
            st.timer = st.carryingOut ? 2.0 + Math.random() * 2.0 : 1.4 + Math.random() * 1.8;
            if (st.carryingOut) st.hasCargo = false; // placed onto dock pad!
            st.carryingOut = !st.carryingOut;
          } else if (cfg.role === 'annexCarrier') {
            st.timer = st.carryingOut ? 2.4 + Math.random() * 2.2 : 1.8 + Math.random() * 2.0;
            if (st.carryingOut) st.hasCargo = false; // dropped at main warehouse!
            st.carryingOut = !st.carryingOut;
          } else {
            st.timer = 2.6 + Math.random() * 4.0;
          }
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          st.yaw = shortestAngleLerp(st.yaw, desiredYaw, Math.min(1, dt * 8));
          st.x += (dx / dist) * st.speed * dt;
          st.z += (dz / dist) * st.speed * dt;
          const bob = Math.abs(Math.sin(t * (st.speed * 2.4) + i)) * 0.13;
          grp.position.set(st.x, cfg.baseY + bob, st.z);
          grp.rotation.y = st.yaw;
        }
      }

      if (box) {
        box.visible = st.hasCargo;
        const mat = box.material as THREE.MeshStandardMaterial;
        const wantMap = vanTex.bundles[CATS[st.catIdx]];
        if (mat.map !== wantMap) {
          mat.map = wantMap;
          mat.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group position={[NODES.H0.x, h0Y, NODES.H0.z]}>
      {/* Full Expanded Riverfront Campus Ground Slabs (West Core + East Annex + Flush South Gate Driveway!) */}
      <mesh position={[-18, 0.08, -12]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[100, 72]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.92} color="#6c7885" />
      </mesh>
      <mesh position={[72, 0.08, -31]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 110]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.92} color="#636f7d" />
      </mesh>
      {/* Flush Paved Driveway bridging South Main Gate straight onto H0_GATE (-200, 342)! */}
      <mesh position={[0, 0.11, 38]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 30]} />
        <meshStandardMaterial color="#202836" roughness={0.86} />
      </mesh>
      {/* Direct Boulevard connecting Main Warehouse -> Annex B (for Overflow Supply Carriers!) */}
      <mesh position={[38, 0.11, -13]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[76, 6]} />
        <meshStandardMaterial color="#2a3444" roughness={0.88} />
      </mesh>

      {/* Marked Concrete Vehicle Apron (BAY 1 & BAY 2) */}
      <mesh position={[0, 0.15, 9.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[56, 26]} />
        <meshStandardMaterial map={tex.apronMarkings} roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Main Sorting Warehouse */}
      <mesh position={[-9, 5.25, -18]} castShadow receiveShadow>
        <boxGeometry args={[24, 10.5, 14]} />
        <meshStandardMaterial map={tex.corrugatedSteel} roughness={0.68} metalness={0.48} />
      </mesh>
      <mesh position={[-9, -1.6, -18]}>
        <boxGeometry args={[24.4, 3.4, 14.4]} />
        <meshLambertMaterial color="#3c4858" />
      </mesh>
      <mesh geometry={geos.gableRoof} castShadow receiveShadow>
        <meshStandardMaterial map={tex.roofTin} roughness={0.72} metalness={0.35} />
      </mesh>
      <mesh position={[-9, 6.2, -9.2]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[24.6, 0.3, 4.2]} />
        <meshStandardMaterial color="#3f474e" roughness={0.72} />
      </mesh>
      {[-14.8, -3.2].map((bx) => (
        <mesh key={bx} position={[bx, 3.6, -10.94]}>
          <planeGeometry args={[6.4, 4.8]} />
          <meshStandardMaterial map={tex.bayDoor} emissive="#f5a623" emissiveMap={tex.bayDoor} emissiveIntensity={0.55} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[-14.8, 8.2, -10.92]}>
        <planeGeometry args={[9.4, 1.7]} />
        <meshStandardMaterial map={tex.signH0} roughness={0.55} />
      </mesh>
      <mesh position={[-3.2, 8.2, -10.92]}>
        <planeGeometry args={[9.4, 1.7]} />
        <meshStandardMaterial map={tex.signDispatch} roughness={0.55} />
      </mesh>

      {/* Overflow Storage Annex (East Yard) */}
      <mesh position={[82, 5.0, -24]} castShadow receiveShadow>
        <boxGeometry args={[26, 10.0, 14]} />
        <meshStandardMaterial map={tex.corrugatedSteel} color="#768494" roughness={0.7} metalness={0.42} />
      </mesh>
      <mesh geometry={geos.annexRoof} castShadow receiveShadow>
        <meshStandardMaterial map={tex.roofTin} roughness={0.72} metalness={0.35} />
      </mesh>
      {[75.5, 88.5].map((ax) => (
        <mesh key={ax} position={[ax, 3.4, -16.92]}>
          <planeGeometry args={[6.2, 4.6]} />
          <meshStandardMaterial map={tex.bayDoor} emissive="#f5a623" emissiveMap={tex.bayDoor} emissiveIntensity={0.45} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[82, 7.6, -16.9]}>
        <planeGeometry args={[14.5, 1.8]} />
        <meshStandardMaterial map={tex.signAnnex} roughness={0.5} />
      </mesh>

      {/* Raised Concrete Loading Dock Platform + Hazard Curb + 3 Staging Zones */}
      <mesh position={[-9, 0.8, -7.5]} castShadow receiveShadow>
        <boxGeometry args={[24, 1.6, 6.5]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.88} />
      </mesh>
      <mesh position={[-9, 1.38, -4.22]}>
        <planeGeometry args={[24, 0.48]} />
        <meshStandardMaterial map={tex.hazardCurb} roughness={0.7} />
      </mesh>
      <mesh position={[-21.8, 0.5, -6.5]} receiveShadow>
        <boxGeometry args={[1.6, 1.0, 3.2]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.9} />
      </mesh>
      <mesh position={[3.8, 0.5, -6.5]} receiveShadow>
        <boxGeometry args={[1.6, 1.0, 3.2]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.9} />
      </mesh>

      {(['blankets', 'jackets', 'coats'] as BundleCategory[]).map((cat) => {
        const px = PAD_X[cat];
        const items = readyByCat[cat].slice(0, 4);
        return (
          <group key={cat} position={[px, 1.61, -7.2]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[5.4, 4.6]} />
              <meshBasicMaterial color={CATEGORY_COLORS[cat]} transparent opacity={0.32} />
            </mesh>
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[4.4, 0.28, 3.6]} />
              <meshStandardMaterial map={tex.palletWood} roughness={0.85} />
            </mesh>
            {items.map((b, i) => {
              const isHi = b.id === highlightedBundleId;
              return (
                <mesh
                  key={b.id}
                  geometry={dockBundleGeo}
                  position={[-1.0 + (i % 2) * 2.0, 0.92 + Math.floor(i / 2) * 1.12, 0]}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial
                    map={vanTex.bundles[cat]}
                    emissive={isHi ? '#ffffff' : CATEGORY_COLORS[cat]}
                    emissiveIntensity={isHi ? 0.65 : 0.08}
                    roughness={0.78}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {/* Dispatch & Control Office Tower */}
      <mesh position={[6.5, 4.6, -16]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 9.2, 9.0]} />
        <meshStandardMaterial map={tex.corrugatedSteel} color="#7c8b99" roughness={0.68} metalness={0.4} />
      </mesh>
      <mesh position={[6.5, 4.9, -11.42]}>
        <planeGeometry args={[5.6, 2.5]} />
        <meshBasicMaterial map={tex.officeScreen} />
      </mesh>
      <mesh ref={beaconRef} position={[8.2, 17.9, -17.5]}>
        <octahedronGeometry args={[0.75, 0]} />
        <meshBasicMaterial color={coldWaveActive ? '#f43f5e' : '#f59e0b'} />
      </mesh>
      <sprite ref={beaconGlowRef} position={[8.2, 17.9, -17.5]} scale={[3, 3, 1]}>
        <spriteMaterial map={tex.sodiumGlow} transparent opacity={0.85} depthWrite={false} />
      </sprite>

      {/* Open-Front Maintenance Bay — Spares (1.5s fast repair!) */}
      <mesh position={[18.5, 0.16, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.4, 11.4]} />
        <meshStandardMaterial map={tex.concrete} roughness={0.9} />
      </mesh>
      <mesh position={[18.2, 0.2, -1.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.4, 3.85, 24]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[24.2, 3.1, -2]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 6.2, 11.2]} />
        <meshStandardMaterial map={tex.corrugatedSteel} roughness={0.7} metalness={0.45} />
      </mesh>
      <mesh position={[18.5, 3.1, -7.6]} castShadow receiveShadow>
        <boxGeometry args={[12.2, 6.2, 0.6]} />
        <meshStandardMaterial map={tex.corrugatedSteel} roughness={0.7} metalness={0.45} />
      </mesh>
      <mesh position={[18.5, 6.32, -2]} castShadow receiveShadow>
        <boxGeometry args={[12.6, 0.42, 11.6]} />
        <meshStandardMaterial map={tex.roofTin} roughness={0.72} />
      </mesh>
      <mesh position={[18.5, 5.4, 3.65]}>
        <planeGeometry args={[10.8, 1.6]} />
        <meshStandardMaterial map={tex.signMaint} roughness={0.5} />
      </mesh>
      <mesh position={[18.5, 0.21, -1.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 11]} />
        <meshBasicMaterial map={tex.sodiumGlow} transparent opacity={0.45} depthWrite={false} />
      </mesh>

      {/* Stacked Shipping Containers (NW Intake, West Lot & East Riverfront Terminal) */}
      <mesh position={[-25.5, 1.5, -19]} castShadow receiveShadow><boxGeometry args={[3.0, 3.0, 10.6]} /><meshStandardMaterial map={tex.containerRed} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[-25.5, 4.5, -19]} castShadow receiveShadow><boxGeometry args={[3.0, 3.0, 10.6]} /><meshStandardMaterial map={tex.containerBlue} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[-48, 1.5, -18]} castShadow receiveShadow><boxGeometry args={[3.0, 3.0, 10.6]} /><meshStandardMaterial map={tex.containerGreen} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[-48, 4.5, -18]} castShadow receiveShadow><boxGeometry args={[3.0, 3.0, 10.6]} /><meshStandardMaterial map={tex.containerRed} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[58, 1.5, -68]} castShadow receiveShadow><boxGeometry args={[10.6, 3.0, 3.0]} /><meshStandardMaterial map={tex.containerRed} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[58, 4.5, -68]} castShadow receiveShadow><boxGeometry args={[10.6, 3.0, 3.0]} /><meshStandardMaterial map={tex.containerBlue} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[86, 1.5, -66]} castShadow receiveShadow><boxGeometry args={[10.6, 3.0, 3.0]} /><meshStandardMaterial map={tex.containerGreen} roughness={0.72} metalness={0.35} /></mesh>
      <mesh position={[86, 4.5, -66]} castShadow receiveShadow><boxGeometry args={[10.6, 3.0, 3.0]} /><meshStandardMaterial map={tex.containerRed} roughness={0.72} metalness={0.35} /></mesh>

      {/* Raw Cardboard Intake Stacks (expands during Cold Wave!) */}
      <mesh geometry={geos.cardboardBase} castShadow receiveShadow>
        <meshStandardMaterial map={tex.cardboard} roughness={0.85} />
      </mesh>
      {coldWaveActive && (
        <mesh geometry={geos.cardboardWave} castShadow receiveShadow>
          <meshStandardMaterial map={tex.cardboard} roughness={0.85} />
        </mesh>
      )}

      {/* Merged Static Detail Buckets */}
      <mesh geometry={geos.iron} castShadow><meshStandardMaterial color="#24292e" roughness={0.58} metalness={0.78} /></mesh>
      <mesh geometry={geos.craneYellow} castShadow><meshStandardMaterial color="#eab308" roughness={0.52} metalness={0.35} /></mesh>
      <mesh geometry={geos.amberAccent}><meshStandardMaterial color="#d98c24" roughness={0.5} metalness={0.35} /></mesh>
      <mesh geometry={geos.snow}><meshStandardMaterial color="#c8d6e5" roughness={0.94} /></mesh>
      <mesh geometry={geos.glowWindows}><meshBasicMaterial color="#ffe19e" /></mesh>
      <mesh geometry={geos.floodlightHeads}><meshBasicMaterial color="#ffb84d" /></mesh>
      <mesh geometry={geos.spareTires} castShadow><meshStandardMaterial color="#171a1f" roughness={0.9} /></mesh>
      <mesh geometry={geos.toolRed} castShadow><meshStandardMaterial color="#b91c1c" roughness={0.5} metalness={0.4} /></mesh>
      <mesh geometry={geos.fencePosts}><meshStandardMaterial color="#7a858d" roughness={0.4} metalness={0.8} /></mesh>

      {/* Parked Fleet Support Van beside Annex B (shared cached geometries!) */}
      <group position={[68, 0.25, 4]} rotation={[0, Math.PI * 0.5, 0]}>
        <DeliveryVan variant="remote" scale={1.0} />
      </group>

      {/* 8 Stateful Hi-Vis Dock Workers (Dock Placers, Annex B Carriers & Yard Inspectors!) */}
      {YARD_WORKERS.map((w, i) => {
        const init = workerStatesRef.current[i];
        return (
          <group key={`worker-${i}`} ref={(el) => { workerRefs.current[i] = el; }} position={[init.x, w.baseY, init.z]}>
            <mesh position={[0, 1.1, 0]} castShadow>
              <boxGeometry args={[0.85, 1.1, 0.6]} />
              <meshLambertMaterial color={w.vest} />
            </mesh>
            <mesh position={[0, 1.95, 0]}>
              <boxGeometry args={[0.56, 0.56, 0.56]} />
              <meshLambertMaterial color="#fde68a" />
            </mesh>
            <mesh position={[0, 2.28, 0]}>
              <boxGeometry args={[0.64, 0.2, 0.64]} />
              <meshLambertMaterial color="#facc15" />
            </mesh>
            {w.role !== 'inspector' && (
              <mesh
                ref={(el) => { workerBoxRefs.current[i] = el; }}
                geometry={carryBundleGeo}
                position={[0, 1.15, -0.72]}
                visible={init.hasCargo}
              >
                <meshStandardMaterial map={vanTex.bundles[CATS[init.catIdx]]} roughness={0.78} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Expanded Perimeter Chain-Link Fence Alpha Panels */}
      {FENCE_SEGMENTS.map((f, i) => (
        <mesh key={i} position={f.pos} rotation={[0, f.rotY, 0]}>
          <planeGeometry args={f.size} />
          <meshStandardMaterial map={tex.chainLink} transparent alphaTest={0.35} side={THREE.DoubleSide} roughness={0.45} metalness={0.7} />
        </mesh>
      ))}

      {/* 8 Twin-Head Sodium Floodlight Ground Glow Decals + Soft Volumetric Cones (Zero Real PointLights!) */}
      {FLOODLIGHT_POS.map(([lx, lz], i) => (
        <group key={i} position={[lx, 0, lz]}>
          <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[28, 28]} />
            <meshBasicMaterial map={tex.sodiumGlow} transparent opacity={0.4} depthWrite={false} />
          </mesh>
          <mesh position={[0, 8.6, 0]}>
            <coneGeometry args={[8.0, 15.6, 12, 1, true]} />
            <meshBasicMaterial color="#ffb84d" transparent opacity={0.05} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
