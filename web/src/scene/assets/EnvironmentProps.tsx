import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { liveSim } from '../liveSim';
import {
  BARRICADE_SPOTS,
  BRIDGE_DEFS,
  getTerrainHeight,
  getTerrainNormal,
  makeAllRoadsGeometries,
  makeVariableRibbonGeometry,
  NODES,
  PIER_DEFS,
  RIVER_SAMPLES,
  ROAD_EDGES,
  ROUNDABOUT_NODE_KEYS,
  SHELTER_PLAZAS,
  WATER_LEVEL,
  type BridgeDef,
  type NodeKey,
  type WorldLayout,
} from '../worldGen';
import { getProceduralTextures } from './proceduralTextures';

const SNOW_COUNT = 900;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _norm = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();
const _yawQuat = new THREE.Quaternion();
const _flatQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(251, 191, 36, 0.58)');
  grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.2)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeAoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  g.addColorStop(0, 'rgba(10, 18, 34, 0.44)');
  g.addColorStop(0.55, 'rgba(15, 25, 45, 0.22)');
  g.addColorStop(1, 'rgba(15, 25, 45, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeBarricadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#f97316';
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 14, 32);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Lightweight non-indexed BufferGeometry merger to keep multi-tier assets in 1 draw call */
function mergeNonIndexed(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIdx = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIdx) totalVerts += g.getAttribute('position').count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const g of nonIdx) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position').array as Float32Array;
    const n = g.getAttribute('normal').array as Float32Array;
    pos.set(p, off);
    norm.set(n, off);
    off += p.length;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return merged;
}

function makePineFoliageGeo(): THREE.BufferGeometry {
  const c1 = new THREE.ConeGeometry(3.6, 4.4, 7);
  c1.translate(0, 4.1, 0);
  const c2 = new THREE.ConeGeometry(2.8, 3.8, 7);
  c2.translate(0, 6.2, 0);
  c2.rotateY(0.45);
  const c3 = new THREE.ConeGeometry(1.9, 3.2, 7);
  c3.translate(0, 8.2, 0);
  c3.rotateY(0.9);
  return mergeNonIndexed([c1, c2, c3]);
}

function makePineSnowGeo(): THREE.BufferGeometry {
  const s1 = new THREE.ConeGeometry(3.05, 1.8, 7);
  s1.translate(0, 5.45, 0);
  const s2 = new THREE.ConeGeometry(2.3, 1.5, 7);
  s2.translate(0, 7.35, 0);
  s2.rotateY(0.45);
  const s3 = new THREE.ConeGeometry(1.55, 1.4, 7);
  s3.translate(0, 9.1, 0);
  s3.rotateY(0.9);
  return mergeNonIndexed([s1, s2, s3]);
}

function makeBirchGeo(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.18, 0.34, 7.2, 6);
  trunk.translate(0, 3.6, 0);
  const b1 = new THREE.CylinderGeometry(0.08, 0.14, 3.2, 5);
  b1.rotateZ(0.55);
  b1.translate(-0.75, 5.5, 0.15);
  const b2 = new THREE.CylinderGeometry(0.08, 0.14, 2.8, 5);
  b2.rotateZ(-0.52);
  b2.rotateY(0.6);
  b2.translate(0.7, 5.8, -0.2);
  const b3 = new THREE.CylinderGeometry(0.06, 0.11, 2.3, 5);
  b3.rotateX(0.5);
  b3.translate(0.05, 6.4, 0.6);
  return mergeNonIndexed([trunk, b1, b2, b3]);
}

/** Displaced 1240×1240 Natural Alpine Valley terrain with cliff/ridge vertex colors */
function makeTerrainGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1240, 1240, 112, 112);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color('#9cb4cf');
  const cHigh = new THREE.Color('#dcebfb');
  const cCliff = new THREE.Color('#4a5c72');
  const cBed = new THREE.Color('#344c69');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i);
    if (y < WATER_LEVEL - 0.15) {
      tmp.copy(cBed);
    } else {
      const hBlend = THREE.MathUtils.clamp((y - 1) / 18, 0, 1);
      tmp.lerpColors(cLow, cHigh, hBlend);
      if (ny < 0.89) {
        const rockBlend = THREE.MathUtils.clamp((0.89 - ny) / 0.2, 0, 0.88);
        tmp.lerp(cCliff, rockBlend);
      }
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Builds a smooth parabolic arched bridge deck matching exact bank heights hA -> hB */
function makeArchedBridgeDeckGeo(bd: BridgeDef): THREE.BufferGeometry {
  const segs = 14;
  const hw = bd.w * 0.5;
  const halfLen = bd.len * 0.5 + 8; // includes gentle bank approach ramps
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -halfLen + t * halfLen * 2;
    const yTop = bd.hA + (bd.hB - bd.hA) * t + Math.sin(t * Math.PI) * bd.archHeight + 0.39;
    const yBot = yTop - 0.9;
    // Top face vertices
    positions.push(-hw, yTop, z, hw, yTop, z);
    uvs.push(0, t * 2.5, 1, t * 2.5);
    // Side skirt vertices
    positions.push(-hw, yBot, z, hw, yBot, z);
    uvs.push(0, t * 2.5, 1, t * 2.5);

    if (i < segs) {
      const b = i * 4;
      const n = (i + 1) * 4;
      // Top surface
      indices.push(b, n, b + 1, b + 1, n, n + 1);
      // Left wall
      indices.push(b + 2, n + 2, b, b, n + 2, n);
      // Right wall
      indices.push(b + 1, n + 1, b + 3, b + 3, n + 1, n + 3);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function bridgeYAtLocalZ(bd: BridgeDef, lz: number): number {
  const halfLen = bd.len * 0.5 + 8;
  const t = Math.max(0, Math.min(1, (lz + halfLen) / (halfLen * 2)));
  return bd.hA + (bd.hB - bd.hA) * t + Math.sin(t * Math.PI) * bd.archHeight + 0.39;
}

const CROSSWALK_EDGES: Array<[NodeKey, NodeKey, number]> = [
  ['CV_NE', 'CA_N', 14],
  ['CV_S', 'CA_S', 14],
  ['CV_W', 'CA_SW', 14],
  ['CA_NE', 'S2_RD', 14],
  ['CB_E', 'CV_W', 16],
  ['EB_E', 'CA_NW', 16],
  ['M1', 'MK_E', 14],
  ['M1', 'MK_W', 14],
];

export function CameraSnow() {
  const ptsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 320;
      arr[i * 3 + 1] = Math.random() * 85;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 320;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const pts = ptsRef.current;
    if (!pts) return;
    const store = useGameStore.getState();
    const coldWave = store.meta?.coldWaveActive ?? false;
    const dt = Math.min(delta, 0.05);
    const speedY = coldWave ? 13.5 : 6.5;
    const driftX = coldWave ? 4.5 : 1.0;

    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      arr[idx] += driftX * dt;
      arr[idx + 1] -= speedY * dt;
      if (arr[idx + 1] < 0) arr[idx + 1] = 85;
      if (arr[idx] > 160) arr[idx] = -160;
    }
    attr.needsUpdate = true;
    const cx = store.freeCam ? liveSim.freeCamX : liveSim.vanX;
    const cz = store.freeCam ? liveSim.freeCamZ : liveSim.vanZ;
    const cy = Math.max(0, getTerrainHeight(cx, cz) - 2);
    pts.position.set(cx, cy, cz);
  });

  return (
    <points ref={ptsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={SNOW_COUNT} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#e8f2ff" size={0.55} transparent opacity={0.78} sizeAttenuation />
    </points>
  );
}

interface PeakInstance {
  x: number;
  z: number;
  r: number;
  h: number;
  rot: number;
  y: number;
}

export function EnvironmentProps({ layout }: { layout: WorldLayout }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const terrainGeo = useMemo(() => makeTerrainGeometry(), []);
  const roadGeos = useMemo(() => makeAllRoadsGeometries(), []);
  const glowTex = useMemo(() => makeGlowTexture(), []);
  const aoTex = useMemo(() => makeAoTexture(), []);
  const barricadeTex = useMemo(() => makeBarricadeTexture(), []);

  // Arched bridge geometries matching exact terrain banks
  const bridgeGeos = useMemo(() => BRIDGE_DEFS.map((bd) => makeArchedBridgeDeckGeo(bd)), []);

  // Active non-roundabout road junction nodes (skipping C1 roundabout CA_* nodes & off-road landmarks!)
  const junctionNodes = useMemo(() => {
    const map = new Map<NodeKey, number>();
    for (const e of ROAD_EDGES) {
      if (e.isRoundabout) continue;
      if (!ROUNDABOUT_NODE_KEYS.has(e.a)) {
        map.set(e.a, Math.max(map.get(e.a) ?? 0, e.w));
      }
      if (!ROUNDABOUT_NODE_KEYS.has(e.b)) {
        map.set(e.b, Math.max(map.get(e.b) ?? 0, e.w));
      }
    }
    return Array.from(map.entries()).map(([k, w]) => ({ x: NODES[k].x, z: NODES[k].z, w }));
  }, []);

  // Two-ring jagged snow-capped alpine mountains framing the valley!
  const { foothills, peaks } = useMemo(() => {
    let seed = 7711;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const fh: PeakInstance[] = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + (rnd() - 0.5) * 0.1;
      const dist = 660 + rnd() * 110;
      const h = 42 + rnd() * 44;
      fh.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        r: 72 + rnd() * 48,
        h,
        rot: rnd() * Math.PI * 2,
        y: h * 0.34,
      });
    }
    const pk: PeakInstance[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
      const dist = 820 + rnd() * 170;
      const h = 95 + rnd() * 95;
      pk.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        r: 105 + rnd() * 68,
        h,
        rot: rnd() * Math.PI * 2,
        y: h * 0.42,
      });
    }
    return { foothills: fh, peaks: pk };
  }, []);

  // River water sits sunken at WATER_LEVEL (-3.4 u) between carved rocky banks
  const riverBankGeo = useMemo(() => makeVariableRibbonGeometry(RIVER_SAMPLES, 14, WATER_LEVEL - 0.18, 36), []);
  const riverGeo = useMemo(() => makeVariableRibbonGeometry(RIVER_SAMPLES, 2, WATER_LEVEL, 48), []);

  const pineFoliageGeo = useMemo(() => makePineFoliageGeo(), []);
  const pineSnowGeo = useMemo(() => makePineSnowGeo(), []);
  const birchGeo = useMemo(() => makeBirchGeo(), []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const birchRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const boulderRef = useRef<THREE.InstancedMesh>(null);
  const floeRef = useRef<THREE.InstancedMesh>(null);
  const foothillRef = useRef<THREE.InstancedMesh>(null);
  const peakRef = useRef<THREE.InstancedMesh>(null);
  const peakSnowRef = useRef<THREE.InstancedMesh>(null);
  const driftRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const lampDecalRef = useRef<THREE.InstancedMesh>(null);
  const barricadeRef = useRef<THREE.InstancedMesh>(null);
  const shoulderCapRef = useRef<THREE.InstancedMesh>(null);
  const junctionPadRef = useRef<THREE.InstancedMesh>(null);
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const aoDecalRef = useRef<THREE.InstancedMesh>(null);

  const aoTotal = layout.buildings.length + layout.trees.length;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    tex.river.offset.y -= dt * 0.08;
  });

  useLayoutEffect(() => {
    // Ground-seated 3-tier pines
    layout.trees.forEach((p, idx) => {
      const gy = getTerrainHeight(p.x, p.z);
      _dummy.rotation.set(0, p.rot, 0);
      _dummy.position.set(p.x, gy + 1.45 * p.s, p.z);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x, gy - 0.15, p.z);
      _dummy.updateMatrix();
      leafRef.current?.setMatrixAt(idx, _dummy.matrix);
      _color.set(p.tint);
      leafRef.current?.setColorAt(idx, _color);
      capRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (leafRef.current) {
      leafRef.current.instanceMatrix.needsUpdate = true;
      if (leafRef.current.instanceColor) leafRef.current.instanceColor.needsUpdate = true;
    }
    if (capRef.current) capRef.current.instanceMatrix.needsUpdate = true;

    // Ground-contact AO decals under buildings + pine trees
    let aoIdx = 0;
    for (const b of layout.buildings) {
      const gy = getTerrainHeight(b.x, b.z);
      getTerrainNormal(b.x, b.z, _norm);
      _rotQuat.setFromUnitVectors(_up, _norm);
      _dummy.position.set(b.x, gy + 0.14, b.z);
      _dummy.quaternion.copy(_rotQuat).multiply(_flatQuat);
      _dummy.scale.set(b.w * 1.45, b.d * 1.45, 1);
      _dummy.updateMatrix();
      aoDecalRef.current?.setMatrixAt(aoIdx++, _dummy.matrix);
    }
    for (const t of layout.trees) {
      const gy = getTerrainHeight(t.x, t.z);
      getTerrainNormal(t.x, t.z, _norm);
      _rotQuat.setFromUnitVectors(_up, _norm);
      _dummy.position.set(t.x, gy + 0.14, t.z);
      _dummy.quaternion.copy(_rotQuat).multiply(_flatQuat);
      _dummy.scale.set(7.5 * t.s, 7.5 * t.s, 1);
      _dummy.updateMatrix();
      aoDecalRef.current?.setMatrixAt(aoIdx++, _dummy.matrix);
    }
    if (aoDecalRef.current) aoDecalRef.current.instanceMatrix.needsUpdate = true;

    layout.birches.forEach((b, idx) => {
      const gy = getTerrainHeight(b.x, b.z);
      _dummy.position.set(b.x, gy - 0.15, b.z);
      _dummy.scale.setScalar(b.s);
      _dummy.rotation.set(0, b.rot, 0);
      _dummy.updateMatrix();
      birchRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (birchRef.current) birchRef.current.instanceMatrix.needsUpdate = true;

    layout.shrubs.forEach((p, idx) => {
      const gy = getTerrainHeight(p.x, p.z);
      _dummy.position.set(p.x, gy + 0.4 * p.s, p.z);
      _dummy.scale.set(p.s * 1.2, p.s * 0.65, p.s * 1.2);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.updateMatrix();
      shrubRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (shrubRef.current) shrubRef.current.instanceMatrix.needsUpdate = true;

    layout.boulders.forEach((r, idx) => {
      const gy = getTerrainHeight(r.x, r.z);
      _dummy.position.set(r.x, gy + r.s * 0.25, r.z);
      _dummy.scale.set(r.s * 1.25, r.s * 0.8, r.s);
      _dummy.rotation.set(0.15, r.rot, 0.1);
      _dummy.updateMatrix();
      boulderRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (boulderRef.current) boulderRef.current.instanceMatrix.needsUpdate = true;

    layout.iceFloes.forEach((f, idx) => {
      _dummy.position.set(f.x, WATER_LEVEL + 0.08, f.z);
      _dummy.scale.set(f.sx, 0.18, f.sz);
      _dummy.rotation.set(0, f.rot, 0);
      _dummy.updateMatrix();
      floeRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (floeRef.current) floeRef.current.instanceMatrix.needsUpdate = true;

    // Two-ring jagged alpine mountains
    foothills.forEach((fh, idx) => {
      _dummy.position.set(fh.x, fh.y, fh.z);
      _dummy.scale.set(fh.r, fh.h, fh.r * 0.88);
      _dummy.rotation.set(0, fh.rot, 0);
      _dummy.updateMatrix();
      foothillRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (foothillRef.current) foothillRef.current.instanceMatrix.needsUpdate = true;

    peaks.forEach((pk, idx) => {
      _dummy.position.set(pk.x, pk.y, pk.z);
      _dummy.scale.set(pk.r, pk.h, pk.r * 0.92);
      _dummy.rotation.set(0, pk.rot, 0);
      _dummy.updateMatrix();
      peakRef.current?.setMatrixAt(idx, _dummy.matrix);

      // Snow crown perched on upper 38% of peak
      _dummy.position.set(pk.x, pk.y + pk.h * 0.31, pk.z);
      _dummy.scale.set(pk.r * 0.42, pk.h * 0.4, pk.r * 0.39);
      _dummy.updateMatrix();
      peakSnowRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (peakRef.current) peakRef.current.instanceMatrix.needsUpdate = true;
    if (peakSnowRef.current) peakSnowRef.current.instanceMatrix.needsUpdate = true;

    layout.drifts.forEach((d, idx) => {
      const gy = getTerrainHeight(d.x, d.z);
      _dummy.position.set(d.x, gy - 0.12, d.z);
      _dummy.scale.set(d.rx, d.ry, d.rz);
      _dummy.rotation.set(0, d.rot, 0);
      _dummy.updateMatrix();
      driftRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (driftRef.current) driftRef.current.instanceMatrix.needsUpdate = true;

    // Slope-tilted rounded snow shoulder caps + seamless junction pads
    junctionNodes.forEach((jn, idx) => {
      const gy = getTerrainHeight(jn.x, jn.z);
      getTerrainNormal(jn.x, jn.z, _norm);
      _rotQuat.setFromUnitVectors(_up, _norm);

      const jR = jn.w * 0.64;
      const shR = jR + 2.6;
      _dummy.position.set(jn.x, gy + 0.24, jn.z);
      _dummy.quaternion.copy(_rotQuat).multiply(_flatQuat);
      _dummy.scale.set(shR, shR, 1);
      _dummy.updateMatrix();
      shoulderCapRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(jn.x, gy + 0.36, jn.z);
      _dummy.scale.set(jR, jR, 1);
      _dummy.updateMatrix();
      junctionPadRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (shoulderCapRef.current) shoulderCapRef.current.instanceMatrix.needsUpdate = true;
    if (junctionPadRef.current) junctionPadRef.current.instanceMatrix.needsUpdate = true;

    // Slope-tilted crosswalks
    CROSSWALK_EDGES.forEach(([kA, kB, pull], idx) => {
      const a = NODES[kA];
      const b = NODES[kB];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const cx = b.x - (dx / len) * pull;
      const cz = b.z - (dz / len) * pull;
      const gy = getTerrainHeight(cx, cz);
      getTerrainNormal(cx, cz, _norm);
      _rotQuat.setFromUnitVectors(_up, _norm);
      _yawQuat.setFromAxisAngle(_up, Math.atan2(-dx, -dz));

      _dummy.position.set(cx, gy + 0.41, cz);
      _dummy.quaternion.copy(_rotQuat).multiply(_yawQuat).multiply(_flatQuat);
      _dummy.scale.set(11.0, 4.2, 1);
      _dummy.updateMatrix();
      crosswalkRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (crosswalkRef.current) crosswalkRef.current.instanceMatrix.needsUpdate = true;

    // 6 Highway Exit Barricades seated on outer foothills
    BARRICADE_SPOTS.forEach((bc, idx) => {
      const gy = getTerrainHeight(bc.x, bc.z);
      _dummy.position.set(bc.x, gy + 1.35, bc.z);
      _dummy.scale.set(bc.w, 1.45, 0.5);
      _dummy.rotation.set(0, bc.rot, 0);
      _dummy.updateMatrix();
      barricadeRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (barricadeRef.current) barricadeRef.current.instanceMatrix.needsUpdate = true;

    // Terrain-seated perpendicular streetlamps + inward arms + slope-matched glow pools
    layout.lamps.forEach((p, idx) => {
      const gy = getTerrainHeight(p.x, p.z);
      const sinA = Math.sin(p.armAngle);
      const cosA = Math.cos(p.armAngle);
      const armReach = 2.1;

      _dummy.position.set(p.x, gy + 3.8, p.z);
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      poleRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x + sinA * (armReach * 0.5), gy + 7.55, p.z + cosA * (armReach * 0.5));
      _dummy.scale.set(0.24, 0.24, armReach);
      _dummy.rotation.set(0, p.armAngle, 0);
      _dummy.updateMatrix();
      armRef.current?.setMatrixAt(idx, _dummy.matrix);

      const bx = p.x + sinA * armReach;
      const bz = p.z + cosA * armReach;
      _dummy.position.set(bx, gy + 7.38, bz);
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, p.armAngle, 0);
      _dummy.updateMatrix();
      bulbRef.current?.setMatrixAt(idx, _dummy.matrix);

      const bgy = getTerrainHeight(bx, bz);
      getTerrainNormal(bx, bz, _norm);
      _rotQuat.setFromUnitVectors(_up, _norm);
      _dummy.position.set(bx, bgy + 0.44, bz);
      _dummy.quaternion.copy(_rotQuat).multiply(_flatQuat);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      lampDecalRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    for (const r of [poleRef, armRef, bulbRef, lampDecalRef]) {
      if (r.current) r.current.instanceMatrix.needsUpdate = true;
    }
  }, [layout, junctionNodes, foothills, peaks]);

  const m1Y = getTerrainHeight(NODES.M1.x, NODES.M1.z);
  const h0Y = getTerrainHeight(NODES.H0.x, NODES.H0.z);

  return (
    <group>
      {/* Distant Outer Valley Floor — safely BELOW carved river bed (-5.6 u) so river is never covered! */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6.2, 0]}>
        <planeGeometry args={[2400, 2400]} />
        <meshLambertMaterial color="#425874" />
      </mesh>
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          map={tex.snow}
          roughnessMap={tex.snowRoughness}
          vertexColors
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Cobblestone District Plazas seated on flattened aprons */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[NODES.M1.x, m1Y + 0.08, NODES.M1.z]} receiveShadow>
        <circleGeometry args={[30, 28]} />
        <meshStandardMaterial map={tex.cobble} roughness={0.86} color="#d6c5b3" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[NODES.H0.x - 10, h0Y + 0.08, NODES.H0.z + 8]} receiveShadow>
        <planeGeometry args={[76, 56]} />
        <meshStandardMaterial map={tex.cobble} roughness={0.9} color="#94a3b8" />
      </mesh>
      {SHELTER_PLAZAS.map((sp) => (
        <mesh
          key={sp.id}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[sp.x, getTerrainHeight(sp.x, sp.z) + 0.09, sp.z]}
          receiveShadow
        >
          <circleGeometry args={[sp.r, 28]} />
          <meshStandardMaterial map={tex.cobble} roughness={0.88} color={sp.tint} />
        </mesh>
      ))}

      {/* Ground-Contact AO Shadow Decals beneath all buildings & pine trees */}
      {aoTotal > 0 && (
        <instancedMesh ref={aoDecalRef} args={[undefined, undefined, aoTotal]} frustumCulled={false} renderOrder={1}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={aoTex} transparent depthWrite={false} />
        </instancedMesh>
      )}

      {/* Slope-Snapped Razor-Sharp Procedural 3D Roads + Zero-Flicker Junction Pads */}
      <mesh geometry={roadGeos.shouldersGeo} renderOrder={1}>
        <meshLambertMaterial color="#c4d6e8" depthWrite={false} />
      </mesh>
      <instancedMesh ref={shoulderCapRef} args={[undefined, undefined, junctionNodes.length]} frustumCulled={false} renderOrder={1}>
        <circleGeometry args={[1, 20]} />
        <meshLambertMaterial color="#c4d6e8" depthWrite={false} />
      </instancedMesh>
      <mesh geometry={roadGeos.asphaltGeo} receiveShadow renderOrder={2}>
        <meshStandardMaterial map={tex.asphalt} roughness={0.85} metalness={0.04} />
      </mesh>
      <instancedMesh ref={junctionPadRef} args={[undefined, undefined, junctionNodes.length]} receiveShadow frustumCulled={false} renderOrder={3}>
        <circleGeometry args={[1, 20]} />
        <meshStandardMaterial map={tex.asphaltPlain} roughness={0.85} metalness={0.04} />
      </instancedMesh>
      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, CROSSWALK_EDGES.length]} frustumCulled={false} renderOrder={4}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex.crosswalk} transparent opacity={0.9} depthWrite={false} />
      </instancedMesh>

      {/* 6 Highway Exit Barricades */}
      <instancedMesh ref={barricadeRef} args={[undefined, undefined, BARRICADE_SPOTS.length]} castShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshLambertMaterial map={barricadeTex} />
      </instancedMesh>

      {/* Two-Ring Jagged Snow-Capped Alpine Mountains */}
      <instancedMesh ref={foothillRef} args={[undefined, undefined, foothills.length]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 6]} />
        <meshLambertMaterial color="#58718f" flatShading />
      </instancedMesh>
      <instancedMesh ref={peakRef} args={[undefined, undefined, peaks.length]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 5]} />
        <meshLambertMaterial color="#67819f" flatShading />
      </instancedMesh>
      <instancedMesh ref={peakSnowRef} args={[undefined, undefined, peaks.length]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 5]} />
        <meshLambertMaterial color="#e2eefb" flatShading />
      </instancedMesh>

      {/* Soft Snow Drifts */}
      {layout.drifts.length > 0 && (
        <instancedMesh ref={driftRef} args={[undefined, undefined, layout.drifts.length]} frustumCulled={false}>
          <sphereGeometry args={[1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshLambertMaterial color="#b4cae0" flatShading />
        </instancedMesh>
      )}

      {/* Sunken Animated River inside Carved Gorge (WATER_LEVEL = -3.4 u!) */}
      <mesh geometry={riverBankGeo}>
        <meshLambertMaterial map={tex.riverBank} />
      </mesh>
      <mesh geometry={riverGeo} receiveShadow>
        <meshStandardMaterial
          map={tex.river}
          emissive="#0c4a6e"
          emissiveIntensity={0.35}
          roughness={0.18}
          metalness={0.55}
        />
      </mesh>

      {/* H0 Riverfront Dock Piers with Tall Pilings plunging into -6.0 river bed */}
      {PIER_DEFS.map((pd, i) => (
        <group key={i} position={[pd.x, h0Y + 0.35, pd.z]} rotation={[0, pd.rot, 0]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[pd.w, 0.48, pd.len]} />
            <meshLambertMaterial map={tex.lodgeWood} color="#b5a38e" />
          </mesh>
          {[-pd.len * 0.4, 0, pd.len * 0.4].map((pz) =>
            [-1, 1].map((s) => (
              <mesh key={`${pz}-${s}`} position={[s * (pd.w * 0.42), -3.5, pz]}>
                <cylinderGeometry args={[0.38, 0.44, 7.0, 6]} />
                <meshLambertMaterial color="#473322" />
              </mesh>
            ))
          )}
        </group>
      ))}

      {/* Floating Ice Floes & Seated Riverbank Boulders */}
      {layout.iceFloes.length > 0 && (
        <instancedMesh ref={floeRef} args={[undefined, undefined, layout.iceFloes.length]} frustumCulled={false}>
          <cylinderGeometry args={[0.9, 1.0, 1, 6]} />
          <meshLambertMaterial color="#d8eefc" flatShading />
        </instancedMesh>
      )}
      {layout.boulders.length > 0 && (
        <instancedMesh ref={boulderRef} args={[undefined, undefined, layout.boulders.length]} frustumCulled={false}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#4b5b6e" flatShading />
        </instancedMesh>
      )}

      {/* 4 Parabolic Arched Stone Bridges over the Carved River Gorge */}
      {BRIDGE_DEFS.map((bd, bIdx) => (
        <group key={bd.id} position={[bd.x, 0, bd.z]} rotation={[0, bd.rot, 0]}>
          <mesh geometry={bridgeGeos[bIdx]} receiveShadow castShadow>
            <meshStandardMaterial map={tex.bridgeStone} roughness={0.88} />
          </mesh>
          {/* Stone bridge-abutment collars framing both bridge mouths flush onto road junction pads */}
          {[-1, 1].map((end) => {
            const az = end * (bd.len * 0.5 + 3.2);
            const topY = bridgeYAtLocalZ(bd, az);
            const colH = 5.4;
            return (
              <group key={`abut-${end}`} position={[0, topY, az]}>
                <mesh position={[0, -colH * 0.5 + 0.04, 0]} receiveShadow>
                  <boxGeometry args={[bd.w + 0.8, colH, 5.2]} />
                  <meshStandardMaterial map={tex.bridgeStone} color="#64748b" roughness={0.92} />
                </mesh>
                {[-1, 1].map((s) => (
                  <mesh key={s} position={[s * (bd.w * 0.5 + 0.5), 0.72, 0]} castShadow>
                    <boxGeometry args={[1.15, 1.85, 4.6]} />
                    <meshLambertMaterial color="#526072" />
                  </mesh>
                ))}
              </group>
            );
          })}
          {/* Tall masonry support piers plunging solidly into carved river bed (-6.4 u) */}
          {[-bd.len * 0.24, bd.len * 0.24].map((pz) => {
            const topY = bridgeYAtLocalZ(bd, pz) - 0.5;
            const pierH = Math.max(4, topY + 6.4);
            return (
              <mesh key={pz} position={[0, topY - pierH * 0.5, pz]}>
                <boxGeometry args={[bd.w + 1.4, pierH, 3.8]} />
                <meshLambertMaterial color="#3b4757" />
              </mesh>
            );
          })}
          {/* Arched parapet posts + lanterns following exact bridge arch */}
          {[-1, 1].map((s) =>
            [-0.42, -0.21, 0, 0.21, 0.42].map((frac, li) => {
              const lz = frac * bd.len;
              const py = bridgeYAtLocalZ(bd, lz);
              const hasLamp = li % 2 === 0;
              return (
                <group key={`${s}-${li}`} position={[s * (bd.w / 2 - 0.4), py, lz]}>
                  <mesh position={[0, 0.85, 0]}>
                    <boxGeometry args={[0.82, 1.7, bd.len * 0.22]} />
                    <meshLambertMaterial color="#526072" />
                  </mesh>
                  <mesh position={[0, 1.8, 0]}>
                    <boxGeometry args={[1.0, 0.22, bd.len * 0.22]} />
                    <meshLambertMaterial color="#dbeafe" />
                  </mesh>
                  {hasLamp && (
                    <>
                      <mesh position={[0, 2.7, 0]}>
                        <cylinderGeometry args={[0.14, 0.18, 1.8, 6]} />
                        <meshLambertMaterial color="#334155" />
                      </mesh>
                      <mesh position={[0, 3.75, 0]}>
                        <boxGeometry args={[0.84, 0.68, 0.84]} />
                        <meshBasicMaterial color="#fde68a" />
                      </mesh>
                    </>
                  )}
                </group>
              );
            })
          )}
        </group>
      ))}

      {/* Instanced 3-Tier Snow-Capped Pine Trees */}
      {layout.trees.length > 0 && (
        <group>
          <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.42, 0.65, 3.0, 6]} />
            <meshLambertMaterial color="#4e3422" />
          </instancedMesh>
          <instancedMesh ref={leafRef} args={[pineFoliageGeo, undefined, layout.trees.length]} frustumCulled={false} castShadow>
            <meshLambertMaterial flatShading />
          </instancedMesh>
          <instancedMesh ref={capRef} args={[pineSnowGeo, undefined, layout.trees.length]} frustumCulled={false}>
            <meshLambertMaterial color="#dbeafe" flatShading />
          </instancedMesh>
        </group>
      )}

      {/* Bare Winter Birches & Shrubs */}
      {layout.birches.length > 0 && (
        <instancedMesh ref={birchRef} args={[birchGeo, undefined, layout.birches.length]} frustumCulled={false}>
          <meshLambertMaterial color="#d8dee9" flatShading />
        </instancedMesh>
      )}
      {layout.shrubs.length > 0 && (
        <instancedMesh ref={shrubRef} args={[undefined, undefined, layout.shrubs.length]} frustumCulled={false}>
          <dodecahedronGeometry args={[1.1, 0]} />
          <meshLambertMaterial color="#1f4c36" flatShading />
        </instancedMesh>
      )}

      {/* Perpendicular Roadside Streetlamps + Horizontal Arms + Slope Glow */}
      {layout.lamps.length > 0 && (
        <group>
          <instancedMesh ref={poleRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.16, 0.24, 7.6, 6]} />
            <meshLambertMaterial color="#475569" />
          </instancedMesh>
          <instancedMesh ref={armRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#475569" />
          </instancedMesh>
          <instancedMesh ref={bulbRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <boxGeometry args={[0.72, 0.42, 0.96]} />
            <meshBasicMaterial color="#fde68a" />
          </instancedMesh>
          <instancedMesh ref={lampDecalRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false} renderOrder={5}>
            <planeGeometry args={[19, 19]} />
            <meshBasicMaterial map={glowTex} transparent opacity={0.44} depthWrite={false} />
          </instancedMesh>
        </group>
      )}
    </group>
  );
}
