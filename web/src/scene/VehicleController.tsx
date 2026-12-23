import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../audio/sfx';
import { soundEngine } from '../audio/soundEngine';
import { MAX_FOOT_CARGO, MAX_VAN_CARGO, useGameStore } from '../store/gameStore';
import { DeliveryVan, type DeliveryVanHandle } from './assets/DeliveryVan';
import { AssetModel } from './assets/ModelLoader';
import { PlayerNameTag } from './assets/PlayerNameTag';
import { VolunteerCourier, type VolunteerCourierHandle } from './assets/VolunteerCourier';
import {
  getH0DockPadCategoryAt,
  isInMaintenanceBay,
  isNearVanCabEntry,
  isNearVanFlatTire,
  isNearVanRear,
  liveSim,
} from './liveSim';
import { findRoadPath } from './navigation';
import {
  districtNameAt,
  getDriveHeight,
  NODES,
  WORLD_HALF,
  type WorldLayout,
} from './worldGen';

const keysPressed: Record<string, boolean> = {};
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function findColliderHit(x: number, z: number, layout: WorldLayout, pad = 0.95): number {
  for (let i = 0; i < layout.colliders.length; i++) {
    const c = layout.colliders[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const maxR = c.hw + c.hd + pad + 1.0;
    if (dx * dx + dz * dz > maxR * maxR) continue;
    // Correct inverse of Three.js Y-rotation (+rotY): (dx*cos - dz*sin, dx*sin + dz*cos)
    const cosR = Math.cos(c.rotY);
    const sinR = Math.sin(c.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    if (Math.abs(lx) < c.hw + pad && Math.abs(lz) < c.hd + pad) {
      return i;
    }
  }
  return -1;
}

const VAN_CAPSULE_OFFSET = 1.35; // front & rear circle center offset along local -Z/+Z
const VAN_CAPSULE_RADIUS = 1.22; // matches ~2.44u width x ~5.14u length!

function findVanCapsuleHit(x: number, z: number, angle: number, layout: WorldLayout): number {
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  // Front circle (-Z forward)
  const fx = x - sinA * VAN_CAPSULE_OFFSET;
  const fz = z - cosA * VAN_CAPSULE_OFFSET;
  const hitF = findColliderHit(fx, fz, layout, VAN_CAPSULE_RADIUS);
  if (hitF >= 0) return hitF;
  // Rear circle (+Z rear)
  const rx = x + sinA * VAN_CAPSULE_OFFSET;
  const rz = z + cosA * VAN_CAPSULE_OFFSET;
  return findColliderHit(rx, rz, layout, VAN_CAPSULE_RADIUS);
}

function collidesWithLayout(x: number, z: number, layout: WorldLayout, pad = 0.95): boolean {
  if (Math.abs(x) > WORLD_HALF - 6 || Math.abs(z) > WORLD_HALF - 6) return true;
  return findColliderHit(x, z, layout, pad) >= 0;
}

export function VehicleController({ layout }: { layout: WorldLayout }) {
  const vanRef = useRef<THREE.Group>(null);
  const vanHandleRef = useRef<DeliveryVanHandle>(null);
  const courierRef = useRef<VolunteerCourierHandle>(null);
  const walkerRef = useRef<THREE.Group>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flatRingRef = useRef<THREE.Mesh>(null);
  const hornWaveRef = useRef<THREE.Mesh>(null);
  const hornWaveMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const remoteRefs = useRef<Record<string, THREE.Group | null>>({});
  const remoteVanRefs = useRef<Record<string, THREE.Group | null>>({});
  const remoteCourierRefs = useRef<Record<string, VolunteerCourierHandle | null>>({});
  const remoteGaitRef = useRef<Record<string, { phase: number; weight: number }>>({});
  const lastBumpSfxRef = useRef(0);
  const stuckRef = useRef({ timer: 0, lastX: 0, lastZ: 0 });

  const hudSyncTimerRef = useRef(0);
  const lastRatchetRef = useRef(0);
  const lastPromptRef = useRef('');

  const playerId = useGameStore((s) => s.playerId);
  const players = useGameStore((s) => s.players);
  const vanCargo = useGameStore((s) => s.vanCargo);
  const footCargo = useGameStore((s) => s.footCargo);
  const mode = useGameStore((s) => s.mode);
  const flatTire = useGameStore((s) => s.flatTire);
  const autoDriveRouteRef = useRef<{
    targetId: string;
    points: Array<{ x: number; z: number }>;
    idx: number;
    active: boolean;
  }>({ targetId: '', points: [], idx: 0, active: false });
  const lastStepIdxRef = useRef(0);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT') e.preventDefault();
      }
      if (!e.repeat && document.activeElement?.tagName !== 'INPUT') {
        const st = useGameStore.getState();
        if (!st.freeCam) {
          if (e.code === 'Space' && st.role === 2 && st.mode === 'onFoot') {
            if (liveSim.walkerJumpY <= 0.01) {
              liveSim.walkerJumpVy = 11.2;
            }
          } else if (e.code === 'Space' || e.code === 'KeyH') {
            st.triggerHorn();
          }
          if (e.code === 'KeyE' && !e.shiftKey && st.role !== 3) {
            void st.handleInteractPress();
          }
          if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
            st.unstuckToNearestRoad();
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

    const hornFlashing = performance.now() < liveSim.hornFlashEnd;
    if (beamMatRef.current) {
      beamMatRef.current.opacity = hornFlashing ? 0.42 : 0.13;
    }

    // Flat tire blinking orange ring under Front-Right wheel ([1.20, 0.26, -1.78])
    if (flatRingRef.current) {
      flatRingRef.current.visible = store.flatTire && Math.sin(elapsed * 10) > 0;
    }

    let promptText = '';

    if (isShiftActive && !store.freeCam) {
      const up = keysPressed['KeyW'] || keysPressed['ArrowUp'];
      const down = keysPressed['KeyS'] || keysPressed['ArrowDown'];
      const left = keysPressed['KeyA'] || keysPressed['ArrowLeft'];
      const right = keysPressed['KeyD'] || keysPressed['ArrowRight'];

      if (store.mode === 'driving') {
        const route = autoDriveRouteRef.current;
        if (store.autoDrive && store.vanCargo.length > 0) {
          const carried = store.vanCargo[store.vanCargo.length - 1];
          const targetSh = store.shelters.find((s) => s.id === carried.targetShelterId);
          const shX = targetSh ? targetSh.x : NODES.S1.x;
          const shZ = targetSh ? targetSh.z : NODES.S1.z;
          // Exact center of the outdoor "DELIVERY ONLY" parking apron (south of the lodge walls!)
          const gx = shX;
          const gz = shZ + 10.5;
          const goalDist = Math.hypot(gx - liveSim.vanX, gz - liveSim.vanZ);

          // Recompute route ONLY once when enabling Auto-Drive or when target shelter changes
          if (!route.active || route.targetId !== carried.targetShelterId || route.points.length === 0) {
            const roadTarget =
              carried.targetShelterId === 'S1'
                ? NODES.PR_S
                : carried.targetShelterId === 'S3'
                  ? NODES.S3_S
                  : { x: NODES.S2_RD.x, z: NODES.S2_RD.z };
            const { points } = findRoadPath(liveSim.vanX, liveSim.vanZ, roadTarget.x, roadTarget.z);
            // Append clean open south-gate driveway approach so van NEVER cuts through the lodge roof/walls!
            const finalPoints = [...points];
            finalPoints.push({ x: shX, z: shZ + 25.0 });
            finalPoints.push({ x: gx, z: gz });
            route.targetId = carried.targetShelterId;
            route.points = finalPoints;
            route.idx = finalPoints.length > 1 ? 1 : 0;
            route.active = true;
            liveSim.autoDriveWaypointIdx = route.idx;
          }

          // Advance strictly forward past waypoints within 8.5 u (tighter 4.5 u on final parking stall!)
          while (route.idx < route.points.length - 1) {
            const p = route.points[route.idx];
            if (Math.hypot(p.x - liveSim.vanX, p.z - liveSim.vanZ) < 8.5) {
              route.idx++;
              liveSim.autoDriveWaypointIdx = route.idx;
            } else {
              break;
            }
          }

          if (goalDist < 4.5) {
            route.active = false;
            route.points = [];
            route.idx = 0;
            liveSim.autoDriveWaypointIdx = 0;
            liveSim.vanSpeed = 0;
            liveSim.vanSteer = 0;
            void store.deliverAtShelter(carried.targetShelterId, 'van');
          } else {
            const wp = route.points[route.idx] ?? { x: gx, z: gz };
            const dx = wp.x - liveSim.vanX;
            const dz = wp.z - liveSim.vanZ;
            const desiredAngle = Math.atan2(-dx, -dz);

            // Shortest-arc smooth steering (prevents snapping & spinning in place!)
            let angleDiff = (desiredAngle - liveSim.vanAngle) % (Math.PI * 2);
            if (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            if (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

            const maxTurn = (store.flatTire ? 2.6 : 4.0) * dt;
            if (Math.abs(angleDiff) <= maxTurn) liveSim.vanAngle = desiredAngle;
            else liveSim.vanAngle += Math.sign(angleDiff) * maxTurn;

            liveSim.vanSteer = THREE.MathUtils.clamp(angleDiff * 1.4, -1, 1);

            const baseSpd = store.flatTire ? 14 : 28;
            const turnSlowdown = THREE.MathUtils.clamp(1 - Math.abs(angleDiff) * 0.45, 0.35, 1.0);
            const targetSpd = baseSpd * turnSlowdown;
            liveSim.vanSpeed = THREE.MathUtils.lerp(liveSim.vanSpeed, targetSpd, Math.min(1, dt * 6));

            liveSim.vanX -= Math.sin(liveSim.vanAngle) * liveSim.vanSpeed * dt;
            liveSim.vanZ -= Math.cos(liveSim.vanAngle) * liveSim.vanSpeed * dt;
          }
        } else if (store.role === 2) {
          route.active = false;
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
          if (vanHandleRef.current?.brakeMat) {
            vanHandleRef.current.brakeMat.emissiveIntensity = down || liveSim.vanSpeed < -0.2 ? 3.4 : 1.15;
          }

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
          const curHit = findVanCapsuleHit(liveSim.vanX, liveSim.vanZ, liveSim.vanAngle, layout);
          const hitFull = findVanCapsuleHit(nx, nz, liveSim.vanAngle, layout);
          if (hitFull < 0 && Math.abs(nx) <= WORLD_HALF - 6 && Math.abs(nz) <= WORLD_HALF - 6) {
            liveSim.vanX = nx;
            liveSim.vanZ = nz;
          } else if (curHit >= 0) {
            // Already overlapping a building edge -> allow reversing/escaping outward!
            const c = layout.colliders[curHit];
            const odx = liveSim.vanX - c.x;
            const odz = liveSim.vanZ - c.z;
            const od = Math.hypot(odx, odz) || 1;
            const curDist = Math.hypot(liveSim.vanX - c.x, liveSim.vanZ - c.z);
            const nextDist = Math.hypot(nx - c.x, nz - c.z);
            if (nextDist >= curDist) {
              liveSim.vanX = nx;
              liveSim.vanZ = nz;
            } else {
              // Gentle outward nudge so reversing or steering never traps the van
              liveSim.vanX += (odx / od) * dt * 6;
              liveSim.vanZ += (odz / od) * dt * 6;
              liveSim.vanSpeed *= 0.5;
            }
            liveSim.lastHitColliderIndex = curHit;
            liveSim.lastHitAt = performance.now();
          } else {
            if (hitFull >= 0) {
              liveSim.lastHitColliderIndex = hitFull;
              liveSim.lastHitAt = performance.now();
            }
            // Independent X/Z wall-sliding so van glides cleanly along walls & corners
            const canX = Math.abs(nx) <= WORLD_HALF - 6 && findVanCapsuleHit(nx, liveSim.vanZ, liveSim.vanAngle, layout) < 0;
            const canZ = Math.abs(nz) <= WORLD_HALF - 6 && findVanCapsuleHit(liveSim.vanX, nz, liveSim.vanAngle, layout) < 0;
            if (canX) liveSim.vanX = nx;
            if (canZ) liveSim.vanZ = nz;
            if (canX || canZ) {
              liveSim.vanSpeed *= 0.78;
            } else {
              liveSim.vanSpeed *= -0.25;
            }
          }

          // Auto-stuck detector: holding W/S for 2.0s without moving -> prompt [R] Unstuck!
          const moved = Math.hypot(liveSim.vanX - stuckRef.current.lastX, liveSim.vanZ - stuckRef.current.lastZ);
          if ((up || down) && !store.autoDrive && moved < 0.08) {
            stuckRef.current.timer += dt;
          } else {
            stuckRef.current.timer = 0;
          }
          stuckRef.current.lastX = liveSim.vanX;
          stuckRef.current.lastZ = liveSim.vanZ;

          // Smooth zero-alloc collision: local van <-> remote vans & couriers
          for (let i = 0; i < store.players.length; i++) {
            const p = store.players[i];
            if (p.id === playerId) continue;
            const rt = liveSim.remoteTargets[p.id];
            const vx = rt ? (p.mode === 'onFoot' ? rt.vanX : rt.rx) : (p.vanX ?? p.x);
            const vz = rt ? (p.mode === 'onFoot' ? rt.vanZ : rt.rz) : (p.vanZ ?? p.z);
            const dx = liveSim.vanX - vx;
            const dz = liveSim.vanZ - vz;
            const minD = 4.6;
            const dSq = dx * dx + dz * dz;
            if (dSq > 0.0001 && dSq < minD * minD) {
              const d = Math.sqrt(dSq);
              const push = (minD - d) * 0.65;
              const px = liveSim.vanX + (dx / d) * push;
              const pz = liveSim.vanZ + (dz / d) * push;
              if (!collidesWithLayout(px, pz, layout)) {
                liveSim.vanX = px;
                liveSim.vanZ = pz;
              }
              if (Math.abs(liveSim.vanSpeed) > 4.5 && elapsed - lastBumpSfxRef.current > 0.45) {
                lastBumpSfxRef.current = elapsed;
                sfx.thud();
                liveSim.wobble = Math.min(100, liveSim.wobble + 16);
              }
              liveSim.vanSpeed *= 0.45;
            }
            if (p.mode === 'onFoot') {
              const cx = rt ? rt.rx : p.x;
              const cz = rt ? rt.rz : p.z;
              const cdx = liveSim.vanX - cx;
              const cdz = liveSim.vanZ - cz;
              const cMin = 3.1;
              const cSq = cdx * cdx + cdz * cdz;
              if (cSq > 0.0001 && cSq < cMin * cMin) {
                const cd = Math.sqrt(cSq);
                const cPush = (cMin - cd) * 0.4;
                const nx2 = liveSim.vanX + (cdx / cd) * cPush;
                const nz2 = liveSim.vanZ + (cdz / cd) * cPush;
                if (!collidesWithLayout(nx2, nz2, layout)) {
                  liveSim.vanX = nx2;
                  liveSim.vanZ = nz2;
                }
                liveSim.vanSpeed *= 0.6;
              }
            }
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

        if (Math.hypot(liveSim.vanX - NODES.H0.x, liveSim.vanZ - NODES.H0.z) < 32) {
          promptText = '[E] Exit — stand behind van to claim supply';
        } else if (store.flatTire) {
          promptText = '[E] Exit — HOLD [Shift + E] at FR wheel to repair';
        }
      } else {
        // ON FOOT WALKING — Freeze motion while repairing with [Shift + E] so player never sprints away!
        const nearFlat = store.flatTire && isNearVanFlatTire(liveSim.walkerX, liveSim.walkerZ);
        const inMaintBay = isInMaintenanceBay(liveSim.walkerX, liveSim.walkerZ) || isInMaintenanceBay(liveSim.vanX, liveSim.vanZ);
        const repairDuration = inMaintBay ? 1.5 : 3.0;
        const shiftHeld = Boolean(keysPressed['ShiftLeft'] || keysPressed['ShiftRight']);
        const repairHeld = nearFlat && shiftHeld && Boolean(keysPressed['KeyE']);

        const inFwd = repairHeld ? 0 : (up ? 1 : 0) - (down ? 1 : 0);
        const inRight = repairHeld ? 0 : (right ? 1 : 0) - (left ? 1 : 0);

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

        const sprint = keysPressed['ShiftLeft'] || keysPressed['ShiftRight'] ? 1.75 : 1.0;
        const maxWalkSpeed = 5.6 * sprint; // 5.6 u/s walk, 9.8 u/s sprint (matches exact physical leg sweep!)
        const targetVx = moveX * maxWalkSpeed;
        const targetVz = moveZ * maxWalkSpeed;
        const accelRate = moveX !== 0 || moveZ !== 0 ? 11 : 14;
        const blend = Math.min(1, dt * accelRate);

        liveSim.walkerVx = THREE.MathUtils.lerp(liveSim.walkerVx, targetVx, blend);
        liveSim.walkerVz = THREE.MathUtils.lerp(liveSim.walkerVz, targetVz, blend);

        const speedNow = Math.hypot(liveSim.walkerVx, liveSim.walkerVz);
        if (liveSim.walkerJumpY > 0 || liveSim.walkerJumpVy > 0) {
          // Asymmetric weighty gravity: snappy rise, heavier solid fall (zero moon-gravity float!)
          const grav = liveSim.walkerJumpVy > 0 ? 38 : 54;
          liveSim.walkerJumpVy -= grav * dt;
          liveSim.walkerJumpY += liveSim.walkerJumpVy * dt;
          if (liveSim.walkerJumpY <= 0) {
            liveSim.walkerJumpY = 0;
            liveSim.walkerJumpVy = 0;
            liveSim.walkerLandSquash = 1.0;
          }
        }
        if (liveSim.walkerLandSquash > 0) {
          liveSim.walkerLandSquash = Math.max(0, liveSim.walkerLandSquash - dt * 5.8);
        }
        const airborne = liveSim.walkerJumpY > 0.02;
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
            walkerRef.current.position.y = 0;
            walkerRef.current.rotation.z = THREE.MathUtils.lerp(walkerRef.current.rotation.z, 0, Math.min(1, dt * 12));
            walkerRef.current.rotation.x = THREE.MathUtils.lerp(walkerRef.current.rotation.x, 0, Math.min(1, dt * 12));
          }
        } else if (walkerRef.current) {
          liveSim.walkerVx = 0;
          liveSim.walkerVz = 0;
          walkerRef.current.position.y = 0;
          walkerRef.current.rotation.z = THREE.MathUtils.lerp(walkerRef.current.rotation.z, 0, Math.min(1, dt * 12));
          walkerRef.current.rotation.x = THREE.MathUtils.lerp(walkerRef.current.rotation.x, 0, Math.min(1, dt * 12));
        }

        // Smooth zero-alloc collision: local courier <-> own van, remote vans & remote couriers
        {
          // Own parked van (compact radius so [E] rear/cab & [Shift+E] tire zones stay easy to reach)
          if (liveSim.walkerJumpY < 2.2) {
            const dx0 = liveSim.walkerX - liveSim.vanX;
            const dz0 = liveSim.walkerZ - liveSim.vanZ;
            const min0 = 2.15;
            const sq0 = dx0 * dx0 + dz0 * dz0;
            if (sq0 > 0.0001 && sq0 < min0 * min0) {
              const d0 = Math.sqrt(sq0);
              const px0 = liveSim.vanX + (dx0 / d0) * min0;
              const pz0 = liveSim.vanZ + (dz0 / d0) * min0;
              if (!collidesWithLayout(px0, pz0, layout)) {
                liveSim.walkerX = px0;
                liveSim.walkerZ = pz0;
              }
            }
          }
          for (let i = 0; i < store.players.length; i++) {
            const p = store.players[i];
            if (p.id === playerId) continue;
            const rt = liveSim.remoteTargets[p.id];
            // Remote van
            if (liveSim.walkerJumpY < 2.2) {
              const vx = rt ? (p.mode === 'onFoot' ? rt.vanX : rt.rx) : (p.vanX ?? p.x);
              const vz = rt ? (p.mode === 'onFoot' ? rt.vanZ : rt.rz) : (p.vanZ ?? p.z);
              const dx = liveSim.walkerX - vx;
              const dz = liveSim.walkerZ - vz;
              const minV = 2.75;
              const sqV = dx * dx + dz * dz;
              if (sqV > 0.0001 && sqV < minV * minV) {
                const dv = Math.sqrt(sqV);
                const px = vx + (dx / dv) * minV;
                const pz = vz + (dz / dv) * minV;
                if (!collidesWithLayout(px, pz, layout)) {
                  liveSim.walkerX = px;
                  liveSim.walkerZ = pz;
                }
              }
            }
            // Remote on-foot courier shoulder push
            if (p.mode === 'onFoot') {
              const cx = rt ? rt.rx : p.x;
              const cz = rt ? rt.rz : p.z;
              const cdx = liveSim.walkerX - cx;
              const cdz = liveSim.walkerZ - cz;
              const minC = 1.65;
              const sqC = cdx * cdx + cdz * cdz;
              if (sqC > 0.0001 && sqC < minC * minC) {
                const dc = Math.sqrt(sqC);
                const push = (minC - dc) * 0.55;
                const px = liveSim.walkerX + (cdx / dc) * push;
                const pz = liveSim.walkerZ + (cdz / dc) * push;
                if (!collidesWithLayout(px, pz, layout)) {
                  liveSim.walkerX = px;
                  liveSim.walkerZ = pz;
                }
              }
            }
          }
        }

        // True zero-slip inverted-pendulum bipedal gait (exact leg sweep match, zero Shift snap, zero allocations!)
        const rig = courierRef.current;
        if (rig) {
          const carrying = store.footCargo.length > 0;
          const sprinting = sprint > 1.1 && speedNow > 6.2 && !repairHeld;
          const hipMax = sprinting ? 0.78 : 0.62;
          // Exact world foot sweep per half-cycle (L_world = 0.86 * 1.32 = 1.135 u)
          const strideUnits = 2 * 1.135 * Math.sin(hipMax); // ~1.32 u walk / ~1.60 u sprint
          if (speedNow > 0.18 && !repairHeld && !airborne) {
            liveSim.gaitPhase += (speedNow / strideUnits) * Math.PI * dt;
            const stepIdx = Math.floor(liveSim.gaitPhase / Math.PI);
            if (stepIdx !== lastStepIdxRef.current) {
              lastStepIdxRef.current = stepIdx;
              if (speedNow > 1.2) sfx.footstep(sprinting);
            }
          }

          // Smoothly blend ONLY the weight (never lerp oscillating angles -> zero amplitude loss / zero lag!)
          const targetWeight = repairHeld || airborne ? 0 : THREE.MathUtils.clamp(speedNow / 3.8, 0, 1);
          liveSim.gaitWeight = THREE.MathUtils.lerp(
            liveSim.gaitWeight,
            targetWeight,
            Math.min(1, dt * (targetWeight > liveSim.gaitWeight ? 14 : 11))
          );
          const w = liveSim.gaitWeight;

          const p = liveSim.gaitPhase;
          // Constant-velocity stance blend (triangle-softened sine keeps planted boot glued to ground!)
          const tri = (Math.asin(Math.sin(p)) * 2) / Math.PI;
          const step = Math.sin(p) * 0.45 + tri * 0.55;
          const stepAbs = Math.abs(step);
          const br = Math.sin(elapsed * 2.1);

          if (rig.radioLedMat) {
            rig.radioLedMat.color.setHex(Math.sin(elapsed * 5.0) > 0.65 ? 0x4ade80 : 0x166534);
          }

          if (rig.heldGroup) {
            rig.heldGroup.position.y = 0.16 + (0.5 - Math.abs(Math.cos(p))) * (0.022 * w);
            rig.heldGroup.rotation.z = step * (0.032 * w);
          }

          const kPose = Math.min(1, dt * 12);
          if (airborne) {
            const rising = liveSim.walkerJumpVy > 0;
            if (rig.pelvis) {
              rig.pelvis.position.y = THREE.MathUtils.lerp(rig.pelvis.position.y, 0.88, kPose);
              rig.pelvis.rotation.y = THREE.MathUtils.lerp(rig.pelvis.rotation.y, 0, kPose);
            }
            if (rig.spine) {
              rig.spine.rotation.x = THREE.MathUtils.lerp(rig.spine.rotation.x, rising ? -0.08 : 0.12, kPose);
              rig.spine.rotation.z = THREE.MathUtils.lerp(rig.spine.rotation.z, 0, kPose);
              rig.spine.rotation.y = THREE.MathUtils.lerp(rig.spine.rotation.y, 0, kPose);
            }
            if (rig.head) {
              rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, rising ? -0.1 : 0.08, kPose);
            }
            // Tuck knees up gently during jump
            if (rig.leftHip) rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, rising ? -0.52 : -0.28, kPose);
            if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, rising ? 0.72 : 0.42, kPose);
            if (rig.rightHip) rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, rising ? -0.34 : -0.45, kPose);
            if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, rising ? 0.54 : 0.62, kPose);
            if (!carrying) {
              if (rig.leftShoulder) { rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, rising ? -0.42 : 0.18, kPose); rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, rising ? 0.34 : 0.28, kPose); }
              if (rig.rightShoulder) { rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, rising ? -0.42 : 0.18, kPose); rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, rising ? -0.34 : -0.28, kPose); }
              if (rig.leftElbow) rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.55, kPose);
              if (rig.rightElbow) rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.55, kPose);
            }
          } else if (repairHeld) {
            if (rig.pelvis) {
              rig.pelvis.position.y = THREE.MathUtils.lerp(rig.pelvis.position.y, 0.66, kPose);
              rig.pelvis.rotation.y = THREE.MathUtils.lerp(rig.pelvis.rotation.y, 0, kPose);
            }
            if (rig.spine) {
              rig.spine.rotation.x = THREE.MathUtils.lerp(rig.spine.rotation.x, 0.48, kPose);
              rig.spine.rotation.z = THREE.MathUtils.lerp(rig.spine.rotation.z, 0, kPose);
              rig.spine.rotation.y = THREE.MathUtils.lerp(rig.spine.rotation.y, 0, kPose);
            }
            if (rig.head) {
              rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, 0.1, kPose);
              rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, 0, kPose);
            }
            if (rig.leftHip) rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -0.55, kPose);
            if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.95, kPose);
            if (rig.rightHip) rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -0.55, kPose);
            if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.95, kPose);
            const wrenchBob = Math.sin(elapsed * 14) * 0.25;
            if (rig.leftShoulder) { rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.8 + wrenchBob, kPose); rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.16, kPose); }
            if (rig.leftElbow) rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.6, kPose);
            if (rig.rightShoulder) { rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.8 - wrenchBob, kPose); rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.16, kPose); }
            if (rig.rightElbow) rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.6, kPose);
          } else {
            // Inverted-pendulum pelvis drop + landing knee-compression squash for solid weight!
            const squash = Math.sin(liveSim.walkerLandSquash * Math.PI) * 0.14;
            const spreadDrop = (1 - Math.cos(stepAbs * hipMax)) * 0.56 * w;
            const sprintDrop = sprinting ? 0.03 * w : 0;
            const idlePelvisY = 0.88 + br * 0.008;
            if (rig.pelvis) {
              rig.pelvis.position.y = idlePelvisY - spreadDrop - sprintDrop - squash;
              rig.pelvis.rotation.y = step * (sprinting ? 0.12 : 0.08) * w;
            }
            if (rig.spine) {
              const targetLean = sprinting ? 0.22 : carrying ? 0.1 : 0.05;
              rig.spine.rotation.x = THREE.MathUtils.lerp(0.03 + br * 0.015, targetLean, w);
              rig.spine.rotation.z = step * 0.035 * w;
              rig.spine.rotation.y = THREE.MathUtils.lerp(Math.sin(elapsed * 0.9) * 0.035, -step * 0.1, w);
            }
            if (rig.head) {
              rig.head.rotation.x = THREE.MathUtils.lerp(-0.02 + br * 0.02, sprinting ? -0.15 : -0.04, w);
              rig.head.rotation.y = THREE.MathUtils.lerp(Math.sin(elapsed * 0.7) * 0.1, step * 0.05, w);
            }

            // Direct phase-driven legs (swing leg bends cleanly forward; stance leg stays straight planted!)
            const lSwing = Math.max(0, Math.cos(p));
            const rSwing = Math.max(0, -Math.cos(p));
            const kneeLift = sprinting ? 0.96 : 0.72;
            const armAmp = sprinting ? 0.76 : 0.56;

            const kneeBendLand = Math.sin(liveSim.walkerLandSquash * Math.PI) * 0.35;
            if (rig.leftHip) rig.leftHip.rotation.x = -step * hipMax * w - kneeBendLand * 0.55;
            if (rig.rightHip) rig.rightHip.rotation.x = step * hipMax * w - kneeBendLand * 0.55;
            if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(0.02, lSwing * kneeLift + 0.04, w) + kneeBendLand;
            if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(0.02, rSwing * kneeLift + 0.04, w) + kneeBendLand;

            if (carrying) {
              const carryBob = Math.cos(p) * 0.045 * w;
              if (rig.leftShoulder) { rig.leftShoulder.rotation.x = -0.8 + carryBob; rig.leftShoulder.rotation.z = -0.14; }
              if (rig.leftElbow) rig.leftElbow.rotation.x = -0.92;
              if (rig.rightShoulder) { rig.rightShoulder.rotation.x = -0.8 - carryBob; rig.rightShoulder.rotation.z = 0.14; }
              if (rig.rightElbow) rig.rightElbow.rotation.x = -0.92;
            } else {
              if (rig.leftShoulder) {
                rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(0.04, step * armAmp, w);
                rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(0.16 + br * 0.02, 0.12, w);
              }
              if (rig.rightShoulder) {
                rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(0.04, -step * armAmp, w);
                rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(-0.16 - br * 0.02, -0.12, w);
              }
              if (rig.leftElbow) {
                rig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.22, sprinting ? -0.94 : -0.28 - Math.max(0, -step * 0.34), w);
              }
              if (rig.rightElbow) {
                rig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.22, sprinting ? -0.94 : -0.28 - Math.max(0, step * 0.34), w);
              }
            }
          }
        }

        const nearRear = isNearVanRear(liveSim.walkerX, liveSim.walkerZ);
        const nearCab = isNearVanCabEntry(liveSim.walkerX, liveSim.walkerZ);
        const dockCat = getH0DockPadCategoryAt(liveSim.walkerX, liveSim.walkerZ);
        const distVanHub = Math.hypot(liveSim.vanX - NODES.H0.x, liveSim.vanZ - NODES.H0.z);
        const distWalkHub = Math.hypot(liveSim.walkerX - NODES.H0.x, liveSim.walkerZ - NODES.H0.z);
        const nearH0 = distVanHub < 34 || distWalkHub < 28;

        if (nearFlat) {
          if (repairHeld) {
            liveSim.walkerVx = 0;
            liveSim.walkerVz = 0;
            liveSim.repairProgress += dt;
            if (elapsed - lastRatchetRef.current > 0.28) {
              sfx.ratchet();
              lastRatchetRef.current = elapsed;
            }
            if (liveSim.repairProgress >= repairDuration) {
              store.completeTireRepair();
            }
            promptText = inMaintBay
              ? `Pit-stop repair… ${Math.round(Math.min(1, liveSim.repairProgress / repairDuration) * 100)}%`
              : `Repairing flat tire… ${Math.round(Math.min(1, liveSim.repairProgress / repairDuration) * 100)}%`;
          } else {
            liveSim.repairProgress = Math.max(0, liveSim.repairProgress - dt * 0.8);
            const label = inMaintBay
              ? 'HOLD [Shift + E] Quick Repair at Maintenance Bay (1.5s)'
              : 'HOLD [Shift + E] Repair Flat Tire';
            promptText = nearCab ? `${label} · [E] Enter Van` : label;
          }
        } else {
          liveSim.repairProgress = 0;
          if (liveSim.droppedBundles.some((db) => Math.hypot(liveSim.walkerX - db.x, liveSim.walkerZ - db.z) < 5.0)) {
            promptText = '[E] Recover dropped bundle';
          } else if (dockCat) {
            const hasMatch = store.bundles.some((b) => b.status === 'ready' && b.category === dockCat);
            const hasAny = store.bundles.some((b) => b.status === 'ready');
            if (store.footCargo.length >= MAX_FOOT_CARGO) {
              promptText = `Arms full (${MAX_FOOT_CARGO}/${MAX_FOOT_CARGO}) — load into van rear`;
            } else if (hasMatch || hasAny) {
              promptText = `[E] Pick up ${dockCat} from H0 Dock (DynamoDB)`;
            } else {
              promptText = 'No ready bundles on dock — press [1] to pack';
            }
          } else if (nearRear) {
            if (store.footCargo.length > 0 && store.vanCargo.length < MAX_VAN_CARGO) {
              promptText = '[E] Load bundle into Van';
            } else if (nearH0) {
              if (store.vanCargo.length >= MAX_VAN_CARGO) {
                promptText = `Van full (${MAX_VAN_CARGO}/${MAX_VAN_CARGO}) — drive to shelter`;
              } else if (store.bundles.some((b) => b.status === 'ready')) {
                promptText = '[E] Claim supply into Van (DynamoDB)';
              } else {
                promptText = 'No ready bundles — press [1] to pack';
              }
            } else if (store.footCargo.length === 0 && store.vanCargo.length > 0) {
              promptText = '[E] Take bundle from Van';
            }
          } else if (
            store.footCargo.length > 0 &&
            store.shelters.some((s) => Math.hypot(liveSim.walkerX - s.x, liveSim.walkerZ - (s.z + 9.5)) < 12)
          ) {
            promptText = '[E] Deliver bundle to Shelter';
          } else if (nearCab) {
            promptText = '[E] Enter Van';
          } else if (distWalkHub < 20 && store.bundles.some((b) => b.status === 'ready')) {
            promptText = 'Walk behind van cargo doors to claim supply';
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

    // Animate detailed Unit 04 van internals (zero allocations!)
    const vh = vanHandleRef.current;
    if (vh) {
      // Wheel spin & front-wheel steering
      const spinDelta = (liveSim.vanSpeed / (0.46 * 1.15)) * dt;
      for (let i = 0; i < 4; i++) {
        const spin = vh.wheelSpinGroups[i];
        if (spin) spin.rotation.x += spinDelta;
      }
      const steerRad = liveSim.vanSteer * 0.48;
      if (vh.wheelPivots[0]) {
        vh.wheelPivots[0].rotation.y = THREE.MathUtils.lerp(vh.wheelPivots[0].rotation.y, steerRad, Math.min(1, dt * 10));
        vh.wheelPivots[0].position.y = store.flatTire ? 0.33 : 0.46;
        vh.wheelPivots[0].rotation.z = store.flatTire ? 0.16 : 0;
      }
      if (vh.wheelPivots[1]) {
        vh.wheelPivots[1].rotation.y = THREE.MathUtils.lerp(vh.wheelPivots[1].rotation.y, steerRad, Math.min(1, dt * 10));
      }

      // Body tilt: turn roll + flat-tire lean + gentle suspension bounce when moving
      if (vh.tiltGroup) {
        const flatRoll = store.flatTire ? -0.045 : 0;
        const flatPitch = store.flatTire ? 0.025 : 0;
        const turnRoll = -liveSim.vanSteer * 0.075 * (liveSim.vanSpeed / 26);
        vh.tiltGroup.rotation.z = THREE.MathUtils.lerp(vh.tiltGroup.rotation.z, flatRoll + turnRoll, Math.min(1, dt * 7));
        vh.tiltGroup.rotation.x = THREE.MathUtils.lerp(vh.tiltGroup.rotation.x, flatPitch, Math.min(1, dt * 7));
        vh.tiltGroup.position.y =
          Math.abs(liveSim.vanSpeed) > 0.5
            ? Math.sin(elapsed * (6 + Math.abs(liveSim.vanSpeed) * 0.45)) * 0.018
            : 0;
      }

      // Auto-open twin rear cargo doors when stopped at H0/shelters, on foot near rear, or lobby/summary
      const onFootNearRear = store.mode === 'onFoot' && isNearVanRear(liveSim.walkerX, liveSim.walkerZ);
      const stopped = Math.abs(liveSim.vanSpeed) < 1.2;
      let nearDepot = Math.hypot(liveSim.vanX - NODES.H0.x, liveSim.vanZ - NODES.H0.z) < 22;
      if (!nearDepot) {
        for (let i = 0; i < store.shelters.length; i++) {
          const s = store.shelters[i];
          if (Math.hypot(liveSim.vanX - s.x, liveSim.vanZ - s.z) < 22) {
            nearDepot = true;
            break;
          }
        }
      }
      const doorsOpen = onFootNearRear || (stopped && (nearDepot || !isShiftActive));
      const targetDoor = doorsOpen ? 2.05 : 0;
      if (vh.leftDoorPivot) {
        vh.leftDoorPivot.rotation.y = THREE.MathUtils.lerp(vh.leftDoorPivot.rotation.y, targetDoor, Math.min(1, dt * 6));
      }
      if (vh.rightDoorPivot) {
        vh.rightDoorPivot.rotation.y = THREE.MathUtils.lerp(vh.rightDoorPivot.rotation.y, -targetDoor, Math.min(1, dt * 6));
      }

      // Pulsing amber emergency beacon + billboard glow sprite
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8.5);
      if (vh.beaconMat) vh.beaconMat.emissiveIntensity = 0.9 + pulse * 2.9;
      if (vh.beaconGlowMat) vh.beaconGlowMat.opacity = 0.25 + pulse * 0.65;
      if (vh.beaconGlowSprite) {
        const gs = 1.45 + pulse * 0.95;
        vh.beaconGlowSprite.scale.set(gs, gs, 1);
      }

      // High-beam flash boost on horn
      const beamBoost = hornFlashing ? 4.6 : 2.4;
      if (vh.headlightMat) vh.headlightMat.emissiveIntensity = beamBoost;
      if (vh.fogMat) vh.fogMat.emissiveIntensity = beamBoost + 0.1;
      if (vh.ledBarMat) vh.ledBarMat.emissiveIntensity = hornFlashing ? 5.0 : 2.6;
    }
    // Note: walkerRef.current.position.y already holds the current frame's walkBob (0..0.16)
    if (walkerRef.current) {
      walkerRef.current.rotation.order = 'YXZ';
      const bob = isShiftActive && !store.freeCam && store.mode === 'onFoot' ? walkerRef.current.position.y : 0;
      walkerRef.current.position.x = liveSim.walkerX;
      walkerRef.current.position.y = getDriveHeight(liveSim.walkerX, liveSim.walkerZ) + 0.25 + bob + liveSim.walkerJumpY;
      walkerRef.current.position.z = liveSim.walkerZ;
      walkerRef.current.rotation.y = liveSim.walkerAngle;
    }

    // Remote multiplayer players: dead-reckoning prediction + exp interpolation + shortest-arc yaw (zero alloc)
    const nowPerf = performance.now();
    const interpAlpha = 1 - Math.exp(-10 * dt);
    const yawAlpha = 1 - Math.exp(-12 * dt);
    for (let i = 0; i < store.players.length; i++) {
      const p = store.players[i];
      if (p.id === playerId) continue;
      const m = remoteRefs.current[p.id];
      if (!m) continue;
      let rt = liveSim.remoteTargets[p.id];
      if (!rt) {
        rt = {
          x: p.x,
          z: p.z,
          vx: p.vx ?? 0,
          vz: p.vz ?? 0,
          jumpY: p.jumpY ?? 0,
          jumpVy: p.jumpVy ?? 0,
          rotY: p.rotY,
          rx: p.x,
          rz: p.z,
          rJumpY: p.jumpY ?? 0,
          rRotY: p.rotY,
          vanX: p.vanX ?? p.x,
          vanZ: p.vanZ ?? p.z,
          vanRotY: p.vanRotY ?? p.rotY,
          receivedAt: nowPerf,
        };
        liveSim.remoteTargets[p.id] = rt;
      }
      // Extrapolate smoothly up to 0.28s forward using velocity between packets
      const ageSec = Math.min(0.28, Math.max(0, (nowPerf - rt.receivedAt) / 1000));
      const predX = rt.x + rt.vx * ageSec;
      const predZ = rt.z + rt.vz * ageSec;
      const distSq = (predX - rt.rx) * (predX - rt.rx) + (predZ - rt.rz) * (predZ - rt.rz);
      const prevRx = rt.rx;
      const prevRz = rt.rz;
      if (distSq > 45 * 45) {
        // Large drift (spawn/teleport) -> snap cleanly
        rt.rx = predX;
        rt.rz = predZ;
        rt.rRotY = rt.rotY;
      } else {
        rt.rx += (predX - rt.rx) * interpAlpha;
        rt.rz += (predZ - rt.rz) * interpAlpha;
        rt.rRotY = shortestAngleLerp(rt.rRotY, rt.rotY, yawAlpha);
      }
      // Extrapolate jump height smoothly as well
      const predJumpY = Math.max(0, rt.jumpY + rt.jumpVy * ageSec * 0.65);
      rt.rJumpY = THREE.MathUtils.lerp(rt.rJumpY, predJumpY, Math.min(1, dt * 16));
      m.position.set(rt.rx, getDriveHeight(rt.rx, rt.rz) + 0.25 + (p.mode === 'onFoot' ? rt.rJumpY : 0), rt.rz);
      m.rotation.y = rt.rRotY;

      // Animate remote friend's on-foot courier limbs (zero alloc, synced to live velocity!)
      const rRig = remoteCourierRefs.current[p.id];
      if (p.mode === 'onFoot' && rRig) {
        let g = remoteGaitRef.current[p.id];
        if (!g) {
          g = { phase: 0, weight: 0 };
          remoteGaitRef.current[p.id] = g;
        }
        const netSpeed = Math.hypot(rt.vx, rt.vz);
        const frameSpeed = dt > 0.0001 ? Math.hypot(rt.rx - prevRx, rt.rz - prevRz) / dt : 0;
        const rSpeed = Math.max(netSpeed, frameSpeed > 0.6 && frameSpeed < 24 ? frameSpeed : 0);
        const sprinting = rSpeed > 9.4;
        const hipMax = sprinting ? 0.78 : 0.62;
        const strideUnits = 2 * 1.135 * Math.sin(hipMax);
        if (rSpeed > 0.25) {
          g.phase += (rSpeed / strideUnits) * Math.PI * dt;
        }
        const rAirborne = rt.rJumpY > 0.08;
        const targetW = rAirborne ? 0 : THREE.MathUtils.clamp(rSpeed / 3.8, 0, 1);
        g.weight = THREE.MathUtils.lerp(g.weight, targetW, Math.min(1, dt * (targetW > g.weight ? 14 : 11)));

        const w = g.weight;
        const rp = g.phase;
        const tri = (Math.asin(Math.sin(rp)) * 2) / Math.PI;
        const step = Math.sin(rp) * 0.45 + tri * 0.55;
        const stepAbs = Math.abs(step);
        const br = Math.sin(elapsed * 2.1 + i);

        if (rRig.radioLedMat) {
          rRig.radioLedMat.color.setHex(Math.sin(elapsed * 5.0 + i) > 0.65 ? 0x4ade80 : 0x166534);
        }
        if (rAirborne) {
          const kPose = Math.min(1, dt * 12);
          const rising = rt.jumpVy > 0;
          if (rRig.pelvis) rRig.pelvis.position.y = THREE.MathUtils.lerp(rRig.pelvis.position.y, 0.88, kPose);
          if (rRig.spine) rRig.spine.rotation.x = THREE.MathUtils.lerp(rRig.spine.rotation.x, rising ? -0.08 : 0.12, kPose);
          if (rRig.leftHip) rRig.leftHip.rotation.x = THREE.MathUtils.lerp(rRig.leftHip.rotation.x, rising ? -0.52 : -0.28, kPose);
          if (rRig.leftKnee) rRig.leftKnee.rotation.x = THREE.MathUtils.lerp(rRig.leftKnee.rotation.x, rising ? 0.72 : 0.42, kPose);
          if (rRig.rightHip) rRig.rightHip.rotation.x = THREE.MathUtils.lerp(rRig.rightHip.rotation.x, rising ? -0.34 : -0.45, kPose);
          if (rRig.rightKnee) rRig.rightKnee.rotation.x = THREE.MathUtils.lerp(rRig.rightKnee.rotation.x, rising ? 0.54 : 0.62, kPose);
          if (rRig.leftShoulder) { rRig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rRig.leftShoulder.rotation.x, rising ? -0.42 : 0.18, kPose); rRig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rRig.leftShoulder.rotation.z, rising ? 0.34 : 0.28, kPose); }
          if (rRig.rightShoulder) { rRig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rRig.rightShoulder.rotation.x, rising ? -0.42 : 0.18, kPose); rRig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rRig.rightShoulder.rotation.z, rising ? -0.34 : -0.28, kPose); }
          if (rRig.leftElbow) rRig.leftElbow.rotation.x = THREE.MathUtils.lerp(rRig.leftElbow.rotation.x, -0.55, kPose);
          if (rRig.rightElbow) rRig.rightElbow.rotation.x = THREE.MathUtils.lerp(rRig.rightElbow.rotation.x, -0.55, kPose);
        } else {
        const spreadDrop = (1 - Math.cos(stepAbs * hipMax)) * 0.56 * w;
        const sprintDrop = sprinting ? 0.03 * w : 0;
        if (rRig.pelvis) {
          rRig.pelvis.position.y = 0.88 + br * 0.008 - spreadDrop - sprintDrop;
          rRig.pelvis.rotation.y = step * (sprinting ? 0.12 : 0.08) * w;
        }
        if (rRig.spine) {
          rRig.spine.rotation.x = THREE.MathUtils.lerp(0.03 + br * 0.015, sprinting ? 0.22 : 0.05, w);
          rRig.spine.rotation.z = step * 0.035 * w;
          rRig.spine.rotation.y = THREE.MathUtils.lerp(Math.sin(elapsed * 0.9 + i) * 0.035, -step * 0.1, w);
        }
        if (rRig.head) {
          rRig.head.rotation.x = THREE.MathUtils.lerp(-0.02 + br * 0.02, sprinting ? -0.15 : -0.04, w);
          rRig.head.rotation.y = THREE.MathUtils.lerp(Math.sin(elapsed * 0.7 + i) * 0.1, step * 0.05, w);
        }
        const lSwing = Math.max(0, Math.cos(rp));
        const rSwing = Math.max(0, -Math.cos(rp));
        const kneeLift = sprinting ? 0.96 : 0.72;
        const armAmp = sprinting ? 0.76 : 0.56;
        if (rRig.leftHip) rRig.leftHip.rotation.x = -step * hipMax * w;
        if (rRig.rightHip) rRig.rightHip.rotation.x = step * hipMax * w;
        if (rRig.leftKnee) rRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0.02, lSwing * kneeLift + 0.04, w);
        if (rRig.rightKnee) rRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0.02, rSwing * kneeLift + 0.04, w);
        if (rRig.leftShoulder) {
          rRig.leftShoulder.rotation.x = THREE.MathUtils.lerp(0.04, step * armAmp, w);
          rRig.leftShoulder.rotation.z = THREE.MathUtils.lerp(0.16 + br * 0.02, 0.12, w);
        }
        if (rRig.rightShoulder) {
          rRig.rightShoulder.rotation.x = THREE.MathUtils.lerp(0.04, -step * armAmp, w);
          rRig.rightShoulder.rotation.z = THREE.MathUtils.lerp(-0.16 - br * 0.02, -0.12, w);
        }
        if (rRig.leftElbow) {
          rRig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.22, sprinting ? -0.94 : -0.28 - Math.max(0, -step * 0.34), w);
        }
        if (rRig.rightElbow) {
          rRig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.22, sprinting ? -0.94 : -0.28 - Math.max(0, step * 0.34), w);
        }
        }
      }

      // Always keep the remote player's van visible at its parked spot when on foot!
      const rv = remoteVanRefs.current[p.id];
      if (rv) {
        if (p.mode === 'onFoot') {
          const vx = rt.vanX;
          const vz = rt.vanZ;
          rv.position.set(vx, getDriveHeight(vx, vz) + 0.25, vz);
          rv.rotation.y = rt.vanRotY;
        } else {
          rv.position.set(rt.rx, getDriveHeight(rt.rx, rt.rz) + 0.25, rt.rz);
          rv.rotation.y = rt.rRotY;
        }
      }
    }

    // Throttled HUD sync (~10Hz) + immediate prompt sync
    hudSyncTimerRef.current += dt;
    const promptChanged = promptText !== lastPromptRef.current;
    if (hudSyncTimerRef.current >= 0.1 || promptChanged) {
      hudSyncTimerRef.current = 0;
      lastPromptRef.current = promptText;
      const posX = store.mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      const posZ = store.mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
      const speedMphNow =
        store.mode === 'driving'
          ? Math.round(Math.abs(liveSim.vanSpeed) * 2.1)
          : keysPressed['KeyW'] || keysPressed['KeyA'] || keysPressed['KeyS'] || keysPressed['KeyD']
            ? 4
            : 0;

      // Zero-allocation ambient & adaptive music mix update
      let minShelterDist = 999;
      let warmthSum = 0;
      const shelterList = store.shelters;
      for (let i = 0; i < shelterList.length; i++) {
        const s = shelterList[i];
        const d = Math.hypot(posX - s.x, posZ - s.z);
        if (d < minShelterDist) minShelterDist = d;
        warmthSum += s.warmth;
      }
      const hearthProx = Math.max(0, Math.min(1, 1 - (minShelterDist - 8) / 42));
      const avgW = shelterList.length > 0 ? warmthSum / shelterList.length : 40;
      soundEngine.updateMix(
        speedMphNow,
        hearthProx,
        Boolean(store.meta?.coldWaveActive),
        store.mode === 'onFoot',
        !store.roomId || store.meta?.status !== 'active',
        avgW,
      );

      store.setHudMetrics({
        speedMph: speedMphNow,
        nearH0: Math.hypot(posX - NODES.H0.x, posZ - NODES.H0.z) <= 72,
        wobblePct: Math.round(liveSim.wobble),
        district: districtNameAt(posX, posZ),
        repairPct: Math.round(
          Math.min(
            1,
            liveSim.repairProgress /
              (isInMaintenanceBay(liveSim.walkerX, liveSim.walkerZ) || isInMaintenanceBay(liveSim.vanX, liveSim.vanZ)
                ? 1.5
                : 3.0)
          ) * 100
        ),
        actionPrompt:
          store.mode === 'driving' && stuckRef.current.timer >= 2.0
            ? 'Stuck? Press [R] to recover to road'
            : promptText,
      });
    }
  });

  return (
    <group>
      {/* Local Player Delivery Van (Unit 04) */}
      <group ref={vanRef} position={[liveSim.vanX, 0, liveSim.vanZ]}>
        <AssetModel
          assetPath="/assets/van.glb"
          fallback={<DeliveryVan ref={vanHandleRef} variant="local" cargo={vanCargo} />}
        />

        {/* Blinking Orange Flat Tire Ring (under Front-Right wheel) */}
        <mesh
          ref={flatRingRef}
          position={[1.2, 0.26, -1.78]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={flatTire}
        >
          <ringGeometry args={[1.05, 1.48, 24]} />
          <meshBasicMaterial color="#f97316" side={THREE.DoubleSide} />
        </mesh>

        {/* Volumetric-style Headlight Cone */}
        <mesh position={[0, 1.12, -12.8]} rotation={[Math.PI / 2, 0, 0]}>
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

      </group>

      {/* On-Foot Articulated Volunteer Field Courier */}
      <group ref={walkerRef} visible={mode === 'onFoot'}>
        <VolunteerCourier ref={courierRef} footCargo={footCargo} />
      </group>

      {/* Horn Shockwave Ring */}
      <mesh ref={hornWaveRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.6, 2.4, 32]} />
        <meshBasicMaterial ref={hornWaveMatRef} color="#38bdf8" transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Remote Multiplayer Players: ALWAYS show parked van + exact 1:1 on-foot courier + name tag */}
      {players
        .filter((p) => p.id !== playerId)
        .map((p) => {
          const onFoot = p.mode === 'onFoot';
          return (
            <group key={p.id}>
              {/* Friend's Van (stays parked when they step out on foot!) */}
              <group
                ref={(el) => {
                  remoteVanRefs.current[p.id] = el;
                }}
                position={[p.vanX ?? p.x, 0, p.vanZ ?? p.z]}
              >
                <DeliveryVan variant="remote" />
                {!onFoot && (
                  <PlayerNameTag
                    name={p.name}
                    role={p.role}
                    color={p.color || '#38bdf8'}
                    y={4.8}
                  />
                )}
              </group>

              {/* Friend's On-Foot Courier (exact 1:1 scale — VolunteerCourier already has internal 1.32) */}
              <group
                ref={(el) => {
                  remoteRefs.current[p.id] = el;
                }}
                position={[p.x, 0, p.z]}
                visible={onFoot}
              >
                <VolunteerCourier
                  ref={(el) => {
                    remoteCourierRefs.current[p.id] = el;
                  }}
                  footCargo={[]}
                />
                {onFoot && (
                  <PlayerNameTag
                    name={p.name}
                    role={p.role}
                    color={p.color || '#38bdf8'}
                    y={3.6}
                  />
                )}
              </group>
            </group>
          );
        })}
    </group>
  );
}
