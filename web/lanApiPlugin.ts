import os from 'node:os';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { handleSocialRoute } from './lanSocialRoutes';

type BundleCategory = 'blankets' | 'jackets' | 'coats';
type RoleId = 1 | 2 | 3;

interface CategoryCounts {
  blankets: number;
  jackets: number;
  coats: number;
}

interface Shelter {
  id: string;
  name: string;
  x: number;
  z: number;
  needed: CategoryCounts;
  filled: CategoryCounts;
  reserved: CategoryCounts;
  warmth: number;
  status: 'normal' | 'critical' | 'full';
}

interface Bundle {
  id: string;
  category: BundleCategory;
  status: 'ready' | 'claimed' | 'delivered';
  claimedBy: string | null;
  targetShelterId: string;
  createdAt: number;
}

interface PlayerState {
  id: string;
  name: string;
  role: RoleId;
  mode: 'driving' | 'onFoot';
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
  score: number;
  deliveries: number;
  color: string;
  posTs?: number;
  updatedAt: number;
}

interface RoomFeedEvent {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'warn';
  at: number;
}

interface RoomSnapshot {
  meta: {
    roomId: string;
    status: 'lobby' | 'active' | 'ended';
    hostPlayerId: string | null;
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
    recentEvents: RoomFeedEvent[];
  };
  shelters: Shelter[];
  bundles: Bundle[];
  players: PlayerState[];
}

interface LeaderboardEntry {
  roomId: string;
  teamName: string;
  score: number;
  peopleWarmed: number;
  conflictsAvoided: number;
  accuracy: number;
  createdAt: number;
}

const PLAYER_COLORS = ['#f59e0b', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];
const SHIFT_DURATION_MS = 300_000;

const rooms = new Map<string, RoomSnapshot>();
const leaderboard: LeaderboardEntry[] = [];

function randomRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function getLanIp(): string | null {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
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

function pushFeed(room: RoomSnapshot, text: string, kind: 'info' | 'success' | 'warn' = 'info') {
  const ev: RoomFeedEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    kind,
    at: Date.now(),
  };
  room.meta.recentEvents = [...room.meta.recentEvents.slice(-11), ev];
  room.meta.lastEventText = text;
}

function createRoomSnapshot(requestedId?: string, hostPlayerId?: string, hostName?: string, startImmediately = false): RoomSnapshot {
  let roomId = (requestedId || randomRoomId()).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (!roomId) roomId = randomRoomId();
  const now = Date.now();
  const snap: RoomSnapshot = {
    meta: {
      roomId,
      status: startImmediately ? 'active' : 'lobby',
      hostPlayerId: hostPlayerId || null,
      startedAt: startImmediately ? now : 0,
      endsAt: startImmediately ? now + SHIFT_DURATION_MS : 0,
      coldWaveActive: false,
      coldWaveEndsAt: 0,
      walkInTriggered: false,
      score: 0,
      peopleWarmed: 0,
      conflictsAvoided: 0,
      totalAttempts: 0,
      priorityShelterId: 'shelter-a',
      lastEventText: 'Waiting in lobby — share the room code or invite link!',
      recentEvents: [],
    },
    shelters: createInitialShelters(),
    bundles: [
      { id: `b-${now}-1`, category: 'blankets', status: 'ready', claimedBy: null, targetShelterId: 'shelter-a', createdAt: now },
      { id: `b-${now}-2`, category: 'jackets', status: 'ready', claimedBy: null, targetShelterId: 'shelter-b', createdAt: now + 1 },
      { id: `b-${now}-3`, category: 'coats', status: 'ready', claimedBy: null, targetShelterId: 'shelter-c', createdAt: now + 2 },
      { id: `b-${now}-4`, category: 'blankets', status: 'ready', claimedBy: null, targetShelterId: 'shelter-a', createdAt: now + 3 },
      { id: `b-${now}-5`, category: 'jackets', status: 'ready', claimedBy: null, targetShelterId: 'shelter-b', createdAt: now + 4 },
      { id: `b-${now}-6`, category: 'coats', status: 'ready', claimedBy: null, targetShelterId: 'shelter-c', createdAt: now + 5 },
    ],
    players: [],
  };
  if (hostPlayerId) {
    snap.players.push({
      id: hostPlayerId,
      name: hostName?.trim() || 'Host',
      role: 2,
      mode: 'driving',
      x: -205,
      z: 302,
      rotY: Math.PI,
      carryingBundleId: null,
      score: 0,
      deliveries: 0,
      color: PLAYER_COLORS[0],
      updatedAt: now,
    });
    pushFeed(snap, `${hostName?.trim() || 'Host'} created room ${roomId}`, 'info');
  }
  rooms.set(roomId, snap);
  return snap;
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function pruneInactive(room: RoomSnapshot) {
  const now = Date.now();
  // Keep players visible for 18s without heartbeat
  room.players = room.players.filter((p) => now - p.updatedAt < 18_000);
  if (room.meta.status === 'active') {
    room.meta.coldWaveActive = room.meta.coldWaveActive && now < room.meta.coldWaveEndsAt;
    if (room.meta.endsAt > 0 && now >= room.meta.endsAt) {
      room.meta.status = 'ended';
    }
  }
}

export function lanApiPlugin(): Plugin {
  return {
    name: 'frostline-lan-api',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const ip = getLanIp();
        if (ip) {
          console.log(`\n  ❄ Frostline LAN Multiplayer Server ready!`);
          console.log(`  → Share with friends on the same Wi-Fi/Hotspot: http://${ip}:5173\n`);
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith('/api')) return next();

        const method = (req.method || 'GET').toUpperCase();
        if (method === 'OPTIONS') return sendJson(res, 204, {});

        const path = url.slice(4) || '/';

        try {
          if (await handleSocialRoute(method, path, req, res, sendJson, readBody)) {
            return;
          }

          // POST /rooms
          if (method === 'POST' && path === '/rooms') {
            const body = await readBody(req);
            const snap = createRoomSnapshot(
              typeof body.roomId === 'string' ? body.roomId : undefined,
              typeof body.hostPlayerId === 'string' ? body.hostPlayerId : undefined,
              typeof body.hostName === 'string' ? body.hostName : undefined,
              Boolean(body.startImmediately)
            );
            return sendJson(res, 201, snap);
          }

          // GET /leaderboard
          if (method === 'GET' && path === '/leaderboard') {
            return sendJson(res, 200, { entries: leaderboard });
          }

          // POST /leaderboard
          if (method === 'POST' && path === '/leaderboard') {
            const body = await readBody(req);
            leaderboard.push({
              roomId: String(body.roomId || ''),
              teamName: String(body.teamName || 'Team'),
              score: Number(body.score || 0),
              peopleWarmed: Number(body.peopleWarmed || 0),
              conflictsAvoided: Number(body.conflictsAvoided || 0),
              accuracy: Number(body.accuracy || 100),
              createdAt: Date.now(),
            });
            leaderboard.sort((a, b) => b.score - a.score);
            if (leaderboard.length > 20) leaderboard.length = 20;
            return sendJson(res, 201, { ok: true });
          }

          // GET /rooms/:roomId
          const roomMatch = path.match(/^\/rooms\/([^/]+)$/);
          if (method === 'GET' && roomMatch) {
            const roomId = decodeURIComponent(roomMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) {
              return sendJson(res, 404, { error: 'ROOM_NOT_FOUND', roomId });
            }
            pruneInactive(room);
            return sendJson(res, 200, room);
          }

          // POST /rooms/:roomId/start
          const startMatch = path.match(/^\/rooms\/([^/]+)\/start$/);
          if (method === 'POST' && startMatch) {
            const roomId = decodeURIComponent(startMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const now = Date.now();
            room.meta.status = 'active';
            room.meta.startedAt = now;
            room.meta.endsAt = now + SHIFT_DURATION_MS;
            pushFeed(room, 'Shift started! Race to deliver warm clothes!', 'success');
            return sendJson(res, 200, room);
          }

          // POST /rooms/:roomId/bundles
          const packMatch = path.match(/^\/rooms\/([^/]+)\/bundles$/);
          if (method === 'POST' && packMatch) {
            const roomId = decodeURIComponent(packMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const now = Date.now();
            const bundle: Bundle = {
              id: `b-${now}-${Math.random().toString(36).slice(2, 6)}`,
              category: (body.category as BundleCategory) || 'blankets',
              status: 'ready',
              claimedBy: null,
              targetShelterId: typeof body.targetShelterId === 'string' ? body.targetShelterId : 'shelter-a',
              createdAt: now,
            };
            room.bundles.push(bundle);
            return sendJson(res, 201, { bundle });
          }

          // POST /rooms/:roomId/pos (fast ~8Hz transform sync, returns lightweight players array)
          const posMatch = path.match(/^\/rooms\/([^/]+)\/pos$/);
          if (method === 'POST' && posMatch) {
            const roomId = decodeURIComponent(posMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const id = String(body.playerId || '');
            const now = Date.now();
            const existing = room.players.find((p) => p.id === id);
            if (existing) {
              existing.x = Number(body.x ?? existing.x);
              existing.z = Number(body.z ?? existing.z);
              existing.vx = Number(body.vx ?? 0);
              existing.vz = Number(body.vz ?? 0);
              existing.jumpY = Number(body.jumpY ?? 0);
              existing.jumpVy = Number(body.jumpVy ?? 0);
              existing.rotY = Number(body.rotY ?? existing.rotY);
              if (body.vanX !== undefined) existing.vanX = Number(body.vanX);
              if (body.vanZ !== undefined) existing.vanZ = Number(body.vanZ);
              if (body.vanRotY !== undefined) existing.vanRotY = Number(body.vanRotY);
              existing.mode = body.mode === 'onFoot' ? 'onFoot' : 'driving';
              existing.role = (Number(body.role) as RoleId) || existing.role;
              existing.posTs = now;
              existing.updatedAt = now;
            }
            return sendJson(res, 200, {
              players: room.players.filter((p) => now - p.updatedAt < 18_000),
            });
          }

          // POST /rooms/:roomId/bundles/:bundleId/claim
          const claimMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/claim$/);
          if (method === 'POST' && claimMatch) {
            const roomId = decodeURIComponent(claimMatch[1]).toUpperCase();
            const bundleId = decodeURIComponent(claimMatch[2]);
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const playerId = String(body.playerId || 'volunteer');
            const playerObj = room.players.find((p) => p.id === playerId);
            const playerName = String(body.playerName || playerObj?.name || 'another volunteer');

            // Server-side H0 proximity lock (prevents claiming from inside shelters)
            if (!body.isStarterLoad && playerObj) {
              const distHub = Math.hypot(playerObj.x - -200, playerObj.z - 290);
              if (distHub > 105) {
                return sendJson(res, 403, { error: 'TOO_FAR_FROM_HUB', distance: Math.round(distHub) });
              }
            }

            const b = room.bundles.find((item) => item.id === bundleId);
            if (!b || b.status !== 'ready') {
              room.meta.conflictsAvoided += 1;
              const ownerName =
                room.players.find((p) => p.id === b?.claimedBy)?.name || b?.claimedBy || 'another volunteer';
              const nearest = room.bundles.find((item) => item.status === 'ready')?.id ?? null;
              return sendJson(res, 409, {
                claimedBy: ownerName,
                nearestReadyBundleId: nearest,
              });
            }

            b.status = 'claimed';
            b.claimedBy = playerId;
            const shelter = room.shelters.find((s) => s.id === b.targetShelterId);
            if (shelter) shelter.reserved[b.category] += 1;
            pushFeed(room, `${playerName} claimed ${b.category}`, 'info');
            return sendJson(res, 200, { bundle: b });
          }

          // POST /rooms/:roomId/bundles/:bundleId/deliver
          const deliverMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/deliver$/);
          if (method === 'POST' && deliverMatch) {
            const roomId = decodeURIComponent(deliverMatch[1]).toUpperCase();
            const bundleId = decodeURIComponent(deliverMatch[2]);
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const playerId = String(body.playerId || '');
            const shelterId = String(body.shelterId || '');

            const b = room.bundles.find((item) => item.id === bundleId);
            if (!b || b.status !== 'claimed') {
              return sendJson(res, 409, { error: 'BUNDLE_NOT_CLAIMED' });
            }

            const coldWaveBonus = room.meta.coldWaveActive && Date.now() < room.meta.coldWaveEndsAt;
            const pointsAwarded = coldWaveBonus ? 200 : 100;
            b.status = 'delivered';

            const shelter = room.shelters.find((s) => s.id === shelterId);
            if (shelter) {
              shelter.filled[b.category] += 1;
              shelter.warmth = Math.min(100, shelter.warmth + 12);
            }
            room.meta.score += pointsAwarded;
            room.meta.peopleWarmed += 1;
            room.meta.totalAttempts += 1;

            const player = room.players.find((p) => p.id === playerId);
            if (player) {
              player.score += pointsAwarded;
              player.deliveries += 1;
            }
            const who = player?.name || String(body.playerName || 'Volunteer');
            const sShort = shelter ? shelter.name.split(' ')[0] : shelterId;
            pushFeed(
              room,
              `${who} delivered ${b.category} → ${sShort} (+${pointsAwarded}${coldWaveBonus ? ' ×2!' : ''})`,
              'success'
            );

            return sendJson(res, 200, { pointsAwarded, coldWaveBonus });
          }

          // POST /rooms/:roomId/bundles/:bundleId/reroute
          const rerouteMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/reroute$/);
          if (method === 'POST' && rerouteMatch) {
            const roomId = decodeURIComponent(rerouteMatch[1]).toUpperCase();
            const bundleId = decodeURIComponent(rerouteMatch[2]);
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const playerId = String(body.playerId || '');
            const oldShelterId = String(body.oldShelterId || '');
            const newShelterId = String(body.newShelterId || '');

            const b = room.bundles.find((item) => item.id === bundleId);
            if (!b || b.claimedBy !== playerId) {
              return sendJson(res, 409, { error: 'REROUTE_REJECTED' });
            }
            const oldS = room.shelters.find((s) => s.id === oldShelterId);
            const newS = room.shelters.find((s) => s.id === newShelterId);
            if (oldS) oldS.reserved[b.category] = Math.max(0, oldS.reserved[b.category] - 1);
            if (newS) newS.reserved[b.category] += 1;
            b.targetShelterId = newShelterId;
            room.meta.conflictsAvoided += 1;
            pushFeed(room, `Rerouted ${b.category} → ${newS?.name.split(' ')[0] || newShelterId}`, 'info');
            return sendJson(res, 200, { ok: true });
          }

          // POST /rooms/:roomId/event
          const eventMatch = path.match(/^\/rooms\/([^/]+)\/event$/);
          if (method === 'POST' && eventMatch) {
            const roomId = decodeURIComponent(eventMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            if (body.type === 'COLD_WAVE') {
              room.meta.coldWaveActive = true;
              room.meta.coldWaveEndsAt = Date.now() + 35_000;
              room.meta.priorityShelterId = 'shelter-a';
              const sA = room.shelters.find((s) => s.id === 'shelter-a');
              if (sA) sA.status = 'critical';
              pushFeed(room, 'COLD WAVE SURGE! 2× points for 35s!', 'warn');
            } else {
              const targetId = typeof body.shelterId === 'string' ? body.shelterId : 'shelter-b';
              const target = room.shelters.find((s) => s.id === targetId);
              if (target) {
                target.status = 'full';
                target.warmth = 100;
              }
              room.meta.walkInTriggered = true;
              pushFeed(room, `${target?.name.split(' ')[0] || targetId} is FULL — reroute!`, 'warn');
            }
            return sendJson(res, 200, { ok: true });
          }

          // POST /rooms/:roomId/priority
          const prioMatch = path.match(/^\/rooms\/([^/]+)\/priority$/);
          if (method === 'POST' && prioMatch) {
            const roomId = decodeURIComponent(prioMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const shelterId = String(body.shelterId || 'shelter-a');
            room.meta.priorityShelterId = shelterId;
            const target = room.shelters.find((s) => s.id === shelterId);
            pushFeed(room, `Priority pinned: ${target?.name.split(' ')[0] || shelterId}`, 'info');
            return sendJson(res, 200, { ok: true });
          }

          // POST /rooms/:roomId/player
          const playerMatch = path.match(/^\/rooms\/([^/]+)\/player$/);
          if (method === 'POST' && playerMatch) {
            const roomId = decodeURIComponent(playerMatch[1]).toUpperCase();
            const room = rooms.get(roomId);
            if (!room) return sendJson(res, 404, { error: 'ROOM_NOT_FOUND' });
            const body = await readBody(req);
            const id = String(body.playerId || '');
            if (!id) return sendJson(res, 400, { error: 'MISSING_PLAYER_ID' });

            const now = Date.now();
            const existing = room.players.find((p) => p.id === id);
            if (existing) {
              existing.name = String(body.name || existing.name).slice(0, 20);
              existing.role = (Number(body.role) as RoleId) || existing.role;
              existing.mode = body.mode === 'onFoot' ? 'onFoot' : 'driving';
              existing.x = Number(body.x ?? existing.x);
              existing.z = Number(body.z ?? existing.z);
              existing.rotY = Number(body.rotY ?? existing.rotY);
              if (body.vanX !== undefined) existing.vanX = Number(body.vanX);
              if (body.vanZ !== undefined) existing.vanZ = Number(body.vanZ);
              if (body.vanRotY !== undefined) existing.vanRotY = Number(body.vanRotY);
              existing.carryingBundleId = body.carryingBundleId ? String(body.carryingBundleId) : null;
              existing.updatedAt = now;
            } else {
              const color = PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];
              const name = String(body.name || `Player ${room.players.length + 1}`).slice(0, 20);
              room.players.push({
                id,
                name,
                role: (Number(body.role) as RoleId) || 2,
                mode: body.mode === 'onFoot' ? 'onFoot' : 'driving',
                x: Number(body.x ?? -205),
                z: Number(body.z ?? 302),
                rotY: Number(body.rotY ?? Math.PI),
                carryingBundleId: body.carryingBundleId ? String(body.carryingBundleId) : null,
                score: 0,
                deliveries: 0,
                color,
                updatedAt: now,
              });
              pushFeed(room, `${name} joined the room!`, 'success');
            }
            return sendJson(res, 200, { ok: true });
          }

          return sendJson(res, 404, { error: 'ROUTE_NOT_FOUND', method, path });
        } catch (err) {
          console.error('[lanApiPlugin]', err);
          return sendJson(res, 500, { error: 'INTERNAL_ERROR', message: (err as Error).message });
        }
      });
    },
  };
}
