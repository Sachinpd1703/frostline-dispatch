import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { findRoadPath } from '../navigation';
import { getDriveHeight, NODES, type NodeKey } from '../worldGen';
import { DeliveryVan, type DeliveryVanHandle } from './DeliveryVan';

interface StopDef {
  node: NodeKey;
  dwellMin: number;
  dwellMax: number;
}

interface BuiltRoute {
  points: Array<{ x: number; z: number }>;
  stopIndices: number[];
  dwellMin: number[];
  dwellMax: number[];
}

function buildLoopRoute(stops: StopDef[]): BuiltRoute {
  const points: Array<{ x: number; z: number }> = [];
  const stopIndices: number[] = [];
  const dwellMin: number[] = [];
  const dwellMax: number[] = [];

  for (let i = 0; i < stops.length; i++) {
    const a = NODES[stops[i].node];
    const b = NODES[stops[(i + 1) % stops.length].node];
    const seg = findRoadPath(a.x, a.z, b.x, b.z).points;
    stopIndices.push(points.length);
    dwellMin.push(stops[i].dwellMin);
    dwellMax.push(stops[i].dwellMax);
    for (let j = 0; j < seg.length - 1; j++) {
      points.push(seg[j]);
    }
  }
  return { points, stopIndices, dwellMin, dwellMax };
}

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

interface VanRuntime {
  x: number;
  z: number;
  angle: number;
  pitch: number;
  roll: number;
  wpIdx: number;
  dwellTimer: number;
  speed: number;
}

const ROUTES_DEF: StopDef[][] = [
  // Van 1: Civic Square & Roundabout Loop
  [
    { node: 'H0_GATE', dwellMin: 5, dwellMax: 8 },
    { node: 'S2_RD', dwellMin: 6, dwellMax: 10 },
    { node: 'CA_NE', dwellMin: 0.5, dwellMax: 1.5 },
    { node: 'CA_SW', dwellMin: 0.5, dwellMax: 1.5 },
    { node: 'CB_E', dwellMin: 0.5, dwellMax: 1.0 },
  ],
  // Van 2: Old Market & Pine Ridge Loop
  [
    { node: 'H0_GATE', dwellMin: 6, dwellMax: 9 },
    { node: 'WB_E', dwellMin: 0.5, dwellMax: 1.0 },
    { node: 'M1', dwellMin: 5, dwellMax: 9 },
    { node: 'S1_RD', dwellMin: 6, dwellMax: 10 },
    { node: 'EB_W', dwellMin: 0.5, dwellMax: 1.0 },
    { node: 'CB_E', dwellMin: 0.5, dwellMax: 1.0 },
  ],
];

/**
 * 2 Ambient Working AI Logistics Vans driving real town-wide road loops
 * out of H0_GATE with randomized stop dwells, wheel spin, beacon pulse, and terrain pitch/roll.
 * Purely visual — never steals DynamoDB bundles or score from players.
 */
export function TownLogisticsVans() {
  const routes = useMemo(() => ROUTES_DEF.map((s) => buildLoopRoute(s)), []);
  const groupRefs = useRef<Array<THREE.Group | null>>([null, null]);
  const handleRefs = useRef<Array<DeliveryVanHandle | null>>([null, null]);

  const statesRef = useRef<VanRuntime[]>([
    {
      x: routes[0].points[0]?.x ?? NODES.H0_GATE.x,
      z: routes[0].points[0]?.z ?? NODES.H0_GATE.z,
      angle: 0,
      pitch: 0,
      roll: 0,
      wpIdx: 1 % Math.max(1, routes[0].points.length),
      dwellTimer: 1.5,
      speed: 0,
    },
    {
      x: routes[1].points[Math.floor(routes[1].points.length * 0.4)]?.x ?? NODES.M1.x,
      z: routes[1].points[Math.floor(routes[1].points.length * 0.4)]?.z ?? NODES.M1.z,
      angle: 0,
      pitch: 0,
      roll: 0,
      wpIdx: (Math.floor(routes[1].points.length * 0.4) + 1) % Math.max(1, routes[1].points.length),
      dwellTimer: 0,
      speed: 0,
    },
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    for (let i = 0; i < 2; i++) {
      const grp = groupRefs.current[i];
      const vh = handleRefs.current[i];
      const rt = routes[i];
      const st = statesRef.current[i];
      if (!grp || rt.points.length < 2) continue;

      if (st.dwellTimer > 0) {
        st.dwellTimer -= dt;
        st.speed = THREE.MathUtils.lerp(st.speed, 0, Math.min(1, dt * 6));
      } else {
        const tgt = rt.points[st.wpIdx];
        const dx = tgt.x - st.x;
        const dz = tgt.z - st.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 4.5) {
          const stopPos = rt.stopIndices.indexOf(st.wpIdx);
          if (stopPos >= 0) {
            const minD = rt.dwellMin[stopPos];
            const maxD = rt.dwellMax[stopPos];
            st.dwellTimer = minD + Math.random() * (maxD - minD);
          }
          st.wpIdx = (st.wpIdx + 1) % rt.points.length;
        } else {
          const targetYaw = Math.atan2(-dx, -dz);
          st.angle = shortestAngleLerp(st.angle, targetYaw, Math.min(1, dt * 4.2));
          const cruise = dist < 14 ? 8.5 : 14.5;
          st.speed = THREE.MathUtils.lerp(st.speed, cruise, Math.min(1, dt * 3.5));
          st.x += (dx / dist) * st.speed * dt;
          st.z += (dz / dist) * st.speed * dt;
        }
      }

      // Grounding + smooth slope pitch & roll
      const gy = getDriveHeight(st.x, st.z);
      const fwdX = -Math.sin(st.angle);
      const fwdZ = -Math.cos(st.angle);
      const rightX = Math.cos(st.angle);
      const rightZ = -Math.sin(st.angle);
      const hF = getDriveHeight(st.x + fwdX * 2.0, st.z + fwdZ * 2.0);
      const hB = getDriveHeight(st.x - fwdX * 2.0, st.z - fwdZ * 2.0);
      const hR = getDriveHeight(st.x + rightX * 1.0, st.z + rightZ * 1.0);
      const hL = getDriveHeight(st.x - rightX * 1.0, st.z - rightZ * 1.0);
      const targetPitch = THREE.MathUtils.clamp(Math.atan2(hF - hB, 4.0), -0.35, 0.35);
      const targetRoll = THREE.MathUtils.clamp(Math.atan2(hR - hL, 2.0), -0.35, 0.35);
      st.pitch = THREE.MathUtils.lerp(st.pitch, targetPitch, Math.min(1, dt * 7));
      st.roll = THREE.MathUtils.lerp(st.roll, targetRoll, Math.min(1, dt * 7));

      grp.rotation.order = 'YXZ';
      grp.position.set(st.x, gy + 0.25, st.z);
      grp.rotation.y = st.angle;
      grp.rotation.x = st.pitch;
      grp.rotation.z = st.roll;

      // Animate wheel spin & pulsing amber beacon
      if (vh) {
        const spinDelta = (st.speed / 0.46) * dt;
        for (let w = 0; w < 4; w++) {
          const sp = vh.wheelSpinGroups[w];
          if (sp) sp.rotation.x += spinDelta;
        }
        const pulse = 0.5 + 0.5 * Math.sin(t * 7.0 + i * 2.1);
        if (vh.beaconMat) vh.beaconMat.emissiveIntensity = 0.9 + pulse * 2.7;
        if (vh.beaconGlowMat) vh.beaconGlowMat.opacity = 0.22 + pulse * 0.6;
        if (vh.beaconGlowSprite) {
          const gs = 1.4 + pulse * 0.85;
          vh.beaconGlowSprite.scale.set(gs, gs, 1);
        }
        if (vh.brakeMat) {
          vh.brakeMat.emissiveIntensity = st.speed < 1.5 ? 2.6 : 1.0;
        }
      }
    }
  });

  return (
    <group>
      {[0, 1].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
        >
          <DeliveryVan
            ref={(el) => {
              handleRefs.current[idx] = el;
            }}
            variant="remote"
            scale={1.0}
          />
        </group>
      ))}
    </group>
  );
}
