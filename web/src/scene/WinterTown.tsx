import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { CATEGORY_COLORS, HUB_POS, LAMP_POSITIONS, TREE_POSITIONS } from './worldData';

const SNOW_COUNT = 900;
const _dummy = new THREE.Object3D();

function SnowParticles() {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 90;
      arr[i * 3 + 1] = Math.random() * 28 + 0.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const coldWave = useGameStore.getState().meta?.coldWaveActive ?? false;
    const fallSpeed = coldWave ? 9.5 : 4.2;
    const driftX = coldWave ? 3.2 : 0.8;
    const dt = Math.min(delta, 0.05);

    const posAttr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      arr[idx] += driftX * dt;
      arr[idx + 1] -= fallSpeed * dt;
      if (arr[idx + 1] < 0) arr[idx + 1] = 28;
      if (arr[idx] > 45) arr[idx] = -45;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={SNOW_COUNT} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#e2e8f0" size={0.28} transparent opacity={0.85} sizeAttenuation />
    </points>
  );
}

function InstancedTreesAndLamps() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const coneRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const decalRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    TREE_POSITIONS.forEach(([x, y, z], i) => {
      _dummy.position.set(x, y + 1.1, z);
      _dummy.scale.set(1, 1, 1);
      _dummy.rotation.set(0, i * 0.6, 0);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, y + 3.4, z);
      _dummy.updateMatrix();
      coneRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (coneRef.current) coneRef.current.instanceMatrix.needsUpdate = true;

    LAMP_POSITIONS.forEach(([x, y, z], i) => {
      _dummy.position.set(x, y + 2.4, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      poleRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, y + 4.9, z);
      _dummy.updateMatrix();
      bulbRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 0.03, z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.updateMatrix();
      decalRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) bulbRef.current.instanceMatrix.needsUpdate = true;
    if (decalRef.current) decalRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, TREE_POSITIONS.length]} castShadow>
        <cylinderGeometry args={[0.25, 0.35, 2.2, 6]} />
        <meshLambertMaterial color="#5c3a21" />
      </instancedMesh>
      <instancedMesh ref={coneRef} args={[undefined, undefined, TREE_POSITIONS.length]} castShadow>
        <coneGeometry args={[1.6, 4.2, 6]} />
        <meshLambertMaterial color="#14532d" flatShading />
      </instancedMesh>

      <instancedMesh ref={poleRef} args={[undefined, undefined, LAMP_POSITIONS.length]}>
        <cylinderGeometry args={[0.1, 0.14, 4.8, 6]} />
        <meshLambertMaterial color="#334155" />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, LAMP_POSITIONS.length]}>
        <sphereGeometry args={[0.35, 8, 8]} />
        <meshBasicMaterial color="#fbbf24" />
      </instancedMesh>
      <instancedMesh ref={decalRef} args={[undefined, undefined, LAMP_POSITIONS.length]}>
        <circleGeometry args={[3.4, 16]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.14} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

function FestiveCenterPlaza() {
  const starRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (starRef.current) {
      starRef.current.rotation.y = state.clock.elapsedTime * 1.4;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <cylinderGeometry args={[3.5, 3.8, 0.4, 12]} />
        <meshLambertMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.5, 2, 6]} />
        <meshLambertMaterial color="#5c3a21" />
      </mesh>
      <mesh position={[0, 3.6, 0]} castShadow>
        <coneGeometry args={[2.3, 4.6, 7]} />
        <meshLambertMaterial color="#15803d" flatShading />
      </mesh>
      <mesh ref={starRef} position={[0, 6.2, 0]}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>
      {/* Festive glowing ornaments */}
      <mesh position={[1.2, 2.5, 0.6]}>
        <sphereGeometry args={[0.2, 6, 6]} />
        <meshBasicMaterial color="#f43f5e" />
      </mesh>
      <mesh position={[-1.0, 3.3, -0.7]}>
        <sphereGeometry args={[0.2, 6, 6]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <mesh position={[0.4, 4.2, -0.9]}>
        <sphereGeometry args={[0.2, 6, 6]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>
    </group>
  );
}

function ShelterBuildings() {
  const shelters = useGameStore((s) => s.shelters);
  const priorityId = useGameStore((s) => s.meta?.priorityShelterId);
  const beaconRefs = useRef<Record<string, THREE.Mesh | null>>({});

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (const s of shelters) {
      const m = beaconRefs.current[s.id];
      if (!m) continue;
      const pulse = s.status === 'critical' ? 1 + Math.sin(t * 8) * 0.35 : 1 + Math.sin(t * 3) * 0.15;
      m.scale.setScalar(pulse);
    }
  });

  return (
    <group>
      {shelters.map((s) => {
        const beaconColor =
          s.status === 'full' ? '#22c55e' : s.status === 'critical' || priorityId === s.id ? '#ef4444' : '#f59e0b';
        const categories = ['blankets', 'jackets', 'coats'] as const;

        return (
          <group key={s.id} position={[s.x, 0, s.z]}>
            {/* Building body */}
            <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[7, 4.4, 7]} />
              <meshLambertMaterial color="#1e293b" flatShading />
            </mesh>
            {/* Snow-capped roof */}
            <mesh position={[0, 4.7, 0]} castShadow>
              <boxGeometry args={[7.5, 0.7, 7.5]} />
              <meshLambertMaterial color="#e2e8f0" flatShading />
            </mesh>
            {/* Warm lit windows */}
            <mesh position={[0, 2.1, 3.55]}>
              <planeGeometry args={[4.4, 1.4]} />
              <meshBasicMaterial color={s.status === 'full' ? '#86efac' : '#fde68a'} />
            </mesh>
            {/* Pulsing roof beacon */}
            <mesh
              ref={(el) => {
                beaconRefs.current[s.id] = el;
              }}
              position={[0, 6.2, 0]}
            >
              <octahedronGeometry args={[0.7, 0]} />
              <meshBasicMaterial color={beaconColor} />
            </mesh>
            {/* Floating 3D requirement slots above roof */}
            <group position={[-2.2, 7.4, 0]}>
              {categories.map((cat, cIdx) => {
                const needed = s.needed[cat];
                const filled = s.filled[cat];
                return Array.from({ length: needed }).map((_, slotIdx) => {
                  const isFilled = slotIdx < filled;
                  return (
                    <mesh key={`${cat}-${slotIdx}`} position={[slotIdx * 0.75, cIdx * 0.7, 0]}>
                      <boxGeometry args={[0.5, 0.5, 0.5]} />
                      <meshBasicMaterial
                        color={CATEGORY_COLORS[cat]}
                        transparent
                        opacity={isFilled ? 1 : 0.25}
                        wireframe={!isFilled}
                      />
                    </mesh>
                  );
                });
              })}
            </group>
            {/* Delivery drop zone ring */}
            <mesh position={[-4.5, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.7, 2.2, 24]} />
              <meshBasicMaterial color={beaconColor} transparent opacity={0.65} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function CollectionHubAndCrates() {
  const bundles = useGameStore((s) => s.bundles);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const readyBundles = bundles.filter((b) => b.status === 'ready').slice(0, 12);

  return (
    <group position={[HUB_POS.x, 0, HUB_POS.z]}>
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.5, 4.8, 8.5]} />
        <meshLambertMaterial color="#0f172a" flatShading />
      </mesh>
      <mesh position={[0, 5.1, 0]} castShadow>
        <boxGeometry args={[9, 0.7, 9]} />
        <meshLambertMaterial color="#cbd5e1" flatShading />
      </mesh>
      {/* Dock awning */}
      <mesh position={[5.2, 2.6, 0]}>
        <boxGeometry args={[2.2, 0.3, 6]} />
        <meshLambertMaterial color="#0284c7" />
      </mesh>
      {/* Physical stacked ready crates on dock */}
      {readyBundles.map((b, idx) => {
        const row = Math.floor(idx / 4);
        const col = idx % 4;
        const isHighlighted = b.id === highlightedBundleId;
        return (
          <mesh key={b.id} position={[6.2 + row * 1.1, 0.45, -2.0 + col * 1.3]} castShadow>
            <boxGeometry args={[0.85, 0.85, 0.85]} />
            <meshLambertMaterial
              color={CATEGORY_COLORS[b.category]}
              emissive={isHighlighted ? '#ffffff' : '#000000'}
              emissiveIntensity={isHighlighted ? 0.5 : 0}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export function WinterTown() {
  const coldWaveActive = useGameStore((s) => s.meta?.coldWaveActive ?? false);

  return (
    <>
      <color attach="background" args={[coldWaveActive ? '#050814' : '#091020']} />
      <fogExp2 attach="fog" args={[coldWaveActive ? '#050814' : '#091020', coldWaveActive ? 0.022 : 0.015]} />

      <ambientLight intensity={0.45} color="#93c5fd" />
      <directionalLight
        position={[24, 38, 18]}
        intensity={1.15}
        color="#e0f2fe"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={5}
        shadow-camera-far={95}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />

      {/* Snow ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshLambertMaterial color="#0f1b2d" />
      </mesh>

      {/* Road grid */}
      <group position={[0, 0.015, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-14, 0, 0]}>
          <planeGeometry args={[5.5, 58]} />
          <meshLambertMaterial color="#1e293b" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[14, 0, 0]}>
          <planeGeometry args={[5.5, 58]} />
          <meshLambertMaterial color="#1e293b" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 14]}>
          <planeGeometry args={[48, 5.5]} />
          <meshLambertMaterial color="#1e293b" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[48, 5.5]} />
          <meshLambertMaterial color="#1e293b" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -18]}>
          <planeGeometry args={[48, 5.5]} />
          <meshLambertMaterial color="#1e293b" />
        </mesh>
      </group>

      <FestiveCenterPlaza />
      <InstancedTreesAndLamps />
      <CollectionHubAndCrates />
      <ShelterBuildings />
      <SnowParticles />
    </>
  );
}
