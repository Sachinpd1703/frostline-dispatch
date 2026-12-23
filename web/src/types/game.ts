export type BundleCategory = 'blankets' | 'jackets' | 'coats';
export type BundleStatus = 'ready' | 'claimed' | 'delivered';
export type ShelterStatus = 'normal' | 'critical' | 'full';
export type RoleId = 1 | 2 | 3;

export interface CategoryCounts {
  blankets: number;
  jackets: number;
  coats: number;
}

export interface Shelter {
  id: string;
  name: string;
  x: number;
  z: number;
  needed: CategoryCounts;
  filled: CategoryCounts;
  reserved: CategoryCounts;
  warmth: number;
  status: ShelterStatus;
}

export interface Bundle {
  id: string;
  category: BundleCategory;
  status: BundleStatus;
  claimedBy: string | null;
  targetShelterId: string;
  createdAt: number;
}

export interface PlayerState {
  id: string;
  name: string;
  role: RoleId;
  mode?: 'driving' | 'onFoot';
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  jumpY?: number;
  jumpVy?: number;
  rotY: number;
  vanX?: number;
  vanZ?: number;
  vanRotY?: number;
  carryingBundleId: string | null;
  score?: number;
  deliveries?: number;
  color?: string;
  posTs?: number;
  updatedAt: number;
}

export interface RoomFeedEvent {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'warn';
  at: number;
}

export interface RoomMeta {
  roomId: string;
  status: 'lobby' | 'active' | 'ended';
  hostPlayerId?: string | null;
  startedAt: number;
  endsAt: number;
  coldWaveActive: boolean;
  coldWaveEndsAt: number;
  walkInTriggered: boolean;
  score: number;
  peopleWarmed: number;
  conflictsAvoided: number;
  totalAttempts: number;
  priorityShelterId: string | null;
  lastEventText: string | null;
  recentEvents?: RoomFeedEvent[];
}

export interface RoomSnapshot {
  meta: RoomMeta;
  shelters: Shelter[];
  bundles: Bundle[];
  players: PlayerState[];
}

export interface LeaderboardEntry {
  roomId: string;
  teamName: string;
  score: number;
  peopleWarmed: number;
  conflictsAvoided: number;
  accuracy: number;
  createdAt: number;
}

export interface ClaimResult {
  ok: boolean;
  bundle?: Bundle;
  tooFar?: boolean;
  conflict?: {
    claimedBy: string;
    nearestReadyBundleId: string | null;
  };
}

export type ChorState = 'PATROL' | 'STALK' | 'FLEE' | 'SCARED';

export interface DroppedBundle {
  id: string;
  bundle: Bundle;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}
