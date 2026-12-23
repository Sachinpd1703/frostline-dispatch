import crypto from 'node:crypto';
import { GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ddb, json, parseBody, sessionPk, socialPk, TABLE_NAME, ttl30d, ttl90s, userPk } from '../db/dynamo.js';

const SOCIAL_COLORS = ['#f59e0b', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];

interface UserIndexItem {
  id: string;
  username: string;
  usernameLower: string;
  tag: string;
  color: string;
  lastSeenAt?: number;
  roomId?: string | null;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function publicUser(u: { id: string; username: string; tag: string; color: string }) {
  return { id: u.id, username: u.username, tag: u.tag, color: u.color };
}

function getBearerToken(event: APIGatewayProxyEventV2): string | null {
  const auth = event.headers?.authorization || event.headers?.Authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

async function getAuthUser(event: APIGatewayProxyEventV2): Promise<UserIndexItem | null> {
  const token = getBearerToken(event);
  if (!token) return null;
  const ses = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: sessionPk(token), SK: 'SESSION' } }));
  if (!ses.Item || ses.Item.revoked) return null;
  const uRes = await ddb.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'USERS_INDEX', SK: `USER#${ses.Item.userId}` } })
  );
  return (uRes.Item as UserIndexItem) || null;
}

async function buildSocialSnapshot(user: UserIndexItem) {
  const now = Date.now();
  const [socialRes, usersRes] = await Promise.all([
    ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': socialPk(user.id) },
      })
    ),
    ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': 'USERS_INDEX' },
      })
    ),
  ]);

  const userById = new Map<string, UserIndexItem>();
  for (const item of (usersRes.Items || []) as UserIndexItem[]) {
    userById.set(item.id, item);
  }

  const items = socialRes.Items || [];
  const friends = items
    .filter((it) => String(it.SK).startsWith('FRIEND#') && it.status === 'active')
    .map((it) => {
      const u = userById.get(String(it.friendId));
      if (!u) return null;
      const isOnline = (u.lastSeenAt || 0) > 0 && now - (u.lastSeenAt || 0) < 15_000;
      return {
        ...publicUser(u),
        status: !isOnline ? 'offline' : u.roomId ? 'in_room' : 'online',
        roomId: isOnline ? u.roomId || null : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const rank = { in_room: 0, online: 1, offline: 2 };
      return rank[a!.status as keyof typeof rank] - rank[b!.status as keyof typeof rank];
    });

  const incomingRequests = items
    .filter((it) => String(it.SK).startsWith('REQ#') && it.status === 'pending')
    .map((it) => ({
      id: String(it.reqId),
      fromId: String(it.fromId),
      username: String(it.fromUsername),
      tag: String(it.fromTag),
      color: String(it.fromColor),
    }));

  const invites = items
    .filter((it) => String(it.SK).startsWith('INVITE#') && it.status === 'active' && now - (it.createdAt || 0) < 90_000)
    .map((it) => ({
      id: String(it.inviteId),
      roomId: String(it.roomId),
      fromName: String(it.fromName),
      fromTag: String(it.fromTag),
      color: String(it.color),
      createdAt: Number(it.createdAt),
    }));

  return { friends, incomingRequests, outgoingRequests: [], invites };
}

export async function handleSocialApi(method: string, path: string, event: APIGatewayProxyEventV2) {
  // POST /auth/register
  if (method === 'POST' && path === '/auth/register') {
    const body = parseBody<{ username?: string; password?: string }>(event.body);
    const rawUser = String(body.username || '').trim();
    const password = String(body.password || '');
    if (rawUser.length < 3 || rawUser.length > 16 || !/^[a-zA-Z0-9_ -]+$/.test(rawUser)) {
      return json(400, { error: 'Username must be 3–16 characters (letters, numbers, _, -).' });
    }
    if (password.length < 4) {
      return json(400, { error: 'Password must be at least 4 characters.' });
    }
    const lower = rawUser.toLowerCase();
    const existing = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: userPk(lower), SK: 'PROFILE' } }));
    if (existing.Item) return json(409, { error: 'Username is already taken.' });

    const id = `u-${crypto.randomBytes(6).toString('hex')}`;
    const num = 1000 + Math.floor(Math.random() * 9000);
    const tag = `${rawUser.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'player'}#${num}`;
    const color = SOCIAL_COLORS[Math.floor(Math.random() * SOCIAL_COLORS.length)];
    const salt = crypto.randomBytes(16).toString('hex');
    const passHash = hashPassword(password, salt);
    const token = crypto.randomBytes(24).toString('hex');
    const now = Date.now();

    await Promise.all([
      ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: { PK: userPk(lower), SK: 'PROFILE', id, username: rawUser, usernameLower: lower, tag, color, salt, passHash, createdAt: now },
        })
      ),
      ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: { PK: 'USERS_INDEX', SK: `USER#${id}`, id, username: rawUser, usernameLower: lower, tag, color, lastSeenAt: now, roomId: null },
        })
      ),
      ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: { PK: sessionPk(token), SK: 'SESSION', userId: id, usernameLower: lower, ttl: ttl30d() },
        })
      ),
    ]);

    return json(201, { token, user: { id, username: rawUser, tag, color } });
  }

  // POST /auth/login
  if (method === 'POST' && path === '/auth/login') {
    const body = parseBody<{ username?: string; password?: string }>(event.body);
    const lower = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const res = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: userPk(lower), SK: 'PROFILE' } }));
    const u = res.Item;
    if (!u || !verifyPassword(password, String(u.salt), String(u.passHash))) {
      return json(401, { error: 'Invalid username or password.' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: { PK: sessionPk(token), SK: 'SESSION', userId: u.id, usernameLower: lower, ttl: ttl30d() },
      })
    );
    return json(200, { token, user: { id: u.id, username: u.username, tag: u.tag, color: u.color } });
  }

  // GET /auth/me
  if (method === 'GET' && path === '/auth/me') {
    const user = await getAuthUser(event);
    if (!user) return json(401, { error: 'UNAUTHORIZED' });
    return json(200, { user: publicUser(user) });
  }

  // POST /auth/logout
  if (method === 'POST' && path === '/auth/logout') {
    const token = getBearerToken(event);
    if (token) {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: sessionPk(token), SK: 'SESSION' },
          UpdateExpression: 'SET revoked = :true',
          ExpressionAttributeValues: { ':true': true },
        })
      );
    }
    return json(200, { ok: true });
  }

  const user = await getAuthUser(event);
  if (!user) return json(401, { error: 'UNAUTHORIZED' });

  // POST /social/heartbeat
  if (method === 'POST' && path === '/social/heartbeat') {
    const body = parseBody<{ roomId?: string | null }>(event.body);
    const roomId = typeof body.roomId === 'string' && body.roomId ? body.roomId.toUpperCase() : null;
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: 'USERS_INDEX', SK: `USER#${user.id}` },
        UpdateExpression: 'SET lastSeenAt = :now, roomId = :rid',
        ExpressionAttributeValues: { ':now': Date.now(), ':rid': roomId },
      })
    );
    return json(200, await buildSocialSnapshot(user));
  }

  // POST /friends/request
  if (method === 'POST' && path === '/friends/request') {
    const body = parseBody<{ tag?: string }>(event.body);
    const tagInput = String(body.tag || '').trim().toLowerCase();
    const usersRes = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': 'USERS_INDEX' },
      })
    );
    const target = ((usersRes.Items || []) as UserIndexItem[]).find(
      (u) => u.tag.toLowerCase() === tagInput || u.usernameLower === tagInput
    );
    if (!target) return json(404, { error: 'No player found with that Friend Tag.' });
    if (target.id === user.id) return json(400, { error: 'You cannot add yourself.' });

    const reqId = `fr-${crypto.randomBytes(5).toString('hex')}`;
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: socialPk(target.id),
          SK: `REQ#${reqId}`,
          reqId,
          fromId: user.id,
          fromUsername: user.username,
          fromTag: user.tag,
          fromColor: user.color,
          status: 'pending',
          createdAt: Date.now(),
        },
      })
    );
    return json(201, { status: 'sent', ...(await buildSocialSnapshot(user)) });
  }

  // POST /friends/respond
  if (method === 'POST' && path === '/friends/respond') {
    const body = parseBody<{ requestId?: string; action?: string }>(event.body);
    const reqId = String(body.requestId || '');
    const action = body.action === 'accept' ? 'accept' : 'decline';
    const rRes = await ddb.send(
      new GetCommand({ TableName: TABLE_NAME, Key: { PK: socialPk(user.id), SK: `REQ#${reqId}` } })
    );
    const r = rRes.Item;
    if (!r || r.status !== 'pending') return json(404, { error: 'Request not found.' });

    const ops: Promise<unknown>[] = [
      ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: socialPk(user.id), SK: `REQ#${reqId}` },
          UpdateExpression: 'SET #s = :closed',
          ExpressionAttributeNames: { '#s': 'status' },
          ExpressionAttributeValues: { ':closed': 'closed' },
        })
      ),
    ];
    if (action === 'accept') {
      const now = Date.now();
      ops.push(
        ddb.send(
          new PutCommand({
            TableName: TABLE_NAME,
            Item: { PK: socialPk(user.id), SK: `FRIEND#${r.fromId}`, friendId: r.fromId, status: 'active', createdAt: now },
          })
        ),
        ddb.send(
          new PutCommand({
            TableName: TABLE_NAME,
            Item: { PK: socialPk(String(r.fromId)), SK: `FRIEND#${user.id}`, friendId: user.id, status: 'active', createdAt: now },
          })
        )
      );
    }
    await Promise.all(ops);
    return json(200, await buildSocialSnapshot(user));
  }

  // POST /friends/remove
  if (method === 'POST' && path === '/friends/remove') {
    const body = parseBody<{ friendId?: string }>(event.body);
    const friendId = String(body.friendId || '');
    await Promise.all([
      ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: socialPk(user.id), SK: `FRIEND#${friendId}` },
          UpdateExpression: 'SET #s = :rm',
          ExpressionAttributeNames: { '#s': 'status' },
          ExpressionAttributeValues: { ':rm': 'removed' },
        })
      ),
      ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: socialPk(friendId), SK: `FRIEND#${user.id}` },
          UpdateExpression: 'SET #s = :rm',
          ExpressionAttributeNames: { '#s': 'status' },
          ExpressionAttributeValues: { ':rm': 'removed' },
        })
      ),
    ]);
    return json(200, await buildSocialSnapshot(user));
  }

  // POST /invites/send
  if (method === 'POST' && path === '/invites/send') {
    const body = parseBody<{ toUserId?: string; roomId?: string }>(event.body);
    const toUserId = String(body.toUserId || '');
    const roomId = String(body.roomId || '').toUpperCase();
    if (!roomId) return json(400, { error: 'Missing room code.' });
    const inviteId = `inv-${crypto.randomBytes(5).toString('hex')}`;
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: socialPk(toUserId),
          SK: `INVITE#${inviteId}`,
          inviteId,
          fromId: user.id,
          fromName: user.username,
          fromTag: user.tag,
          color: user.color,
          roomId,
          status: 'active',
          createdAt: Date.now(),
          ttl: ttl90s(),
        },
      })
    );
    return json(201, { ok: true });
  }

  // POST /invites/dismiss
  if (method === 'POST' && path === '/invites/dismiss') {
    const body = parseBody<{ inviteId?: string }>(event.body);
    const inviteId = String(body.inviteId || '');
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: socialPk(user.id), SK: `INVITE#${inviteId}` },
        UpdateExpression: 'SET #s = :d',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':d': 'dismissed' },
      })
    );
    return json(200, await buildSocialSnapshot(user));
  }

  return json(404, { error: 'SOCIAL_ROUTE_NOT_FOUND' });
}
