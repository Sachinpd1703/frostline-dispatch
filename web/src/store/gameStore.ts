import { create } from 'zustand';
import { apiClient } from '../api/client';
import { sfx } from '../audio/sfx';
import { liveSim, resetLiveSim } from '../scene/liveSim';
import { NODES } from '../scene/worldGen';
import type { Bundle, BundleCategory, LeaderboardEntry, RoleId, RoomMeta, RoomSnapshot, Shelter } from '../types/game';

export const MAX_VAN_CARGO = 6;
export const MAX_FOOT_CARGO = 2;

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'warn' | 'error';
}

export interface HudMetrics {
  speedMph: number;
  wobblePct: number;
  district: string;
  repairPct: number;
  actionPrompt: string;
  freeCamReadout: string;
}

interface GameState {
  seed: string;
  roomId: string | null;
  playerId: string;
  playerName: string;
  role: RoleId;
  mode: 'driving' | 'onFoot';
  autoDrive: boolean;
  freeCam: boolean;
  freeCamFog: boolean;
  mapExpanded: boolean;
  customWaypoint: { x: number; z: number; label: string } | null;

  vanCargo: Bundle[];
  footCargo: Bundle[];
  flatTire: boolean;
  localBonusScore: number;
  localDeliveries: number;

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
  hudMetrics: HudMetrics;

  setRole: (role: RoleId) => void;
  setAutoDrive: (enabled: boolean) => void;
  setFreeCam: (enabled: boolean) => void;
  toggleFreeCam: () => void;
  toggleFreeCamFog: () => void;
  teleportFreeCam: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
  toggleMapExpanded: () => void;
  setMapExpanded: (expanded: boolean) => void;
  setCustomWaypoint: (wp: { x: number; z: number; label: string } | null) => void;
  clearCustomWaypoint: () => void;
  toggleMute: () => void;
  pushToast: (text: string, kind?: ToastMessage['kind']) => void;
  setHudMetrics: (partial: Partial<HudMetrics>) => void;

  startOrJoinRoom: (roomId?: string, playerName?: string) => Promise<void>;
  regenWorld: (newSeed?: string) => Promise<void>;
  pollRoom: () => Promise<void>;
  packBundle: (category: BundleCategory) => Promise<void>;
  claimBundle: (bundleId: string, intoTarget?: 'van' | 'foot') => Promise<boolean>;
  deliverAtShelter: (shelterId: string, source?: 'van' | 'foot') => Promise<void>;
  rerouteCarry: (newShelterId: string) => Promise<void>;
  dismissReroute: () => void;
  triggerEvent: (type: 'COLD_WAVE' | 'WALKIN_FULL') => Promise<void>;
  setPriority: (shelterId: string) => Promise<void>;
  submitScore: () => Promise<void>;
  resetToLobby: () => void;

  // 1200x1200 Living Streets & Vehicle Actions
  handleInteractPress: () => Promise<void>;
  triggerHorn: () => void;
  popTire: () => void;
  completeTireRepair: () => void;
  dropTopBundle: () => void;
  stealTopBundle: () => Bundle | null;
  recoverChorBundle: (bundle: Bundle) => void;
}

const DEFAULT_PLAYER_ID = `p-${Math.random().toString(36).slice(2, 7)}`;

export const useGameStore = create<GameState>((set, get) => ({
  seed: 'WINTER-2026',
  roomId: null,
  playerId: DEFAULT_PLAYER_ID,
  playerName: 'Volunteer 1',
  role: 2,
  mode: 'driving',
  autoDrive: false,
  freeCam: false,
  freeCamFog: true,
  mapExpanded: false,
  customWaypoint: null,

  vanCargo: [],
  footCargo: [],
  flatTire: false,
  localBonusScore: 0,
  localDeliveries: 0,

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
  hudMetrics: {
    speedMph: 0,
    wobblePct: 0,
    district: 'Industrial Hub',
    repairPct: 0,
    actionPrompt: '',
    freeCamReadout: '',
  },

  setRole: (role) => set({ role, freeCam: false }),
  setAutoDrive: (autoDrive) => {
    liveSim.autoDriveWaypointIdx = 0;
    set({ autoDrive });
  },
  setFreeCam: (freeCam) => {
    if (freeCam) liveSim.freeCamNeedsInit = true;
    set({ freeCam });
  },
  toggleFreeCam: () => {
    const next = !get().freeCam;
    if (next) liveSim.freeCamNeedsInit = true;
    set({ freeCam: next });
  },
  toggleFreeCamFog: () => set((s) => ({ freeCamFog: !s.freeCamFog })),
  teleportFreeCam: (x, y, z, yaw = 0, pitch = -0.45) => {
    liveSim.freeCamX = x;
    liveSim.freeCamY = y;
    liveSim.freeCamZ = z;
    liveSim.freeCamYaw = yaw;
    liveSim.freeCamPitch = pitch;
    liveSim.freeCamNeedsInit = false;
    if (!get().freeCam) set({ freeCam: true });
  },
  toggleMapExpanded: () => set((s) => ({ mapExpanded: !s.mapExpanded })),
  setMapExpanded: (mapExpanded) => set({ mapExpanded }),
  setCustomWaypoint: (customWaypoint) => set({ customWaypoint }),
  clearCustomWaypoint: () => set({ customWaypoint: null }),
  toggleMute: () => {
    const next = !get().muted;
    sfx.muted = next;
    set({ muted: next });
  },

  setHudMetrics: (partial) =>
    set((s) => ({
      hudMetrics: { ...s.hudMetrics, ...partial },
    })),

  pushToast: (text, kind = 'info') => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },

  startOrJoinRoom: async (requestedRoomId, playerName) => {
    sfx.unlock();
    const isNewRoom = !requestedRoomId;
    const snap = requestedRoomId
      ? await apiClient.getRoomState(requestedRoomId)
      : await apiClient.createRoom();

    resetLiveSim();
    const starterCargo: Bundle[] = [];

    if (isNewRoom && snap.bundles.length >= 2) {
      // Auto-claim 2 starter bundles onto the van roof in DynamoDB
      const [c1, c2] = await Promise.all([
        apiClient.claimBundle(snap.meta.roomId, snap.bundles[0].id, get().playerId),
        apiClient.claimBundle(snap.meta.roomId, snap.bundles[1].id, get().playerId),
      ]);
      if (c1.ok && c1.bundle) starterCargo.push(c1.bundle);
      if (c2.ok && c2.bundle) starterCargo.push(c2.bundle);
    }

    const refreshed = await apiClient.getRoomState(snap.meta.roomId);

    set({
      roomId: refreshed.meta.roomId,
      playerName: playerName?.trim() || get().playerName,
      meta: refreshed.meta,
      shelters: refreshed.shelters,
      bundles: refreshed.bundles,
      players: refreshed.players,
      vanCargo: starterCargo,
      footCargo: [],
      mode: 'driving',
      flatTire: false,
      localBonusScore: 0,
      localDeliveries: 0,
      reroutePrompt: null,
      autoDrive: false,
    });

    get().pushToast(
      isNewRoom
        ? `Room ${refreshed.meta.roomId} live! 2 starter bundles loaded on van.`
        : `Joined Room ${refreshed.meta.roomId}!`,
      'success'
    );
  },

  regenWorld: async (newSeed) => {
    const nextSeed = newSeed || `FROST-${1000 + Math.floor(Math.random() * 9000)}`;
    set({ seed: nextSeed });
    await get().startOrJoinRoom(undefined, get().playerName);
    get().pushToast(`Generated world seed: ${nextSeed}`, 'info');
  },

  pollRoom: async () => {
    const { roomId, playerId, playerName, role, vanCargo, shelters, reroutePrompt, bundles } = get();
    if (!roomId) return;
    try {
      const px = get().mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      const pz = get().mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
      const rot = get().mode === 'driving' ? liveSim.vanAngle : liveSim.walkerAngle;

      await apiClient.heartbeatPlayer(roomId, {
        playerId,
        name: playerName,
        role,
        x: px,
        z: pz,
        rotY: rot,
        carryingBundleId: vanCargo[0]?.id ?? null,
      });
      const snap = await apiClient.getRoomState(roomId);

      // Check if any carried bundle's target shelter just flipped FULL
      let nextReroute = reroutePrompt;
      if (vanCargo.length > 0 && !reroutePrompt) {
        const carried = vanCargo[vanCargo.length - 1];
        const freshBundle = snap.bundles.find((b) => b.id === carried.id) || bundles.find((b) => b.id === carried.id) || carried;
        const target = snap.shelters.find((s) => s.id === freshBundle.targetShelterId);
        if (target && target.status === 'full') {
          sfx.alert();
          nextReroute = {
            bundleId: freshBundle.id,
            fullShelterId: target.id,
            fullShelterName: target.name,
          };
          set({ autoDrive: false });
        }
      }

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
      // Transient poll errors ignored so 60 FPS loop stays uninterrupted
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
      get().pushToast(`Packed ${category} onto H0 Dock!`, 'success');
    } finally {
      setTimeout(() => set({ packingCooldown: false }), 300);
    }
  },

  claimBundle: async (bundleId, intoTarget = 'van') => {
    const { roomId, playerId, vanCargo, footCargo } = get();
    if (!roomId) return false;

    if (intoTarget === 'van' && vanCargo.length >= MAX_VAN_CARGO) {
      get().pushToast(`Van cargo full (${MAX_VAN_CARGO}/${MAX_VAN_CARGO})!`, 'warn');
      return false;
    }
    if (intoTarget === 'foot' && footCargo.length >= MAX_FOOT_CARGO) {
      get().pushToast(`Arms full (${MAX_FOOT_CARGO}/${MAX_FOOT_CARGO}) — load into van rear!`, 'warn');
      return false;
    }

    const res = await apiClient.claimBundle(roomId, bundleId, playerId);
    if (res.ok && res.bundle) {
      sfx.claim();
      if (intoTarget === 'van') {
        set((s) => ({ vanCargo: [...s.vanCargo, res.bundle!], highlightedBundleId: null }));
      } else {
        set((s) => ({ footCargo: [...s.footCargo, res.bundle!], highlightedBundleId: null }));
      }
      get().pushToast(`Claimed ${res.bundle.category}! Target: ${res.bundle.targetShelterId.toUpperCase()}`, 'success');
      void get().pollRoom();
      return true;
    }

    if (res.conflict) {
      sfx.conflict();
      set({ highlightedBundleId: res.conflict.nearestReadyBundleId });
      get().pushToast(
        `Already claimed by ${res.conflict.claimedBy}! Nearest bundle highlighted.`,
        'error'
      );
      void get().pollRoom();
    }
    return false;
  },

  deliverAtShelter: async (shelterId, source = 'van') => {
    const { roomId, vanCargo, footCargo, playerId, shelters } = get();
    if (!roomId) return;
    const list = source === 'van' ? vanCargo : footCargo;
    if (list.length === 0) return;

    const targetShelter = shelters.find((s) => s.id === shelterId);
    if (targetShelter?.status === 'full') {
      get().pushToast(`${targetShelter.name} is FULL! Reroute or pick another shelter.`, 'warn');
      return;
    }

    // Prefer a bundle specifically destined for this shelter, otherwise top bundle
    const matchIdx = list.findIndex((b) => b.targetShelterId === shelterId);
    const chosenIdx = matchIdx >= 0 ? matchIdx : list.length - 1;
    const chosen = list[chosenIdx];

    try {
      const res = await apiClient.deliverBundle(roomId, chosen.id, playerId, shelterId);
      sfx.deliver();
      if (source === 'van') {
        set((s) => ({
          vanCargo: s.vanCargo.filter((_, i) => i !== chosenIdx),
          autoDrive: false,
          reroutePrompt: null,
          localDeliveries: s.localDeliveries + 1,
        }));
      } else {
        set((s) => ({
          footCargo: s.footCargo.filter((_, i) => i !== chosenIdx),
          reroutePrompt: null,
          localDeliveries: s.localDeliveries + 1,
        }));
      }
      get().pushToast(
        `Delivered ${chosen.category} to ${targetShelter?.name || shelterId}! +${res.pointsAwarded}${res.coldWaveBonus ? ' (2x COLD WAVE!)' : ''}`,
        'success'
      );
      void get().pollRoom();
    } catch {
      get().pushToast('Delivery sync failed — try again', 'warn');
    }
  },

  rerouteCarry: async (newShelterId) => {
    const { roomId, reroutePrompt, playerId, vanCargo } = get();
    if (!roomId || !reroutePrompt) return;
    await apiClient.rerouteBundle(
      roomId,
      reroutePrompt.bundleId,
      playerId,
      reroutePrompt.fullShelterId,
      newShelterId
    );
    sfx.claim();
    set({
      reroutePrompt: null,
      autoDrive: true,
      vanCargo: vanCargo.map((b) =>
        b.id === reroutePrompt.bundleId ? { ...b, targetShelterId: newShelterId } : b
      ),
    });
    liveSim.autoDriveWaypointIdx = 0;
    get().pushToast(`Atomic reroute complete → ${newShelterId.toUpperCase()}!`, 'success');
    void get().pollRoom();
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
    const { roomId, meta, playerName, localBonusScore, localDeliveries } = get();
    if (!roomId || !meta) return;
    const totalScore = meta.score + localBonusScore;
    const accuracy =
      meta.totalAttempts > 0
        ? Math.min(100, Math.round((meta.peopleWarmed / meta.totalAttempts) * 100))
        : 100;
    await apiClient.postLeaderboard({
      roomId,
      teamName: playerName,
      score: totalScore,
      peopleWarmed: Math.max(meta.peopleWarmed, localDeliveries),
      conflictsAvoided: meta.conflictsAvoided,
      accuracy,
    });
    const leaderboard = await apiClient.getLeaderboard();
    set({ leaderboard });
  },

  resetToLobby: () => {
    resetLiveSim();
    set({
      roomId: null,
      meta: null,
      shelters: [],
      bundles: [],
      vanCargo: [],
      footCargo: [],
      mode: 'driving',
      flatTire: false,
      reroutePrompt: null,
      autoDrive: false,
    });
  },

  handleInteractPress: async () => {
    const state = get();
    if (!state.roomId || state.meta?.status !== 'active') return;
    sfx.unlock();

    if (state.mode === 'driving') {
      // Exit van on foot — preserve exact world camera yaw so camera never whips!
      liveSim.vanSpeed = 0;
      liveSim.walkerX = liveSim.vanX - Math.cos(liveSim.vanAngle) * 2.8;
      liveSim.walkerZ = liveSim.vanZ + Math.sin(liveSim.vanAngle) * 2.8;
      liveSim.walkerAngle = liveSim.vanAngle;
      liveSim.walkerVx = 0;
      liveSim.walkerVz = 0;
      liveSim.volCamYawOffset = liveSim.vanAngle + liveSim.volCamYawOffset;
      set({ mode: 'onFoot', autoDrive: false });
      get().pushToast('On foot — WASD walks where camera looks (Shift to sprint)!', 'info');
      return;
    }

    // ON FOOT 1) Dropped bundles nearby
    for (let i = liveSim.droppedBundles.length - 1; i >= 0; i--) {
      const db = liveSim.droppedBundles[i];
      if (
        state.footCargo.length < MAX_FOOT_CARGO &&
        Math.hypot(liveSim.walkerX - db.x, liveSim.walkerZ - db.z) < 5.0
      ) {
        liveSim.droppedBundles.splice(i, 1);
        sfx.chime(523.25);
        set((s) => ({ footCargo: [...s.footCargo, db.bundle] }));
        get().pushToast(`Recovered dropped ${db.bundle.category}!`, 'success');
        return;
      }
    }

    // ON FOOT 2) H0 Dock pickup -> calls DynamoDB ConditionExpression claimBundle!
    const distHub = Math.hypot(liveSim.walkerX - NODES.H0.x, liveSim.walkerZ - NODES.H0.z);
    if (distHub < 14 && state.footCargo.length < MAX_FOOT_CARGO) {
      const ready = state.bundles.find((b) => b.status === 'ready');
      if (ready) {
        await get().claimBundle(ready.id, 'foot');
        return;
      }
      get().pushToast('No ready bundles at H0 — press [1] to pack more!', 'warn');
      return;
    }

    // ON FOOT 3) Shelter delivery drop-off
    if (state.footCargo.length > 0) {
      for (const s of state.shelters) {
        const dropZ = s.z + 9.5;
        if (Math.hypot(liveSim.walkerX - s.x, liveSim.walkerZ - dropZ) < 12) {
          await get().deliverAtShelter(s.id, 'foot');
          return;
        }
      }
    }

    // ON FOOT 4) Van rear load/unload
    const rearX = liveSim.vanX + Math.sin(liveSim.vanAngle) * 2.8;
    const rearZ = liveSim.vanZ + Math.cos(liveSim.vanAngle) * 2.8;
    if (Math.hypot(liveSim.walkerX - rearX, liveSim.walkerZ - rearZ) < 4.2) {
      if (state.footCargo.length > 0 && state.vanCargo.length < MAX_VAN_CARGO) {
        const moved = state.footCargo[state.footCargo.length - 1];
        sfx.chime(587.33);
        set((s) => ({
          footCargo: s.footCargo.slice(0, -1),
          vanCargo: [...s.vanCargo, moved],
        }));
        get().pushToast('Loaded bundle onto van rack!', 'success');
        return;
      }
      if (state.footCargo.length === 0 && state.vanCargo.length > 0) {
        const taken = state.vanCargo[state.vanCargo.length - 1];
        sfx.chime(493.88);
        set((s) => ({
          vanCargo: s.vanCargo.slice(0, -1),
          footCargo: [...s.footCargo, taken],
        }));
        get().pushToast('Grabbed bundle from van.', 'info');
        return;
      }
    }

    // ON FOOT 5) Enter Van — convert world camera yaw back to van-relative offset cleanly
    if (Math.hypot(liveSim.walkerX - liveSim.vanX, liveSim.walkerZ - liveSim.vanZ) < 6.0) {
      liveSim.volCamYawOffset = liveSim.volCamYawOffset - liveSim.vanAngle;
      liveSim.walkerVx = 0;
      liveSim.walkerVz = 0;
      // Auto-transfer foot cargo into van if space available for smooth UX
      if (state.footCargo.length > 0 && state.vanCargo.length + state.footCargo.length <= MAX_VAN_CARGO) {
        set((s) => ({
          mode: 'driving',
          vanCargo: [...s.vanCargo, ...s.footCargo],
          footCargo: [],
        }));
        get().pushToast('Entered van (bundles loaded to roof rack)!', 'info');
      } else {
        set({ mode: 'driving' });
        get().pushToast('Back in the van!', 'info');
      }
    }
  },

  triggerHorn: () => {
    const state = get();
    if (!state.roomId) return;
    sfx.unlock();
    sfx.horn();
    liveSim.hornTimer = 0.65;
    liveSim.hornFlashEnd = performance.now() + 260;

    let scaredCount = 0;
    for (const c of liveSim.chors) {
      const d = Math.hypot(c.x - liveSim.vanX, c.z - liveSim.vanZ);
      if (d < 32 && (c.state === 'STALK' || c.state === 'PATROL')) {
        c.state = 'SCARED';
        c.timer = 5;
        scaredCount += 1;
      }
    }
    if (scaredCount > 0) {
      set((s) => ({ localBonusScore: s.localBonusScore + 20 * scaredCount }));
      get().pushToast(`Honked! Scared off Winter Chor (+${20 * scaredCount})`, 'success');
    }
  },

  popTire: () => {
    if (get().flatTire) return;
    sfx.tirePop();
    set({ flatTire: true, autoDrive: false });
    get().pushToast('Tire popped on spike barricade! Press E & hold E at wheel to patch!', 'error');
  },

  completeTireRepair: () => {
    sfx.chime(659.25);
    liveSim.repairProgress = 0;
    set({ flatTire: false });
    get().setHudMetrics({ repairPct: 0 });
    get().pushToast('Tire patched! Full speed restored.', 'success');
  },

  dropTopBundle: () => {
    const { vanCargo } = get();
    if (vanCargo.length === 0) return;
    const dropped = vanCargo[vanCargo.length - 1];
    liveSim.wobble = 0;
    const backX = liveSim.vanX + Math.sin(liveSim.vanAngle) * 3.2;
    const backZ = liveSim.vanZ + Math.cos(liveSim.vanAngle) * 3.2;
    liveSim.droppedBundles.push({
      id: `drop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      bundle: dropped,
      x: backX,
      y: 2.2,
      z: backZ,
      vx: (Math.random() - 0.5) * 6,
      vy: 6.5,
      vz: (Math.random() - 0.5) * 6,
    });
    sfx.thud();
    set({ vanCargo: vanCargo.slice(0, -1) });
    get().pushToast(`Loose ${dropped.category} fell off! Exit (E) to recover it!`, 'error');
  },

  stealTopBundle: () => {
    const { vanCargo } = get();
    if (vanCargo.length === 0) return null;
    const stolen = vanCargo[vanCargo.length - 1];
    set({ vanCargo: vanCargo.slice(0, -1) });
    sfx.alert();
    get().pushToast('Bundle stolen by Winter Chor! Chase & bump them to recover!', 'error');
    return stolen;
  },

  recoverChorBundle: (bundle) => {
    sfx.chime(783.99);
    set((s) => ({
      vanCargo: s.vanCargo.length < MAX_VAN_CARGO ? [...s.vanCargo, bundle] : s.vanCargo,
      localBonusScore: s.localBonusScore + 50,
    }));
    get().pushToast('Bundle recovered from Winter Chor! +50 Warmth Saved!', 'success');
  },
}));
