import type {
  Bundle,
  BundleCategory,
  ClaimResult,
  LeaderboardEntry,
  RoleId,
  RoomSnapshot,
  Shelter,
} from '../types/game';

const AWS_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';
const API_URL = AWS_API_URL || (import.meta.env.DEV ? '/api' : '');
const USE_LOCAL_MOCK = !API_URL || import.meta.env.VITE_USE_LOCAL_MOCK === 'true';

export const isLiveAwsMode = () => Boolean(AWS_API_URL) && !USE_LOCAL_MOCK;
export const isNetworkMultiplayer = () => !USE_LOCAL_MOCK;

const STORAGE_KEY_PREFIX = 'frostline_room_';
const LEADERBOARD_KEY = 'frostline_leaderboard';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('frostline-dispatch') : null;

function randomRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function readLocalRoom(roomId: string): RoomSnapshot | null {
  const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${roomId.toUpperCase()}`);
  return raw ? (JSON.parse(raw) as RoomSnapshot) : null;
}

function writeLocalRoom(snapshot: RoomSnapshot) {
  localStorage.setItem(`${STORAGE_KEY_PREFIX}${snapshot.meta.roomId}`, JSON.stringify(snapshot));
  channel?.postMessage({ type: 'SYNC', roomId: snapshot.meta.roomId });
}

function createInitialShelters(): Shelter[] {
  return [
    {
      id: 'shelter-a',
      name: 'S1 · Pine Ridge Shelter',
      x: 52,
      z: -352,
      needed: { blankets: 4, jackets: 2, coats: 2 },
      filled: { blankets: 0, jackets: 0, coats: 0 },
      reserved: { blankets: 0, jackets: 0, coats: 0 },
      warmth: 72,
      status: 'normal',
    },
    {
      id: 'shelter-b',
      name: 'S2 · Civic East Shelter',
      x: 382,
      z: -105,
      needed: { blankets: 3, jackets: 3, coats: 2 },
      filled: { blankets: 0, jackets: 0, coats: 0 },
      reserved: { blankets: 0, jackets: 0, coats: 0 },
      warmth: 78,
      status: 'normal',
    },
    {
      id: 'shelter-c',
      name: 'S3 · Society Courtyard',
      x: 345,
      z: 295,
      needed: { blankets: 2, jackets: 2, coats: 4 },
      filled: { blankets: 0, jackets: 0, coats: 0 },
      reserved: { blankets: 0, jackets: 0, coats: 0 },
      warmth: 84,
      status: 'normal',
    },
  ];
}

export const apiClient = {
  async createRoom(requestedId?: string, hostPlayerId?: string, hostName?: string): Promise<RoomSnapshot> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: requestedId, hostPlayerId, hostName, startImmediately: false }),
      });
      if (!res.ok) throw new Error(`createRoom failed: ${res.status}`);
      return res.json();
    }

    const roomId = (requestedId || randomRoomId()).toUpperCase();
    const now = Date.now();
    const snapshot: RoomSnapshot = {
      meta: {
        roomId,
        status: 'active',
        startedAt: now,
        endsAt: now + 300_000,
        coldWaveActive: false,
        coldWaveEndsAt: 0,
        walkInTriggered: false,
        score: 0,
        peopleWarmed: 0,
        conflictsAvoided: 0,
        totalAttempts: 0,
        priorityShelterId: 'shelter-a',
        lastEventText: 'Shift started! Pack bundles at the Hub and deliver to shelters.',
      },
      shelters: createInitialShelters(),
      bundles: [
        {
          id: `b-${now}-1`,
          category: 'blankets',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-a',
          createdAt: now,
        },
        {
          id: `b-${now}-2`,
          category: 'jackets',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-b',
          createdAt: now + 1,
        },
        {
          id: `b-${now}-3`,
          category: 'coats',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-c',
          createdAt: now + 2,
        },
        {
          id: `b-${now}-4`,
          category: 'blankets',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-a',
          createdAt: now + 3,
        },
        {
          id: `b-${now}-5`,
          category: 'jackets',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-b',
          createdAt: now + 4,
        },
        {
          id: `b-${now}-6`,
          category: 'coats',
          status: 'ready',
          claimedBy: null,
          targetShelterId: 'shelter-c',
          createdAt: now + 5,
        },
      ],
      players: [],
    };
    writeLocalRoom(snapshot);
    return snapshot;
  },

  async startRoom(roomId: string): Promise<RoomSnapshot> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId.toUpperCase()}/start`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`startRoom failed: ${res.status}`);
      return res.json();
    }
    const snap = readLocalRoom(roomId);
    if (!snap) throw new Error('ROOM_NOT_FOUND');
    const now = Date.now();
    snap.meta.status = 'active';
    snap.meta.startedAt = now;
    snap.meta.endsAt = now + 300_000;
    writeLocalRoom(snap);
    return snap;
  },

  async getRoomState(roomId: string): Promise<RoomSnapshot> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId.toUpperCase()}`);
      if (res.status === 404) throw new Error('ROOM_NOT_FOUND');
      if (!res.ok) throw new Error(`getRoomState failed: ${res.status}`);
      return res.json();
    }

    const snap = readLocalRoom(roomId);
    if (!snap) {
      throw new Error('ROOM_NOT_FOUND');
    }
    const now = Date.now();
    const coldWaveActive = snap.meta.coldWaveActive && now < snap.meta.coldWaveEndsAt;
    snap.meta.coldWaveActive = coldWaveActive;
    if (snap.meta.status === 'active' && now >= snap.meta.endsAt) snap.meta.status = 'ended';
    snap.players = snap.players.filter((p) => now - p.updatedAt < 15_000);
    return snap;
  },

  async packBundle(roomId: string, category: BundleCategory, targetShelterId: string): Promise<Bundle> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId}/bundles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, targetShelterId }),
      });
      if (!res.ok) throw new Error(`packBundle failed: ${res.status}`);
      const data = await res.json();
      return data.bundle;
    }

    const snap = readLocalRoom(roomId);
    if (!snap) throw new Error('Room not found');
    const now = Date.now();
    const bundle: Bundle = {
      id: `b-${now}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      status: 'ready',
      claimedBy: null,
      targetShelterId,
      createdAt: now,
    };
    snap.bundles.push(bundle);
    writeLocalRoom(snap);
    return bundle;
  },

  async claimBundle(
    roomId: string,
    bundleId: string,
    playerId: string,
    playerName?: string,
    opts?: { isStarterLoad?: boolean }
  ): Promise<ClaimResult> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId}/bundles/${bundleId}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, playerName, isStarterLoad: Boolean(opts?.isStarterLoad) }),
      });
      const data = await res.json();
      if (res.status === 403 && data.error === 'TOO_FAR_FROM_HUB') {
        return { ok: false, tooFar: true };
      }
      if (res.status === 409) {
        return {
          ok: false,
          conflict: {
            claimedBy: data.claimedBy,
            nearestReadyBundleId: data.nearestReadyBundleId,
          },
        };
      }
      if (!res.ok) throw new Error(`claimBundle failed: ${res.status}`);
      return { ok: true, bundle: data.bundle };
    }

    const snap = readLocalRoom(roomId);
    if (!snap) throw new Error('Room not found');
    const b = snap.bundles.find((item) => item.id === bundleId);
    if (!b || b.status !== 'ready') {
      snap.meta.conflictsAvoided += 1;
      const nearest = snap.bundles.find((item) => item.status === 'ready')?.id ?? null;
      writeLocalRoom(snap);
      return {
        ok: false,
        conflict: {
          claimedBy: b?.claimedBy || 'another volunteer',
          nearestReadyBundleId: nearest,
        },
      };
    }

    b.status = 'claimed';
    b.claimedBy = playerId;
    const shelter = snap.shelters.find((s) => s.id === b.targetShelterId);
    if (shelter) shelter.reserved[b.category] += 1;
    writeLocalRoom(snap);
    return { ok: true, bundle: b };
  },

  async deliverBundle(
    roomId: string,
    bundleId: string,
    playerId: string,
    shelterId: string,
    playerName?: string
  ): Promise<{ pointsAwarded: number; coldWaveBonus: boolean }> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId}/bundles/${bundleId}/deliver`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, shelterId, playerName }),
      });
      if (!res.ok) throw new Error(`deliverBundle failed: ${res.status}`);
      return res.json();
    }

    const snap = readLocalRoom(roomId);
    if (!snap) throw new Error('Room not found');
    const b = snap.bundles.find((item) => item.id === bundleId);
    if (!b || b.status !== 'claimed') throw new Error('Bundle not claimed');
    const coldWaveBonus = snap.meta.coldWaveActive && Date.now() < snap.meta.coldWaveEndsAt;
    const pointsAwarded = coldWaveBonus ? 200 : 100;
    b.status = 'delivered';
    const shelter = snap.shelters.find((s) => s.id === shelterId);
    if (shelter) {
      shelter.filled[b.category] += 1;
      shelter.warmth = Math.min(100, shelter.warmth + 12);
    }
    snap.meta.score += pointsAwarded;
    snap.meta.peopleWarmed += 1;
    snap.meta.totalAttempts += 1;
    writeLocalRoom(snap);
    return { pointsAwarded, coldWaveBonus };
  },

  async rerouteBundle(
    roomId: string,
    bundleId: string,
    playerId: string,
    oldShelterId: string,
    newShelterId: string
  ): Promise<void> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/rooms/${roomId}/bundles/${bundleId}/reroute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, oldShelterId, newShelterId }),
      });
      if (!res.ok) throw new Error(`rerouteBundle failed: ${res.status}`);
      return;
    }

    const snap = readLocalRoom(roomId);
    if (!snap) return;
    const b = snap.bundles.find((item) => item.id === bundleId);
    if (!b || b.claimedBy !== playerId) return;
    const oldS = snap.shelters.find((s) => s.id === oldShelterId);
    const newS = snap.shelters.find((s) => s.id === newShelterId);
    if (oldS) oldS.reserved[b.category] = Math.max(0, oldS.reserved[b.category] - 1);
    if (newS) newS.reserved[b.category] += 1;
    b.targetShelterId = newShelterId;
    snap.meta.conflictsAvoided += 1;
    snap.meta.lastEventText = `Atomic reroute complete! Delivery redirected to ${newS?.name || newShelterId}.`;
    writeLocalRoom(snap);
  },

  async triggerEvent(roomId: string, type: 'COLD_WAVE' | 'WALKIN_FULL', shelterId?: string): Promise<void> {
    if (!USE_LOCAL_MOCK) {
      await fetch(`${API_URL}/rooms/${roomId}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, shelterId }),
      });
      return;
    }

    const snap = readLocalRoom(roomId);
    if (!snap) return;
    if (type === 'COLD_WAVE') {
      snap.meta.coldWaveActive = true;
      snap.meta.coldWaveEndsAt = Date.now() + 35_000;
      snap.meta.priorityShelterId = 'shelter-a';
      const sA = snap.shelters.find((s) => s.id === 'shelter-a');
      if (sA) sA.status = 'critical';
      snap.meta.lastEventText = 'COLD WAVE SURGE! 2x Warmth Bonus active for 35s — North Pine Shelter critical!';
    } else {
      const targetId = shelterId || 'shelter-b';
      const target = snap.shelters.find((s) => s.id === targetId);
      if (target) {
        target.status = 'full';
        target.warmth = 100;
      }
      snap.meta.walkInTriggered = true;
      snap.meta.lastEventText = `Sudden Walk-In Donation! ${target?.name || targetId} is FULL — reroute active deliveries!`;
    }
    writeLocalRoom(snap);
  },

  async setPriority(roomId: string, shelterId: string): Promise<void> {
    if (!USE_LOCAL_MOCK) {
      await fetch(`${API_URL}/rooms/${roomId}/priority`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shelterId }),
      });
      return;
    }

    const snap = readLocalRoom(roomId);
    if (!snap) return;
    snap.meta.priorityShelterId = shelterId;
    const target = snap.shelters.find((s) => s.id === shelterId);
    snap.meta.lastEventText = `Dispatcher pinned ${target?.name || shelterId} as high priority!`;
    writeLocalRoom(snap);
  },

  async syncPlayerPos(
    roomId: string,
    payload: {
      playerId: string;
      role: RoleId;
      mode: 'driving' | 'onFoot';
      x: number;
      z: number;
      vx: number;
      vz: number;
      jumpY: number;
      jumpVy: number;
      rotY: number;
      vanX: number;
      vanZ: number;
      vanRotY: number;
    }
  ): Promise<RoomSnapshot['players'] | null> {
    if (USE_LOCAL_MOCK || isLiveAwsMode()) return null;
    const res = await fetch(`${API_URL}/rooms/${roomId}/pos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data.players as RoomSnapshot['players']) || null;
  },

  async heartbeatPlayer(
    roomId: string,
    player: {
      playerId: string;
      name: string;
      role: RoleId;
      mode?: 'driving' | 'onFoot';
      x: number;
      z: number;
      rotY: number;
      vanX?: number;
      vanZ?: number;
      vanRotY?: number;
      carryingBundleId: string | null;
    }
  ): Promise<void> {
    if (!USE_LOCAL_MOCK) {
      await fetch(`${API_URL}/rooms/${roomId}/player`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(player),
      });
      return;
    }

    const snap = readLocalRoom(roomId);
    if (!snap) return;
    const now = Date.now();
    const idx = snap.players.findIndex((p) => p.id === player.playerId);
    const next = {
      id: player.playerId,
      name: player.name,
      role: player.role,
      mode: player.mode || 'driving',
      x: player.x,
      z: player.z,
      rotY: player.rotY,
      carryingBundleId: player.carryingBundleId,
      score: idx >= 0 ? snap.players[idx].score ?? 0 : 0,
      deliveries: idx >= 0 ? snap.players[idx].deliveries ?? 0 : 0,
      color: idx >= 0 ? snap.players[idx].color : '#38bdf8',
      updatedAt: now,
    };
    if (idx >= 0) snap.players[idx] = next;
    else snap.players.push(next);
    writeLocalRoom(snap);
  },

  async getLeaderboard(): Promise<LeaderboardEntry[]> {
    if (!USE_LOCAL_MOCK) {
      const res = await fetch(`${API_URL}/leaderboard`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.entries || [];
    }
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    return raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
  },

  async postLeaderboard(entry: Omit<LeaderboardEntry, 'createdAt'>): Promise<void> {
    if (!USE_LOCAL_MOCK) {
      await fetch(`${API_URL}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
      return;
    }
    const list = await this.getLeaderboard();
    list.push({ ...entry, createdAt: Date.now() });
    list.sort((a, b) => b.score - a.score);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list.slice(0, 10)));
  },
};
