import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../audio/sfx';
import { MAX_FOOT_CARGO, MAX_VAN_CARGO, useGameStore } from '../store/gameStore';
import { AssetModel } from './assets/ModelLoader';
import { liveSim } from './liveSim';
import { findRoadPath } from './navigation';
import {
  CATEGORY_COLORS,
  districtNameAt,
  getDriveHeight,
  NODES,
  WORLD_HALF,
  type WorldLayout,
} from './worldGen';

const keysPressed: Record<string, boolean> = {};
const _targetPos = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function collidesWithLayout(x: number, z: number, layout: WorldLayout): boolean {
  if (Math.abs(x) > WORLD_HALF - 6 || Math.abs(z) > WORLD_HALF - 6) return true;
  for (let i = 0; i < layout.colliders.length; i++) {
    const c = layout.colliders[i];
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz > (c.hw + c.hd + 2.2) * (c.hw + c.hd + 2.2)) continue;
    const cosR = Math.cos(-c.rotY);
    const sinR = Math.sin(-c.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    if (Math.abs(lx) < c.hw + 1.4 && Math.abs(lz) < c.hd + 1.4) {
      return true;
    }
  }
  return false;
}

export function VehicleController({ layout }: { layout: WorldLayout }) {
  const vanRef = useRef<THREE.Group>(null);
  const vanBodyRef = useRef<THREE.Group>(null);
  const walkerRef = useRef<THREE.Group>(null);
  const compassRef = useRef<THREE.Mesh>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const tlMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flatWheelRef = useRef<THREE.Mesh>(null);
  const flatRingRef = useRef<THREE.Mesh>(null);
  const hornWaveRef = useRef<THREE.Mesh>(null);
  const hornWaveMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const remoteRefs = useRef<Record<string, THREE.Group | null>>({});

  const hudSyncTimerRef = useRef(0);
  const lastRatchetRef = useRef(0);
  const lastPromptRef = useRef('');

  const playerId = useGameStore((s) => s.playerId);
  const players = useGameStore((s) => s.players);
  const vanCargo = useGameStore((s) => s.vanCargo);
  const footCargo = useGameStore((s) => s.footCargo);
  const mode = useGameStore((s) => s.mode);
  const flatTire = useGameStore((s) => s.flatTire);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT') e.preventDefault();
      }
      if (!e.repeat && document.activeElement?.tagName !== 'INPUT') {
        const st = useGameStore.getState();
        if (!st.freeCam) {
          if (e.code === 'Space' || e.code === 'KeyH') st.triggerHorn();
          if (e.code === 'KeyE' && st.role !== 3) {
            void st.handleInteractPress();
          }
        }
      }
      keysPressed[e.code] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keysPressed[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const store = useGameStore.getState();
    const isShiftActive = store.meta?.status === 'active';

    // Horn shockwave & high-beam flash
    if (liveSim.hornTimer > 0) {
      liveSim.hornTimer -= dt;
      if (hornWaveRef.current && hornWaveMatRef.current) {
        hornWaveRef.current.visible = true;
        hornWaveRef.current.position.set(liveSim.vanX, getDriveHeight(liveSim.vanX, liveSim.vanZ) + 0.55, liveSim.vanZ);
        hornWaveRef.current.scale.addScalar(dt * 26);
        hornWaveMatRef.current.opacity = Math.max(0, liveSim.hornTimer * 1.4);
      }
    } else if (hornWaveRef.current) {
      hornWaveRef.current.visible = false;
      hornWaveRef.current.scale.setScalar(1);
    }

    if (beamMatRef.current) {
      beamMatRef.current.opacity = performance.now() < liveSim.hornFlashEnd ? 0.42 : 0.13;
    }

    // Flat tire wheel visual tilt & blinking orange ring
    if (flatWheelRef.current && flatRingRef.current) {
      if (store.flatTire) {
        flatWheelRef.current.rotation.x = 0.35;
        flatWheelRef.current.position.y = 0.28;
        flatRingRef.current.visible = Math.sin(elapsed * 10) > 0;
      } else {
        flatWheelRef.current.rotation.x = 0;
        flatWheelRef.current.position.y = 0.48;
        flatRingRef.current.visible = false;
      }
    }

    let promptText = '';

    if (isShiftActive && !store.freeCam) {
      const up = keysPressed['KeyW'] || keysPressed['ArrowUp'];
      const down = keysPressed['KeyS'] || keysPressed['ArrowDown'];
      const left = keysPressed['KeyA'] || keysPressed['ArrowLeft'];
      const right = keysPressed['KeyD'] || keysPressed['ArrowRight'];

      if (store.mode === 'driving') {
        if (store.autoDrive && store.vanCargo.length > 0) {
          const carried = store.vanCargo[store.vanCargo.length - 1];
          const targetSh = store.shelters.find((s) => s.id === carried.targetShelterId);
          const gx = targetSh ? targetSh.x : NODES.S1.x;
          const gz = targetSh ? targetSh.z + 9.5 : NODES.S1.z + 9.5;
          const { points } = findRoadPath(liveSim.vanX, liveSim.vanZ, gx, gz);
          const wp = points.length > 1 ? points[1] : { x: gx, z: gz };
          const dx = wp.x - liveSim.vanX;
          const dz = wp.z - liveSim.vanZ;
          const dist = Math.hypot(dx, dz);
          const goalDist = Math.hypot(gx - liveSim.vanX, gz - liveSim.vanZ);

          if (goalDist < 8.0) {
            liveSim.autoDriveWaypointIdx = 0;
            liveSim.vanSpeed = 0;
            void store.deliverAtShelter(carried.targetShelterId, 'van');
          } else if (dist > 0.5) {
            const desiredAngle = Math.atan2(-dx, -dz);
            liveSim.vanAngle = desiredAngle;
            liveSim.vanSpeed = store.flatTire ? 14 : 29;
            liveSim.vanX += (dx / dist) * liveSim.vanSpeed * dt;
            liveSim.vanZ += (dz / dist) * liveSim.vanSpeed * dt;
          }
        } else if (store.role === 2) {
          let onIce = false;
          for (let i = 0; i < layout.icePatches.length; i++) {
            const p = layout.icePatches[i];
            if (Math.hypot(liveSim.vanX - p.x, liveSim.vanZ - p.z) < p.r) {
              onIce = true;
              break;
            }
          }

          const maxSpd = store.flatTire ? 14 : onIce ? 34 : 30;
          const accel = onIce ? 18 : 34;
          const drag = onIce ? 0.992 : 0.945;

          if (up) liveSim.vanSpeed += accel * dt;
          else if (down) liveSim.vanSpeed -= accel * 0.9 * dt;
          else liveSim.vanSpeed *= Math.pow(drag, dt * 60);

          liveSim.vanSpeed = THREE.MathUtils.clamp(liveSim.vanSpeed, -14, maxSpd);
          tlMatRef.current?.color.setHex(down || liveSim.vanSpeed < 0 ? 0xff1e42 : 0x7f1d1d);

          let steer = (left ? 1 : 0) - (right ? 1 : 0);
          if (store.flatTire && Math.abs(liveSim.vanSpeed) > 1.5) steer -= 0.18;
          liveSim.vanSteer = steer;

          if (Math.abs(liveSim.vanSpeed) > 0.35) {
            liveSim.vanAngle +=
              steer *
              (onIce ? 2.5 : 2.15) *
              dt *
              (liveSim.vanSpeed >= 0 ? 1 : -1) *
              Math.min(1, Math.abs(liveSim.vanSpeed) / 9);
          }

          const nx = liveSim.vanX - Math.sin(liveSim.vanAngle) * liveSim.vanSpeed * dt;
          const nz = liveSim.vanZ - Math.cos(liveSim.vanAngle) * liveSim.vanSpeed * dt;
          if (!collidesWithLayout(nx, nz, layout)) {
            liveSim.vanX = nx;
            liveSim.vanZ = nz;
          } else {
            liveSim.vanSpeed *= -0.35;
          }

          // Cargo stability wobble & drop
          let onBump = false;
          for (let i = 0; i < layout.speedBreakers.length; i++) {
            const sb = layout.speedBreakers[i];
            if (Math.hypot(liveSim.vanX - sb.x, liveSim.vanZ - sb.z) < sb.r) {
              onBump = true;
              break;
            }
          }

          if (
            store.vanCargo.length > 0 &&
            ((Math.abs(steer) > 0.5 && Math.abs(liveSim.vanSpeed) > 18) ||
              (onIce && Math.abs(liveSim.vanSpeed) > 14) ||
              (onBump && Math.abs(liveSim.vanSpeed) > 12))
          ) {
            liveSim.wobble += dt * (onBump ? 120 : onIce ? 55 : 30);
          } else {
            liveSim.wobble = Math.max(0, liveSim.wobble - dt * 28);
          }

          if (liveSim.wobble >= 100 && store.vanCargo.length > 0) {
            store.dropTopBundle();
          }

          // Spike barricades -> pop tire!
          if (!store.flatTire && Math.abs(liveSim.vanSpeed) > 6) {
            for (let i = 0; i < layout.spikeHazards.length; i++) {
              const sp = layout.spikeHazards[i];
              if (Math.hypot(liveSim.vanX - sp.x, liveSim.vanZ - sp.z) < sp.r) {
                store.popTire();
                break;
              }
            }
          }

          // Shelter drive-in delivery convenience
          if (store.vanCargo.length > 0) {
            for (let i = 0; i < store.shelters.length; i++) {
              const s = store.shelters[i];
              if (s.status !== 'full' && Math.hypot(liveSim.vanX - s.x, liveSim.vanZ - (s.z + 9.5)) < 9.5) {
                void store.deliverAtShelter(s.id, 'van');
                break;
              }
            }
          }
        }

        if (Math.hypot(liveSim.vanX - NODES.H0.x, liveSim.vanZ - NODES.H0.z) < 14) {
          promptText = '[E] Exit to load bundles at H0';
        } else if (store.flatTire) {
          promptText = '[E] Exit to repair flat tire';
        }
      } else {
        // ON FOOT WALKING — Camera-relative movement, wall sliding, smooth turning & acceleration!
        const inFwd = (up ? 1 : 0) - (down ? 1 : 0);
        const inRight = (right ? 1 : 0) - (left ? 1 : 0);

        let moveX = 0;
        let moveZ = 0;
        if (inFwd !== 0 || inRight !== 0) {
          // Project actual camera forward direction onto XZ plane so W always walks straight into screen
          state.camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-5) {
            _camFwd.set(-Math.sin(liveSim.volCamYawOffset), 0, -Math.cos(liveSim.volCamYawOffset));
          } else {
            _camFwd.normalize();
          }
          _camRight.crossVectors(_camFwd, _worldUp).normalize();

          moveX = _camFwd.x * inFwd + _camRight.x * inRight;
          moveZ = _camFwd.z * inFwd + _camRight.z * inRight;
          const ml = Math.hypot(moveX, moveZ) || 1;
          moveX /= ml;
          moveZ /= ml;
        }

        const sprint = keysPressed['ShiftLeft'] || keysPressed['ShiftRight'] ? 1.48 : 1.0;
        const maxWalkSpeed = 12.5 * sprint;
        const targetVx = moveX * maxWalkSpeed;
        const targetVz = moveZ * maxWalkSpeed;
        const accelRate = moveX !== 0 || moveZ !== 0 ? 14 : 18;
        const blend = Math.min(1, dt * accelRate);

        liveSim.walkerVx = THREE.MathUtils.lerp(liveSim.walkerVx, targetVx, blend);
        liveSim.walkerVz = THREE.MathUtils.lerp(liveSim.walkerVz, targetVz, blend);

        const speedNow = Math.hypot(liveSim.walkerVx, liveSim.walkerVz);
        if (speedNow > 0.08) {
          const nx = THREE.MathUtils.clamp(liveSim.walkerX + liveSim.walkerVx * dt, -WORLD_HALF + 6, WORLD_HALF - 6);
          const nz = THREE.MathUtils.clamp(liveSim.walkerZ + liveSim.walkerVz * dt, -WORLD_HALF + 6, WORLD_HALF - 6);

          // Independent X/Z resolution for silky smooth wall sliding
          if (!collidesWithLayout(nx, liveSim.walkerZ, layout)) {
            liveSim.walkerX = nx;
          } else {
            liveSim.walkerVx = 0;
          }
          if (!collidesWithLayout(liveSim.walkerX, nz, layout)) {
            liveSim.walkerZ = nz;
          } else {
            liveSim.walkerVz = 0;
          }

          // Smooth shortest-arc turn toward actual movement vector
          const desiredYaw = Math.atan2(-liveSim.walkerVx, -liveSim.walkerVz);
          liveSim.walkerAngle = shortestAngleLerp(liveSim.walkerAngle, desiredYaw, Math.min(1, dt * 13));

          if (walkerRef.current) {
            const stride = Math.min(1, speedNow / 12.5);
            const freq = sprint > 1 ? 18 : 13;
            walkerRef.current.position.y = Math.abs(Math.sin(elapsed * freq)) * 0.16 * stride;
            walkerRef.current.rotation.z = Math.sin(elapsed * freq) * 0.07 * stride;
            walkerRef.current.rotation.x = -0.09 * stride;
          }
        } else if (walkerRef.current) {
          liveSim.walkerVx = 0;
          liveSim.walkerVz = 0;
          walkerRef.current.position.y = 0;
          walkerRef.current.rotation.z = THREE.MathUtils.lerp(walkerRef.current.rotation.z, 0, Math.min(1, dt * 12));
          walkerRef.current.rotation.x = THREE.MathUtils.lerp(walkerRef.current.rotation.x, 0, Math.min(1, dt * 12));
        }

        const rearX = liveSim.vanX + Math.sin(liveSim.vanAngle) * 2.8;
        const rearZ = liveSim.vanZ + Math.cos(liveSim.vanAngle) * 2.8;
        const nearFlat =
          store.flatTire && Math.hypot(liveSim.walkerX - (liveSim.vanX + 1.5), liveSim.walkerZ - liveSim.vanZ) < 5.0;

        if (nearFlat) {
          promptText = 'HOLD [E] Repair Flat Tire';
          if (keysPressed['KeyE']) {
            liveSim.repairProgress += dt;
            if (elapsed - lastRatchetRef.current > 0.32) {
              sfx.ratchet();
              lastRatchetRef.current = elapsed;
            }
            if (liveSim.repairProgress >= 3) {
              store.completeTireRepair();
            }
          } else {
            liveSim.repairProgress = Math.max(0, liveSim.repairProgress - dt * 0.8);
          }
        } else {
          liveSim.repairProgress = 0;
          if (liveSim.droppedBundles.some((db) => Math.hypot(liveSim.walkerX - db.x, liveSim.walkerZ - db.z) < 5.0)) {
            promptText = '[E] Recover dropped bundle';
          } else if (
            store.bundles.some((b) => b.status === 'ready') &&
            Math.hypot(liveSim.walkerX - NODES.H0.x, liveSim.walkerZ - NODES.H0.z) < 14
          ) {
            promptText = '[E] Claim & pick up bundle (DynamoDB)';
          } else if (
            store.footCargo.length > 0 &&
            store.shelters.some((s) => Math.hypot(liveSim.walkerX - s.x, liveSim.walkerZ - (s.z + 9.5)) < 12)
          ) {
            promptText = '[E] Deliver bundle to Shelter';
          } else if (
            Math.hypot(liveSim.walkerX - rearX, liveSim.walkerZ - rearZ) < 4.2 &&
            (store.footCargo.length > 0 || store.vanCargo.length > 0)
          ) {
            promptText = store.footCargo.length > 0 ? '[E] Load bundle into Van' : '[E] Take bundle from Van';
          } else if (Math.hypot(liveSim.walkerX - liveSim.vanX, liveSim.walkerZ - liveSim.vanZ) < 6.0) {
            promptText = '[E] Enter Van';
          }
        }
      }
    }

    // Apply transforms directly on heightfield (zero React re-renders, smooth slope pitch & roll!)
    const vanGroundY = getDriveHeight(liveSim.vanX, liveSim.vanZ);
    const fwdX = -Math.sin(liveSim.vanAngle);
    const fwdZ = -Math.cos(liveSim.vanAngle);
    const rightX = Math.cos(liveSim.vanAngle);
    const rightZ = -Math.sin(liveSim.vanAngle);
    const hFront = getDriveHeight(liveSim.vanX + fwdX * 2.1, liveSim.vanZ + fwdZ * 2.1);
    const hBack = getDriveHeight(liveSim.vanX - fwdX * 2.1, liveSim.vanZ - fwdZ * 2.1);
    const hRight = getDriveHeight(liveSim.vanX + rightX * 1.1, liveSim.vanZ + rightZ * 1.1);
    const hLeft = getDriveHeight(liveSim.vanX - rightX * 1.1, liveSim.vanZ - rightZ * 1.1);
    const targetPitch = THREE.MathUtils.clamp(Math.atan2(hFront - hBack, 4.2), -0.42, 0.42);
    const targetRoll = THREE.MathUtils.clamp(Math.atan2(hRight - hLeft, 2.2), -0.42, 0.42);

    // Mild slope gravity when driving manually (subtle tug uphill, gentle surge downhill)
    if (isShiftActive && !store.freeCam && store.mode === 'driving' && !store.autoDrive && store.role === 2) {
      liveSim.vanSpeed -= Math.sin(targetPitch) * 14 * dt;
    }

    if (vanRef.current) {
      vanRef.current.rotation.order = 'YXZ';
      vanRef.current.position.set(liveSim.vanX, vanGroundY + 0.25, liveSim.vanZ);
      vanRef.current.rotation.y = liveSim.vanAngle;
      vanRef.current.rotation.x = THREE.MathUtils.lerp(vanRef.current.rotation.x, targetPitch, Math.min(1, dt * 9));
      vanRef.current.rotation.z = THREE.MathUtils.lerp(vanRef.current.rotation.z, targetRoll, Math.min(1, dt * 9));
    }
    if (vanBodyRef.current) {
      vanBodyRef.current.rotation.z = THREE.MathUtils.lerp(
        vanBodyRef.current.rotation.z,
        liveSim.vanSteer * 0.08 * (liveSim.vanSpeed / 26),
        dt * 8
      );
    }
    // Note: walkerRef.current.position.y already holds the current frame's walkBob (0..0.16)
    if (walkerRef.current) {
      walkerRef.current.rotation.order = 'YXZ';
      const bob = isShiftActive && !store.freeCam && store.mode === 'onFoot' ? walkerRef.current.position.y : 0;
      walkerRef.current.position.x = liveSim.walkerX;
      walkerRef.current.position.y = getDriveHeight(liveSim.walkerX, liveSim.walkerZ) + 0.25 + bob;
      walkerRef.current.position.z = liveSim.walkerZ;
      walkerRef.current.rotation.y = liveSim.walkerAngle;
    }

    // Roof compass arrow pointing to target shelter or H0
    if (compassRef.current) {
      let targetX: number = NODES.H0.x;
      let targetZ: number = NODES.H0.z;
      let hex = 0x22d3ee;

      const activeCargo = store.vanCargo[store.vanCargo.length - 1] || store.footCargo[store.footCargo.length - 1];
      if (activeCargo && store.shelters.length > 0) {
        const s =
          store.shelters.find((sh) => sh.id === activeCargo.targetShelterId && sh.status !== 'full') ||
          store.shelters.find((sh) => sh.status !== 'full') ||
          store.shelters[0];
        targetX = s.x;
        targetZ = s.z;
        hex = s.status === 'critical' || s.warmth < 35 ? 0xf43f5e : 0xf59e0b;
      }
      const wang = Math.atan2(targetX - liveSim.vanX, targetZ - liveSim.vanZ);
      compassRef.current.rotation.z = -(wang - liveSim.vanAngle + Math.PI);
      (compassRef.current.material as THREE.MeshBasicMaterial).color.setHex(hex);
    }

    // Remote multiplayer vans smooth lerp
    for (const p of store.players) {
      if (p.id === playerId) continue;
      const m = remoteRefs.current[p.id];
      if (!m) continue;
      _targetPos.set(p.x, getDriveHeight(p.x, p.z) + 0.25, p.z);
      m.position.lerp(_targetPos, Math.min(1, dt * 8));
      m.rotation.y = p.rotY;
    }

    // Throttled HUD sync (~10Hz) + immediate prompt sync
    hudSyncTimerRef.current += dt;
    const promptChanged = promptText !== lastPromptRef.current;
    if (hudSyncTimerRef.current >= 0.1 || promptChanged) {
      hudSyncTimerRef.current = 0;
      lastPromptRef.current = promptText;
      const posX = store.mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      const posZ = store.mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
      store.setHudMetrics({
        speedMph: store.mode === 'driving' ? Math.round(Math.abs(liveSim.vanSpeed) * 2.1) : keysPressed['KeyW'] || keysPressed['KeyA'] || keysPressed['KeyS'] || keysPressed['KeyD'] ? 4 : 0,
        wobblePct: Math.round(liveSim.wobble),
        district: districtNameAt(posX, posZ),
        repairPct: Math.round(Math.min(1, liveSim.repairProgress / 3) * 100),
        actionPrompt: promptText,
      });
    }
  });

  return (
    <group>
      {/* Local Player Delivery Van */}
      <group ref={vanRef} position={[liveSim.vanX, 0, liveSim.vanZ]}>
        <AssetModel
          assetPath="/assets/van.glb"
          fallback={
            <group ref={vanBodyRef}>
              <mesh position={[0, 1.1, 0]} castShadow>
                <boxGeometry args={[2.3, 1.65, 4.4]} />
                <meshLambertMaterial color="#ef4444" flatShading />
              </mesh>
              <mesh position={[0, 2.35, -0.5]} castShadow>
                <boxGeometry args={[2.15, 1.05, 2.1]} />
                <meshLambertMaterial color="#fef3c7" flatShading />
              </mesh>
              {[-0.78, 0.78].map((lx) => (
                <group key={lx}>
                  <mesh position={[lx, 1.05, -2.22]}>
                    <boxGeometry args={[0.42, 0.28, 0.15]} />
                    <meshBasicMaterial color="#fef9c3" />
                  </mesh>
                  <mesh position={[lx, 1.1, 2.22]}>
                    <boxGeometry args={[0.45, 0.28, 0.15]} />
                    <meshBasicMaterial ref={lx > 0 ? tlMatRef : undefined} color="#7f1d1d" />
                  </mesh>
                </group>
              ))}
            </group>
          }
        />

        {/* 6 Rear Open Cargo Slots */}
        {Array.from({ length: MAX_VAN_CARGO }).map((_, i) => {
          const item = vanCargo[i];
          return (
            <mesh
              key={i}
              position={[i % 2 === 0 ? -0.52 : 0.52, 2.25 + Math.floor(i / 2) * 0.68, 1.28]}
              visible={Boolean(item)}
            >
              <boxGeometry args={[0.9, 0.62, 0.9]} />
              <meshStandardMaterial
                color={item ? CATEGORY_COLORS[item.category] : '#f59e0b'}
                emissive={item ? CATEGORY_COLORS[item.category] : '#f59e0b'}
                emissiveIntensity={0.3}
              />
            </mesh>
          );
        })}

        {/* 4 Wheels (index 3 front-right tilts/drops on flat tire) */}
        {(
          [
            [-1.18, 1.3],
            [1.18, 1.3],
            [-1.18, -1.3],
            [1.18, -1.3],
          ] as Array<[number, number]>
        ).map(([wx, wz], idx) => (
          <mesh
            key={idx}
            ref={idx === 3 ? flatWheelRef : undefined}
            position={[wx, 0.48, wz]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.48, 0.48, 0.42, 10]} />
            <meshLambertMaterial color="#0f172a" />
          </mesh>
        ))}

        {/* Blinking Orange Flat Tire Ring */}
        <mesh
          ref={flatRingRef}
          position={[1.5, 0.25, -1.3]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={flatTire}
        >
          <ringGeometry args={[1.1, 1.5, 24]} />
          <meshBasicMaterial color="#f97316" side={THREE.DoubleSide} />
        </mesh>

        {/* Volumetric-style Headlight Cone */}
        <mesh position={[0, 1.0, -11.6]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[4.8, 19, 14, 1, true]} />
          <meshBasicMaterial
            ref={beamMatRef}
            color="#fef9c3"
            transparent
            opacity={0.13}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* 3D Roof Compass Arrow */}
        <mesh ref={compassRef} position={[0, 4.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.65, 1.65, 4]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>

      {/* On-Foot Red-Parka Volunteer Character */}
      <group ref={walkerRef} visible={mode === 'onFoot'}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[0.95, 1.15, 0.65]} />
          <meshLambertMaterial color="#ef4444" flatShading />
        </mesh>
        <mesh position={[0, 1.85, 0]}>
          <boxGeometry args={[0.75, 0.2, 0.72]} />
          <meshLambertMaterial color="#fef3c7" />
        </mesh>
        <mesh position={[0, 2.25, 0]}>
          <boxGeometry args={[0.62, 0.62, 0.62]} />
          <meshLambertMaterial color="#fde68a" />
        </mesh>
        {Array.from({ length: MAX_FOOT_CARGO }).map((_, i) => {
          const item = footCargo[i];
          return (
            <mesh key={i} position={[0, 1.25 + i * 0.6, -0.68]} visible={Boolean(item)}>
              <boxGeometry args={[0.85, 0.56, 0.72]} />
              <meshLambertMaterial color={item ? CATEGORY_COLORS[item.category] : '#f59e0b'} />
            </mesh>
          );
        })}
      </group>

      {/* Horn Shockwave Ring */}
      <mesh ref={hornWaveRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.6, 2.4, 32]} />
        <meshBasicMaterial ref={hornWaveMatRef} color="#38bdf8" transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Remote Multiplayer Vans */}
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
            <mesh position={[0, 1.1, 0]} castShadow>
              <boxGeometry args={[2.3, 1.65, 4.4]} />
              <meshLambertMaterial color="#a855f7" flatShading />
            </mesh>
            <mesh position={[0, 2.35, -0.5]}>
              <boxGeometry args={[2.15, 1.05, 2.1]} />
              <meshLambertMaterial color="#f1f5f9" flatShading />
            </mesh>
          </group>
        ))}
    </group>
  );
}
