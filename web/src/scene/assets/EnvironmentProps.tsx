import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { liveSim } from '../liveSim';
import {
  BRIDGE_DEFS,
  makeRibbonGeometry,
  NODES,
  RING_SAMPLES,
  RIVER_SAMPLES,
  ROAD_EDGES,
  type WorldLayout,
} from '../worldGen';

const SNOW_COUNT = 900;
const _dummy = new THREE.Object3D();

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
  grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.18)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function CameraSnow() {
  const ptsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 320;
      arr[i * 3 + 1] = Math.random() * 75;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 320;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const pts = ptsRef.current;
    if (!pts) return;
    const coldWave = useGameStore.getState().meta?.coldWaveActive ?? false;
    const dt = Math.min(delta, 0.05);
    const speedY = coldWave ? 13.5 : 6.5;
    const driftX = coldWave ? 4.5 : 1.0;

    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      arr[idx] += driftX * dt;
      arr[idx + 1] -= speedY * dt;
      if (arr[idx + 1] < 0) arr[idx + 1] = 75;
      if (arr[idx] > 160) arr[idx] = -160;
    }
    attr.needsUpdate = true;
    pts.position.set(liveSim.vanX, 0, liveSim.vanZ);
  });

  return (
    <points ref={ptsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={SNOW_COUNT} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#e2e8f0" size={0.55} transparent opacity={0.78} sizeAttenuation />
    </points>
  );
}

export function EnvironmentProps({ layout }: { layout: WorldLayout }) {
  const riverBankGeo = useMemo(() => makeRibbonGeometry(RIVER_SAMPLES, 56, 0.04, false), []);
  const riverGeo = useMemo(() => makeRibbonGeometry(RIVER_SAMPLES, 44, 0.09, false), []);
  const ringGeo = useMemo(() => makeRibbonGeometry(RING_SAMPLES, 16, 0.11, true), []);
  const glowTex = useMemo(() => makeGlowTexture(), []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const lampDecalRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    layout.trees.forEach((p, idx) => {
      _dummy.position.set(p.x, 1.6 * p.s, p.z);
      _dummy.scale.setScalar(p.s);
      _dummy.rotation.set(0, p.rot, 0);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x, 5.6 * p.s, p.z);
      _dummy.updateMatrix();
      leafRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x, 8.1 * p.s, p.z);
      _dummy.updateMatrix();
      capRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (leafRef.current) leafRef.current.instanceMatrix.needsUpdate = true;
    if (capRef.current) capRef.current.instanceMatrix.needsUpdate = true;

    layout.shrubs.forEach((p, idx) => {
      _dummy.position.set(p.x, 0.55 * p.s, p.z);
      _dummy.scale.set(p.s * 1.2, p.s * 0.7, p.s * 1.2);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.updateMatrix();
      shrubRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (shrubRef.current) shrubRef.current.instanceMatrix.needsUpdate = true;

    layout.lamps.forEach((p, idx) => {
      _dummy.position.set(p.x, 3.75, p.z);
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      poleRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x, 7.6, p.z);
      _dummy.updateMatrix();
      bulbRef.current?.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(p.x, 0.14, p.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.updateMatrix();
      lampDecalRef.current?.setMatrixAt(idx, _dummy.matrix);
    });
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) bulbRef.current.instanceMatrix.needsUpdate = true;
    if (lampDecalRef.current) lampDecalRef.current.instanceMatrix.needsUpdate = true;
  }, [layout]);

  return (
    <group>
      {/* Extended 1800x1800 Ground + 1210x1210 Snow Pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1800, 1800]} />
        <meshLambertMaterial color="#162235" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[1210, 1210]} />
        <meshLambertMaterial color="#263549" />
      </mesh>

      {/* Curved River + Snowbank */}
      <mesh geometry={riverBankGeo} receiveShadow>
        <meshLambertMaterial color="#475569" />
      </mesh>
      <mesh geometry={riverGeo} receiveShadow>
        <meshStandardMaterial color="#38bdf8" emissive="#0c4a6e" emissiveIntensity={0.35} roughness={0.14} metalness={0.65} />
      </mesh>

      {/* Outer Ring Road Bypass */}
      <mesh geometry={ringGeo} receiveShadow>
        <meshLambertMaterial color="#111827" />
      </mesh>

      {/* Arterial & Local Roads */}
      {ROAD_EDGES.map((e, idx) => {
        const a = NODES[e.a];
        const b = NODES[e.b];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        const ang = Math.atan2(dx, dz);
        return (
          <mesh key={idx} position={[(a.x + b.x) / 2, 0.08, (a.z + b.z) / 2]} rotation={[0, ang, 0]} receiveShadow>
            <boxGeometry args={[e.w, 0.14, len + e.w * 0.4]} />
            <meshLambertMaterial color="#111827" />
          </mesh>
        );
      })}

      {/* 3 Lit Bridges (B1, B2, B3) — fake radial glow decals replace PointLights */}
      {BRIDGE_DEFS.map((bd) => (
        <group key={bd.id} position={[bd.x, 0.25, bd.z]} rotation={[0, bd.rot, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[bd.w, 0.55, bd.len]} />
            <meshLambertMaterial color="#1e293b" />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * (bd.w / 2 - 0.3), 1.0, 0]}>
                <boxGeometry args={[0.6, 1.5, bd.len]} />
                <meshLambertMaterial color="#64748b" />
              </mesh>
              {[-26, 0, 26].map((lz) => (
                <mesh key={lz} position={[s * (bd.w / 2 - 0.3), 2.3, lz]}>
                  <boxGeometry args={[0.9, 0.9, 0.9]} />
                  <meshBasicMaterial color="#fbbf24" />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[28, 56]} />
            <meshBasicMaterial map={glowTex} transparent opacity={0.4} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Instanced Snow-Capped Pine Trees */}
      {layout.trees.length > 0 && (
        <group>
          <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.4, 0.6, 3.2, 6]} />
            <meshLambertMaterial color="#4b3621" />
          </instancedMesh>
          <instancedMesh ref={leafRef} args={[undefined, undefined, layout.trees.length]} frustumCulled={false} castShadow>
            <coneGeometry args={[3.2, 7.2, 6]} />
            <meshLambertMaterial color="#14532d" flatShading />
          </instancedMesh>
          <instancedMesh ref={capRef} args={[undefined, undefined, layout.trees.length]} frustumCulled={false}>
            <coneGeometry args={[1.7, 3.0, 6]} />
            <meshLambertMaterial color="#e2e8f0" flatShading />
          </instancedMesh>
        </group>
      )}

      {/* Instanced Snow Shrubs / Grass Tufts */}
      {layout.shrubs.length > 0 && (
        <instancedMesh ref={shrubRef} args={[undefined, undefined, layout.shrubs.length]} frustumCulled={false}>
          <dodecahedronGeometry args={[1.1, 0]} />
          <meshLambertMaterial color="#1e4631" flatShading />
        </instancedMesh>
      )}

      {/* Instanced Streetlamps + Fake Ground Glow Decals */}
      {layout.lamps.length > 0 && (
        <group>
          <instancedMesh ref={poleRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.18, 0.26, 7.5, 6]} />
            <meshLambertMaterial color="#64748b" />
          </instancedMesh>
          <instancedMesh ref={bulbRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <boxGeometry args={[0.75, 0.55, 0.75]} />
            <meshBasicMaterial color="#fbbf24" />
          </instancedMesh>
          <instancedMesh ref={lampDecalRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
            <planeGeometry args={[18, 18]} />
            <meshBasicMaterial map={glowTex} transparent opacity={0.45} depthWrite={false} />
          </instancedMesh>
        </group>
      )}
    </group>
  );
}
