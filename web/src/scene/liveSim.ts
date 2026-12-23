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
  vanX: -205,
  vanZ: 302,
  vanAngle: Math.PI,
  vanSpeed: 0,
  vanSteer: 0,
  wobble: 0,
  autoDriveWaypointIdx: 0,

  walkerX: -205,
  walkerZ: 302,
  walkerAngle: Math.PI,
  walkerVx: 0,
  walkerVz: 0,
  walkerJumpY: 0,
  walkerJumpVy: 0,
  walkerLandSquash: 0,

  repairProgress: 0,
  hornTimer: 0,
  hornFlashEnd: 0,

  dispAngle: 0.55,
  dispDist: 360,

  volCamYawOffset: 0,
  volCamPitch: 0.34,
  volCamDist: 10,
  volCamLastDragAt: 0,
  footCamDist: 8.5,
  footCamPitch: 0.24,
  gaitPhase: 0,
  gaitWeight: 0,

  freeCamX: -182,
  freeCamY: 48,
  freeCamZ: 335,
  freeCamYaw: 0,
  freeCamPitch: -0.35,
  freeCamSpeed: 65,
  freeCamNeedsInit: true,

  droppedBundles: [] as DroppedBundle[],
  lastHitColliderIndex: -1,
  lastHitAt: 0,
  remoteTargets: {} as Record<
    string,
    {
      x: number;
      z: number;
      vx: number;
      vz: number;
      jumpY: number;
      jumpVy: number;
      rotY: number;
      rx: number;
      rz: number;
      rJumpY: number;
      rRotY: number;
      vanX: number;
      vanZ: number;
      vanRotY: number;
      receivedAt: number;
    }
  >,
  chors: [
    { id: 0, homeX: -200, homeZ: -120, x: -200, z: -120, angle: 0, state: 'PATROL', timer: 0, targetX: -180, targetZ: -100, stolenBundle: null },
    { id: 1, homeX: -255, homeZ: 35, x: -255, z: 35, angle: 0, state: 'PATROL', timer: 0, targetX: -235, targetZ: 15, stolenBundle: null },
    { id: 2, homeX: 15, homeZ: 70, x: 15, z: 70, angle: 0, state: 'PATROL', timer: 0, targetX: 35, targetZ: 50, stolenBundle: null },
  ] as LiveChor[],
};

export const VAN_LOCAL_POS = { x: 0, z: 0 };

/**
 * Projects a world XZ point into the van's local XZ frame with zero allocations.
 * Convention: van faces -Z forward (+Z = rear cargo doors, +X = right side, -X = left side).
 */
export function toVanLocalXZ(px: number, pz: number, out: { x: number; z: number }): void {
  const dx = px - liveSim.vanX;
  const dz = pz - liveSim.vanZ;
  const cosA = Math.cos(liveSim.vanAngle);
  const sinA = Math.sin(liveSim.vanAngle);
  out.x = dx * cosA - dz * sinA;
  out.z = dx * sinA + dz * cosA;
}

/** True when player stands just behind the open rear cargo doors (claim/load/unload zone). */
export function isNearVanRear(px: number, pz: number): boolean {
  toVanLocalXZ(px, pz, VAN_LOCAL_POS);
  return VAN_LOCAL_POS.z >= 1.6 && VAN_LOCAL_POS.z <= 7.2 && Math.abs(VAN_LOCAL_POS.x) <= 4.0;
}

/** True when player stands beside either front cab door OR in front of the bumper/bull bar. */
export function isNearVanCabEntry(px: number, pz: number): boolean {
  toVanLocalXZ(px, pz, VAN_LOCAL_POS);
  return VAN_LOCAL_POS.z >= -6.4 && VAN_LOCAL_POS.z <= 0.8 && Math.abs(VAN_LOCAL_POS.x) <= 4.2;
}

/** True when player stands right next to the tilted Front-Right wheel for flat-tire repair. */
export function isNearVanFlatTire(px: number, pz: number): boolean {
  toVanLocalXZ(px, pz, VAN_LOCAL_POS);
  return VAN_LOCAL_POS.x >= 0.3 && VAN_LOCAL_POS.x <= 4.4 && VAN_LOCAL_POS.z >= -4.2 && VAN_LOCAL_POS.z <= 0.4;
}

/** Returns the Loading Dock staging pad category near (px, pz), or null. */
export function getH0DockPadCategoryAt(px: number, pz: number): 'blankets' | 'jackets' | 'coats' | null {
  const lx = px - -200;
  const lz = pz - 290;
  if (lz < -11.5 || lz > -1.0) return null;
  if (lx >= -19.5 && lx <= -12.5) return 'blankets';
  if (lx >= -12.5 && lx <= -5.5) return 'jackets';
  if (lx >= -5.5 && lx <= 1.5) return 'coats';
  return null;
}

/** True when player or van is inside H0's open-front Maintenance Bay (grants faster 1.5s tire repair!). */
export function isInMaintenanceBay(px: number, pz: number): boolean {
  const lx = px - -200;
  const lz = pz - 290;
  return lx >= 11.5 && lx <= 24.5 && lz >= -8.0 && lz <= 5.5;
}

export function resetLiveSim() {
  liveSim.vanX = -205;
  liveSim.vanZ = 302;
  liveSim.vanAngle = Math.PI;
  liveSim.vanSpeed = 0;
  liveSim.vanSteer = 0;
  liveSim.wobble = 0;
  liveSim.autoDriveWaypointIdx = 0;
  liveSim.walkerX = -205;
  liveSim.walkerZ = 302;
  liveSim.walkerAngle = Math.PI;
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
