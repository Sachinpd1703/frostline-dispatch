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
  vanX: -182,
  vanZ: 274,
  vanAngle: -0.6,
  vanSpeed: 0,
  vanSteer: 0,
  wobble: 0,
  autoDriveWaypointIdx: 0,

  walkerX: -182,
  walkerZ: 274,
  walkerAngle: -0.6,
  walkerVx: 0,
  walkerVz: 0,

  repairProgress: 0,
  hornTimer: 0,
  hornFlashEnd: 0,

  dispAngle: 0.55,
  dispDist: 360,

  volCamYawOffset: 0,
  volCamPitch: 0.42,
  volCamDist: 20,
  volCamLastDragAt: 0,

  freeCamX: -182,
  freeCamY: 48,
  freeCamZ: 335,
  freeCamYaw: 0,
  freeCamPitch: -0.35,
  freeCamSpeed: 65,
  freeCamNeedsInit: true,

  droppedBundles: [] as DroppedBundle[],
  chors: [
    { id: 0, homeX: -200, homeZ: -120, x: -200, z: -120, angle: 0, state: 'PATROL', timer: 0, targetX: -180, targetZ: -100, stolenBundle: null },
    { id: 1, homeX: -255, homeZ: 35, x: -255, z: 35, angle: 0, state: 'PATROL', timer: 0, targetX: -235, targetZ: 15, stolenBundle: null },
    { id: 2, homeX: 15, homeZ: 70, x: 15, z: 70, angle: 0, state: 'PATROL', timer: 0, targetX: 35, targetZ: 50, stolenBundle: null },
  ] as LiveChor[],
};

export function resetLiveSim() {
  liveSim.vanX = -182;
  liveSim.vanZ = 274;
  liveSim.vanAngle = -0.6;
  liveSim.vanSpeed = 0;
  liveSim.vanSteer = 0;
  liveSim.wobble = 0;
  liveSim.autoDriveWaypointIdx = 0;
  liveSim.walkerX = -182;
  liveSim.walkerZ = 274;
  liveSim.walkerAngle = -0.6;
  liveSim.walkerVx = 0;
  liveSim.walkerVz = 0;
  liveSim.repairProgress = 0;
  liveSim.hornTimer = 0;
  liveSim.hornFlashEnd = 0;
  liveSim.droppedBundles = [];
  liveSim.chors = [
    { id: 0, homeX: -200, homeZ: -120, x: -200, z: -120, angle: 0, state: 'PATROL', timer: 0, targetX: -180, targetZ: -100, stolenBundle: null },
    { id: 1, homeX: -255, homeZ: 35, x: -255, z: 35, angle: 0, state: 'PATROL', timer: 0, targetX: -235, targetZ: 15, stolenBundle: null },
    { id: 2, homeX: 15, homeZ: 70, x: 15, z: 70, angle: 0, state: 'PATROL', timer: 0, targetX: 35, targetZ: 50, stolenBundle: null },
  ];
}
