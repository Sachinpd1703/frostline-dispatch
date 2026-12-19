import { create } from 'zustand';
import { apiClient } from '../api/client';
import { sfx } from '../audio/sfx';
import type { Bundle, BundleCategory, LeaderboardEntry, RoleId, RoomMeta, RoomSnapshot, Shelter } from '../types/game';

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'warn' | 'error';
}

/**
 * Mutable vehicle state read/written inside useFrame at 60 FPS without triggering React re-renders.
 */
export const localVehicle = {
  x: -14,
  z: 18,
  rotY: 0,
  speed: 0,
  autoDriveWaypointIdx: 0,
};

interface GameState {
  roomId: string | null;
  playerId: string;
  playerName: string;
  role: RoleId;
  autoDrive: boolean;
  carryingBundleId: string | null;
  highlightedBundleId: string | null;
  reroutePrompt: { bundleId: string; fullShelterId: string; fullShelterName: string } | null;

  meta: RoomMeta | null;
  shelters: Shelter[];
  bundles: Bundle[];
  players: RoomSnapshot['players'];
  leaderboard: LeaderboardEntry[];
  toasts: ToastMessage[];
  muted: boolean;
  packingCooldown: boolean;

  setRole: (role: RoleId) => void;
  setAutoDrive: (enabled: boolean) => void;
  toggleMute: () => void;
  pushToast: (text: string, kind?: ToastMessage['kind']) => void;

  startOrJoinRoom: (roomId?: string, playerName?: string) => Promise<void>;
  pollRoom: () => Promise<void>;
  packBundle: (category: BundleCategory) => Promise<void>;
  claimBundle: (bundleId: string) => Promise<void>;
  deliverAtShelter: (shelterId: string) => Promise<void>;
  rerouteCarry: (newShelterId: string) => Promise<void>;
  dismissReroute: () => void;
  triggerEvent: (type: 'COLD_WAVE' | 'WALKIN_FULL') => Promise<void>;
  setPriority: (shelterId: string) => Promise<void>;
  submitScore: () => Promise<void>;
  resetToLobby: () => void;
}

const DEFAULT_PLAYER_ID = `p-${Math.random().toString(36).slice(2, 7)}`;

export const useGameStore = create<GameState>((set, get) => ({
  roomId: null,
  playerId: DEFAULT_PLAYER_ID,
  playerName: 'Volunteer 1',
  role: 2,
  autoDrive: false,
  carryingBundleId: null,
  highlightedBundleId: null,
  reroutePrompt: null,

  meta: null,
  shelters: [],
  bundles: [],
  players: [],
  leaderboard: [],
  toasts: [],
  muted: false,
  packingCooldown: false,

  setRole: (role) => set({ role }),
  setAutoDrive: (autoDrive) => set({ autoDrive }),
  toggleMute: () => {
    const next = !get().muted;
    sfx.muted = next;
    set({ muted: next });
  },

  pushToast: (text, kind = 'info') => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },

  startOrJoinRoom: async (requestedRoomId, playerName) => {
    const snap = requestedRoomId
      ? await apiClient.getRoomState(requestedRoomId)
      : await apiClient.createRoom();
    localVehicle.x = -14;
    localVehicle.z = 18;
    localVehicle.rotY = 0;
    localVehicle.speed = 0;
    set({
      roomId: snap.meta.roomId,
      playerName: playerName?.trim() || get().playerName,
      meta: snap.meta,
      shelters: snap.shelters,
      bundles: snap.bundles,
      players: snap.players,
      carryingBundleId: null,
      reroutePrompt: null,
      autoDrive: false,
    });
    get().pushToast(`Joined Room ${snap.meta.roomId}`, 'success');
  },

  pollRoom: async () => {
    const { roomId, playerId, playerName, role, carryingBundleId, shelters, reroutePrompt, bundles } = get();
    if (!roomId) return;
    try {
      await apiClient.heartbeatPlayer(roomId, {
        playerId,
        name: playerName,
        role,
        x: localVehicle.x,
        z: localVehicle.z,
        rotY: localVehicle.rotY,
        carryingBundleId,
      });
      const snap = await apiClient.getRoomState(roomId);

      // Check if carried bundle's target shelter just flipped FULL
      let nextReroute = reroutePrompt;
      if (carryingBundleId && !reroutePrompt) {
        const carried = snap.bundles.find((b) => b.id === carryingBundleId) || bundles.find((b) => b.id === carryingBundleId);
        const target = carried ? snap.shelters.find((s) => s.id === carried.targetShelterId) : undefined;
        if (carried && target && target.status === 'full') {
          sfx.alert();
          nextReroute = {
            bundleId: carried.id,
            fullShelterId: target.id,
            fullShelterName: target.name,
          };
          set({ autoDrive: false });
        }
      }

      // Auto-trigger timed events at t=45s and t=90s if not already triggered
      if (snap.meta.status === 'active') {
        const elapsed = Date.now() - snap.meta.startedAt;
        if (elapsed > 45_000 && !snap.meta.walkInTriggered && shelters.length > 0) {
          void apiClient.triggerEvent(roomId, 'WALKIN_FULL', 'shelter-b');
        } else if (elapsed > 90_000 && !snap.meta.coldWaveActive && snap.meta.coldWaveEndsAt === 0) {
          void apiClient.triggerEvent(roomId, 'COLD_WAVE');
        }
      }

      set({
        meta: snap.meta,
        shelters: snap.shelters,
        bundles: snap.bundles,
        players: snap.players,
        reroutePrompt: nextReroute,
      });
    } catch {
      // Transient poll errors are ignored so 60 FPS loop never stalls
    }
  },

  packBundle: async (category) => {
    const { roomId, meta, packingCooldown } = get();
    if (!roomId || packingCooldown) return;
    set({ packingCooldown: true });
    sfx.pack();
    const targetShelterId = meta?.priorityShelterId || 'shelter-a';
    try {
      await apiClient.packBundle(roomId, category, targetShelterId);
      await get().pollRoom();
      get().pushToast(`Packed ${category} bundle onto Ready Board`, 'success');
    } finally {
      setTimeout(() => set({ packingCooldown: false }), 350);
    }
  },

  claimBundle: async (bundleId) => {
    const { roomId, playerId, carryingBundleId } = get();
    if (!roomId) return;
    if (carryingBundleId) {
      get().pushToast('Deliver your current bundle before claiming another!', 'warn');
      return;
    }

    const res = await apiClient.claimBundle(roomId, bundleId, playerId);
    if (res.ok && res.bundle) {
      sfx.claim();
      set({ carryingBundleId: res.bundle.id, highlightedBundleId: null });
      get().pushToast(`Claimed ${res.bundle.category}! Head to ${res.bundle.targetShelterId.toUpperCase()}`, 'success');
      await get().pollRoom();
    } else if (res.conflict) {
      sfx.conflict();
      set({ highlightedBundleId: res.conflict.nearestReadyBundleId });
      get().pushToast(
        `Already claimed by ${res.conflict.claimedBy}! Nearest bundle highlighted.`,
        'error'
      );
      await get().pollRoom();
    }
  },

  deliverAtShelter: async (shelterId) => {
    const { roomId, carryingBundleId, playerId } = get();
    if (!roomId || !carryingBundleId) return;
    try {
      const res = await apiClient.deliverBundle(roomId, carryingBundleId, playerId, shelterId);
      sfx.deliver();
      set({ carryingBundleId: null, autoDrive: false, reroutePrompt: null });
      get().pushToast(
        `Delivered! +${res.pointsAwarded} Warmth${res.coldWaveBonus ? ' (2x COLD WAVE!)' : ''}`,
        'success'
      );
      await get().pollRoom();
    } catch {
      get().pushToast('Delivery failed — check target shelter status', 'warn');
    }
  },

  rerouteCarry: async (newShelterId) => {
    const { roomId, reroutePrompt, playerId } = get();
    if (!roomId || !reroutePrompt) return;
    await apiClient.rerouteBundle(
      roomId,
      reroutePrompt.bundleId,
      playerId,
      reroutePrompt.fullShelterId,
      newShelterId
    );
    sfx.claim();
    set({ reroutePrompt: null, autoDrive: true });
    get().pushToast(`Rerouted atomically to ${newShelterId.toUpperCase()}!`, 'success');
    await get().pollRoom();
  },

  dismissReroute: () => set({ reroutePrompt: null }),

  triggerEvent: async (type) => {
    const { roomId } = get();
    if (!roomId) return;
    sfx.alert();
    await apiClient.triggerEvent(roomId, type, type === 'WALKIN_FULL' ? 'shelter-b' : undefined);
    await get().pollRoom();
  },

  setPriority: async (shelterId) => {
    const { roomId } = get();
    if (!roomId) return;
    await apiClient.setPriority(roomId, shelterId);
    await get().pollRoom();
  },

  submitScore: async () => {
    const { roomId, meta, playerName } = get();
    if (!roomId || !meta) return;
    const accuracy =
      meta.totalAttempts > 0
        ? Math.min(100, Math.round((meta.peopleWarmed / meta.totalAttempts) * 100))
        : 100;
    await apiClient.postLeaderboard({
      roomId,
      teamName: playerName,
      score: meta.score,
      peopleWarmed: meta.peopleWarmed,
      conflictsAvoided: meta.conflictsAvoided,
      accuracy,
    });
    const leaderboard = await apiClient.getLeaderboard();
    set({ leaderboard });
  },

  resetToLobby: () =>
    set({
      roomId: null,
      meta: null,
      shelters: [],
      bundles: [],
      carryingBundleId: null,
      reroutePrompt: null,
      autoDrive: false,
    }),
}));
