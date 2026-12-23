import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const SOCIAL_COLORS = ['#f59e0b', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];
const SOCIAL_DB_PATH = path.resolve(process.cwd(), '.frostline-social.json');

export interface SocialUserRecord {
  id: string;
  username: string;
  usernameLower: string;
  tag: string; // e.g. sachin#4821
  color: string;
  salt: string;
  passHash: string;
  createdAt: number;
}

export interface FriendRequestRecord {
  id: string;
  fromId: string;
  toId: string;
  createdAt: number;
}

interface SocialStoreFile {
  users: SocialUserRecord[];
  sessions: Record<string, string>; // token -> userId
  friendships: Array<[string, string]>; // undirected pairs [a, b]
  requests: FriendRequestRecord[];
}

interface LivePresence {
  lastSeenAt: number;
  roomId: string | null;
}

interface RoomInvite {
  id: string;
  fromId: string;
  fromName: string;
  fromTag: string;
  color: string;
  toId: string;
  roomId: string;
  createdAt: number;
}

let db: SocialStoreFile = { users: [], sessions: {}, friendships: [], requests: [] };
const presenceMap = new Map<string, LivePresence>();
const invites: RoomInvite[] = [];

function loadDb() {
  try {
    if (fs.existsSync(SOCIAL_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SOCIAL_DB_PATH, 'utf8')) as Partial<SocialStoreFile>;
      db = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        friendships: Array.isArray(parsed.friendships) ? parsed.friendships : [],
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      };
    }
  } catch {
    db = { users: [], sessions: {}, friendships: [], requests: [] };
  }
}

function saveDb() {
  try {
    const tmp = `${SOCIAL_DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, SOCIAL_DB_PATH);
  } catch (err) {
    console.error('[social] failed to persist db:', err);
  }
}

loadDb();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function publicUser(u: SocialUserRecord) {
  return { id: u.id, username: u.username, tag: u.tag, color: u.color };
}

function getBearerToken(req: IncomingMessage): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function getAuthUser(req: IncomingMessage): SocialUserRecord | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const uid = db.sessions[token];
  if (!uid) return null;
  return db.users.find((u) => u.id === uid) || null;
}

function areFriends(a: string, b: string): boolean {
  return db.friendships.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function makeUniqueTag(username: string): string {
  const base = username.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'player';
  for (let i = 0; i < 30; i++) {
    const num = 1000 + Math.floor(Math.random() * 9000);
    const tag = `${base}#${num}`;
    if (!db.users.some((u) => u.tag.toLowerCase() === tag)) return tag;
  }
  return `${base}#${Date.now().toString().slice(-4)}`;
}

function buildSocialSnapshot(user: SocialUserRecord) {
  const now = Date.now();
  // Expire invites older than 90s
  for (let i = invites.length - 1; i >= 0; i--) {
    if (now - invites[i].createdAt > 90_000) invites.splice(i, 1);
  }

  const friendIds = new Set<string>();
  for (const [a, b] of db.friendships) {
    if (a === user.id) friendIds.add(b);
    else if (b === user.id) friendIds.add(a);
  }

  const friends = Array.from(friendIds)
    .map((fid) => db.users.find((u) => u.id === fid))
    .filter((u): u is SocialUserRecord => Boolean(u))
    .map((u) => {
      const p = presenceMap.get(u.id);
      const isOnline = p && now - p.lastSeenAt < 15_000;
      return {
        ...publicUser(u),
        status: !isOnline ? 'offline' : p.roomId ? 'in_room' : 'online',
        roomId: isOnline ? p.roomId : null,
      };
    })
    .sort((a, b) => {
      const rank = { in_room: 0, online: 1, offline: 2 };
      return rank[a.status as keyof typeof rank] - rank[b.status as keyof typeof rank];
    });

  const incomingRequests = db.requests
    .filter((r) => r.toId === user.id)
    .map((r) => {
      const sender = db.users.find((u) => u.id === r.fromId);
      return sender ? { ...publicUser(sender), id: r.id, fromId: sender.id } : null;
    })
    .filter(Boolean);

  const outgoingRequests = db.requests
    .filter((r) => r.fromId === user.id)
    .map((r) => {
      const target = db.users.find((u) => u.id === r.toId);
      return target ? { ...publicUser(target), id: r.id, toId: target.id } : null;
    })
    .filter(Boolean);

  const myInvites = invites
    .filter((inv) => inv.toId === user.id)
    .map((inv) => ({
      id: inv.id,
      roomId: inv.roomId,
      fromName: inv.fromName,
      fromTag: inv.fromTag,
      color: inv.color,
      createdAt: inv.createdAt,
    }));

  return { friends, incomingRequests, outgoingRequests, invites: myInvites };
}

/**
 * Handles `/auth/*`, `/social/*`, `/friends/*`, `/invites/*`.
 * Returns true if the request was handled.
 */
export async function handleSocialRoute(
  method: string,
  pathStr: string,
  req: IncomingMessage,
  res: ServerResponse,
  sendJson: (res: ServerResponse, status: number, body: unknown) => void,
  readBody: (req: IncomingMessage) => Promise<Record<string, unknown>>
): Promise<boolean> {
  // POST /auth/register
  if (method === 'POST' && pathStr === '/auth/register') {
    const body = await readBody(req);
    const rawUser = String(body.username || '').trim();
    const password = String(body.password || '');
    if (rawUser.length < 3 || rawUser.length > 16 || !/^[a-zA-Z0-9_ -]+$/.test(rawUser)) {
      sendJson(res, 400, { error: 'Username must be 3–16 characters (letters, numbers, _, -).' });
      return true;
    }
    if (password.length < 4) {
      sendJson(res, 400, { error: 'Password must be at least 4 characters.' });
      return true;
    }
    const lower = rawUser.toLowerCase();
    if (db.users.some((u) => u.usernameLower === lower)) {
      sendJson(res, 409, { error: 'Username is already taken.' });
      return true;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const user: SocialUserRecord = {
      id: `u-${crypto.randomBytes(6).toString('hex')}`,
      username: rawUser,
      usernameLower: lower,
      tag: makeUniqueTag(rawUser),
      color: SOCIAL_COLORS[db.users.length % SOCIAL_COLORS.length],
      salt,
      passHash: hashPassword(password, salt),
      createdAt: Date.now(),
    };
    const token = crypto.randomBytes(24).toString('hex');
    db.users.push(user);
    db.sessions[token] = user.id;
    saveDb();
    presenceMap.set(user.id, { lastSeenAt: Date.now(), roomId: null });
    sendJson(res, 201, { token, user: publicUser(user) });
    return true;
  }

  // POST /auth/login
  if (method === 'POST' && pathStr === '/auth/login') {
    const body = await readBody(req);
    const lower = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = db.users.find((u) => u.usernameLower === lower);
    if (!user || !verifyPassword(password, user.salt, user.passHash)) {
      sendJson(res, 401, { error: 'Invalid username or password.' });
      return true;
    }
    const token = crypto.randomBytes(24).toString('hex');
    db.sessions[token] = user.id;
    saveDb();
    presenceMap.set(user.id, { lastSeenAt: Date.now(), roomId: null });
    sendJson(res, 200, { token, user: publicUser(user) });
    return true;
  }

  // GET /auth/me
  if (method === 'GET' && pathStr === '/auth/me') {
    const user = getAuthUser(req);
    if (!user) {
      sendJson(res, 401, { error: 'UNAUTHORIZED' });
      return true;
    }
    presenceMap.set(user.id, { lastSeenAt: Date.now(), roomId: presenceMap.get(user.id)?.roomId ?? null });
    sendJson(res, 200, { user: publicUser(user) });
    return true;
  }

  // POST /auth/logout
  if (method === 'POST' && pathStr === '/auth/logout') {
    const token = getBearerToken(req);
    if (token && db.sessions[token]) {
      const uid = db.sessions[token];
      delete db.sessions[token];
      presenceMap.delete(uid);
      saveDb();
    }
    sendJson(res, 200, { ok: true });
    return true;
  }

  // All routes below require authentication
  const isSocial =
    pathStr.startsWith('/social/') ||
    pathStr.startsWith('/friends/') ||
    pathStr.startsWith('/invites/');
  if (!isSocial) return false;

  const user = getAuthUser(req);
  if (!user) {
    sendJson(res, 401, { error: 'UNAUTHORIZED' });
    return true;
  }

  // POST /social/heartbeat
  if (method === 'POST' && pathStr === '/social/heartbeat') {
    const body = await readBody(req);
    const roomId = typeof body.roomId === 'string' && body.roomId ? body.roomId.toUpperCase() : null;
    presenceMap.set(user.id, { lastSeenAt: Date.now(), roomId });
    sendJson(res, 200, buildSocialSnapshot(user));
    return true;
  }

  // POST /friends/request
  if (method === 'POST' && pathStr === '/friends/request') {
    const body = await readBody(req);
    const tagInput = String(body.tag || '').trim().toLowerCase();
    const target = db.users.find(
      (u) => u.tag.toLowerCase() === tagInput || u.usernameLower === tagInput
    );
    if (!target) {
      sendJson(res, 404, { error: 'No player found with that Friend Tag.' });
      return true;
    }
    if (target.id === user.id) {
      sendJson(res, 400, { error: 'You cannot add yourself.' });
      return true;
    }
    if (areFriends(user.id, target.id)) {
      sendJson(res, 409, { error: 'Already friends!' });
      return true;
    }
    // Mutual pending request -> auto accept!
    const reverseIdx = db.requests.findIndex((r) => r.fromId === target.id && r.toId === user.id);
    if (reverseIdx >= 0) {
      db.requests.splice(reverseIdx, 1);
      db.friendships.push([user.id, target.id]);
      saveDb();
      sendJson(res, 200, { status: 'accepted', ...buildSocialSnapshot(user) });
      return true;
    }
    if (db.requests.some((r) => r.fromId === user.id && r.toId === target.id)) {
      sendJson(res, 409, { error: 'Request already sent.' });
      return true;
    }
    db.requests.push({
      id: `fr-${crypto.randomBytes(5).toString('hex')}`,
      fromId: user.id,
      toId: target.id,
      createdAt: Date.now(),
    });
    saveDb();
    sendJson(res, 201, { status: 'sent', ...buildSocialSnapshot(user) });
    return true;
  }

  // POST /friends/respond
  if (method === 'POST' && pathStr === '/friends/respond') {
    const body = await readBody(req);
    const reqId = String(body.requestId || '');
    const action = body.action === 'accept' ? 'accept' : 'decline';
    const idx = db.requests.findIndex((r) => r.id === reqId && r.toId === user.id);
    if (idx < 0) {
      sendJson(res, 404, { error: 'Request not found.' });
      return true;
    }
    const [reqItem] = db.requests.splice(idx, 1);
    if (action === 'accept' && !areFriends(reqItem.fromId, reqItem.toId)) {
      db.friendships.push([reqItem.fromId, reqItem.toId]);
    }
    saveDb();
    sendJson(res, 200, buildSocialSnapshot(user));
    return true;
  }

  // POST /friends/remove
  if (method === 'POST' && pathStr === '/friends/remove') {
    const body = await readBody(req);
    const friendId = String(body.friendId || '');
    db.friendships = db.friendships.filter(
      ([a, b]) => !((a === user.id && b === friendId) || (a === friendId && b === user.id))
    );
    saveDb();
    sendJson(res, 200, buildSocialSnapshot(user));
    return true;
  }

  // POST /invites/send
  if (method === 'POST' && pathStr === '/invites/send') {
    const body = await readBody(req);
    const toUserId = String(body.toUserId || '');
    const roomId = String(body.roomId || '').toUpperCase();
    if (!roomId) {
      sendJson(res, 400, { error: 'Missing room code.' });
      return true;
    }
    if (!areFriends(user.id, toUserId)) {
      sendJson(res, 403, { error: 'You can only invite friends.' });
      return true;
    }
    // Replace any older invite from the same sender to the same friend
    for (let i = invites.length - 1; i >= 0; i--) {
      if (invites[i].fromId === user.id && invites[i].toId === toUserId) {
        invites.splice(i, 1);
      }
    }
    invites.push({
      id: `inv-${crypto.randomBytes(5).toString('hex')}`,
      fromId: user.id,
      fromName: user.username,
      fromTag: user.tag,
      color: user.color,
      toId: toUserId,
      roomId,
      createdAt: Date.now(),
    });
    sendJson(res, 201, { ok: true });
    return true;
  }

  // POST /invites/dismiss
  if (method === 'POST' && pathStr === '/invites/dismiss') {
    const body = await readBody(req);
    const inviteId = String(body.inviteId || '');
    const idx = invites.findIndex((inv) => inv.id === inviteId && inv.toId === user.id);
    if (idx >= 0) invites.splice(idx, 1);
    sendJson(res, 200, buildSocialSnapshot(user));
    return true;
  }

  return false;
}
