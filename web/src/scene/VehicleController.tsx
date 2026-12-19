import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { localVehicle, useGameStore } from '../store/gameStore';
import { BUILDING_BOXES, CATEGORY_COLORS, SHELTER_ROUTES } from './worldData';

const keysPressed: Record<string, boolean> = {};
const _targetPos = new THREE.Vector3();

function collidesWithBuilding(x: number, z: number): boolean {
  for (let i = 0; i < BUILDING_BOXES.length; i++) {
    const b = BUILDING_BOXES[i];
    if (x > b.minX - 1.1 && x < b.maxX + 1.1 && z > b.minZ - 1.1 && z < b.maxZ + 1.1) {
      return true;
    }
  }
  return false;
}

export function VehicleController() {
  const vanRef = useRef<THREE.Group>(null);
  const remoteRefs = useRef<Record<string, THREE.Group | null>>({});

  const playerId = useGameStore((s) => s.playerId);
  const players = useGameStore((s) => s.players);
  const carryingBundleId = useGameStore((s) => s.carryingBundleId);
  const bundles = useGameStore((s) => s.bundles);

  const carriedBundle = bundles.find((b) => b.id === carryingBundleId) || null;

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysPressed[e.key.toLowerCase()] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keysPressed[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const state = useGameStore.getState();
    const role = state.role;
    const isShiftActive = state.meta?.status === 'active';

    // 1. Local van movement (WASD when Role 2, or Auto-Drive in any role)
    if (isShiftActive) {
      if (state.autoDrive && state.carryingBundleId) {
        const bundle = state.bundles.find((b) => b.id === state.carryingBundleId);
        const route = bundle ? SHELTER_ROUTES[bundle.targetShelterId] : undefined;
        if (route && route.length > 0) {
          const wp = route[Math.min(localVehicle.autoDriveWaypointIdx, route.length - 1)];
          const dx = wp.x - localVehicle.x;
          const dz = wp.z - localVehicle.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.4) {
            if (localVehicle.autoDriveWaypointIdx < route.length - 1) {
              localVehicle.autoDriveWaypointIdx += 1;
            } else {
              // Arrived at shelter drop zone!
              localVehicle.autoDriveWaypointIdx = 0;
              void state.deliverAtShelter(bundle!.targetShelterId);
            }
          } else {
            const desiredRot = Math.atan2(dx, dz);
            localVehicle.rotY = desiredRot;
            const step = 12 * dt;
            localVehicle.x += (dx / dist) * step;
            localVehicle.z += (dz / dist) * step;
          }
        }
      } else if (role === 2) {
        const forward = (keysPressed['w'] || keysPressed['arrowup'] ? 1 : 0) - (keysPressed['s'] || keysPressed['arrowdown'] ? 1 : 0);
        const turn = (keysPressed['a'] || keysPressed['arrowleft'] ? 1 : 0) - (keysPressed['d'] || keysPressed['arrowright'] ? 1 : 0);

        if (turn !== 0) localVehicle.rotY += turn * 2.6 * dt;
        const targetSpeed = forward * 13;
        localVehicle.speed += (targetSpeed - localVehicle.speed) * Math.min(1, dt * 8);

        if (Math.abs(localVehicle.speed) > 0.05) {
          const nx = THREE.MathUtils.clamp(localVehicle.x + Math.sin(localVehicle.rotY) * localVehicle.speed * dt, -38, 38);
          const nz = THREE.MathUtils.clamp(localVehicle.z + Math.cos(localVehicle.rotY) * localVehicle.speed * dt, -38, 38);
          if (!collidesWithBuilding(nx, nz)) {
            localVehicle.x = nx;
            localVehicle.z = nz;
          } else {
            localVehicle.speed = 0;
          }
        }

        // Check manual delivery proximity
        if (state.carryingBundleId) {
          const bundle = state.bundles.find((b) => b.id === state.carryingBundleId);
          const target = bundle ? state.shelters.find((s) => s.id === bundle.targetShelterId) : undefined;
          if (target && target.status !== 'full') {
            const dist = Math.hypot(localVehicle.x - (target.x - 4.5), localVehicle.z - target.z);
            if (dist < 3.2) {
              void state.deliverAtShelter(target.id);
            }
          }
        }
      }
    }

    if (vanRef.current) {
      vanRef.current.position.set(localVehicle.x, 0, localVehicle.z);
      vanRef.current.rotation.y = localVehicle.rotY;
    }

    // 2. Smooth lerp for remote multiplayer vans
    for (const p of state.players) {
      if (p.id === playerId) continue;
      const mesh = remoteRefs.current[p.id];
      if (!mesh) continue;
      _targetPos.set(p.x, 0, p.z);
      mesh.position.lerp(_targetPos, Math.min(1, dt * 8));
      mesh.rotation.y = p.rotY;
    }
  });

  return (
    <group>
      {/* Local Player Delivery Van */}
      <group ref={vanRef} position={[localVehicle.x, 0, localVehicle.z]}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[1.6, 1.1, 2.8]} />
          <meshLambertMaterial color="#38bdf8" flatShading />
        </mesh>
        <mesh position={[0, 1.35, 0.35]} castShadow>
          <boxGeometry args={[1.4, 0.65, 1.3]} />
          <meshLambertMaterial color="#e2e8f0" flatShading />
        </mesh>
        {/* Headlight glow */}
        <mesh position={[0, 0.6, 1.45]}>
          <boxGeometry args={[1.2, 0.25, 0.1]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        {/* Carried crate indicator on roof */}
        {carriedBundle && (
          <mesh position={[0, 2.0, -0.3]}>
            <boxGeometry args={[0.9, 0.75, 0.9]} />
            <meshBasicMaterial color={CATEGORY_COLORS[carriedBundle.category]} />
          </mesh>
        )}
      </group>

      {/* Remote Players */}
      {players
        .filter((p) => p.id !== playerId)
        .map((p) => (
          <group
            key={p.id}
            ref={(el) => {
              remoteRefs.current[p.id] = el;
            }}
            position={[p.x, 0, p.z]}
          >
            <mesh position={[0, 0.7, 0]} castShadow>
              <boxGeometry args={[1.6, 1.1, 2.8]} />
              <meshLambertMaterial color="#a855f7" flatShading />
            </mesh>
            <mesh position={[0, 1.35, 0.35]}>
              <boxGeometry args={[1.4, 0.65, 1.3]} />
              <meshLambertMaterial color="#f1f5f9" flatShading />
            </mesh>
          </group>
        ))}
    </group>
  );
}
