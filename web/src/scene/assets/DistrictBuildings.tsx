import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { CATEGORY_COLORS, NODES, type WorldLayout } from '../worldGen';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function DistrictBuildings({ layout }: { layout: WorldLayout }) {
  const bodiesRef = useRef<THREE.InstancedMesh>(null);
  const roofsRef = useRef<THREE.InstancedMesh>(null);

  const windowItems = useMemo(() => layout.buildings.filter((b) => b.hasWindow), [layout.buildings]);
  const awningItems = useMemo(() => layout.buildings.filter((b) => b.awningColor !== null), [layout.buildings]);
  const winRef = useRef<THREE.InstancedMesh>(null);
  const awnRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    layout.buildings.forEach((b, i) => {
      _dummy.position.set(b.x, b.h / 2, b.z);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      bodiesRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      bodiesRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, b.h + 0.35, b.z);
      _dummy.scale.set(b.w + 0.8, 0.7, b.d + 0.8);
      _dummy.updateMatrix();
      roofsRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (bodiesRef.current) {
      bodiesRef.current.instanceMatrix.needsUpdate = true;
      if (bodiesRef.current.instanceColor) bodiesRef.current.instanceColor.needsUpdate = true;
    }
    if (roofsRef.current) roofsRef.current.instanceMatrix.needsUpdate = true;

    windowItems.forEach((b, i) => {
      _dummy.position.set(b.x, Math.min(b.h - 2, 4.2), b.z);
      _dummy.scale.set(b.w * 0.68, 1.0, b.d + 0.25);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      winRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (winRef.current) winRef.current.instanceMatrix.needsUpdate = true;

    awningItems.forEach((b, i) => {
      _dummy.position.set(b.x, 3.0, b.z + b.d / 2 + 1.0);
      _dummy.scale.set(b.w * 0.8, 0.5, 2.2);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      awnRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.awningColor!);
      awnRef.current?.setColorAt(i, _color);
    });
    if (awnRef.current) {
      awnRef.current.instanceMatrix.needsUpdate = true;
      if (awnRef.current.instanceColor) awnRef.current.instanceColor.needsUpdate = true;
    }
  }, [layout.buildings, windowItems, awningItems]);

  return (
    <group>
      {/* Instanced District Buildings (1 draw call for ~96 buildings) */}
      {layout.buildings.length > 0 && (
        <group>
          <instancedMesh ref={bodiesRef} args={[undefined, undefined, layout.buildings.length]} castShadow receiveShadow frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial flatShading />
          </instancedMesh>
          <instancedMesh ref={roofsRef} args={[undefined, undefined, layout.buildings.length]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#e2e8f0" flatShading />
          </instancedMesh>
        </group>
      )}
      {windowItems.length > 0 && (
        <instancedMesh ref={winRef} args={[undefined, undefined, windowItems.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#fde68a" />
        </instancedMesh>
      )}
      {awningItems.length > 0 && (
        <instancedMesh ref={awnRef} args={[undefined, undefined, awningItems.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial />
        </instancedMesh>
      )}

      {/* Civic Square Clock Tower Landmark (C1) */}
      <group position={[NODES.C1.x + 18, 0, NODES.C1.z + 18]}>
        <mesh position={[0, 11, 0]} castShadow>
          <boxGeometry args={[6.5, 22, 6.5]} />
          <meshLambertMaterial color="#334155" flatShading />
        </mesh>
        <mesh position={[0, 26, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[5.2, 8, 4]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.45} flatShading />
        </mesh>
        <mesh position={[0, 17.5, 0]}>
          <boxGeometry args={[3.8, 3.8, 6.7]} />
          <meshBasicMaterial color="#fde68a" />
        </mesh>
      </group>

      <CollectionHubH0 />
      <SheltersGroup />
    </group>
  );
}

function CollectionHubH0() {
  const bundles = useGameStore((s) => s.bundles);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const beaconRef = useRef<THREE.Mesh>(null);
  const readyBundles = bundles.filter((b) => b.status === 'ready').slice(0, 10);

  useFrame((state) => {
    if (beaconRef.current) beaconRef.current.rotation.y = state.clock.elapsedTime * 1.6;
  });

  return (
    <group position={[NODES.H0.x, 0, NODES.H0.z]}>
      <mesh position={[-18, 4.75, 12]} castShadow receiveShadow>
        <boxGeometry args={[24, 9.5, 16]} />
        <meshLambertMaterial color="#1e3a5f" flatShading />
      </mesh>
      <mesh position={[-18, 9.9, 12]}>
        <boxGeometry args={[25.5, 1.0, 17.5]} />
        <meshLambertMaterial color="#e2e8f0" flatShading />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.5, 9.8, 36]} />
        <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={beaconRef} position={[-18, 16, 12]}>
        <octahedronGeometry args={[1.6, 0]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
      {/* 10 Physical Donation Crates on Dock */}
      {readyBundles.map((b, i) => {
        const isHighlighted = b.id === highlightedBundleId;
        return (
          <mesh key={b.id} position={[-6 + (i % 5) * 2.6, 0.65, -7 + Math.floor(i / 5) * 2.6]} castShadow>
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

function SheltersGroup() {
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
        const urgent = s.status === 'critical' || s.warmth < 35 || priorityId === s.id;
        const ringColor = s.status === 'full' ? '#22c55e' : urgent ? '#f43f5e' : '#f59e0b';
        const categories = ['blankets', 'jackets', 'coats'] as const;

        return (
          <group key={s.id} position={[s.x, 0, s.z]}>
            <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[13, 6.8, 11]} />
              <meshLambertMaterial color="#7c5338" flatShading />
            </mesh>
            <mesh position={[0, 9.0, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.15, 1, 1]} castShadow>
              <coneGeometry args={[10.5, 4.8, 4]} />
              <meshLambertMaterial color="#e2e8f0" flatShading />
            </mesh>
            <mesh position={[0, 2.1, 5.58]}>
              <boxGeometry args={[3.2, 4.2, 0.25]} />
              <meshBasicMaterial color={s.status === 'full' ? '#86efac' : '#fde68a'} />
            </mesh>
            <mesh position={[0, 0.2, 9.5]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[8.5, 9.8, 36]} />
              <meshBasicMaterial color={ringColor} side={THREE.DoubleSide} />
            </mesh>

            {/* Floating 3D Demand Slots above roof */}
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
