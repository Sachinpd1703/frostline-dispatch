import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { CATEGORY_COLORS, getTerrainHeight, NODES, ROUNDABOUT_C1, type WorldLayout } from '../worldGen';
import { getProceduralTextures } from './proceduralTextures';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/** Unit pitched gable roof prism (width 1 along X, height 1 along Y, depth 1 along Z) */
function makeGableRoofGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

export function DistrictBuildings({ layout }: { layout: WorldLayout }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const gableGeo = useMemo(() => makeGableRoofGeo(), []);

  const cottages = useMemo(() => layout.buildings.filter((b) => b.archetype === 'cottage'), [layout.buildings]);
  const shops = useMemo(() => layout.buildings.filter((b) => b.archetype === 'shop'), [layout.buildings]);
  const midrises = useMemo(() => layout.buildings.filter((b) => b.archetype === 'midrise'), [layout.buildings]);
  const industrials = useMemo(() => layout.buildings.filter((b) => b.archetype === 'industrial'), [layout.buildings]);
  const shopAwnings = useMemo(() => shops.filter((b) => b.awningColor !== null), [shops]);

  // Consolidated dark stone basement foundations (1 draw call -> zero floating corners on slopes!)
  const foundationRef = useRef<THREE.InstancedMesh>(null);

  const cotBodyRef = useRef<THREE.InstancedMesh>(null);
  const cotRoofRef = useRef<THREE.InstancedMesh>(null);
  const cotChimneyRef = useRef<THREE.InstancedMesh>(null);
  const cotPorchRef = useRef<THREE.InstancedMesh>(null);

  const shopBodyRef = useRef<THREE.InstancedMesh>(null);
  const shopRoofRef = useRef<THREE.InstancedMesh>(null);
  const shopAwnRef = useRef<THREE.InstancedMesh>(null);

  const midBodyRef = useRef<THREE.InstancedMesh>(null);
  const midRoofRef = useRef<THREE.InstancedMesh>(null);
  const midPentRef = useRef<THREE.InstancedMesh>(null);

  const indBodyRef = useRef<THREE.InstancedMesh>(null);
  const indRoofRef = useRef<THREE.InstancedMesh>(null);
  const indVentRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    // 0. Stone basement foundation skirts under EVERY building
    layout.buildings.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.position.set(b.x, gy - 4.2, b.z);
      _dummy.scale.set(b.w + 0.3, 9.0, b.d + 0.3);
      _dummy.updateMatrix();
      foundationRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (foundationRef.current) foundationRef.current.instanceMatrix.needsUpdate = true;

    // 1. Pitched-roof Cottages
    cottages.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      const sinR = Math.sin(b.rotY);
      const cosR = Math.cos(b.rotY);
      _dummy.rotation.set(0, b.rotY, 0);

      _dummy.position.set(b.x, gy + b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      cotBodyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      cotBodyRef.current?.setColorAt(i, _color);

      const roofH = Math.min(4.6, b.w * 0.34);
      _dummy.position.set(b.x, gy + b.h - 0.1, b.z);
      _dummy.scale.set(b.w * 1.18, roofH, b.d * 1.14);
      _dummy.updateMatrix();
      cotRoofRef.current?.setMatrixAt(i, _dummy.matrix);

      const chLX = b.w * 0.24;
      const chLZ = -b.d * 0.18;
      _dummy.position.set(b.x + chLX * cosR + chLZ * sinR, gy + b.h + roofH * 0.62, b.z - chLX * sinR + chLZ * cosR);
      _dummy.scale.set(1.1, 2.7, 1.1);
      _dummy.updateMatrix();
      cotChimneyRef.current?.setMatrixAt(i, _dummy.matrix);

      const pDist = b.d / 2 + 0.85;
      _dummy.position.set(b.x + pDist * sinR, gy + 3.0, b.z + pDist * cosR);
      _dummy.scale.set(Math.min(4.4, b.w * 0.42), 0.38, 1.85);
      _dummy.updateMatrix();
      cotPorchRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    for (const ref of [cotBodyRef, cotRoofRef, cotChimneyRef, cotPorchRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }

    // 2. Old Market Shops + Road-Facing Striped Awnings
    shops.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.position.set(b.x, gy + b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      shopBodyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      shopBodyRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, gy + b.h + 0.45, b.z);
      _dummy.scale.set(b.w + 0.85, 0.88, b.d + 0.85);
      _dummy.updateMatrix();
      shopRoofRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    shopAwnings.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      const sinR = Math.sin(b.rotY);
      const cosR = Math.cos(b.rotY);
      const aDist = b.d / 2 + 1.1;
      _dummy.position.set(b.x + aDist * sinR, gy + 3.4, b.z + aDist * cosR);
      _dummy.scale.set(b.w * 0.88, 0.36, 2.4);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(0.28, b.rotY, 0);
      _dummy.updateMatrix();
      _dummy.rotation.order = 'XYZ';
      shopAwnRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.awningColor!);
      shopAwnRef.current?.setColorAt(i, _color);
    });
    for (const ref of [shopBodyRef, shopRoofRef, shopAwnRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }

    // 3. Civic Square Brick Mid-Rises
    midrises.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      const sinR = Math.sin(b.rotY);
      const cosR = Math.cos(b.rotY);
      _dummy.rotation.set(0, b.rotY, 0);

      _dummy.position.set(b.x, gy + b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      midBodyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      midBodyRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, gy + b.h + 0.55, b.z);
      _dummy.scale.set(b.w + 1.0, 1.05, b.d + 1.0);
      _dummy.updateMatrix();
      midRoofRef.current?.setMatrixAt(i, _dummy.matrix);

      const pLX = -b.w * 0.14;
      const pLZ = -b.d * 0.12;
      _dummy.position.set(b.x + pLX * cosR + pLZ * sinR, gy + b.h + 2.1, b.z - pLX * sinR + pLZ * cosR);
      _dummy.scale.set(b.w * 0.34, 2.2, b.d * 0.34);
      _dummy.updateMatrix();
      midPentRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    for (const ref of [midBodyRef, midRoofRef, midPentRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }

    // 4. Industrial Corrugated Warehouses
    industrials.forEach((b, i) => {
      const gy = getTerrainHeight(b.x, b.z);
      const sinR = Math.sin(b.rotY);
      const cosR = Math.cos(b.rotY);
      _dummy.rotation.set(0, b.rotY, 0);

      _dummy.position.set(b.x, gy + b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      indBodyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      indBodyRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, gy + b.h + 0.45, b.z);
      _dummy.scale.set(b.w + 0.95, 0.9, b.d + 0.95);
      _dummy.updateMatrix();
      indRoofRef.current?.setMatrixAt(i, _dummy.matrix);

      const vLX = b.w * 0.25;
      const vLZ = -b.d * 0.2;
      _dummy.position.set(b.x + vLX * cosR + vLZ * sinR, gy + b.h + 2.0, b.z - vLX * sinR + vLZ * cosR);
      _dummy.scale.set(1.6, 2.6, 1.6);
      _dummy.updateMatrix();
      indVentRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    for (const ref of [indBodyRef, indRoofRef, indVentRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [layout.buildings, cottages, shops, shopAwnings, midrises, industrials]);

  const c1Y = getTerrainHeight(ROUNDABOUT_C1.x, ROUNDABOUT_C1.z);

  return (
    <group>
      {/* Consolidated stone basement foundation skirts (1 draw call -> zero floating corners!) */}
      {layout.buildings.length > 0 && (
        <instancedMesh ref={foundationRef} args={[undefined, undefined, layout.buildings.length]} receiveShadow frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshLambertMaterial color="#3c4858" />
        </instancedMesh>
      )}

      {/* 1. Pitched-Roof Cottages */}
      {cottages.length > 0 && (
        <group>
          <instancedMesh ref={cotBodyRef} args={[undefined, undefined, cottages.length]} castShadow receiveShadow frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              map={tex.cottage}
              emissive="#ffffff"
              emissiveMap={tex.cottageEmissive}
              emissiveIntensity={0.85}
              roughness={0.82}
            />
          </instancedMesh>
          <instancedMesh ref={cotRoofRef} args={[gableGeo, undefined, cottages.length]} castShadow receiveShadow frustumCulled={false}>
            <meshStandardMaterial map={tex.roofSnow} roughness={0.88} />
          </instancedMesh>
          <instancedMesh ref={cotChimneyRef} args={[undefined, undefined, cottages.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#6b4435" />
          </instancedMesh>
          <instancedMesh ref={cotPorchRef} args={[undefined, undefined, cottages.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#cbd5e1" />
          </instancedMesh>
        </group>
      )}

      {/* 2. Old Market Shops + Striped Awnings */}
      {shops.length > 0 && (
        <group>
          <instancedMesh ref={shopBodyRef} args={[undefined, undefined, shops.length]} castShadow receiveShadow frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              map={tex.shop}
              emissive="#ffffff"
              emissiveMap={tex.shopEmissive}
              emissiveIntensity={0.95}
              roughness={0.8}
            />
          </instancedMesh>
          <instancedMesh ref={shopRoofRef} args={[undefined, undefined, shops.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial map={tex.roofSnow} roughness={0.9} />
          </instancedMesh>
          {shopAwnings.length > 0 && (
            <instancedMesh ref={shopAwnRef} args={[undefined, undefined, shopAwnings.length]} frustumCulled={false}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial map={tex.awning} roughness={0.75} />
            </instancedMesh>
          )}
        </group>
      )}

      {/* 3. Civic Square Brick Mid-Rises */}
      {midrises.length > 0 && (
        <group>
          <instancedMesh ref={midBodyRef} args={[undefined, undefined, midrises.length]} castShadow receiveShadow frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              map={tex.midrise}
              emissive="#ffffff"
              emissiveMap={tex.midriseEmissive}
              emissiveIntensity={0.78}
              roughness={0.82}
            />
          </instancedMesh>
          <instancedMesh ref={midRoofRef} args={[undefined, undefined, midrises.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial map={tex.roofSnow} roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={midPentRef} args={[undefined, undefined, midrises.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#3f4c5e" />
          </instancedMesh>
        </group>
      )}

      {/* 4. Industrial Warehouses */}
      {industrials.length > 0 && (
        <group>
          <instancedMesh ref={indBodyRef} args={[undefined, undefined, industrials.length]} castShadow receiveShadow frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial map={tex.industrial} roughness={0.68} metalness={0.28} />
          </instancedMesh>
          <instancedMesh ref={indRoofRef} args={[undefined, undefined, industrials.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial map={tex.roofSnow} roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={indVentRef} args={[undefined, undefined, industrials.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.45, 0.55, 1, 6]} />
            <meshLambertMaterial color="#475569" />
          </instancedMesh>
        </group>
      )}

      {/* Civic Square Clock Tower Landmark inside spacious C1 Roundabout Island */}
      <group position={[ROUNDABOUT_C1.x, c1Y, ROUNDABOUT_C1.z]}>
        <mesh position={[0, 0.28, 0]} receiveShadow>
          <cylinderGeometry args={[ROUNDABOUT_C1.islandRadius, ROUNDABOUT_C1.islandRadius + 0.6, 1.4, 28]} />
          <meshStandardMaterial map={tex.cobble} roughness={0.86} />
        </mesh>
        <mesh position={[0, 1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[ROUNDABOUT_C1.islandRadius - 1.2, ROUNDABOUT_C1.islandRadius + 0.2, 28]} />
          <meshLambertMaterial color="#dbeafe" side={THREE.DoubleSide} />
        </mesh>
        {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a, i) => (
          <group key={i} position={[Math.cos(a) * 11, 0.98, Math.sin(a) * 11]}>
            <mesh position={[0, 1.8, 0]}>
              <cylinderGeometry args={[0.14, 0.2, 3.6, 6]} />
              <meshLambertMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 3.85, 0]}>
              <boxGeometry args={[0.7, 0.7, 0.7]} />
              <meshBasicMaterial color="#fde68a" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 4.4, 8.4]} />
          <meshStandardMaterial map={tex.bridgeStone} roughness={0.86} />
        </mesh>
        <mesh position={[0, 12.7, 0]} castShadow>
          <boxGeometry args={[6.6, 17, 6.6]} />
          <meshStandardMaterial map={tex.bridgeStone} color="#94a3b8" roughness={0.82} />
        </mesh>
        <mesh position={[0, 21.5, 0]}>
          <boxGeometry args={[7.8, 0.9, 7.8]} />
          <meshStandardMaterial map={tex.roofSnow} roughness={0.88} />
        </mesh>
        {(
          [
            { pos: [0, 18.0, 3.36], rot: [0, 0, 0] },
            { pos: [0, 18.0, -3.36], rot: [0, Math.PI, 0] },
            { pos: [3.36, 18.0, 0], rot: [0, Math.PI / 2, 0] },
            { pos: [-3.36, 18.0, 0], rot: [0, -Math.PI / 2, 0] },
          ] as Array<{ pos: [number, number, number]; rot: [number, number, number] }>
        ).map((f, idx) => (
          <mesh key={idx} position={f.pos} rotation={f.rot}>
            <planeGeometry args={[4.4, 4.4]} />
            <meshBasicMaterial map={tex.clockFace} />
          </mesh>
        ))}
        <mesh position={[0, 26.3, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[5.5, 9, 4]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.45} flatShading />
        </mesh>
        <mesh position={[0, 31.3, 0]}>
          <sphereGeometry args={[0.65, 8, 8]} />
          <meshBasicMaterial color="#fde68a" />
        </mesh>
      </group>

      <CollectionHubH0 />
      <SheltersGroup gableGeo={gableGeo} />
    </group>
  );
}

function CollectionHubH0() {
  const tex = useMemo(() => getProceduralTextures(), []);
  const bundles = useGameStore((s) => s.bundles);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const beaconRef = useRef<THREE.Mesh>(null);
  const readyBundles = bundles.filter((b) => b.status === 'ready').slice(0, 10);
  const h0Y = getTerrainHeight(NODES.H0.x, NODES.H0.z);

  useFrame((state) => {
    if (beaconRef.current) beaconRef.current.rotation.y = state.clock.elapsedTime * 1.6;
  });

  return (
    <group position={[NODES.H0.x, h0Y, NODES.H0.z]}>
      <mesh position={[-24, 4.75, 18]} castShadow receiveShadow>
        <boxGeometry args={[24, 9.5, 16]} />
        <meshStandardMaterial map={tex.industrial} color="#5e8cb8" roughness={0.65} metalness={0.25} />
      </mesh>
      <mesh position={[-24, -1.5, 18]}>
        <boxGeometry args={[24.4, 3.2, 16.4]} />
        <meshLambertMaterial color="#3c4858" />
      </mesh>
      <mesh position={[-24, 9.95, 18]}>
        <boxGeometry args={[25.8, 1.0, 17.8]} />
        <meshStandardMaterial map={tex.roofSnow} roughness={0.9} />
      </mesh>
      <mesh position={[-24, 6.2, 8.8]}>
        <boxGeometry args={[18, 0.5, 3.6]} />
        <meshLambertMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.5, 9.8, 36]} />
        <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={beaconRef} position={[-24, 16, 18]}>
        <octahedronGeometry args={[1.6, 0]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
      {readyBundles.map((b, i) => {
        const isHighlighted = b.id === highlightedBundleId;
        return (
          <mesh key={b.id} position={[-6 + (i % 5) * 2.6, 0.85, -7 + Math.floor(i / 5) * 2.6]} castShadow>
            <boxGeometry args={[1.5, 1.1, 1.5]} />
            <meshStandardMaterial
              color={CATEGORY_COLORS[b.category]}
              emissive={isHighlighted ? '#ffffff' : CATEGORY_COLORS[b.category]}
              emissiveIntensity={isHighlighted ? 0.85 : 0.35}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function SheltersGroup({ gableGeo }: { gableGeo: THREE.BufferGeometry }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const shelters = useGameStore((s) => s.shelters);
  const priorityId = useGameStore((s) => s.meta?.priorityShelterId);
  const slotRefs = useRef<Record<string, THREE.Group | null>>({});

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (const s of shelters) {
      const g = slotRefs.current[s.id];
      if (g) g.rotation.y = t * 1.2;
    }
  });

  return (
    <group>
      {shelters.map((s) => {
        const gy = getTerrainHeight(s.x, s.z);
        const urgent = s.status === 'critical' || s.warmth < 35 || priorityId === s.id;
        const ringColor = s.status === 'full' ? '#22c55e' : urgent ? '#f43f5e' : '#f59e0b';
        const categories = ['blankets', 'jackets', 'coats'] as const;

        return (
          <group key={s.id} position={[s.x, gy, s.z]}>
            {/* Deep stone plinth so lodge never floats on sloped ridge lots */}
            <mesh position={[0, -2.0, 0]}>
              <boxGeometry args={[13.8, 4.4, 11.8]} />
              <meshLambertMaterial color="#3c4858" />
            </mesh>
            <mesh position={[0, 3.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[13.2, 6.6, 11.2]} />
              <meshStandardMaterial map={tex.lodgeWood} roughness={0.85} />
            </mesh>
            <mesh geometry={gableGeo} position={[0, 6.4, 0]} scale={[15.8, 5.4, 13.0]} castShadow receiveShadow>
              <meshStandardMaterial map={tex.roofSnow} roughness={0.88} />
            </mesh>
            <mesh position={[4.2, 9.6, -2.5]} castShadow>
              <boxGeometry args={[1.6, 4.0, 1.6]} />
              <meshStandardMaterial map={tex.bridgeStone} roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.1, 5.68]}>
              <boxGeometry args={[3.4, 4.2, 0.25]} />
              <meshBasicMaterial color={s.status === 'full' ? '#86efac' : '#fde68a'} />
            </mesh>
            <mesh position={[0, 4.45, 6.6]}>
              <boxGeometry args={[6.2, 0.45, 2.2]} />
              <meshStandardMaterial map={tex.roofSnow} roughness={0.88} />
            </mesh>
            {[-3.9, 3.9].map((wx) => (
              <mesh key={wx} position={[wx, 3.5, 5.68]}>
                <boxGeometry args={[2.1, 1.8, 0.2]} />
                <meshBasicMaterial color="#fde68a" />
              </mesh>
            ))}
            <mesh position={[-5.2, 0.7, 6.1]} castShadow>
              <boxGeometry args={[2.0, 1.4, 1.2]} />
              <meshLambertMaterial color="#5c3a21" />
            </mesh>
            <mesh position={[0, 0.4, 9.5]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[8.5, 9.8, 36]} />
              <meshBasicMaterial color={ringColor} side={THREE.DoubleSide} />
            </mesh>

            <group
              ref={(el) => {
                slotRefs.current[s.id] = el;
              }}
              position={[0, 14.5, 0]}
            >
              {categories.map((cat, cIdx) => {
                const needed = s.needed[cat];
                const filled = s.filled[cat];
                return Array.from({ length: needed }).map((_, slotIdx) => {
                  const isFilled = slotIdx < filled;
                  return (
                    <mesh key={`${cat}-${slotIdx}`} position={[-2.8 + slotIdx * 1.6, cIdx * 1.6, 0]}>
                      <boxGeometry args={[1.1, 1.1, 1.1]} />
                      <meshBasicMaterial
                        color={CATEGORY_COLORS[cat]}
                        transparent
                        opacity={isFilled ? 1 : 0.3}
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
