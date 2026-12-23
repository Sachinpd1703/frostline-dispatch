import {
  BatchWriteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ddb, json, parseBody, roomPk, shelterSk, TABLE_NAME, ttl24h } from '../db/dynamo.js';
import type { Bundle, LeaderboardEntry, PlayerState, RoomMeta, Shelter } from '../types.js';

const SHIFT_DURATION_MS = 300_000;

function randomRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const INITIAL_SHELTERS: Omit<Shelter, 'warmth' | 'status'>[] = [
  {
    id: 'shelter-a',
    name: 'S1 · Pine Ridge Shelter',
    x: 52,
    z: -352,
    needed: { blankets: 4, jackets: 2, coats: 2 },
    filled: { blankets: 0, jackets: 0, coats: 0 },
    reserved: { blankets: 0, jackets: 0, coats: 0 },
  },
  {
    id: 'shelter-b',
    name: 'S2 · Civic East Shelter',
    x: 382,
    z: -105,
    needed: { blankets: 3, jackets: 3, coats: 2 },
    filled: { blankets: 0, jackets: 0, coats: 0 },
    reserved: { blankets: 0, jackets: 0, coats: 0 },
  },
  {
    id: 'shelter-c',
    name: 'S3 · Society Courtyard',
    x: 345,
    z: 295,
    needed: { blankets: 2, jackets: 2, coats: 4 },
    filled: { blankets: 0, jackets: 0, coats: 0 },
    reserved: { blankets: 0, jackets: 0, coats: 0 },
  },
];

export async function createRoom(event: APIGatewayProxyEventV2) {
  const body = parseBody<{ roomId?: string; hostPlayerId?: string; hostName?: string; startImmediately?: boolean }>(event.body);
  const roomId = (body.roomId || randomRoomId()).toUpperCase();
  const startNow = Boolean(body.startImmediately);
  const now = Date.now();
  const ttl = ttl24h();

  const meta: RoomMeta = {
    roomId,
    status: startNow ? 'active' : 'lobby',
    hostPlayerId: body.hostPlayerId || null,
    startedAt: startNow ? now : 0,
    endsAt: startNow ? now + SHIFT_DURATION_MS : 0,
    coldWaveActive: false,
    coldWaveEndsAt: 0,
    walkInTriggered: false,
    score: 0,
    peopleWarmed: 0,
    conflictsAvoided: 0,
    totalAttempts: 0,
    priorityShelterId: 'shelter-a',
    lastEventText: startNow
      ? 'Shift started! Pack bundles at Hub and deliver to shelters.'
      : 'Waiting in lobby — share room code or invite link!',
    recentEvents: [],
  };

  const shelters: Shelter[] = INITIAL_SHELTERS.map((s, idx) => ({
    ...s,
    warmth: idx === 0 ? 68 : idx === 1 ? 76 : 82,
    status: 'normal',
  }));

  const starterBundles: Bundle[] = [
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
  ];

  const items = [
    { PK: roomPk(roomId), SK: 'META', entityType: 'META', ttl, ...meta },
    ...shelters.map((s) => ({ PK: roomPk(roomId), SK: shelterSk(s.id), entityType: 'SHELTER', ttl, ...s })),
    ...starterBundles.map((b) => ({ PK: roomPk(roomId), SK: `BUNDLE#${b.id}`, entityType: 'BUNDLE', ttl, ...b })),
  ];

  await ddb.send(
    new BatchWriteCommand({
      RequestItems: {
        [TABLE_NAME]: items.map((Item) => ({ PutRequest: { Item } })),
      },
    })
  );

  return json(201, { meta, shelters, bundles: starterBundles, players: [] });
}

export async function getRoomState(roomId: string) {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': roomPk(roomId) },
    })
  );

  const items = res.Items || [];
  let meta: RoomMeta | null = null;
  const shelters: Shelter[] = [];
  const bundles: Bundle[] = [];
  const players: PlayerState[] = [];
  const now = Date.now();

  for (const item of items) {
    if (item.entityType === 'META') meta = item as RoomMeta;
    else if (item.entityType === 'SHELTER') shelters.push(item as Shelter);
    else if (item.entityType === 'BUNDLE') bundles.push(item as Bundle);
    else if (item.entityType === 'PLAYER' && now - (item.updatedAt || 0) < 15_000) {
      players.push(item as PlayerState);
    }
  }

  if (!meta) return json(404, { error: 'ROOM_NOT_FOUND' });

  // Compute live warmth decay & check shift end only once active
  if (meta.status === 'active') {
    const elapsedSec = Math.max(0, (now - meta.startedAt) / 1000);
    const coldWaveActive = meta.coldWaveActive && now < meta.coldWaveEndsAt;
    const decayPerSec = coldWaveActive ? 0.55 : 0.28;

    for (const s of shelters) {
      if (s.status !== 'full') {
        const remainingWarmth = Math.max(8, Math.round(s.warmth - elapsedSec * decayPerSec * 0.25));
        s.warmth = remainingWarmth;
        if (coldWaveActive && s.id === 'shelter-a') s.status = 'critical';
      }
    }

    if (meta.endsAt > 0 && now >= meta.endsAt) {
      meta.status = 'ended';
    }
    meta.coldWaveActive = coldWaveActive;
  }

  return json(200, { meta, shelters, bundles, players });
}

export async function startRoom(roomId: string) {
  const now = Date.now();
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: roomPk(roomId), SK: 'META' },
      UpdateExpression: 'SET #status = :active, startedAt = :now, endsAt = :ends, lastEventText = :msg',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':active': 'active',
        ':now': now,
        ':ends': now + SHIFT_DURATION_MS,
        ':msg': 'Shift started! Race to deliver warm clothes!',
      },
    })
  );
  return getRoomState(roomId);
}

export async function triggerEvent(roomId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ type: 'COLD_WAVE' | 'WALKIN_FULL'; shelterId?: string }>(event.body);
  const now = Date.now();

  if (body.type === 'COLD_WAVE') {
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: roomPk(roomId), SK: 'META' },
        UpdateExpression:
          'SET coldWaveActive = :true, coldWaveEndsAt = :ends, priorityShelterId = :crit, lastEventText = :msg',
        ExpressionAttributeValues: {
          ':true': true,
          ':ends': now + 35_000,
          ':crit': 'shelter-a',
          ':msg': 'COLD WAVE SURGE! 2x Warmth Bonus active for 35s — North Pine Shelter critical!',
        },
      })
    );
    return json(200, { ok: true, type: 'COLD_WAVE' });
  }

  const targetId = body.shelterId || 'shelter-b';
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: roomPk(roomId), SK: shelterSk(targetId) },
      UpdateExpression: 'SET #status = :full, warmth = :w',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':full': 'full', ':w': 100 },
    })
  );
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: roomPk(roomId), SK: 'META' },
      UpdateExpression: 'SET walkInTriggered = :true, lastEventText = :msg',
      ExpressionAttributeValues: {
        ':true': true,
        ':msg': 'Sudden Walk-In Donation! Harbor Warmth Hall is FULL — reroute active deliveries!',
      },
    })
  );

  return json(200, { ok: true, type: 'WALKIN_FULL', shelterId: targetId });
}

export async function setPriority(roomId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ shelterId: string }>(event.body);
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: roomPk(roomId), SK: 'META' },
      UpdateExpression: 'SET priorityShelterId = :sid, lastEventText = :msg',
      ExpressionAttributeValues: {
        ':sid': body.shelterId,
        ':msg': `Dispatcher pinned ${body.shelterId.toUpperCase()} as high priority!`,
      },
    })
  );
  return json(200, { ok: true, priorityShelterId: body.shelterId });
}

export async function getLeaderboard() {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': 'LEADERBOARD' },
      ScanIndexForward: true,
      Limit: 10,
    })
  );
  return json(200, { entries: (res.Items || []) as LeaderboardEntry[] });
}

export async function postLeaderboard(event: APIGatewayProxyEventV2) {
  const body = parseBody<{
    roomId: string;
    teamName: string;
    score: number;
    peopleWarmed: number;
    conflictsAvoided: number;
    accuracy: number;
  }>(event.body);

  const padded = String(999999 - Math.min(999999, Math.max(0, Math.round(body.score)))).padStart(6, '0');
  const entry: LeaderboardEntry = {
    roomId: body.roomId,
    teamName: body.teamName || 'Winter Squad',
    score: body.score,
    peopleWarmed: body.peopleWarmed,
    conflictsAvoided: body.conflictsAvoided,
    accuracy: body.accuracy,
    createdAt: Date.now(),
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: 'LEADERBOARD',
        SK: `SCORE#${padded}#${body.roomId}`,
        entityType: 'LEADERBOARD',
        ...entry,
      },
    })
  );

  // Also ensure room meta exists check is non-blocking
  const metaCheck = await ddb.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: roomPk(body.roomId), SK: 'META' } })
  );

  return json(201, { ok: true, entry, roomExists: Boolean(metaCheck.Item) });
}
