import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTerrainHeight, NODES } from '../worldGen';
import { getHubTextures } from './hubTextures';
import { getShelterTextures } from './shelterTextures';
import { getVanTextures } from './vanTextures';

interface WingGeos {
  concrete: THREE.BufferGeometry;
  timber: THREE.BufferGeometry;
  snow: THREE.BufferGeometry;
  darkMetal: THREE.BufferGeometry;
  warmWindows: THREE.BufferGeometry;
  floodHeads: THREE.BufferGeometry;
  pineFoliage: THREE.BufferGeometry;
  pineSnow: THREE.BufferGeometry;
  fencePosts: THREE.BufferGeometry;
  carryCrate: THREE.BufferGeometry;
}

let cachedWingGeos: WingGeos | null = null;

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
  if (!m) throw new Error('Failed to merge S1 wing geometry bucket');
  return m;
}

const S1_FLOODS: ReadonlyArray<[number, number]> = [
  [30, -56],
  [90, -56],
  [90, 18],
];

const S1_PINES: ReadonlyArray<[number, number, number]> = [
  [-8, -50, 1.35],
  [54, -52, 1.5],
  [88, -10, 1.2],
];

function getWingGeos(): WingGeos {
  if (cachedWingGeos) return cachedWingGeos;

  const concrete: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(20.6, 2.2, 10.6), [38, -0.6, -28]), // Dorm plinth
    prep(new THREE.BoxGeometry(22.6, 2.2, 12.6), [68, -0.6, -26]), // Dining Hall plinth
    prep(new THREE.BoxGeometry(16.6, 2.2, 10.6), [74, -0.6, 4]), // Barn plinth
    prep(new THREE.BoxGeometry(13.6, 0.5, 9.6), [36, 0.15, 4]), // Medical tent slab
    prep(new THREE.CylinderGeometry(3.2, 3.6, 0.8, 12), [54, 0.25, -8]), // Second fire pit stone ring
    prep(new THREE.BoxGeometry(5.2, 0.8, 10.4), [18, 0.4, -46]), // Fuel tank pad
  ];

  const timber: THREE.BufferGeometry[] = [
    // 3 Fire pit courtyard benches around [54, -8]
    prep(new THREE.BoxGeometry(4.2, 0.5, 1.0), [54, 0.65, -2.6]),
    prep(new THREE.BoxGeometry(1.0, 0.5, 4.2), [48.6, 0.65, -8]),
    prep(new THREE.BoxGeometry(1.0, 0.5, 4.2), [59.4, 0.65, -8]),
    // Dorm porch posts & deck
    prep(new THREE.BoxGeometry(8.2, 0.35, 2.6), [38, 0.35, -21.8]),
    prep(new THREE.BoxGeometry(0.28, 3.2, 0.28), [34.4, 1.9, -20.8]),
    prep(new THREE.BoxGeometry(0.28, 3.2, 0.28), [41.6, 1.9, -20.8]),
    // Water tower wooden tank & legs at [84, -46]
    prep(new THREE.CylinderGeometry(3.3, 3.3, 5.2, 12), [84, 11.4, -46]),
    // Stacked firewood racks beside Barn [64..66, 4]
    prep(new THREE.BoxGeometry(1.4, 2.2, 6.2), [64.8, 1.1, 4]),
    // Pine trunks
    ...S1_PINES.map(([x, z, s]) => prep(new THREE.CylinderGeometry(0.42 * s, 0.65 * s, 3.2 * s, 6), [x, 1.5 * s, z])),
  ];

  const snow: THREE.BufferGeometry[] = [
    // Dorm roof snow
    prep(new THREE.BoxGeometry(21.4, 0.3, 6.2), [38, 7.6, -30.5], [-0.32, 0, 0]),
    prep(new THREE.BoxGeometry(21.4, 0.3, 6.2), [38, 7.6, -25.5], [0.32, 0, 0]),
    // Dining hall roof snow
    prep(new THREE.BoxGeometry(23.6, 0.34, 7.4), [68, 8.6, -29.0], [-0.32, 0, 0]),
    prep(new THREE.BoxGeometry(23.6, 0.34, 7.4), [68, 8.6, -23.0], [0.32, 0, 0]),
    // Barn sloped roof snow
    prep(new THREE.BoxGeometry(17.4, 0.32, 6.2), [74, 7.0, 1.6], [-0.3, 0, 0]),
    prep(new THREE.BoxGeometry(17.4, 0.32, 6.2), [74, 7.0, 6.4], [0.3, 0, 0]),
    // Dorm porch canopy snow
    prep(new THREE.BoxGeometry(8.8, 0.25, 3.0), [38, 3.6, -21.6], [0.22, 0, 0]),
    // Water tower snow cap cone
    prep(new THREE.ConeGeometry(3.8, 1.8, 12), [84, 14.9, -46]),
  ];

  const darkMetal: THREE.BufferGeometry[] = [
    // Water tower stilts & cross-braces
    prep(new THREE.CylinderGeometry(0.28, 0.36, 9.2, 6), [81.6, 4.6, -43.6]),
    prep(new THREE.CylinderGeometry(0.28, 0.36, 9.2, 6), [86.4, 4.6, -43.6]),
    prep(new THREE.CylinderGeometry(0.28, 0.36, 9.2, 6), [81.6, 4.6, -48.4]),
    prep(new THREE.CylinderGeometry(0.28, 0.36, 9.2, 6), [86.4, 4.6, -48.4]),
    prep(new THREE.BoxGeometry(5.2, 0.25, 5.2), [84, 8.8, -46]),
    // Horizontal fuel tank cylinder + saddles at [18, -46]
    prep(new THREE.CylinderGeometry(1.75, 1.75, 8.4, 12), [18, 2.8, -46], [0, 0, Math.PI / 2]),
    prep(new THREE.BoxGeometry(0.7, 1.8, 2.8), [15.5, 1.3, -46]),
    prep(new THREE.BoxGeometry(0.7, 1.8, 2.8), [20.5, 1.3, -46]),
    // Dining hall chimney + ridge caps
    prep(new THREE.CylinderGeometry(0.45, 0.55, 2.8, 8), [62, 10.6, -28]),
    prep(new THREE.BoxGeometry(21.6, 0.25, 0.55), [38, 8.6, -28]),
    prep(new THREE.BoxGeometry(23.8, 0.25, 0.6), [68, 9.8, -26]),
    // Floodlight poles
    ...S1_FLOODS.flatMap(([lx, lz]) => [
      prep(new THREE.CylinderGeometry(0.22, 0.32, 14.5, 6), [lx, 7.25, lz]),
      prep(new THREE.BoxGeometry(2.6, 0.28, 0.32), [lx, 14.5, lz]),
    ]),
  ];

  const floodHeads: THREE.BufferGeometry[] = S1_FLOODS.flatMap(([lx, lz]) => [
    prep(new THREE.BoxGeometry(0.95, 0.5, 0.7), [lx - 0.85, 14.3, lz]),
    prep(new THREE.BoxGeometry(0.95, 0.5, 0.7), [lx + 0.85, 14.3, lz]),
  ]);

  const warmWindows: THREE.BufferGeometry[] = [];
  for (const wx of [31, 35, 41, 45]) {
    warmWindows.push(prep(new THREE.BoxGeometry(2.2, 1.6, 0.16), [wx, 4.4, -22.95]));
    warmWindows.push(prep(new THREE.BoxGeometry(2.2, 1.6, 0.16), [wx, 4.4, -33.05]));
  }
  for (const wx of [61, 66, 71, 75]) {
    warmWindows.push(prep(new THREE.BoxGeometry(3.2, 2.2, 0.16), [wx, 4.6, -19.95]));
    warmWindows.push(prep(new THREE.BoxGeometry(3.2, 1.8, 0.16), [wx, 4.6, -32.05]));
  }
  // Barn doorway light strip
  warmWindows.push(prep(new THREE.BoxGeometry(3.8, 0.65, 0.16), [74, 4.6, -1.05]));

  // Pine trees tucked neatly inside sanctuary corners
  const pineFol: THREE.BufferGeometry[] = [];
  const pineSn: THREE.BufferGeometry[] = [];
  for (const [x, z, s] of S1_PINES) {
    pineFol.push(prep(new THREE.ConeGeometry(3.6 * s, 4.6 * s, 7), [x, 4.2 * s, z]));
    pineFol.push(prep(new THREE.ConeGeometry(2.7 * s, 3.8 * s, 7), [x, 6.4 * s, z], [0, 0.4, 0]));
    pineFol.push(prep(new THREE.ConeGeometry(1.8 * s, 3.0 * s, 7), [x, 8.3 * s, z], [0, 0.8, 0]));
    pineSn.push(prep(new THREE.ConeGeometry(2.9 * s, 1.7 * s, 7), [x, 5.5 * s, z]));
    pineSn.push(prep(new THREE.ConeGeometry(2.1 * s, 1.4 * s, 7), [x, 7.5 * s, z], [0, 0.4, 0]));
  }

  // Outer perimeter fence posts & rails (x∈[-18,96], z∈[-62,24]; South gate open x∈[-6,12]!)
  const fencePosts: THREE.BufferGeometry[] = [];
  for (let x = -18; x <= 96; x += 12) fencePosts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.3, 6), [x, 1.65, -62]));
  for (let z = -62; z <= 24; z += 11) {
    fencePosts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.3, 6), [-18, 1.65, z]));
    fencePosts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.3, 6), [96, 1.65, z]));
  }
  for (let x = 12; x <= 96; x += 12) fencePosts.push(prep(new THREE.CylinderGeometry(0.11, 0.11, 3.3, 6), [x, 1.65, 24]));
  fencePosts.push(prep(new THREE.BoxGeometry(114, 0.12, 0.12), [39, 3.2, -62]));
  fencePosts.push(prep(new THREE.BoxGeometry(0.12, 0.12, 86), [-18, 3.2, -19]));
  fencePosts.push(prep(new THREE.BoxGeometry(0.12, 0.12, 86), [96, 3.2, -19]));
  fencePosts.push(prep(new THREE.BoxGeometry(84, 0.12, 0.12), [54, 3.2, 24]));

  cachedWingGeos = {
    concrete: mergeBucket(concrete),
    timber: mergeBucket(timber),
    snow: mergeBucket(snow),
    darkMetal: mergeBucket(darkMetal),
    warmWindows: mergeBucket(warmWindows),
    floodHeads: mergeBucket(floodHeads),
    pineFoliage: mergeBucket(pineFol),
    pineSnow: mergeBucket(pineSn),
    fencePosts: mergeBucket(fencePosts),
    carryCrate: new RoundedBoxGeometry(0.76, 0.56, 0.7, 2, 0.07),
  };
  return cachedWingGeos;
}

const S1_FENCE_PANELS: ReadonlyArray<{ pos: [number, number, number]; size: [number, number]; rotY: number }> = [
  { pos: [39, 1.6, -62], size: [114, 3.2], rotY: 0 },
  { pos: [-18, 1.6, -19], size: [86, 3.2], rotY: Math.PI / 2 },
  { pos: [96, 1.6, -19], size: [86, 3.2], rotY: Math.PI / 2 },
  { pos: [54, 1.6, 24], size: [84, 3.2], rotY: 0 },
];

interface WingNpcDef {
  role: 'warmer' | 'carrier' | 'medic' | 'roamer';
  vest: string;
  pts: ReadonlyArray<[number, number]>;
}

const WING_NPCS: ReadonlyArray<WingNpcDef> = [
  { role: 'warmer', vest: '#f97316', pts: [[54, -4.4]] },
  { role: 'warmer', vest: '#a855f7', pts: [[50.6, -8]] },
  { role: 'carrier', vest: '#eab308', pts: [[68, -18.5], [38, -20.0]] }, // Dining Hall <-> Dorm
  { role: 'medic', vest: '#f43f5e', pts: [[34, 11], [42, 9], [36, 13]] }, // Medical First-Aid Tent
  { role: 'roamer', vest: '#38bdf8', pts: [[60, 6], [64, -8], [72, -12], [58, -14]] }, // Barn & Fire Pit
  { role: 'roamer', vest: '#10b981', pts: [[24, -18], [26, -34], [46, -42], [68, -42]] }, // North trail
];

interface WingNpcState {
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
}

function makeCrossTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(50, 22, 28, 84);
  ctx.fillRect(22, 50, 84, 28);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDiningSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 104);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 36px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DINING HALL — SOUP KITCHEN', 256, 56);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shortestAngleLerp(c: number, t: number, a: number): number {
  let d = (t - c) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return c + d * a;
}

/**
 * Expanded East & North Pine Ridge Sanctuary Wing for Shelter S1 (52, -352).
 * Zero extra real PointLights; merged material buckets; 6 extra stateful NPCs.
 */
/**
 * Reusable standalone S1 Pine Ridge Sanctuary expansion wing for the 3D Model Viewer.
 * Reuses the exact cached merged geometries and textures from the live game.
 */
export function ShelterS1WingDiorama({ fireOn = true }: { fireOn?: boolean }) {
  const sTex = useMemo(() => getShelterTextures(), []);
  const hTex = useMemo(() => getHubTextures(), []);
  const geos = useMemo(() => getWingGeos(), []);
  const diningSign = useMemo(() => makeDiningSignTex(), []);
  const crossTex = useMemo(() => makeCrossTex(), []);
  const flameRef = useRef<THREE.Group | null>(null);

  useFrame((state) => {
    const fl = flameRef.current;
    if (fl) {
      const t = state.clock.elapsedTime;
      fl.scale.set(1, 0.9 + Math.sin(t * 13) * 0.14 + Math.cos(t * 20) * 0.06, 1);
    }
  });

  return (
    <group>
      <mesh position={[56, 0.08, -19]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 86]} />
        <meshStandardMaterial color="#b4c6d9" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.08, -38]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[36, 48]} />
        <meshStandardMaterial color="#b4c6d9" roughness={0.94} />
      </mesh>
      <mesh position={[39, 0.12, 16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[62, 8]} />
        <meshStandardMaterial color="#2f3b4c" roughness={0.88} />
      </mesh>
      <mesh position={[54, 0.12, -16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[92, 6]} />
        <meshStandardMaterial color="#2f3b4c" roughness={0.88} />
      </mesh>
      <mesh position={[38, 3.3, -28]} castShadow receiveShadow>
        <boxGeometry args={[20, 6.6, 10]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
      </mesh>
      <mesh position={[68, 2.2, -26]} castShadow receiveShadow>
        <boxGeometry args={[22, 4.4, 12]} />
        <meshStandardMaterial map={sTex.brick} roughness={0.9} />
      </mesh>
      <mesh position={[68, 5.9, -26]} castShadow receiveShadow>
        <boxGeometry args={[22, 3.0, 12]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
      </mesh>
      <mesh position={[68, 6.2, -19.9]}>
        <planeGeometry args={[12.5, 2.3]} />
        <meshStandardMaterial map={diningSign} roughness={0.6} />
      </mesh>
      <mesh position={[36, 2.2, 4]} castShadow receiveShadow>
        <cylinderGeometry args={[4.4, 6.4, 4.4, 4]} />
        <meshStandardMaterial color="#e2e8f0" emissive="#fef3c7" emissiveIntensity={0.22} roughness={0.88} />
      </mesh>
      <mesh position={[36, 2.4, 8.65]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial map={crossTex} />
      </mesh>
      <mesh position={[74, 3.0, 4]} castShadow receiveShadow>
        <boxGeometry args={[16, 6.0, 10]} />
        <meshStandardMaterial map={sTex.woodSiding} color="#8f7259" roughness={0.88} />
      </mesh>
      {fireOn && (
        <>
          <group position={[54, 0.75, -8]}>
            <group ref={flameRef}>
              <mesh position={[0, 0.55, 0]}><coneGeometry args={[0.7, 1.35, 7]} /><meshBasicMaterial color="#ff7700" /></mesh>
              <mesh position={[0, 0.44, 0]}><coneGeometry args={[0.42, 0.95, 6]} /><meshBasicMaterial color="#fde047" /></mesh>
            </group>
          </group>
          <mesh position={[54, 0.16, -8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[16, 16]} />
            <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </>
      )}
      <mesh geometry={geos.concrete} receiveShadow><meshStandardMaterial color="#80868c" roughness={0.88} /></mesh>
      <mesh geometry={geos.timber} castShadow><meshStandardMaterial color="#5c4230" roughness={0.88} /></mesh>
      <mesh geometry={geos.snow}><meshStandardMaterial color="#d5e1ec" roughness={0.94} /></mesh>
      <mesh geometry={geos.darkMetal} castShadow><meshStandardMaterial color="#24292e" roughness={0.56} metalness={0.76} /></mesh>
      <mesh geometry={geos.warmWindows}><meshBasicMaterial color="#ffd580" /></mesh>
      <mesh geometry={geos.floodHeads}><meshBasicMaterial color="#ffb84d" /></mesh>
      <mesh geometry={geos.pineFoliage} castShadow><meshLambertMaterial color="#165b33" flatShading /></mesh>
      <mesh geometry={geos.pineSnow}><meshLambertMaterial color="#dbeafe" flatShading /></mesh>
      <mesh geometry={geos.fencePosts}><meshStandardMaterial color="#7a858d" roughness={0.4} metalness={0.8} /></mesh>
      {S1_FENCE_PANELS.map((fp, i) => (
        <mesh key={i} position={fp.pos} rotation={[0, fp.rotY, 0]}>
          <planeGeometry args={fp.size} />
          <meshStandardMaterial map={hTex.chainLink} transparent alphaTest={0.35} side={THREE.DoubleSide} roughness={0.45} />
        </mesh>
      ))}
      {S1_FLOODS.map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.17, lz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[24, 24]} />
          <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.36} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function ShelterS1Expansion() {
  const sTex = useMemo(() => getShelterTextures(), []);
  const hTex = useMemo(() => getHubTextures(), []);
  const vTex = useMemo(() => getVanTextures(), []);
  const geos = useMemo(() => getWingGeos(), []);
  const crossTex = useMemo(() => makeCrossTex(), []);
  const diningSign = useMemo(() => makeDiningSignTex(), []);

  const flameRef = useRef<THREE.Group>(null);
  const smokeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const npcRefs = useRef<Array<THREE.Group | null>>([]);
  const boxRefs = useRef<Array<THREE.Mesh | null>>([]);

  const npcStatesRef = useRef<WingNpcState[]>(
    WING_NPCS.map((d) => ({
      x: d.pts[0][0],
      z: d.pts[0][1],
      tx: d.pts[Math.min(1, d.pts.length - 1)][0],
      tz: d.pts[Math.min(1, d.pts.length - 1)][1],
      yaw: 0,
      phase: 'pause',
      timer: Math.random() * 2.5,
      speed: 2.0 + Math.random() * 1.1,
      hasCargo: d.role === 'carrier',
      carryingOut: true,
    }))
  );

  const gy = getTerrainHeight(NODES.S1.x, NODES.S1.z);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (flameRef.current) {
      const f = 0.88 + Math.sin(t * 13) * 0.16 + Math.cos(t * 19) * 0.05;
      flameRef.current.scale.set(1, f, 1);
    }

    for (let i = 0; i < 4; i++) {
      const m = smokeRefs.current[i];
      if (!m) continue;
      const u = (t * 0.34 + i * 0.25) % 1;
      m.position.set(62 + Math.sin(t * 0.9 + i) * 0.7 + u * 2.0, 12.2 + u * 6.5, -28 + u * 0.8);
      m.scale.setScalar(0.6 + u * 1.4);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.25;
    }

    for (let i = 0; i < WING_NPCS.length; i++) {
      const grp = npcRefs.current[i];
      const box = boxRefs.current[i];
      const def = WING_NPCS[i];
      const st = npcStatesRef.current[i];
      if (!grp) continue;

      if (def.role === 'warmer') {
        grp.position.set(st.x, 0.1, st.z);
        grp.rotation.y = Math.atan2(-(54 - st.x), -(-8 - st.z)) + Math.sin(t * 1.4 + i) * 0.24;
      } else if (st.phase === 'pause') {
        st.timer -= dt;
        grp.position.set(st.x, 0.1, st.z);
        grp.rotation.y = st.yaw + Math.sin(t * 1.1 + i) * 0.2;
        if (st.timer <= 0) {
          st.phase = 'walk';
          if (def.role === 'carrier') {
            const target = st.carryingOut ? def.pts[1] : def.pts[0];
            st.tx = target[0];
            st.tz = target[1];
            st.hasCargo = st.carryingOut;
          } else {
            const pt = def.pts[Math.floor(Math.random() * def.pts.length)];
            st.tx = pt[0] + (Math.random() - 0.5) * 1.8;
            st.tz = pt[1] + (Math.random() - 0.5) * 1.8;
          }
        }
      } else {
        const dx = st.tx - st.x;
        const dz = st.tz - st.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) {
          st.phase = 'pause';
          st.timer = 2.8 + Math.random() * 4.2;
          if (def.role === 'carrier') {
            if (st.carryingOut) st.hasCargo = false;
            st.carryingOut = !st.carryingOut;
          }
        } else {
          st.yaw = shortestAngleLerp(st.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 8));
          st.x += (dx / dist) * st.speed * dt;
          st.z += (dz / dist) * st.speed * dt;
          grp.position.set(st.x, 0.1 + Math.abs(Math.sin(t * 6.0 + i)) * 0.11, st.z);
          grp.rotation.y = st.yaw;
        }
      }
      if (box) box.visible = st.hasCargo;
    }
  });

  return (
    <group position={[NODES.S1.x, gy, NODES.S1.z]}>
      {/* Snow-dusted East & North Sanctuary Yard Slab + Internal Drive-Through Loop */}
      <mesh position={[56, 0.08, -19]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 86]} />
        <meshStandardMaterial color="#b4c6d9" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.08, -38]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[36, 48]} />
        <meshStandardMaterial color="#b4c6d9" roughness={0.94} />
      </mesh>
      {/* Internal drive-through gravel/asphalt loop */}
      <mesh position={[39, 0.12, 16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[62, 8]} />
        <meshStandardMaterial color="#2f3b4c" roughness={0.88} />
      </mesh>
      <mesh position={[54, 0.12, -16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[92, 6]} />
        <meshStandardMaterial color="#2f3b4c" roughness={0.88} />
      </mesh>

      {/* Dormitory Cabin [38, -28] */}
      <mesh position={[38, 3.3, -28]} castShadow receiveShadow>
        <boxGeometry args={[20, 6.6, 10]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
      </mesh>

      {/* Soup Kitchen / Dining Hall [68, -26] */}
      <mesh position={[68, 2.2, -26]} castShadow receiveShadow>
        <boxGeometry args={[22, 4.4, 12]} />
        <meshStandardMaterial map={sTex.brick} roughness={0.9} />
      </mesh>
      <mesh position={[68, 5.9, -26]} castShadow receiveShadow>
        <boxGeometry args={[22, 3.0, 12]} />
        <meshStandardMaterial map={sTex.woodSiding} roughness={0.86} />
      </mesh>
      <mesh position={[68, 6.2, -19.9]}>
        <planeGeometry args={[12.5, 2.3]} />
        <meshStandardMaterial map={diningSign} roughness={0.6} />
      </mesh>

      {/* Medical / First-Aid Tent [36, 4] */}
      <mesh position={[36, 2.2, 4]} castShadow receiveShadow>
        <cylinderGeometry args={[4.4, 6.4, 4.4, 4]} />
        <meshStandardMaterial color="#e2e8f0" emissive="#fef3c7" emissiveIntensity={0.22} roughness={0.88} />
      </mesh>
      <mesh position={[36, 2.4, 8.65]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial map={crossTex} />
      </mesh>

      {/* Wood-Storage Barn [74, 4] */}
      <mesh position={[74, 3.0, 4]} castShadow receiveShadow>
        <boxGeometry args={[16, 6.0, 10]} />
        <meshStandardMaterial map={sTex.woodSiding} color="#8f7259" roughness={0.88} />
      </mesh>

      {/* Second Fire Pit Courtyard [54, -8] */}
      <group position={[54, 0.75, -8]}>
        <group ref={flameRef}>
          <mesh position={[0, 0.55, 0]}><coneGeometry args={[0.7, 1.35, 7]} /><meshBasicMaterial color="#ff7700" /></mesh>
          <mesh position={[0, 0.44, 0]}><coneGeometry args={[0.42, 0.95, 6]} /><meshBasicMaterial color="#fde047" /></mesh>
        </group>
      </group>
      <mesh position={[54, 0.16, -8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 16]} />
        <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {/* Rising Dining Hall Chimney Smoke */}
      {[0, 1, 2, 3].map((pi) => (
        <mesh key={pi} ref={(el) => { smokeRefs.current[pi] = el; }} position={[62, 12.2 + pi * 1.4, -28]}>
          <sphereGeometry args={[0.55, 7, 7]} />
          <meshBasicMaterial color="#dbeafe" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}

      {/* Merged Static Detail Buckets */}
      <mesh geometry={geos.concrete} receiveShadow><meshStandardMaterial color="#80868c" roughness={0.88} /></mesh>
      <mesh geometry={geos.timber} castShadow><meshStandardMaterial color="#5c4230" roughness={0.88} /></mesh>
      <mesh geometry={geos.snow}><meshStandardMaterial color="#d5e1ec" roughness={0.94} /></mesh>
      <mesh geometry={geos.darkMetal} castShadow><meshStandardMaterial color="#24292e" roughness={0.56} metalness={0.76} /></mesh>
      <mesh geometry={geos.warmWindows}><meshBasicMaterial color="#ffd580" /></mesh>
      <mesh geometry={geos.floodHeads}><meshBasicMaterial color="#ffb84d" /></mesh>
      <mesh geometry={geos.pineFoliage} castShadow><meshLambertMaterial color="#165b33" flatShading /></mesh>
      <mesh geometry={geos.pineSnow}><meshLambertMaterial color="#dbeafe" flatShading /></mesh>
      <mesh geometry={geos.fencePosts}><meshStandardMaterial color="#7a858d" roughness={0.4} metalness={0.8} /></mesh>

      {/* Outer Sanctuary Chain-Link Perimeter Fence */}
      {S1_FENCE_PANELS.map((fp, i) => (
        <mesh key={i} position={fp.pos} rotation={[0, fp.rotY, 0]}>
          <planeGeometry args={fp.size} />
          <meshStandardMaterial map={hTex.chainLink} transparent alphaTest={0.35} side={THREE.DoubleSide} roughness={0.45} />
        </mesh>
      ))}

      {/* Floodlight Ground Glow Decals (Zero Real PointLights!) */}
      {S1_FLOODS.map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.17, lz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[24, 24]} />
          <meshBasicMaterial map={hTex.sodiumGlow} transparent opacity={0.36} depthWrite={false} />
        </mesh>
      ))}

      {/* 6 Extra Stateful NPCs */}
      {WING_NPCS.map((def, i) => (
        <group key={i} ref={(el) => { npcRefs.current[i] = el; }} position={[def.pts[0][0], 0.1, def.pts[0][1]]}>
          <mesh position={[0, 1.05, 0]} castShadow><boxGeometry args={[0.78, 1.05, 0.56]} /><meshLambertMaterial color={def.vest} /></mesh>
          <mesh position={[0, 1.85, 0]}><boxGeometry args={[0.52, 0.52, 0.52]} /><meshLambertMaterial color="#fde68a" /></mesh>
          <mesh position={[0, 2.15, 0]}><boxGeometry args={[0.58, 0.2, 0.58]} /><meshLambertMaterial color="#1e293b" /></mesh>
          {def.role === 'carrier' && (
            <mesh ref={(el) => { boxRefs.current[i] = el; }} geometry={geos.carryCrate} position={[0, 1.1, -0.68]}>
              <meshStandardMaterial map={vTex.bundles.blankets} roughness={0.78} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
