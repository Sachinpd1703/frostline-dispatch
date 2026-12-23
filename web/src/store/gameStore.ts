import { create } from 'zustand';
import { apiClient } from '../api/client';
import { sfx } from '../audio/sfx';
import { soundEngine, type AudioMix } from '../audio/soundEngine';
import { pickDialogueLine, type DialogueLine } from '../story/storyContent';
import { getH0DockPadCategoryAt, isNearVanCabEntry, isNearVanRear, liveSim, resetLiveSim } from '../scene/liveSim';
import { NODES } from '../scene/worldGen';
import type { Bundle, BundleCategory, LeaderboardEntry, RoleId, RoomMeta, RoomSnapshot, Shelter } from '../types/game';

export const MAX_VAN_CARGO = 8;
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
  nearH0: boolean;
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
  modelViewerOpen: boolean;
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
  audioMix: AudioMix;
  activeDialogue: DialogueLine | null;
  dialogueQueue: DialogueLine[];
  radioLog: DialogueLine[];
  seenDialogueKeys: Record<string, boolean>;
  deliveryStreak: number;
  lastDeliveryAt: number;
  packingCooldown: boolean;
  autoStockActive: boolean;
  hudMetrics: HudMetrics;

  setRole: (role: RoleId) => void;
  setAutoDrive: (enabled: boolean) => void;
  setFreeCam: (enabled: boolean) => void;
  toggleFreeCam: () => void;
  toggleFreeCamFog: () => void;
  teleportFreeCam: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
  toggleMapExpanded: () => void;
  setMapExpanded: (expanded: boolean) => void;
  setModelViewerOpen: (open: boolean) => void;
  toggleModelViewer: () => void;
  setCustomWaypoint: (wp: { x: number; z: number; label: string } | null) => void;
  clearCustomWaypoint: () => void;
  toggleMute: () => void;
  setAudioMix: (partial: Partial<AudioMix>) => void;
  enqueueDialogue: (key: string, once?: boolean) => void;
  dismissDialogue: () => void;
  pushToast: (text: string, kind?: ToastMessage['kind']) => void;
  setHudMetrics: (partial: Partial<HudMetrics>) => void;

  startOrJoinRoom: (roomId?: string, playerName?: string) => Promise<boolean>;
  startRoomShift: () => Promise<void>;
  regenWorld: (newSeed?: string) => Promise<void>;
  pollRoom: () => Promise<void>;
  syncPositions: () => Promise<void>;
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
  unstuckToNearestRoad: () => void;
}

const DEFAULT_PLAYER_ID = `p-${Math.random().toString(36).slice(2, 7)}`;
let lastSoloAutoPackAt = 0;
let soloPackIndex = 0;
let soloPackInFlight = false;
let lastSeenFeedId = '';
let posSyncInFlight = false;
let lastUnstuckAt = 0;
const AUTO_PACK_CATS: BundleCategory[] = ['blankets', 'jackets', 'coats'];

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
  modelViewerOpen: false,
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
  muted: soundEngine.muted,
  audioMix: { ...soundEngine.mix },
  activeDialogue: null,
  dialogueQueue: [],
  radioLog: [],
  seenDialogueKeys: {},
  deliveryStreak: 0,
  lastDeliveryAt: 0,
  packingCooldown: false,
  autoStockActive: false,
  hudMetrics: {
    speedMph: 0,
    wobblePct: 0,
    district: 'Industrial Hub',
    repairPct: 0,
    actionPrompt: '',
    freeCamReadout: '',
    nearH0: true,
  },

  setRole: (role) => set({ role, freeCam: false }),
  setAutoDrive: (_enabled) => {
    // Temporarily disabled (code retained in VehicleController.tsx)
    liveSim.autoDriveWaypointIdx = 0;
    set({ autoDrive: false });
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
  setModelViewerOpen: (modelViewerOpen) => set({ modelViewerOpen }),
  toggleModelViewer: () => set((s) => ({ modelViewerOpen: !s.modelViewerOpen })),
  setCustomWaypoint: (customWaypoint) => set({ customWaypoint }),
  clearCustomWaypoint: () => set({ customWaypoint: null }),
  toggleMute: () => {
    const next = !get().muted;
    soundEngine.setMuted(next);
    set({ muted: next });
  },
  setAudioMix: (partial) => {
    soundEngine.setMix(partial);
    set({ audioMix: { ...soundEngine.mix } });
  },
  enqueueDialogue: (key, once = false) => {
    const state = get();
    if (once && state.seenDialogueKeys[key]) return;
    if (state.meta?.status === 'ended') return;
    const line = pickDialogueLine(key);
    if (!line) return;

    const nextSeen = once ? { ...state.seenDialogueKeys, [key]: true } : state.seenDialogueKeys;
    const nextLog = [...state.radioLog.slice(-5), line];

    if (!state.activeDialogue) {
      set({ activeDialogue: line, seenDialogueKeys: nextSeen, radioLog: nextLog });
      return;
    }

    // High-priority event lines preempt ambient/normal chatter cleanly
    if (line.priority === 'high' && state.activeDialogue.priority !== 'high') {
      set({
        activeDialogue: line,
        dialogueQueue: state.dialogueQueue.slice(-1),
        seenDialogueKeys: nextSeen,
        radioLog: nextLog,
      });
      return;
    }

    if (state.dialogueQueue.length >= 2) {
      set({
        dialogueQueue: [...state.dialogueQueue.slice(-1), line],
        seenDialogueKeys: nextSeen,
        radioLog: nextLog,
      });
      return;
    }

    set({
      dialogueQueue: [...state.dialogueQueue, line],
      seenDialogueKeys: nextSeen,
      radioLog: nextLog,
    });
  },
  dismissDialogue: () => {
    const { dialogueQueue } = get();
    if (dialogueQueue.length > 0) {
      set({ activeDialogue: dialogueQueue[0], dialogueQueue: dialogueQueue.slice(1) });
    } else {
      set({ activeDialogue: null });
    }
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
    const resolvedName = playerName?.trim() || get().playerName;
    const isNewRoom = !requestedRoomId;
    const code = requestedRoomId?.trim().toUpperCase();

    let snap: RoomSnapshot;
    try {
      snap = code
        ? await apiClient.getRoomState(code)
        : await apiClient.createRoom(undefined, get().playerId, resolvedName);
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'ROOM_NOT_FOUND') {
        get().pushToast(`Room ${code} not found — check the code or start a new shift.`, 'error');
      } else {
        get().pushToast('Could not connect to server. Try again.', 'error');
      }
      return false;
    }

    resetLiveSim();
    lastSeenFeedId = snap.meta.recentEvents?.slice(-1)[0]?.id ?? '';
    const starterCargo: Bundle[] = [];

    if (isNewRoom && snap.bundles.length >= 2) {
      // Auto-claim 2 starter bundles onto the van roof
      const [c1, c2] = await Promise.all([
        apiClient.claimBundle(snap.meta.roomId, snap.bundles[0].id, get().playerId, resolvedName, { isStarterLoad: true }),
        apiClient.claimBundle(snap.meta.roomId, snap.bundles[1].id, get().playerId, resolvedName, { isStarterLoad: true }),
      ]);
      if (c1.ok && c1.bundle) starterCargo.push(c1.bundle);
      if (c2.ok && c2.bundle) starterCargo.push(c2.bundle);
    }

    // Register presence immediately so friends see us right away
    await apiClient.heartbeatPlayer(snap.meta.roomId, {
      playerId: get().playerId,
      name: resolvedName,
      role: get().role,
      mode: 'driving',
      x: liveSim.vanX,
      z: liveSim.vanZ,
      rotY: liveSim.vanAngle,
      vanX: liveSim.vanX,
      vanZ: liveSim.vanZ,
      vanRotY: liveSim.vanAngle,
      carryingBundleId: starterCargo[0]?.id ?? null,
    });

    const refreshed = await apiClient.getRoomState(snap.meta.roomId);

    set({
      roomId: refreshed.meta.roomId,
      playerName: resolvedName,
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
      modelViewerOpen: false,
      activeDialogue: null,
      dialogueQueue: [],
      radioLog: [],
      seenDialogueKeys: {},
      deliveryStreak: 0,
      lastDeliveryAt: 0,
    });

    get().pushToast(
      isNewRoom
        ? `Room ${refreshed.meta.roomId} created! Share code or link with friends.`
        : `Joined Room ${refreshed.meta.roomId}!`,
      'success'
    );
    if (refreshed.meta.status === 'active') {
      get().enqueueDialogue('shift_start', true);
    }
    return true;
  },

  startRoomShift: async () => {
    const { roomId } = get();
    if (!roomId) return;
    sfx.unlock();
    try {
      const snap = await apiClient.startRoom(roomId);
      set({
        meta: snap.meta,
        shelters: snap.shelters,
        bundles: snap.bundles,
        players: snap.players,
      });
      get().pushToast('Shift started! Race to deliver warmth!', 'success');
      get().enqueueDialogue('shift_start', true);
    } catch {
      get().pushToast('Failed to start shift — try again.', 'error');
    }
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
        mode: get().mode,
        x: px,
        z: pz,
        rotY: rot,
        vanX: liveSim.vanX,
        vanZ: liveSim.vanZ,
        vanRotY: liveSim.vanAngle,
        carryingBundleId: vanCargo[0]?.id ?? null,
      });
      const snap = await apiClient.getRoomState(roomId);

      // Surface new multiplayer feed events as live toasts
      const feed = snap.meta.recentEvents;
      if (feed && feed.length > 0) {
        const latest = feed[feed.length - 1];
        if (latest.id !== lastSeenFeedId) {
          const prevIdx = lastSeenFeedId ? feed.findIndex((e) => e.id === lastSeenFeedId) : -1;
          const fresh = prevIdx >= 0 ? feed.slice(prevIdx + 1) : [latest];
          lastSeenFeedId = latest.id;
          for (const ev of fresh) {
            if (!ev.text.startsWith(`${playerName} claimed`) && !ev.text.startsWith(`${playerName} delivered`)) {
              get().pushToast(ev.text, ev.kind);
            }
          }
        }
      }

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
        const remainingMs = snap.meta.endsAt - Date.now();
        if (elapsed > 45_000 && !snap.meta.walkInTriggered && shelters.length > 0) {
          void apiClient.triggerEvent(roomId, 'WALKIN_FULL', 'shelter-b');
        } else if (elapsed > 90_000 && !snap.meta.coldWaveActive && snap.meta.coldWaveEndsAt === 0) {
          void apiClient.triggerEvent(roomId, 'COLD_WAVE');
        }
        if (elapsed > 145_000 && elapsed < 165_000) {
          get().enqueueDialogue('halfway_shift', true);
        }
        if (remainingMs > 0 && remainingMs <= 30_000) {
          get().enqueueDialogue('final_30s', true);
        }
      }

      const prevMeta = get().meta;
      set({
        meta: snap.meta,
        shelters: snap.shelters,
        bundles: snap.bundles,
        players: snap.players,
        reroutePrompt: nextReroute,
      });

      if (prevMeta?.status === 'lobby' && snap.meta.status === 'active') {
        get().enqueueDialogue('shift_start', true);
      }

      if (prevMeta && !prevMeta.coldWaveActive && snap.meta.coldWaveActive) {
        get().enqueueDialogue('cold_wave', true);
      }
      if (prevMeta && !prevMeta.walkInTriggered && snap.meta.walkInTriggered) {
        get().enqueueDialogue('walkin_full', true);
      }

      // Solo Auto-Fill: trigger when players <= 1 & ready < 3, keep packing every 4s (2.5s Cold Wave) up to 6!
      const isSolo = snap.players.length <= 1;
      const readyCount = snap.bundles.filter((b) => b.status === 'ready').length;
      const cooldownMs = snap.meta.coldWaveActive ? 2500 : 4000;
      const currentlyStocking = get().autoStockActive;
      const nextStocking =
        isSolo && snap.meta.status === 'active' && (readyCount < 3 || (currentlyStocking && readyCount < 6));
      if (currentlyStocking !== nextStocking) {
        set({ autoStockActive: nextStocking });
      }
      if (nextStocking && !soloPackInFlight && Date.now() - lastSoloAutoPackAt >= cooldownMs) {
        soloPackInFlight = true;
        lastSoloAutoPackAt = Date.now();
        const cat = AUTO_PACK_CATS[soloPackIndex++ % AUTO_PACK_CATS.length];
        const urgentShelter =
          snap.shelters
            .filter((s) => s.status !== 'full')
            .sort((a, b) => a.warmth - b.warmth)[0]?.id ||
          snap.meta.priorityShelterId ||
          'shelter-a';
        void apiClient
          .packBundle(roomId, cat, urgentShelter)
          .then(async () => {
            get().pushToast(`Auto-Stocking (Solo): +1 ${cat} ready at H0!`, 'info');
            await get().pollRoom();
          })
          .catch(() => {
            // Silent retry next poll tick
          })
          .finally(() => {
            soloPackInFlight = false;
          });
      }
    } catch {
      // Transient poll errors ignored so 60 FPS loop stays uninterrupted
    }
  },

  syncPositions: async () => {
    const { roomId, playerId, role, mode, meta } = get();
    if (!roomId || meta?.status !== 'active' || posSyncInFlight) return;
    posSyncInFlight = true;
    try {
      const px = mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      const pz = mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
      const rot = mode === 'driving' ? liveSim.vanAngle : liveSim.walkerAngle;
      const vx =
        mode === 'driving' ? -Math.sin(liveSim.vanAngle) * liveSim.vanSpeed : liveSim.walkerVx;
      const vz =
        mode === 'driving' ? -Math.cos(liveSim.vanAngle) * liveSim.vanSpeed : liveSim.walkerVz;

      const list = await apiClient.syncPlayerPos(roomId, {
        playerId,
        role,
        mode,
        x: px,
        z: pz,
        vx,
        vz,
        jumpY: mode === 'onFoot' ? liveSim.walkerJumpY : 0,
        jumpVy: mode === 'onFoot' ? liveSim.walkerJumpVy : 0,
        rotY: rot,
        vanX: liveSim.vanX,
        vanZ: liveSim.vanZ,
        vanRotY: liveSim.vanAngle,
      });
      if (!list) return;
      const nowPerf = performance.now();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.id === playerId) continue;
        const prev = liveSim.remoteTargets[p.id];
        if (prev) {
          prev.x = p.x;
          prev.z = p.z;
          prev.vx = p.vx ?? 0;
          prev.vz = p.vz ?? 0;
          prev.jumpY = p.jumpY ?? 0;
          prev.jumpVy = p.jumpVy ?? 0;
          prev.rotY = p.rotY;
          prev.vanX = p.vanX ?? p.x;
          prev.vanZ = p.vanZ ?? p.z;
          prev.vanRotY = p.vanRotY ?? p.rotY;
          prev.receivedAt = nowPerf;
        } else {
          liveSim.remoteTargets[p.id] = {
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
        }
      }
    } catch {
      // Ignore transient LAN blip
    } finally {
      posSyncInFlight = false;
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
      get().enqueueDialogue('first_pack', true);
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

    // Client-side H0 proximity check (matches server 403 TOO_FAR_FROM_HUB)
    const px = get().mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
    const pz = get().mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
    if (Math.hypot(px - NODES.H0.x, pz - NODES.H0.z) > 96) {
      get().pushToast('Drive back to H0 hub to claim supplies!', 'warn');
      return false;
    }

    try {
      const res = await apiClient.claimBundle(roomId, bundleId, playerId, get().playerName);
      if (res.tooFar) {
        get().pushToast('Too far from H0 hub — return to the dock to claim!', 'warn');
        return false;
      }
      if (res.ok && res.bundle) {
        sfx.claim();
        if (intoTarget === 'van') {
          const nextCount = get().vanCargo.length + 1;
          set((s) => ({ vanCargo: [...s.vanCargo, res.bundle!], highlightedBundleId: null }));
          get().pushToast(
            `Loaded ${res.bundle.category} into Van (${nextCount}/${MAX_VAN_CARGO}) → ${res.bundle.targetShelterId.toUpperCase()}`,
            'success'
          );
        } else {
          set((s) => ({ footCargo: [...s.footCargo, res.bundle!], highlightedBundleId: null }));
          get().pushToast(`Claimed ${res.bundle.category}! Target: ${res.bundle.targetShelterId.toUpperCase()}`, 'success');
        }
        void get().pollRoom();
        get().enqueueDialogue('first_claim', true);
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
        return false;
      }

      get().pushToast('Could not claim bundle — try again.', 'warn');
      return false;
    } catch (err) {
      console.error('claimBundle failed:', err);
      get().pushToast('Supply claim failed — check connection & retry.', 'error');
      return false;
    }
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
      const res = await apiClient.deliverBundle(roomId, chosen.id, playerId, shelterId, get().playerName);
      const nowMs = Date.now();
      const prevStreak = nowMs - get().lastDeliveryAt < 22_000 ? get().deliveryStreak : 0;
      const nextStreak = prevStreak + 1;
      const totalDeliveredAfter = Math.max(get().meta?.peopleWarmed ?? 0, get().localDeliveries) + 1;
      sfx.deliver(nextStreak);
      if (source === 'van') {
        set((s) => ({
          vanCargo: s.vanCargo.filter((_, i) => i !== chosenIdx),
          autoDrive: false,
          reroutePrompt: null,
          localDeliveries: s.localDeliveries + 1,
          deliveryStreak: nextStreak,
          lastDeliveryAt: nowMs,
        }));
      } else {
        set((s) => ({
          footCargo: s.footCargo.filter((_, i) => i !== chosenIdx),
          reroutePrompt: null,
          localDeliveries: s.localDeliveries + 1,
          deliveryStreak: nextStreak,
          lastDeliveryAt: nowMs,
        }));
      }
      get().pushToast(
        `Delivered ${chosen.category} to ${targetShelter?.name || shelterId}! +${res.pointsAwarded}${res.coldWaveBonus ? ' (2x COLD WAVE!)' : ''}`,
        'success'
      );

      // Map backend shelterId to story character keys
      const sTag =
        shelterId === 'shelter-a' ? 'S1' : shelterId === 'shelter-b' ? 'S2' : shelterId === 'shelter-c' ? 'S3' : '';
      if (sTag) {
        const firstKey = `deliver_${sTag}`;
        if (!get().seenDialogueKeys[firstKey]) {
          get().enqueueDialogue(firstKey, true);
        } else {
          get().enqueueDialogue(`deliver_repeat_${sTag}`, false);
        }
      }
      if (nextStreak === 3) get().enqueueDialogue('streak_3', true);
      if (totalDeliveredAfter === 6) get().enqueueDialogue('deliveries_6', true);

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
      autoDrive: false,
      vanCargo: vanCargo.map((b) =>
        b.id === reroutePrompt.bundleId ? { ...b, targetShelterId: newShelterId } : b
      ),
    });
    liveSim.autoDriveWaypointIdx = 0;
    get().pushToast(`Atomic reroute complete → ${newShelterId.toUpperCase()}!`, 'success');
    get().enqueueDialogue('reroute_done', true);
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
    liveSim.remoteTargets = {};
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
      modelViewerOpen: false,
      activeDialogue: null,
      dialogueQueue: [],
      radioLog: [],
      seenDialogueKeys: {},
      deliveryStreak: 0,
      lastDeliveryAt: 0,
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
      sfx.vanDoor();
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

    // ON FOOT 1.5) Physical pickup directly from the 3 color-coded H0 Loading Dock staging pads
    const dockCat = getH0DockPadCategoryAt(liveSim.walkerX, liveSim.walkerZ);
    if (dockCat) {
      if (state.footCargo.length >= MAX_FOOT_CARGO) {
        get().pushToast(`Arms full (${MAX_FOOT_CARGO}/${MAX_FOOT_CARGO}) — load into rear of van!`, 'warn');
        return;
      }
      const match =
        state.bundles.find((b) => b.status === 'ready' && b.category === dockCat) ||
        state.bundles.find((b) => b.status === 'ready');
      if (match) {
        await get().claimBundle(match.id, 'foot');
        return;
      }
      get().pushToast('No ready bundles on the dock — press [1] to pack more!', 'warn');
      return;
    }

    // ON FOOT 2) Van rear cargo bay: Load foot cargo, Claim H0 supply into van, or Take bundle out
    const distVanHub = Math.hypot(liveSim.vanX - NODES.H0.x, liveSim.vanZ - NODES.H0.z);
    const distWalkHub = Math.hypot(liveSim.walkerX - NODES.H0.x, liveSim.walkerZ - NODES.H0.z);
    const nearH0 = distVanHub < 32 || distWalkHub < 26;

    if (isNearVanRear(liveSim.walkerX, liveSim.walkerZ)) {
      if (state.footCargo.length > 0 && state.vanCargo.length < MAX_VAN_CARGO) {
        const moved = state.footCargo[state.footCargo.length - 1];
        sfx.chime(587.33);
        set((s) => ({
          footCargo: s.footCargo.slice(0, -1),
          vanCargo: [...s.vanCargo, moved],
        }));
        get().pushToast('Loaded bundle into van cargo bay!', 'success');
        return;
      }
      if (nearH0) {
        if (state.vanCargo.length >= MAX_VAN_CARGO) {
          get().pushToast(`Van full (${MAX_VAN_CARGO}/${MAX_VAN_CARGO}) — drive to a shelter!`, 'warn');
          return;
        }
        const ready = state.bundles.find((b) => b.status === 'ready');
        if (ready) {
          await get().claimBundle(ready.id, 'van');
          return;
        }
        get().pushToast('No ready bundles at H0 — press [1] to pack more!', 'warn');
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

    // ON FOOT 4) Enter Van — strictly from front cab doors (both sides) or front bumper
    if (isNearVanCabEntry(liveSim.walkerX, liveSim.walkerZ)) {
      liveSim.volCamYawOffset = liveSim.volCamYawOffset - liveSim.vanAngle;
      liveSim.walkerVx = 0;
      liveSim.walkerVz = 0;
      // Auto-transfer foot cargo into van if space available for smooth UX
      sfx.vanDoor();
      if (state.footCargo.length > 0 && state.vanCargo.length + state.footCargo.length <= MAX_VAN_CARGO) {
        set((s) => ({
          mode: 'driving',
          vanCargo: [...s.vanCargo, ...s.footCargo],
          footCargo: [],
        }));
        get().pushToast('Entered van (bundles loaded into cargo bay)!', 'info');
      } else {
        set({ mode: 'driving' });
        get().pushToast('Back in the van!', 'info');
      }
      return;
    }

    // ON FOOT 5) Helpful hint if near H0 away from the back of the van
    if (distWalkHub < 16 && state.bundles.some((b) => b.status === 'ready')) {
      get().pushToast('Stand just behind the van cargo doors to claim supply!', 'warn');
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

  unstuckToNearestRoad: () => {
    const state = get();
    if (!state.roomId || state.meta?.status !== 'active') return;
    const now = Date.now();
    if (now - lastUnstuckAt < 3000) {
      get().pushToast('Unstuck cooling down (3s)…', 'info');
      return;
    }
    lastUnstuckAt = now;

    const px = state.mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
    const pz = state.mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
    const skip = new Set(['H0', 'S1', 'S2', 'S3', 'C1']);

    let bestKey = 'H0_GATE';
    let bestDist = Infinity;
    for (const key of Object.keys(NODES)) {
      if (skip.has(key)) continue;
      const n = NODES[key as keyof typeof NODES];
      const d = Math.hypot(px - n.x, pz - n.z);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
      }
    }
    const target = NODES[bestKey as keyof typeof NODES];
    if (state.mode === 'driving') {
      liveSim.vanX = target.x;
      liveSim.vanZ = target.z;
      liveSim.vanSpeed = 0;
      liveSim.wobble = 0;
    } else {
      liveSim.walkerX = target.x;
      liveSim.walkerZ = target.z;
      liveSim.walkerVx = 0;
      liveSim.walkerVz = 0;
      liveSim.walkerJumpY = 0;
      liveSim.walkerJumpVy = 0;
    }
    set({ autoDrive: false });
    sfx.chime(440);
    get().pushToast('Recovered to nearest clear road!', 'success');
  },
}));
