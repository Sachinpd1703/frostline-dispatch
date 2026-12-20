import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, ROUNDABOUT_C1, type BuildingArchetype, type BuildingInstance, type WorldLayout } from '../worldGen';
import { getBuildingAtlas } from './buildingAtlas';
import { CollectionHubH0 } from './CollectionHubH0';
import { ShelterCampuses } from './ShelterCampuses';
import { ShelterS1Expansion } from './ShelterS1Expansion';
import { BUILDING_VARIANT_MAP, buildClockTowerPlaza, buildTownYardGeometry } from './townBuildingPrototypes';

const _dummy = new THREE.Object3D();

const VARIANT_SLOTS: Array<{ arch: BuildingArchetype; variant: 0 | 1 | 2; key: string }> = [
  { arch: 'woodsman', variant: 0, key: 'woodsman-0' },
  { arch: 'woodsman', variant: 1, key: 'woodsman-1' },
  { arch: 'woodsman', variant: 2, key: 'woodsman-2' },
  { arch: 'alpine', variant: 0, key: 'alpine-0' },
  { arch: 'alpine', variant: 1, key: 'alpine-1' },
  { arch: 'alpine', variant: 2, key: 'alpine-2' },
  { arch: 'shop', variant: 0, key: 'shop-0' },
  { arch: 'shop', variant: 1, key: 'shop-1' },
  { arch: 'shop', variant: 2, key: 'shop-2' },
  { arch: 'civic', variant: 0, key: 'civic-0' },
  { arch: 'civic', variant: 1, key: 'civic-1' },
  { arch: 'civic', variant: 2, key: 'civic-2' },
  { arch: 'residential', variant: 0, key: 'residential-0' },
  { arch: 'residential', variant: 1, key: 'residential-1' },
  { arch: 'residential', variant: 2, key: 'residential-2' },
  { arch: 'industrial', variant: 0, key: 'industrial-0' },
  { arch: 'industrial', variant: 1, key: 'industrial-1' },
  { arch: 'industrial', variant: 2, key: 'industrial-2' },
];

let cachedGlowTex: THREE.CanvasTexture | null = null;
function getWarmGlowDecalTex(): THREE.CanvasTexture {
  if (cachedGlowTex) return cachedGlowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 204, 102, 0.56)');
  g.addColorStop(0.45, 'rgba(255, 168, 56, 0.24)');
  g.addColorStop(1.0, 'rgba(255, 140, 24, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cachedGlowTex = t;
  return t;
}

function VariantInstancedGroup({
  arch,
  variant,
  items,
  material,
}: {
  arch: BuildingArchetype;
  variant: 0 | 1 | 2;
  items: BuildingInstance[];
  material: THREE.MeshStandardMaterial;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const proto = BUILDING_VARIANT_MAP[arch][variant];

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      const gy = getTerrainHeight(b.x, b.z);
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.position.set(b.x, gy, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[proto.geometry, material, items.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  );
}

export function DistrictBuildings({ layout }: { layout: WorldLayout }) {
  const atlas = useMemo(() => getBuildingAtlas(), []);
  const glowTex = useMemo(() => getWarmGlowDecalTex(), []);
  const c1Plaza = useMemo(() => buildClockTowerPlaza(), []);
  const yardGeo = useMemo(() => buildTownYardGeometry(layout.buildings), [layout.buildings]);

  const buckets = useMemo(() => {
    const map = new Map<string, BuildingInstance[]>();
    for (const s of VARIANT_SLOTS) map.set(s.key, []);
    for (const b of layout.buildings) {
      map.get(`${b.archetype}-${b.variant}`)?.push(b);
    }
    return map;
  }, [layout.buildings]);

  const c1Y = getTerrainHeight(ROUNDABOUT_C1.x, ROUNDABOUT_C1.z);

  const glowEntries = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; r: number }> = [];
    for (const b of layout.buildings) {
      const proto = BUILDING_VARIANT_MAP[b.archetype][b.variant];
      const sinR = Math.sin(b.rotY);
      const cosR = Math.cos(b.rotY);
      const gy = getTerrainHeight(b.x, b.z);
      for (const g of proto.glows) {
        const lx = g.lx * b.w;
        const lz = g.lz * b.d;
        const wx = b.x + lx * cosR + lz * sinR;
        const wz = b.z - lx * sinR + lz * cosR;
        list.push({ x: wx, y: Math.max(gy, getTerrainHeight(wx, wz)) + 0.14, z: wz, r: g.r });
      }
    }
    for (const g of c1Plaza.glowOffsets) {
      list.push({ x: ROUNDABOUT_C1.x + g.x, y: c1Y + 1.05, z: ROUNDABOUT_C1.z + g.z, r: g.r });
    }
    return list;
  }, [layout.buildings, c1Plaza.glowOffsets, c1Y]);

  const foundationRef = useRef<THREE.InstancedMesh>(null);
  const glowRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const fMesh = foundationRef.current;
    if (fMesh) {
      for (let i = 0; i < layout.buildings.length; i++) {
        const b = layout.buildings[i];
        const gy = getTerrainHeight(b.x, b.z);
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.position.set(b.x, gy - 4.35, b.z);
        _dummy.scale.set(b.w + 0.25, 8.9, b.d + 0.25);
        _dummy.updateMatrix();
        fMesh.setMatrixAt(i, _dummy.matrix);
      }
      fMesh.instanceMatrix.needsUpdate = true;
    }

    const gMesh = glowRef.current;
    if (gMesh) {
      for (let i = 0; i < glowEntries.length; i++) {
        const g = glowEntries[i];
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.position.set(g.x, g.y, g.z);
        _dummy.scale.set(g.r * 2, g.r * 2, 1);
        _dummy.updateMatrix();
        gMesh.setMatrixAt(i, _dummy.matrix);
      }
      gMesh.instanceMatrix.needsUpdate = true;
    }
  }, [layout.buildings, glowEntries]);

  return (
    <group>
      {/* 1. Consolidated stone basement foundation skirts (1 draw call -> zero floating corners on slopes!) */}
      {layout.buildings.length > 0 && (
        <instancedMesh ref={foundationRef} args={[undefined, undefined, layout.buildings.length]} receiveShadow frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshLambertMaterial color="#3c4858" />
        </instancedMesh>
      )}

      {/* 2. All 18 detailed 4-sided architectural variants sharing 1 PBR Texture Atlas! */}
      {VARIANT_SLOTS.map((slot) => (
        <VariantInstancedGroup
          key={slot.key}
          arch={slot.arch}
          variant={slot.variant}
          items={buckets.get(slot.key) ?? []}
          material={atlas.material}
        />
      ))}

      {/* 3. World-baked Residential fenced gardens & Civic Square plaza borders (1 draw call on shared atlas!) */}
      {yardGeo.getAttribute('position') && (
        <mesh geometry={yardGeo} material={atlas.material} receiveShadow />
      )}

      {/* 4. Shared warm porch/portico/storefront ground glow decals (1 draw call, zero real lights!) */}
      {glowEntries.length > 0 && (
        <instancedMesh ref={glowRef} args={[undefined, undefined, glowEntries.length]} frustumCulled={false}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={glowTex} transparent depthWrite={false} opacity={0.72} />
        </instancedMesh>
      )}

      {/* 5. Upgraded C1 Clock Tower Plaza Courtyard (1 merged atlas draw call!) */}
      <mesh
        position={[ROUNDABOUT_C1.x, c1Y, ROUNDABOUT_C1.z]}
        geometry={c1Plaza.geometry}
        material={atlas.material}
        castShadow
        receiveShadow
      />

      {/* Preserved Handcrafted District Campuses */}
      <CollectionHubH0 />
      <ShelterCampuses />
      <ShelterS1Expansion />
    </group>
  );
}
