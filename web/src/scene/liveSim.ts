import type { Bundle, ChorState, DroppedBundle } from '../types/game';

export interface LiveChor {
  id: number;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  angle: number;
  state: ChorState;
  timer: number;
  targetX: number;
  targetZ: number;
  stolenBundle: Bundle | null;
}

/**
 * Mutable 60 FPS simulation state read and written directly inside useFrame.
 * Never triggers React re-renders on frame ticks.
 */
export const liveSim = {
  vanX: -128,
  vanZ: 304,
  vanAngle: 0,
  vanSpeed: 0,
  vanSteer: 0,
  wobble: 0,
  autoDriveWaypointIdx: 0,

  walkerX: -128,
  walkerZ: 304,
  walkerAngle: 0,

  repairProgress: 0,
  hornTimer: 0,
  hornFlashEnd: 0,

  dispAngle: 0.55,
  dispDist: 360,

  droppedBundles: [] as DroppedBundle[],
  chors: [
    { id: 0, homeX: -115, homeZ: -30, x: -115, z: -30, angle: 0, state: 'PATROL', timer: 0, targetX: -95, targetZ: -50, stolenBundle: null },
    { id: 1, homeX: -20, homeZ: 120, x: -20, z: 120, angle: 0, state: 'PATROL', timer: 0, targetX: 0, targetZ: 100, stolenBundle: null },
    { id: 2, homeX: 245, homeZ: 35, x: 245, z: 35, angle: 0, state: 'PATROL', timer: 0, targetX: 265, targetZ: 15, stolenBundle: null },
  ] as LiveChor[],
};

export function resetLiveSim() {
  liveSim.vanX = -128;
  liveSim.vanZ = 304;
  liveSim.vanAngle = 0;
  liveSim.vanSpeed = 0;
  liveSim.vanSteer = 0;
  liveSim.wobble = 0;
  liveSim.autoDriveWaypointIdx = 0;
  liveSim.walkerX = -128;
  liveSim.walkerZ = 304;
  liveSim.walkerAngle = 0;
  liveSim.repairProgress = 0;
  liveSim.hornTimer = 0;
  liveSim.hornFlashEnd = 0;
  liveSim.droppedBundles = [];
  liveSim.chors = [
    { id: 0, homeX: -115, homeZ: -30, x: -115, z: -30, angle: 0, state: 'PATROL', timer: 0, targetX: -95, targetZ: -50, stolenBundle: null },
    { id: 1, homeX: -20, homeZ: 120, x: -20, z: 120, angle: 0, state: 'PATROL', timer: 0, targetX: 0, targetZ: 100, stolenBundle: null },
    { id: 2, homeX: 245, homeZ: 35, x: 245, z: 35, angle: 0, state: 'PATROL', timer: 0, targetX: 265, targetZ: 15, stolenBundle: null },
  ];
}
