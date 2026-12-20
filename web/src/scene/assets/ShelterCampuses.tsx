import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../../store/gameStore';
import type { BundleCategory, Shelter } from '../../types/game';
import { CATEGORY_COLORS, getTerrainHeight, SHELTER_PLAZAS } from '../worldGen';
import { getHubTextures } from './hubTextures';
import { ShelterS1WingDiorama } from './ShelterS1Expansion';
import { getShelterTextures } from './shelterTextures';
import { getVanTextures } from './vanTextures';

const PREVIEW_SHELTERS: Shelter[] = SHELTER_PLAZAS.map((sp) => ({
  id: sp.id,
  name: sp.id === 'S1' ? 'S1 · Pine Ridge Shelter' : sp.id === 'S2' ? 'S2 · Civic East Shelter' : 'S3 · Society Courtyard',
  x: sp.x,
  z: sp.z,
  needed: { blankets: 3, jackets: 2, coats: 2 },
  filled: { blankets: 0, jackets: 0, coats: 0 },
  reserved: { blankets: 0, jackets: 0, coats: 0 },
  warmth: 80,
  status: 'normal',
}));

interface ShelterGeos {
  concrete: THREE.BufferGeometry;
  timber: THREE.BufferGeometry;
  snow: THREE.BufferGeometry;
  darkMetal: THREE.BufferGeometry;
  warmWindows: THREE.BufferGeometry;
  fairyBulbs: THREE.BufferGeometry;
  genYellow: THREE.BufferGeometry;
  redDrums: THREE.BufferGeometry;
  conesOrange: THREE.BufferGeometry;
  fencePosts: THREE.BufferGeometry;
  roofTin: THREE.BufferGeometry;
  bundleCrate: THREE.BufferGeometry;
  carryCrate: THREE.BufferGeometry;
}

let cachedGeos: ShelterGeos | null = null;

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
  if (!m) throw new Error('Failed to merge shelter geometry bucket');
  return m;
}

function getShelterGeos(): ShelterGeos {
  if (cachedGeos) return cachedGeos;

  // 1) Weathered concrete plinth, foundation, porch deck, steps, ramp
  const concreteParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(21.2, 4.4, 11.2), [0, -1.8, -4.0]), // deep plinth so never floats on slopes
    prep(new THREE.BoxGeometry(6.2, 0.7, 3.6), [-4.6, 0.35, 2.8]), // porch deck
    prep(new THREE.BoxGeometry(3.2, 0.34, 1.0), [-4.6, 0.17, 5.1]), // porch step
    prep(new THREE.BoxGeometry(3.6, 0.45, 1.8), [-0.2, 0.24, 3.1], [0, 0, -0.14]), // access ramp
    prep(new THREE.BoxGeometry(2.6, 0.4, 1.6), [-2.5, 0.2, -9.8]), // rear service step
    prep(new THREE.BoxGeometry(10.0, 0.25, 4.4), [4.6, 0.12, 3.2]), // drop-off bay slab
  ];

  // 2) Dark timber: porch columns, entrance doors, bay posts, firewood stack
  const timberParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(2.6, 3.0, 0.22), [-4.6, 2.0, 1.1]), // double doors
    // Porch columns
    prep(new THREE.BoxGeometry(0.32, 3.6, 0.32), [-7.3, 2.3, 4.2]),
    prep(new THREE.BoxGeometry(0.32, 3.6, 0.32), [-1.9, 2.3, 4.2]),
    prep(new THREE.BoxGeometry(0.32, 3.6, 0.32), [-7.3, 2.3, 1.5]),
    prep(new THREE.BoxGeometry(0.32, 3.6, 0.32), [-1.9, 2.3, 1.5]),
    // Drop-off bay posts
    prep(new THREE.BoxGeometry(0.28, 3.8, 0.28), [0.1, 1.9, 5.0]),
    prep(new THREE.BoxGeometry(0.28, 3.8, 0.28), [4.6, 1.9, 5.0]),
    prep(new THREE.BoxGeometry(0.28, 3.8, 0.28), [9.1, 1.9, 5.0]),
    // Stacked firewood logs next to generator shed
    prep(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), [-10.8, 0.18, 0.8], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), [-10.8, 0.44, 0.8], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), [-10.8, 0.18, 1.15], [0, 0, Math.PI / 2]),
    prep(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 6), [-10.8, 0.44, 1.15], [0, 0, Math.PI / 2]),
  ];

  // 3) Pitched corrugated tin main roof (left + right slope)
  const roofTinParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(21.4, 0.35, 6.4), [0, 8.6, -6.5], [-0.34, 0, 0]),
    prep(new THREE.BoxGeometry(21.4, 0.35, 6.4), [0, 8.6, -1.5], [0.34, 0, 0]),
  ];

  // 4) Snow caps on main roof, porch canopy, drop-off bay, generator shed & container
  const snowParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(21.0, 0.28, 6.0), [0, 8.9, -6.4], [-0.34, 0, 0]),
    prep(new THREE.BoxGeometry(21.0, 0.28, 6.0), [0, 8.9, -1.6], [0.34, 0, 0]),
    prep(new THREE.BoxGeometry(3.8, 0.26, 4.0), [-6.1, 4.65, 2.8], [0, 0, 0.36]), // porch L
    prep(new THREE.BoxGeometry(3.8, 0.26, 4.0), [-3.1, 4.65, 2.8], [0, 0, -0.36]), // porch R
    prep(new THREE.BoxGeometry(10.2, 0.3, 4.4), [4.6, 4.15, 3.2], [0.22, 0, 0]), // drop-off bay awning
    prep(new THREE.BoxGeometry(4.8, 0.26, 5.2), [-12.6, 3.5, -2.5], [0, 0, 0.14]), // gen shed roof
    prep(new THREE.BoxGeometry(3.0, 0.24, 6.6), [13.4, 3.12, 2.8]), // container snow cap
  ];

  // 5) Dark iron: ridge cap, chimney flue, radio mast, fire brazier barrel, rear door, porch railings
  const darkMetalParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(21.6, 0.3, 0.65), [0, 9.6, -4.0]),
    prep(new THREE.CylinderGeometry(0.28, 0.32, 1.5, 8), [-7.8, 11.4, -2.2]),
    prep(new THREE.CylinderGeometry(0.08, 0.22, 5.0, 6), [7.2, 11.4, -2.6]), // radio mast
    prep(new THREE.BoxGeometry(1.8, 0.12, 0.12), [7.2, 13.0, -2.6]),
    prep(new THREE.CylinderGeometry(0.52, 0.46, 1.15, 10), [-9.6, 0.58, 5.6]), // brazier drum
    prep(new THREE.BoxGeometry(1.5, 2.6, 0.18), [-2.5, 1.7, -9.1]), // rear service door
    prep(new THREE.BoxGeometry(0.7, 0.7, 0.08), [-13.1, 0.7, 1.35]), // generator grille
    prep(new THREE.BoxGeometry(0.14, 1.1, 3.4), [-7.5, 1.1, 2.8]), // porch rail L
    prep(new THREE.BoxGeometry(0.14, 1.1, 3.4), [-1.7, 1.1, 2.8]), // porch rail R
  ];

  // 6) Warm glowing windows (front upper, rear upper, left side)
  const winParts: THREE.BufferGeometry[] = [];
  for (const wx of [-0.5, 3.1, 6.7]) {
    winParts.push(prep(new THREE.BoxGeometry(2.6, 1.65, 0.16), [wx, 6.1, 1.05]));
    winParts.push(prep(new THREE.BoxGeometry(2.6, 1.25, 0.16), [wx, 6.1, -9.05]));
  }
  for (const wz of [-6.0, -2.0]) {
    winParts.push(prep(new THREE.BoxGeometry(0.16, 1.5, 1.9), [-10.05, 6.0, wz]));
    winParts.push(prep(new THREE.BoxGeometry(0.16, 1.5, 1.9), [10.05, 6.0, wz]));
  }

  // 7) Warm string fairy light bulbs along Porch & Drop-Off Bay
  const bulbParts: THREE.BufferGeometry[] = [];
  for (let i = -5; i <= 5; i++) {
    bulbParts.push(prep(new THREE.SphereGeometry(0.11, 6, 6), [-4.6 + i * 0.54, 3.92 - Math.abs(i) * 0.03, 4.45]));
  }
  for (let i = -7; i <= 7; i++) {
    bulbParts.push(prep(new THREE.SphereGeometry(0.11, 6, 6), [4.6 + i * 0.62, 3.55, 5.15]));
  }

  // 8) Generator yellow body
  const genYellow = prep(new RoundedBoxGeometry(2.0, 1.35, 1.25, 2, 0.08), [-12.6, 0.68, 0.8]);

  // 9) Red fuel drums
  const redDrums = mergeBucket([
    prep(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 10), [-15.2, 0.6, -1.0]),
    prep(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 10), [-15.2, 0.6, 0.1]),
  ]);

  // 10) Orange safety cones framing DELIVERY ONLY stall
  const conesOrange = mergeBucket([
    prep(new THREE.ConeGeometry(0.32, 0.88, 8), [-3.2, 0.44, 7.6]),
    prep(new THREE.ConeGeometry(0.32, 0.88, 8), [3.8, 0.44, 12.6]),
  ]);

  // 11) Chain-link fence posts & top rails (front gate wide open: x∈[-6, 7])
  const postParts: THREE.BufferGeometry[] = [];
  for (let x = -18; x <= 18; x += 6) postParts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 6), [x, 1.6, -14]));
  for (let z = -14; z <= 14; z += 7) {
    postParts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 6), [-18, 1.6, z]));
    postParts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.2, 6), [18, 1.6, z]));
  }
  postParts.push(prep(new THREE.BoxGeometry(36, 0.12, 0.12), [0, 3.1, -14]));
  postParts.push(prep(new THREE.BoxGeometry(0.12, 0.12, 28), [-18, 3.1, 0]));
  postParts.push(prep(new THREE.BoxGeometry(0.12, 0.12, 28), [18, 3.1, 0]));
  postParts.push(prep(new THREE.BoxGeometry(12, 0.12, 0.12), [-12, 3.1, 14]));
  postParts.push(prep(new THREE.BoxGeometry(11, 0.12, 0.12), [12.5, 3.1, 14]));

  cachedGeos = {
    concrete: mergeBucket(concreteParts),
    timber: mergeBucket(timberParts),
    snow: mergeBucket(snowParts),
    darkMetal: mergeBucket(darkMetalParts),
    warmWindows: mergeBucket(winParts),
    fairyBulbs: mergeBucket(bulbParts),
    genYellow,
    redDrums,
    conesOrange,
    fencePosts: mergeBucket(postParts),
    roofTin: mergeBucket(roofTinParts),
    bundleCrate: new RoundedBoxGeometry(0.95, 0.72, 0.88, 2, 0.08),
    carryCrate: new RoundedBoxGeometry(0.76, 0.56, 0.7, 2, 0.07),
  };
  return cachedGeos;
}

const CATS: ReadonlyArray<BundleCategory> = ['blankets', 'jackets', 'coats'];
const PAD_OFFSETS: Record<BundleCategory, number> = {
  blankets: 1.5,
  jackets: 4.6,
  coats: 7.7,
};

interface ShelterNpcDef {
  role: 'carrier' | 'warmer' | 'roamer';
  vest: string;
  pts: ReadonlyArray<[number, number]>;
}

const SHELTER_NPCS: ReadonlyArray<ShelterNpcDef> = [
  { role: 'carrier', vest: '#f97316', pts: [[4.6, 3.6], [-4.4, 5.8]] }, // Drop-Off Bay <-> Porch
  { role: 'warmer', vest: '#a855f7', pts: [[-9.6, 7.2]] }, // Warming by crackling fire brazier
  { role: 'roamer', vest: '#38bdf8', pts: [[-5, 7.6], [2, 8.2], [9, 6.2], [-12, 6.4]] },
  { role: 'roamer', vest: '#eab308', pts: [[10, 0.5], [10, 6.5], [4, 7.4], [-2, 6.2]] },
];

interface NpcRuntime {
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
}

function shortestAngleLerp(c: number, t: number, a: number): number {
  let d = (t - c) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return c + d * a;
}

const FENCE_PANELS: ReadonlyArray<{ pos: [number, number, number]; size: [number, number]; rotY: number }> = [
  { pos: [0, 1.55, -14], size: [36, 3.1], rotY: 0 },
  { pos: [-18, 1.55, 0], size: [28, 3.1], rotY: Math.PI / 2 },
  { pos: [18, 1.55, 0], size: [28, 3.1], rotY: Math.PI / 2 },
  { pos: [-12, 1.55, 14], size: [12, 3.1], rotY: 0 },
  { pos: [12.5, 1.55, 14], size: [11, 3.1], rotY: 0 },
];

export const SHELTER_DIORAMA_COUNT = 3;

/**
 * Reusable standalone Emergency Winter Shelter diorama for the 3D Model Viewer / Inspector.
 * Shares exact merged geometries and PBR textures with the live town (zero duplication).
 */
export function ShelterDiorama({
  variantId = 'S2',
  fireOn = true,
}: {
  variantId?: 'S1' | 'S2' | 'S3';
  fireOn?: boolean;
}) {
  const sTex = useMemo(() => getShelterTextures(), []);
  const hTex = useMemo(() => getHubTextures(), []);
  const vTex = useMemo(() => getVanTextures(), []);
  const geos = useMemo(() => getShelterGeos(), []);
  const flameRef = useRef<THREE.Group | null>(null);
  const beaconRef = useRef<THREE.Sprite | null>(null);

  const signTex =
    variantId === 'S1' ? sTex.signS1 : variantId === 'S2' ? sTex.signS2 : sTex.signS3;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flameRef.current) {
      const flick = 0.88 + Math.sin(t * 14) * 0.14 + Math.cos(t * 21) * 0.06;
      flameRef.current.scale.set(1, flick, 1);
    }
    if (beaconRef.current) {
      const p = 0.5 + 0.5 * Math.sin(t * 6.5);
      const sc = 1.9 + p * 1.25;
      beaconRef.current.scale.set(sc, sc, 1);
    }
  });

  const isS1 = variantId === 'S1';

  return (
    <group position={isS1 ? [-36, 0, 14] : [0, 0, 0]}>
      <mesh position={[0, 0.12, 3.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[36, 28]} />
        <meshStandardMaterial map={sTex.apronDelivery} roughness={0.93} />
      </mesh>
      <mesh position={[0, 2.35, -4.0]} castShadow receiveShadow>
        <boxGeometry args={[20.0, 4.3, 10.0]} />
        <meshStandardMaterial map={sTex.brick} roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[0, 6.1, -4.0]} castShadow receiveShadow>
        <boxGeometry args={[20.0, 3.2, 10.0]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
      </mesh>
      <mesh position={[-7.8, 9.6, -2.2]} castShadow>
        <boxGeometry args={[1.35, 3.2, 1.35]} />
        <meshStandardMaterial map={sTex.brick} roughness={0.9} />
      </mesh>
      <mesh position={[-12.6, 1.6, -2.5]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 3.2, 4.8]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.88} />
      </mesh>
      <mesh position={[-12.6, 1.8, -0.05]}>
        <planeGeometry args={[2.5, 1.2]} />
        <meshStandardMaterial map={sTex.signPower} roughness={0.6} />
      </mesh>
      <mesh position={[13.4, 1.5, 2.8]} castShadow receiveShadow>
        <boxGeometry args={[3.0, 3.0, 6.4]} />
        <meshStandardMaterial map={hTex.containerRed} roughness={0.72} metalness={0.35} />
      </mesh>
      <mesh position={[-4.6, 6.2, 1.08]}>
        <planeGeometry args={[7.8, 2.3]} />
        <meshStandardMaterial map={signTex} roughness={0.6} />
      </mesh>
      <mesh position={[4.6, 5.2, 1.08]}>
        <planeGeometry args={[4.0, 1.4]} />
        <meshStandardMaterial map={sTex.signDropOff} roughness={0.55} />
      </mesh>
      <mesh geometry={geos.concrete} receiveShadow><meshStandardMaterial color="#80868c" roughness={0.88} /></mesh>
      <mesh geometry={geos.timber} castShadow><meshStandardMaterial color="#5c4230" roughness={0.88} /></mesh>
      <mesh geometry={geos.roofTin} castShadow receiveShadow><meshStandardMaterial map={hTex.roofTin} roughness={0.72} /></mesh>
      <mesh geometry={geos.snow}><meshStandardMaterial color="#d5e1ec" roughness={0.94} /></mesh>
      <mesh geometry={geos.darkMetal} castShadow><meshStandardMaterial color="#24292e" roughness={0.56} metalness={0.76} /></mesh>
      <mesh geometry={geos.warmWindows}><meshBasicMaterial color="#ffd580" /></mesh>
      <mesh geometry={geos.fairyBulbs}><meshBasicMaterial color="#ffe89c" /></mesh>
      <mesh geometry={geos.genYellow} castShadow><meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.3} /></mesh>
      <mesh geometry={geos.redDrums} castShadow><meshStandardMaterial color="#9f1239" roughness={0.55} metalness={0.4} /></mesh>
      <mesh geometry={geos.conesOrange} castShadow><meshStandardMaterial color="#f97316" roughness={0.6} /></mesh>
      {!isS1 && (
        <mesh geometry={geos.fencePosts}>
          <meshStandardMaterial color="#7a858d" roughness={0.4} metalness={0.8} />
        </mesh>
      )}
      {FENCE_PANELS.map((fp, fi) => {
        if (isS1 && (fi < 3 || fi === 4)) return null;
        return (
          <mesh key={fi} position={fp.pos} rotation={[0, fp.rotY, 0]}>
            <planeGeometry args={fp.size} />
            <meshStandardMaterial map={hTex.chainLink} transparent alphaTest={0.35} side={THREE.DoubleSide} roughness={0.45} />
          </mesh>
        );
      })}
      {isS1 && <ShelterS1WingDiorama fireOn={fireOn} />}
      {CATS.map((cat) => (
        <group key={cat} position={[PAD_OFFSETS[cat], 0.25, 3.2]}>
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry args={[2.5, 0.2, 2.2]} />
            <meshStandardMaterial map={hTex.palletWood} roughness={0.85} />
          </mesh>
          {[0, 1].map((bi) => (
            <mesh
              key={bi}
              geometry={geos.bundleCrate}
              position={[-0.55 + bi * 1.1, 0.56, 0]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial map={vTex.bundles[cat]} roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}
      {fireOn && (
        <>
          <group position={[-9.6, 1.15, 5.6]}>
            <group ref={flameRef}>
              <mesh position={[0, 0.42, 0]}>
                <coneGeometry args={[0.36, 0.92, 7]} />
                <meshBasicMaterial color="#ff7700" />
              </mesh>
              <mesh position={[0, 0.34, 0]}>
                <coneGeometry args={[0.22, 0.65, 6]} />
                <meshBasicMaterial color="#fde047" />
              </mesh>
            </group>
          </group>
          <mesh position={[-9.6, 0.18, 5.6]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[10, 10]} />
            <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </>
      )}
      <mesh position={[4.6, 0.18, 3.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 8]} />
        <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh position={[-7.8, 12.35, -2.2]}>
        <cylinderGeometry args={[0.24, 0.28, 0.42, 10]} />
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
      <sprite ref={beaconRef} position={[-7.8, 12.45, -2.2]} scale={[2.4, 2.4, 1]}>
        <spriteMaterial map={hTex.sodiumGlow} transparent opacity={0.85} depthWrite={false} />
      </sprite>
    </group>
  );
}

/**
 * Shared 60 FPS Emergency Winter Shelter Campuses for S1, S2 & S3.
 * Zero extra real PointLights/SpotLights; merged material buckets reused across all 3 shelters.
 */
export function ShelterCampuses() {
  const sTex = useMemo(() => getShelterTextures(), []);
  const hTex = useMemo(() => getHubTextures(), []);
  const vTex = useMemo(() => getVanTextures(), []);
  const geos = useMemo(() => getShelterGeos(), []);

  const rawShelters = useGameStore((s) => s.shelters);
  const shelters = rawShelters.length > 0 ? rawShelters : PREVIEW_SHELTERS;
  const priorityId = useGameStore((s) => s.meta?.priorityShelterId);

  const slotRefs = useRef<Record<string, THREE.Group | null>>({});
  const flameRefs = useRef<Record<string, THREE.Group | null>>({});
  const beaconRefs = useRef<Record<string, THREE.Sprite | null>>({});
  const smokeRefs = useRef<Record<string, Array<THREE.Mesh | null>>>({});
  const npcRefs = useRef<Record<string, Array<THREE.Group | null>>>({});
  const npcBoxRefs = useRef<Record<string, Array<THREE.Mesh | null>>>({});

  const npcStatesRef = useRef<Record<string, NpcRuntime[]>>({});
  for (const s of shelters) {
    if (!npcStatesRef.current[s.id]) {
      npcStatesRef.current[s.id] = SHELTER_NPCS.map((def, i) => ({
        x: def.pts[0][0],
        z: def.pts[0][1],
        tx: def.pts[Math.min(1, def.pts.length - 1)][0],
        tz: def.pts[Math.min(1, def.pts.length - 1)][1],
        yaw: 0,
        phase: 'pause',
        timer: Math.random() * 2.5,
        speed: 1.8 + Math.random() * 1.1,
        hasCargo: def.role === 'carrier',
        carryingOut: true,
        catIdx: i % 3,
      }));
    }
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    for (let si = 0; si < shelters.length; si++) {
      const s = shelters[si];
      const slot = slotRefs.current[s.id];
      if (slot) slot.rotation.y = t * 1.15;

      // Flickering fire brazier flames
      const fl = flameRefs.current[s.id];
      if (fl) {
        const flick = 0.88 + Math.sin(t * 14 + si * 2) * 0.14 + Math.cos(t * 21) * 0.06;
        fl.scale.set(1, flick, 1);
      }

      // Pulsing roof beacon sprite
      const bc = beaconRefs.current[s.id];
      if (bc) {
        const p = 0.5 + 0.5 * Math.sin(t * 6.5 + si);
        const sc = 1.9 + p * 1.3;
        bc.scale.set(sc, sc, 1);
      }

      // Rising chimney smoke puffs
      const puffs = smokeRefs.current[s.id];
      if (puffs) {
        for (let pi = 0; pi < puffs.length; pi++) {
          const m = puffs[pi];
          if (!m) continue;
          const u = ((t * 0.35 + pi * 0.25 + si * 0.13) % 1);
          m.position.set(-7.8 + Math.sin(t * 0.9 + pi) * 0.6 + u * 1.8, 12.1 + u * 6.5, -2.2 + u * 0.8);
          m.scale.setScalar(0.55 + u * 1.35);
          (m.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.26;
        }
      }

      // 4 Stateful NPCs per shelter (zero allocations!)
      const nList = npcStatesRef.current[s.id];
      const gList = npcRefs.current[s.id];
      const bList = npcBoxRefs.current[s.id];
      if (nList && gList) {
        for (let ni = 0; ni < SHELTER_NPCS.length; ni++) {
          const grp = gList[ni];
          const box = bList?.[ni];
          const def = SHELTER_NPCS[ni];
          const st = nList[ni];
          if (!grp) continue;

          if (def.role === 'warmer') {
            grp.position.set(st.x, 0.08, st.z);
            grp.rotation.y = Math.PI + Math.sin(t * 1.5 + ni + si) * 0.28;
          } else if (st.phase === 'pause') {
            st.timer -= dt;
            grp.position.set(st.x, 0.08, st.z);
            grp.rotation.y = st.yaw + Math.sin(t * 1.1 + ni) * 0.22;
            if (st.timer <= 0) {
              st.phase = 'walk';
              if (def.role === 'carrier') {
                const target = st.carryingOut ? def.pts[1] : def.pts[0];
                st.tx = target[0];
                st.tz = target[1];
                st.hasCargo = st.carryingOut;
                st.catIdx = (st.catIdx + (st.carryingOut ? 1 : 0)) % 3;
              } else {
                const pt = def.pts[Math.floor(Math.random() * def.pts.length)];
                st.tx = pt[0] + (Math.random() - 0.5) * 1.4;
                st.tz = pt[1] + (Math.random() - 0.5) * 1.4;
              }
            }
          } else {
            const dx = st.tx - st.x;
            const dz = st.tz - st.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.55) {
              st.phase = 'pause';
              st.timer = 2.6 + Math.random() * 4.2;
              if (def.role === 'carrier') {
                if (st.carryingOut) st.hasCargo = false;
                st.carryingOut = !st.carryingOut;
              }
            } else {
              st.yaw = shortestAngleLerp(st.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 8));
              st.x += (dx / dist) * st.speed * dt;
              st.z += (dz / dist) * st.speed * dt;
              grp.position.set(st.x, 0.08 + Math.abs(Math.sin(t * 6.0 + ni)) * 0.11, st.z);
              grp.rotation.y = st.yaw;
            }
          }

          if (box) {
            box.visible = st.hasCargo;
            const mat = box.material as THREE.MeshStandardMaterial;
            const want = vTex.bundles[CATS[st.catIdx]];
            if (mat.map !== want) {
              mat.map = want;
              mat.needsUpdate = true;
            }
          }
        }
      }
    }
  });

  return (
    <group>
      {shelters.map((s) => {
        const gy = getTerrainHeight(s.x, s.z);
        const urgent = s.status === 'critical' || s.warmth < 35 || priorityId === s.id;
        const ringColor = s.status === 'full' ? '#22c55e' : urgent ? '#f43f5e' : '#f59e0b';
        const signTex =
          s.id === 'shelter-a' ? sTex.signS1 : s.id === 'shelter-b' ? sTex.signS2 : sTex.signS3;

        if (!smokeRefs.current[s.id]) smokeRefs.current[s.id] = [];
        if (!npcRefs.current[s.id]) npcRefs.current[s.id] = [];
        if (!npcBoxRefs.current[s.id]) npcBoxRefs.current[s.id] = [];

        return (
          <group key={s.id} position={[s.x, gy, s.z]}>
            {/* Snow-Dusted Delivery Apron ("SHELTER DELIVERY ONLY") */}
            <mesh position={[0, 0.12, 3.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[36, 28]} />
              <meshStandardMaterial map={sTex.apronDelivery} roughness={0.93} />
            </mesh>

            {/* Main 2-Story Lodge (Weathered Brick Lower + Dark Timber Upper) */}
            <mesh position={[0, 2.35, -4.0]} castShadow receiveShadow>
              <boxGeometry args={[20.0, 4.3, 10.0]} />
              <meshStandardMaterial map={sTex.brick} roughness={0.9} metalness={0.05} />
            </mesh>
            <mesh position={[0, 6.1, -4.0]} castShadow receiveShadow>
              <boxGeometry args={[20.0, 3.2, 10.0]} />
              <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
            </mesh>
            {/* Brick Chimney */}
            <mesh position={[-7.8, 9.6, -2.2]} castShadow>
              <boxGeometry args={[1.35, 3.2, 1.35]} />
              <meshStandardMaterial map={sTex.brick} roughness={0.9} />
            </mesh>

            {/* Generator Shed ("EMERGENCY POWER") */}
            <mesh position={[-12.6, 1.6, -2.5]} castShadow receiveShadow>
              <boxGeometry args={[4.4, 3.2, 4.8]} />
              <meshStandardMaterial map={sTex.woodSiding} roughness={0.88} />
            </mesh>
            <mesh position={[-12.6, 1.8, -0.05]}>
              <planeGeometry args={[2.5, 1.2]} />
              <meshStandardMaterial map={sTex.signPower} roughness={0.6} />
            </mesh>

            {/* Side Rust-Red Shipping Container */}
            <mesh position={[13.4, 1.5, 2.8]} castShadow receiveShadow>
              <boxGeometry args={[3.0, 3.0, 6.4]} />
              <meshStandardMaterial map={hTex.containerRed} roughness={0.72} metalness={0.35} />
            </mesh>

            {/* Custom Shelter Signboards (S1 / S2 / S3 + VOLUNTEER DROP-OFF) */}
            <mesh position={[-4.6, 6.2, 1.08]}>
              <planeGeometry args={[7.8, 2.3]} />
              <meshStandardMaterial map={signTex} roughness={0.6} />
            </mesh>
            <mesh position={[4.6, 5.2, 1.08]}>
              <planeGeometry args={[4.0, 1.4]} />
              <meshStandardMaterial map={sTex.signDropOff} roughness={0.55} />
            </mesh>

            {/* Shared Merged Static Detail Buckets */}
            <mesh geometry={geos.concrete} receiveShadow><meshStandardMaterial color="#80868c" roughness={0.88} /></mesh>
            <mesh geometry={geos.timber} castShadow><meshStandardMaterial color="#5c4230" roughness={0.88} /></mesh>
            <mesh geometry={geos.roofTin} castShadow receiveShadow><meshStandardMaterial map={hTex.roofTin} roughness={0.72} /></mesh>
            <mesh geometry={geos.snow}><meshStandardMaterial color="#d5e1ec" roughness={0.94} /></mesh>
            <mesh geometry={geos.darkMetal} castShadow><meshStandardMaterial color="#24292e" roughness={0.56} metalness={0.76} /></mesh>
            <mesh geometry={geos.warmWindows}><meshBasicMaterial color="#ffd580" /></mesh>
            <mesh geometry={geos.fairyBulbs}><meshBasicMaterial color="#ffe89c" /></mesh>
            <mesh geometry={geos.genYellow} castShadow><meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.3} /></mesh>
            <mesh geometry={geos.redDrums} castShadow><meshStandardMaterial color="#9f1239" roughness={0.55} metalness={0.4} /></mesh>
            <mesh geometry={geos.conesOrange} castShadow><meshStandardMaterial color="#f97316" roughness={0.6} /></mesh>
            {/* Perimeter Chain-Link Fence (S1 opens East/North directly into its expanded Sanctuary Wing!) */}
            {s.id !== 'shelter-a' && (
              <mesh geometry={geos.fencePosts}>
                <meshStandardMaterial color="#7a858d" roughness={0.4} metalness={0.8} />
              </mesh>
            )}
            {FENCE_PANELS.map((fp, fi) => {
              if (s.id === 'shelter-a' && fi < 3) return null; // keep S1 open East & North into Sanctuary Wing!
              if (s.id === 'shelter-a' && fi === 4) return null; // open South-East side into drive loop!
              return (
                <mesh key={fi} position={fp.pos} rotation={[0, fp.rotY, 0]}>
                  <planeGeometry args={fp.size} />
                  <meshStandardMaterial map={hTex.chainLink} transparent alphaTest={0.35} side={THREE.DoubleSide} roughness={0.45} />
                </mesh>
              );
            })}

            {/* Right-Side Drop-Off Bay Timber Pallets + LIVE Delivered Strapped/Labeled Bundles! */}
            {CATS.map((cat) => {
              const px = PAD_OFFSETS[cat];
              const count = Math.min(4, s.filled[cat]);
              return (
                <group key={cat} position={[px, 0.25, 3.2]}>
                  <mesh position={[0, 0.1, 0]} receiveShadow>
                    <boxGeometry args={[2.5, 0.2, 2.2]} />
                    <meshStandardMaterial map={hTex.palletWood} roughness={0.85} />
                  </mesh>
                  {Array.from({ length: count }).map((_, bi) => (
                    <mesh
                      key={bi}
                      geometry={geos.bundleCrate}
                      position={[-0.55 + (bi % 2) * 1.1, 0.56 + Math.floor(bi / 2) * 0.74, 0]}
                      castShadow
                      receiveShadow
                    >
                      <meshStandardMaterial map={vTex.bundles[cat]} roughness={0.78} />
                    </mesh>
                  ))}
                </group>
              );
            })}

            {/* Crackling Fire Brazier Flames + Warm Radial Ground Glow (Zero Real PointLights!) */}
            <group position={[-9.6, 1.15, 5.6]}>
              <group ref={(el) => { flameRefs.current[s.id] = el; }}>
                <mesh position={[0, 0.42, 0]}>
                  <coneGeometry args={[0.36, 0.92, 7]} />
                  <meshBasicMaterial color="#ff7700" />
                </mesh>
                <mesh position={[0, 0.34, 0]}>
                  <coneGeometry args={[0.22, 0.65, 6]} />
                  <meshBasicMaterial color="#fde047" />
                </mesh>
              </group>
            </group>
            <mesh position={[-9.6, 0.18, 5.6]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[10, 10]} />
              <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.55} depthWrite={false} />
            </mesh>
            <mesh position={[4.6, 0.18, 3.2]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[12, 8]} />
              <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.38} depthWrite={false} />
            </mesh>
            <mesh position={[-4.6, 0.18, 3.6]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[9, 8]} />
              <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.35} depthWrite={false} />
            </mesh>

            {/* Pulsing Roof Beacon + Sprite Glow */}
            <mesh position={[-7.8, 12.35, -2.2]}>
              <cylinderGeometry args={[0.24, 0.28, 0.42, 10]} />
              <meshBasicMaterial color={urgent ? '#f43f5e' : '#f59e0b'} />
            </mesh>
            <sprite ref={(el) => { beaconRefs.current[s.id] = el; }} position={[-7.8, 12.45, -2.2]} scale={[2.4, 2.4, 1]}>
              <spriteMaterial map={hTex.sodiumGlow} transparent opacity={0.85} depthWrite={false} />
            </sprite>

            {/* Rising Chimney Smoke Puffs */}
            {[0, 1, 2, 3].map((pi) => (
              <mesh
                key={pi}
                ref={(el) => { smokeRefs.current[s.id][pi] = el; }}
                position={[-7.8, 12.2 + pi * 1.4, -2.2]}
              >
                <sphereGeometry args={[0.5, 7, 7]} />
                <meshBasicMaterial color="#dbeafe" transparent opacity={0.22} depthWrite={false} />
              </mesh>
            ))}

            {/* Delivery Status Ring on the DELIVERY ONLY Apron */}
            <mesh position={[0, 0.2, 9.5]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[7.2, 8.3, 36]} />
              <meshBasicMaterial color={ringColor} side={THREE.DoubleSide} />
            </mesh>

            {/* 4 Stateful Shelter NPCs (1 carrier, 1 warming at fire, 2 roamers) */}
            {SHELTER_NPCS.map((def, ni) => (
              <group
                key={ni}
                ref={(el) => { npcRefs.current[s.id][ni] = el; }}
                position={[def.pts[0][0], 0.08, def.pts[0][1]]}
              >
                <mesh position={[0, 1.05, 0]} castShadow>
                  <boxGeometry args={[0.78, 1.05, 0.56]} />
                  <meshLambertMaterial color={def.vest} />
                </mesh>
                <mesh position={[0, 1.85, 0]}>
                  <boxGeometry args={[0.52, 0.52, 0.52]} />
                  <meshLambertMaterial color="#fde68a" />
                </mesh>
                <mesh position={[0, 2.15, 0]}>
                  <boxGeometry args={[0.58, 0.2, 0.58]} />
                  <meshLambertMaterial color="#1e293b" />
                </mesh>
                {def.role === 'carrier' && (
                  <mesh
                    ref={(el) => { npcBoxRefs.current[s.id][ni] = el; }}
                    geometry={geos.carryCrate}
                    position={[0, 1.1, -0.68]}
                  >
                    <meshStandardMaterial map={vTex.bundles.blankets} roughness={0.78} />
                  </mesh>
                )}
              </group>
            ))}

            {/* Floating Rotating Needed-Category Indicators above roof */}
            <group ref={(el) => { slotRefs.current[s.id] = el; }} position={[0, 16.5, -4.0]}>
              {CATS.map((cat, cIdx) => {
                const needed = s.needed[cat];
                const filled = s.filled[cat];
                return Array.from({ length: needed }).map((_, slotIdx) => {
                  const isFilled = slotIdx < filled;
                  return (
                    <mesh key={`${cat}-${slotIdx}`} position={[-2.8 + slotIdx * 1.6, cIdx * 1.6, 0]}>
                      <boxGeometry args={[1.08, 1.08, 1.08]} />
                      <meshBasicMaterial
                        color={CATEGORY_COLORS[cat]}
                        transparent
                        opacity={isFilled ? 1 : 0.35}
                        wireframe={!isFilled}
                      />
                    </mesh>
                  );
                });
              })}
            </group>
          </group>
        );
      })}
    </group>
  );
}
