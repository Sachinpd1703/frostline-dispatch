import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Bundle } from '../../types/game';
import { getVanTextures } from './vanTextures';

export interface DeliveryVanHandle {
  tiltGroup: THREE.Group | null;
  leftDoorPivot: THREE.Group | null;
  rightDoorPivot: THREE.Group | null;
  wheelPivots: Array<THREE.Group | null>;
  wheelSpinGroups: Array<THREE.Group | null>;
  beaconMat: THREE.MeshStandardMaterial | null;
  beaconGlowSprite: THREE.Sprite | null;
  beaconGlowMat: THREE.SpriteMaterial | null;
  brakeMat: THREE.MeshStandardMaterial | null;
  headlightMat: THREE.MeshStandardMaterial | null;
  fogMat: THREE.MeshStandardMaterial | null;
  ledBarMat: THREE.MeshStandardMaterial | null;
}

interface SharedVanGeometries {
  bodyPaint: THREE.BufferGeometry;
  darkMetal: THREE.BufferGeometry;
  silver: THREE.BufferGeometry;
  rubber: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  snowCap: THREE.BufferGeometry;
  jerryRed: THREE.BufferGeometry;
  crateBlue: THREE.BufferGeometry;
  crateOlive: THREE.BufferGeometry;
  tarpOrange: THREE.BufferGeometry;
  ledBarWhite: THREE.BufferGeometry;
  headlights: THREE.BufferGeometry;
  fogLights: THREE.BufferGeometry;
  tailLights: THREE.BufferGeometry;
  turnLights: THREE.BufferGeometry;
  leftDoorPaint: THREE.BufferGeometry;
  leftDoorGlass: THREE.BufferGeometry;
  leftDoorSpareTire: THREE.BufferGeometry;
  leftDoorSpareRim: THREE.BufferGeometry;
  rightDoorPaint: THREE.BufferGeometry;
  rightDoorGlass: THREE.BufferGeometry;
  chevronBox: THREE.BufferGeometry;
  decalPlane: THREE.BufferGeometry;
  platePlane: THREE.BufferGeometry;
  wheelTire: THREE.BufferGeometry;
  wheelRim: THREE.BufferGeometry;
  wheelChains: THREE.BufferGeometry;
  bundleBox: THREE.BufferGeometry;
  slotGuide: THREE.BufferGeometry;
}

let cachedGeos: SharedVanGeometries | null = null;

/** Normalizes any BufferGeometry to non-indexed {position, normal} so mergeGeometries never mismatches */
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
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge van geometry bucket');
  }
  return merged;
}

function getSharedVanGeometries(): SharedVanGeometries {
  if (cachedGeos) return cachedGeos;

  // 1) Body paint (hollowed cargo shell so rear bay is truly open + sloped hood)
  const bodyPaintParts: THREE.BufferGeometry[] = [
    prep(new RoundedBoxGeometry(2.14, 0.16, 4.4, 3, 0.06), [0, 2.22, -0.15]), // roofPanel
    prep(new RoundedBoxGeometry(0.14, 1.48, 4.4, 2, 0.04), [-1.0, 1.48, -0.15]), // leftWall
    prep(new RoundedBoxGeometry(0.14, 1.48, 4.4, 2, 0.04), [1.0, 1.48, -0.15]), // rightWall
    prep(new RoundedBoxGeometry(2.12, 0.82, 0.18, 2, 0.04), [0, 1.12, 1.98]), // cabFrontWall
    prep(new RoundedBoxGeometry(2.04, 0.78, 1.15, 3, 0.12), [0, 1.06, 2.38], [0.08, 0, 0]), // sloped hood
  ];

  // 2) Dark metal (frame, bumpers, bull bar, rack, ladder, snorkel, mirrors, undercarriage, grille backing)
  const darkMetalParts: THREE.BufferGeometry[] = [
    prep(new RoundedBoxGeometry(2.14, 0.18, 4.4, 2, 0.04), [0, 0.74, -0.15]), // floorPanel
    prep(new RoundedBoxGeometry(2.26, 0.3, 0.38, 2, 0.05), [0, 0.68, 2.98]), // frontBumper
    prep(new THREE.BoxGeometry(1.08, 0.36, 0.09), [0, 1.06, 2.935]), // grilleBg
    prep(new RoundedBoxGeometry(2.22, 0.24, 0.28, 2, 0.04), [0, 0.68, -2.42]), // rearBumper
    prep(new THREE.BoxGeometry(0.18, 0.14, 0.28), [0, 0.56, -2.56]), // tow hitch
    prep(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 12), [0, 0.84, 3.1], [0, 0, Math.PI / 2]), // winchDrum
    prep(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 10), [0, 1.38, 3.06], [0, 0, Math.PI / 2]), // bullBarTop
    // Raised windshield snorkel on driver A-pillar
    prep(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 10), [1.11, 1.88, 1.85], [-0.18, 0, 0]),
    prep(new RoundedBoxGeometry(0.14, 0.16, 0.22, 2, 0.03), [1.11, 2.48, 1.74]),
    // Fuel cap
    prep(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), [-1.08, 1.12, -0.78], [0, 0, Math.PI / 2]),
  ];
  for (let s = -2; s <= 2; s++) {
    darkMetalParts.push(prep(new THREE.BoxGeometry(1.04, 0.03, 0.11), [0, 1.06 + s * 0.07, 2.94]));
  }
  for (const bx of [-0.56, 0.56]) {
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.042, 0.042, 0.74, 10), [bx, 1.05, 3.06]));
  }
  for (const wx of [-0.42, 0.42]) {
    darkMetalParts.push(prep(new THREE.BoxGeometry(0.55, 0.03, 0.03), [wx, 1.5, 2.18], [0, 0, -0.12]));
  }
  for (const sx of [-1.07, 1.07]) {
    for (const sz of [-1.4, 1.55]) {
      darkMetalParts.push(
        prep(
          new THREE.TorusGeometry(0.49, 0.058, 6, 14, Math.PI),
          [sx, 0.48, sz],
          [0, Math.PI / 2, 0]
        )
      );
    }
  }
  for (const sx of [-1.1, 1.1]) {
    darkMetalParts.push(prep(new RoundedBoxGeometry(0.18, 0.08, 1.95, 2, 0.02), [sx, 0.52, 0.08])); // running board
    darkMetalParts.push(prep(new THREE.BoxGeometry(0.02, 1.25, 0.02), [sx * 0.99, 1.38, 0.85])); // door seam
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), [sx * 1.12, 1.7, 1.66], [0, 0, Math.PI / 2]));
    darkMetalParts.push(prep(new RoundedBoxGeometry(0.08, 0.28, 0.16, 2, 0.02), [sx * 1.26, 1.74, 1.66]));
  }
  // Roof rack cage (centered at [0, 2.38, -0.32])
  for (const rz of [-1.62, 1.62]) {
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.028, 0.028, 1.84, 8), [0, 2.56, -0.32 + rz], [0, 0, Math.PI / 2]));
  }
  for (const rx of [-0.92, 0.92]) {
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.028, 0.028, 3.25, 8), [rx, 2.56, -0.32], [Math.PI / 2, 0, 0]));
    for (const rz of [-1.4, 0, 1.4]) {
      darkMetalParts.push(prep(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 6), [rx, 2.44, -0.32 + rz]));
    }
  }
  // Undercarriage ladder rails, axles & differentials
  for (const cx of [-0.52, 0.52]) {
    darkMetalParts.push(prep(new THREE.BoxGeometry(0.14, 0.16, 4.1), [cx, 0.54, 0.05]));
  }
  for (const az of [1.55, -1.4]) {
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), [0, 0.46, az], [0, 0, Math.PI / 2]));
    darkMetalParts.push(prep(new THREE.SphereGeometry(0.16, 8, 8), [0.1, 0.46, az]));
  }
  // Left-rear utility ladder (positioned at [-1.12, 1.48, -1.75], rotated Y = +PI/2)
  for (const lx of [-0.18, 0.18]) {
    darkMetalParts.push(prep(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 8), [-1.12, 1.48, -1.75 - lx]));
  }
  for (let i = 0; i < 6; i++) {
    darkMetalParts.push(
      prep(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), [-1.12, 1.48 - 0.62 + i * 0.25, -1.75], [Math.PI / 2, 0, 0])
    );
  }

  // 3) Silver trim (grille frame, skid plate, winch plate, shackles, handles, exhaust)
  const silverParts: THREE.BufferGeometry[] = [
    prep(new RoundedBoxGeometry(1.18, 0.44, 0.08, 2, 0.02), [0, 1.06, 2.93]), // grilleFrame
    prep(new THREE.BoxGeometry(1.2, 0.06, 0.52), [0, 0.48, 2.75], [-0.38, 0, 0]), // skidPlate
    prep(new THREE.BoxGeometry(0.56, 0.18, 0.22), [0, 0.76, 3.12]), // winchPlate
    prep(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), [0.68, 0.42, -1.65], [Math.PI / 2, 0, 0]), // exhaust
  ];
  for (const tx of [-0.42, 0.42]) {
    silverParts.push(prep(new THREE.TorusGeometry(0.06, 0.018, 6, 12), [tx, 0.68, 3.18]));
  }
  for (const rx of [-0.52, 0.52]) {
    silverParts.push(prep(new THREE.TorusGeometry(0.055, 0.016, 6, 12), [rx, 0.68, -2.56]));
  }
  for (const sx of [-1.1, 1.1]) {
    silverParts.push(prep(new RoundedBoxGeometry(0.05, 0.05, 0.18, 1, 0.01), [sx * 1.0, 1.38, 1.02]));
  }

  // 4) Rubber (mudflaps + cargo bay interior mat)
  const rubberParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(1.86, 0.04, 2.45), [0, 0.84, -1.1]),
  ];
  for (const sx of [-1.1, 1.1]) {
    for (const mz of [1.02, -1.92]) {
      rubberParts.push(prep(new THREE.BoxGeometry(0.32, 0.34, 0.04), [sx * 0.94, 0.34, mz]));
    }
  }

  // 5) Glass (windshield + side cab windows)
  const glassParts: THREE.BufferGeometry[] = [
    prep(new THREE.BoxGeometry(1.82, 0.72, 0.08), [0, 1.82, 2.02], [-0.32, 0, 0]),
    prep(new THREE.BoxGeometry(0.05, 0.56, 0.98), [-1.06, 1.78, 1.38]),
    prep(new THREE.BoxGeometry(0.05, 0.56, 0.98), [1.06, 1.78, 1.38]),
  ];

  // 6) Snow caps on roof & hood
  const snowCapParts: THREE.BufferGeometry[] = [
    prep(new RoundedBoxGeometry(1.86, 0.06, 3.8, 2, 0.03), [0, 2.31, -0.2]),
    prep(new RoundedBoxGeometry(1.75, 0.04, 0.75, 2, 0.02), [0, 1.46, 2.32], [0.08, 0, 0]),
  ];

  // 7) Roof rack gear
  const jerryRed = mergeBucket([
    prep(new RoundedBoxGeometry(0.32, 0.42, 0.22, 2, 0.03), [-0.5, 2.52, 0.35]),
    prep(new RoundedBoxGeometry(0.32, 0.42, 0.22, 2, 0.03), [-0.1, 2.52, 0.35]),
  ]);
  const crateBlue = prep(new RoundedBoxGeometry(0.72, 0.36, 0.92, 2, 0.04), [0.46, 2.48, -0.35]);
  const crateOlive = prep(new RoundedBoxGeometry(0.72, 0.36, 0.92, 2, 0.04), [-0.42, 2.48, -0.95]);
  const tarpOrange = prep(new THREE.CylinderGeometry(0.14, 0.14, 1.25, 12), [0.05, 2.44, -1.48], [0, 0, Math.PI / 2]);

  // 8) Emissive lamp clusters merged by color
  const ledBarWhite = mergeBucket([
    prep(new THREE.BoxGeometry(1.52, 0.1, 0.1), [0, 2.48, 1.28]), // front roof LED bar
    prep(new THREE.BoxGeometry(0.16, 0.1, 0.08), [-0.58, 2.44, -1.94]), // rear work light L
    prep(new THREE.BoxGeometry(0.16, 0.1, 0.08), [0.58, 2.44, -1.94]), // rear work light R
    prep(new THREE.BoxGeometry(0.12, 0.08, 0.12), [-0.98, 0.92, -2.36]), // reverse L
    prep(new THREE.BoxGeometry(0.12, 0.08, 0.12), [0.98, 0.92, -2.36]), // reverse R
    prep(new THREE.BoxGeometry(0.46, 0.05, 0.2), [0, 2.13, -1.2]), // interior dome strip
  ]);
  const headlights = mergeBucket([
    prep(new THREE.BoxGeometry(0.34, 0.22, 0.08), [-0.76, 1.12, 2.95]),
    prep(new THREE.BoxGeometry(0.34, 0.22, 0.08), [0.76, 1.12, 2.95]),
  ]);
  const fogLights = mergeBucket([
    prep(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14), [-0.26, 1.02, 3.1], [Math.PI / 2, 0, 0]),
    prep(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14), [0.26, 1.02, 3.1], [Math.PI / 2, 0, 0]),
  ]);
  const tailLights = mergeBucket([
    prep(new THREE.BoxGeometry(0.12, 0.22, 0.12), [-0.98, 1.22, -2.36]),
    prep(new THREE.BoxGeometry(0.12, 0.22, 0.12), [0.98, 1.22, -2.36]),
  ]);
  const turnLights = mergeBucket([
    prep(new THREE.BoxGeometry(0.12, 0.11, 0.12), [-0.98, 1.04, -2.36]),
    prep(new THREE.BoxGeometry(0.12, 0.11, 0.12), [0.98, 1.04, -2.36]),
  ]);

  // 9) Wheels (shared tire, rim, snow chains merged per material)
  const wheelTire = prep(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 18), undefined, [0, 0, Math.PI / 2]);
  const wheelRim = prep(new THREE.CylinderGeometry(0.25, 0.25, 0.38, 12), undefined, [0, 0, Math.PI / 2]);
  const chainParts: THREE.BufferGeometry[] = [
    prep(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 8), undefined, [0, 0, Math.PI / 2]), // silver hub
  ];
  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * Math.PI * 2;
    chainParts.push(
      prep(
        new THREE.BoxGeometry(0.38, 0.03, 0.04),
        [0, Math.sin(ang) * 0.465, Math.cos(ang) * 0.465],
        [-ang, 0, 0]
      )
    );
  }

  cachedGeos = {
    bodyPaint: mergeBucket(bodyPaintParts),
    darkMetal: mergeBucket(darkMetalParts),
    silver: mergeBucket(silverParts),
    rubber: mergeBucket(rubberParts),
    glass: mergeBucket(glassParts),
    snowCap: mergeBucket(snowCapParts),
    jerryRed,
    crateBlue,
    crateOlive,
    tarpOrange,
    ledBarWhite,
    headlights,
    fogLights,
    tailLights,
    turnLights,
    leftDoorPaint: prep(new RoundedBoxGeometry(1.0, 1.38, 0.09, 2, 0.03), [0.5, 0, 0]),
    leftDoorGlass: prep(new THREE.BoxGeometry(0.68, 0.44, 0.11), [0.5, 0.32, 0]),
    leftDoorSpareTire: prep(new THREE.TorusGeometry(0.32, 0.12, 10, 18), [0.45, -0.06, -0.14]),
    leftDoorSpareRim: prep(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12), [0.45, -0.06, -0.14], [Math.PI / 2, 0, 0]),
    rightDoorPaint: prep(new RoundedBoxGeometry(1.0, 1.38, 0.09, 2, 0.03), [-0.5, 0, 0]),
    rightDoorGlass: prep(new THREE.BoxGeometry(0.68, 0.44, 0.11), [-0.5, 0.32, 0]),
    chevronBox: new THREE.BoxGeometry(0.92, 0.16, 0.11),
    decalPlane: new THREE.PlaneGeometry(3.45, 1.24),
    platePlane: new THREE.PlaneGeometry(0.42, 0.21),
    wheelTire,
    wheelRim,
    wheelChains: mergeBucket(chainParts),
    bundleBox: new RoundedBoxGeometry(0.62, 0.46, 0.68, 2, 0.06),
    slotGuide: new THREE.BoxGeometry(0.62, 0.02, 0.68),
  };

  return cachedGeos;
}

const WHEEL_COORDS: ReadonlyArray<[number, number, number]> = [
  [-1.04, 0.46, 1.55], // idx 0: Inspector FL -> world Front-Right (+X, -Z) after rotY=PI
  [1.04, 0.46, 1.55],  // idx 1: Inspector FR -> world Front-Left  (-X, -Z)
  [-1.04, 0.46, -1.4], // idx 2: Inspector RL -> world Rear-Right  (+X, +Z)
  [1.04, 0.46, -1.4],  // idx 3: Inspector RR -> world Rear-Left   (-X, +Z)
];

const CARGO_SLOTS: ReadonlyArray<[number, number, number]> = [
  [-0.38, 1.09, -1.18], // 0: bottom inner L
  [0.38, 1.09, -1.18],  // 1: bottom inner R
  [-0.38, 1.57, -1.18], // 2: top inner L
  [0.38, 1.57, -1.18],  // 3: top inner R
  [-0.38, 1.09, -1.86], // 4: bottom outer L
  [0.38, 1.09, -1.86],  // 5: bottom outer R
  [-0.38, 1.57, -1.86], // 6: top outer L
  [0.38, 1.57, -1.86],  // 7: top outer R
];

export interface DeliveryVanProps {
  variant?: 'local' | 'remote';
  cargo?: Bundle[];
  scale?: number;
}

/**
 * 60 FPS Frostline Dispatch Unit 04 Delivery Van.
 * Static subparts are merged per material and shared across local + remote vans.
 * Rotated Math.PI around Y so Inspector (+Z forward) matches game (-Z forward).
 */
export const DeliveryVan = forwardRef<DeliveryVanHandle, DeliveryVanProps>(
  function DeliveryVan({ variant = 'local', cargo = [], scale = 1.15 }, ref) {
    const geos = useMemo(() => getSharedVanGeometries(), []);
    const tex = useMemo(() => getVanTextures(), []);

    const tiltGroupRef = useRef<THREE.Group>(null);
    const leftDoorPivotRef = useRef<THREE.Group>(null);
    const rightDoorPivotRef = useRef<THREE.Group>(null);
    const wheelPivotRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
    const wheelSpinRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
    const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const beaconGlowSpriteRef = useRef<THREE.Sprite>(null);
    const beaconGlowMatRef = useRef<THREE.SpriteMaterial>(null);
    const brakeMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const headlightMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const fogMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const ledBarMatRef = useRef<THREE.MeshStandardMaterial>(null);

    const isRemote = variant === 'remote';
    const paintHex = isRemote ? '#5b21b6' : '#b0322c';
    const liveryL = isRemote ? tex.remoteLiveryLeft : tex.liveryLeft;
    const liveryR = isRemote ? tex.remoteLiveryRight : tex.liveryRight;
    const plateTex = isRemote ? tex.plateRemote : tex.plateLocal;

    useImperativeHandle(ref, () => ({
      get tiltGroup() { return tiltGroupRef.current; },
      get leftDoorPivot() { return leftDoorPivotRef.current; },
      get rightDoorPivot() { return rightDoorPivotRef.current; },
      get wheelPivots() { return wheelPivotRefs.current; },
      get wheelSpinGroups() { return wheelSpinRefs.current; },
      get beaconMat() { return beaconMatRef.current; },
      get beaconGlowSprite() { return beaconGlowSpriteRef.current; },
      get beaconGlowMat() { return beaconGlowMatRef.current; },
      get brakeMat() { return brakeMatRef.current; },
      get headlightMat() { return headlightMatRef.current; },
      get fogMat() { return fogMatRef.current; },
      get ledBarMat() { return ledBarMatRef.current; },
    }), []);

    return (
      <group rotation={[0, Math.PI, 0]} scale={scale}>
        {/* Sprung Body Tilt Group (roll, pitch, flat-tire lean & suspension bounce) */}
        <group ref={tiltGroupRef}>
          {/* Merged Static Material Buckets */}
          <mesh geometry={geos.bodyPaint} castShadow receiveShadow>
            <meshStandardMaterial color={paintHex} roughness={0.44} metalness={0.16} />
          </mesh>
          <mesh geometry={geos.darkMetal} castShadow receiveShadow>
            <meshStandardMaterial color="#232830" roughness={0.52} metalness={0.68} />
          </mesh>
          <mesh geometry={geos.silver}>
            <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.85} />
          </mesh>
          <mesh geometry={geos.rubber} receiveShadow>
            <meshStandardMaterial color="#171a1f" roughness={0.9} metalness={0.05} />
          </mesh>
          <mesh geometry={geos.glass}>
            <meshStandardMaterial color="#162636" roughness={0.12} metalness={0.78} transparent opacity={0.86} />
          </mesh>
          <mesh geometry={geos.snowCap}>
            <meshStandardMaterial color="#dde7f2" roughness={0.94} />
          </mesh>

          {/* Roof Rack Gear */}
          <mesh geometry={geos.jerryRed} castShadow>
            <meshStandardMaterial color="#d6362e" roughness={0.48} />
          </mesh>
          <mesh geometry={geos.crateBlue} castShadow>
            <meshStandardMaterial color="#4b5c6e" roughness={0.72} />
          </mesh>
          <mesh geometry={geos.crateOlive} castShadow>
            <meshStandardMaterial color="#5f6458" roughness={0.72} />
          </mesh>
          <mesh geometry={geos.tarpOrange} castShadow>
            <meshStandardMaterial color="#ea580c" roughness={0.85} />
          </mesh>

          {/* Emissive Exterior Lights (Zero Real PointLights/SpotLights!) */}
          <mesh geometry={geos.ledBarWhite}>
            <meshStandardMaterial ref={ledBarMatRef} color="#ffffff" emissive="#dbeeff" emissiveIntensity={2.6} />
          </mesh>
          <mesh geometry={geos.headlights}>
            <meshStandardMaterial ref={headlightMatRef} color="#fff5d6" emissive="#ffe4a3" emissiveIntensity={2.3} />
          </mesh>
          <mesh geometry={geos.fogLights}>
            <meshStandardMaterial ref={fogMatRef} color="#ffc857" emissive="#ffaa22" emissiveIntensity={2.4} />
          </mesh>
          <mesh geometry={geos.tailLights}>
            <meshStandardMaterial ref={brakeMatRef} color="#ef4444" emissive="#b91c1c" emissiveIntensity={1.3} />
          </mesh>
          <mesh geometry={geos.turnLights}>
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.1} />
          </mesh>

          {/* Warm Cargo Bay Interior Dome Glow Decal (Zero Real PointLight!) */}
          <mesh position={[0, 2.08, -1.25]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.6, 1.9]} />
            <meshBasicMaterial map={tex.domeGlow} transparent opacity={0.85} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.87, -1.35]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.7, 1.7]} />
            <meshBasicMaterial map={tex.domeGlow} transparent opacity={0.42} depthWrite={false} />
          </mesh>

          {/* Pulsing Amber Emergency Beacon + Billboard Glow Sprite */}
          <mesh position={[0, 2.54, -1.78]}>
            <cylinderGeometry args={[0.11, 0.14, 0.22, 12]} />
            <meshStandardMaterial ref={beaconMatRef} color="#ffa726" emissive="#ff9100" emissiveIntensity={2.8} />
          </mesh>
          <sprite ref={beaconGlowSpriteRef} position={[0, 2.6, -1.78]} scale={[1.8, 1.8, 1]}>
            <spriteMaterial ref={beaconGlowMatRef} map={tex.beaconGlow} transparent opacity={0.8} depthWrite={false} />
          </sprite>

          {/* Side Livery Decals (un-mirrored crisp lettering) */}
          <mesh geometry={geos.decalPlane} position={[-1.076, 1.46, -0.32]} rotation={[0, -Math.PI / 2, 0]}>
            <meshStandardMaterial map={liveryL} roughness={0.46} metalness={0.12} />
          </mesh>
          <mesh geometry={geos.decalPlane} position={[1.076, 1.46, -0.32]} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial map={liveryR} roughness={0.46} metalness={0.12} />
          </mesh>

          {/* Rear License Plate (FD-04 / FD-02) */}
          <mesh geometry={geos.platePlane} position={[0, 0.72, -2.57]} rotation={[0, Math.PI, 0]}>
            <meshStandardMaterial map={plateTex} roughness={0.4} />
          </mesh>

          {/* Twin Hinged Rear Cargo Doors (Spare Tire on Left Door, Windows & Hazard Chevrons) */}
          <group ref={leftDoorPivotRef} position={[-1.02, 1.48, -2.35]}>
            <mesh geometry={geos.leftDoorPaint} castShadow>
              <meshStandardMaterial color={paintHex} roughness={0.44} metalness={0.16} />
            </mesh>
            <mesh geometry={geos.leftDoorGlass}>
              <meshStandardMaterial color="#162636" roughness={0.12} metalness={0.78} transparent opacity={0.86} />
            </mesh>
            <mesh geometry={geos.chevronBox} position={[0.5, -0.52, 0]}>
              <meshStandardMaterial map={tex.chevrons} roughness={0.65} />
            </mesh>
            <mesh geometry={geos.leftDoorSpareTire} castShadow>
              <meshStandardMaterial color="#171a1f" roughness={0.9} metalness={0.05} />
            </mesh>
            <mesh geometry={geos.leftDoorSpareRim}>
              <meshStandardMaterial color="#232830" roughness={0.52} metalness={0.68} />
            </mesh>
          </group>

          <group ref={rightDoorPivotRef} position={[1.02, 1.48, -2.35]}>
            <mesh geometry={geos.rightDoorPaint} castShadow>
              <meshStandardMaterial color={paintHex} roughness={0.44} metalness={0.16} />
            </mesh>
            <mesh geometry={geos.rightDoorGlass}>
              <meshStandardMaterial color="#162636" roughness={0.12} metalness={0.78} transparent opacity={0.86} />
            </mesh>
            <mesh geometry={geos.chevronBox} position={[-0.5, -0.52, 0]}>
              <meshStandardMaterial map={tex.chevrons} roughness={0.65} />
            </mesh>
          </group>

          {/* 8 Dynamic Interior Cargo Bundle Slots (Inner Cab Wall -> Rear Door) */}
          {!isRemote &&
            CARGO_SLOTS.map(([px, py, pz], i) => {
              const item = cargo[i];
              return (
                <group key={i}>
                  <mesh
                    geometry={geos.bundleBox}
                    position={[px, py, pz]}
                    visible={Boolean(item)}
                    castShadow
                    receiveShadow
                  >
                    <meshStandardMaterial
                      map={item ? tex.bundles[item.category] : tex.bundles.blankets}
                      roughness={0.78}
                    />
                  </mesh>
                  {(i < 2 || i === 4 || i === 5) && (
                    <mesh geometry={geos.slotGuide} position={[px, 0.87, pz]}>
                      <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} wireframe />
                    </mesh>
                  )}
                </group>
              );
            })}
        </group>

        {/* 4 Rugged Wheels with Snow Chains (Planted Outside Body Tilt Group!) */}
        {WHEEL_COORDS.map(([wx, wy, wz], idx) => (
          <group
            key={idx}
            ref={(el) => { wheelPivotRefs.current[idx] = el; }}
            position={[wx, wy, wz]}
          >
            <group ref={(el) => { wheelSpinRefs.current[idx] = el; }}>
              <mesh geometry={geos.wheelTire} castShadow>
                <meshStandardMaterial color="#171a1f" roughness={0.9} metalness={0.05} />
              </mesh>
              <mesh geometry={geos.wheelRim}>
                <meshStandardMaterial color="#232830" roughness={0.52} metalness={0.68} />
              </mesh>
              <mesh geometry={geos.wheelChains}>
                <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.85} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    );
  }
);
