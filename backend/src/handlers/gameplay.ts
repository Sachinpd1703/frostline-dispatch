import {
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import {
  bundleSk,
  ddb,
  json,
  parseBody,
  playerSk,
  roomPk,
  shelterSk,
  TABLE_NAME,
  ttl24h,
} from '../db/dynamo.js';
import type { Bundle, BundleCategory, PlayerState, RoleId } from '../types.js';

export async function packBundle(roomId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ category: BundleCategory; targetShelterId?: string }>(event.body);
  const now = Date.now();
  const id = `b-${now}-${Math.random().toString(36).slice(2, 6)}`;
  const bundle: Bundle = {
    id,
    category: body.category || 'blankets',
    status: 'ready',
    claimedBy: null,
    targetShelterId: body.targetShelterId || 'shelter-a',
    createdAt: now,
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: roomPk(roomId),
        SK: bundleSk(id),
        entityType: 'BUNDLE',
        ttl: ttl24h(),
        ...bundle,
      },
    })
  );

  return json(201, { bundle });
}

export async function claimBundle(roomId: string, bundleId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ playerId: string; playerName?: string }>(event.body);
  const playerId = body.playerId || 'volunteer-1';

  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) },
        UpdateExpression: 'SET #status = :claimed, claimedBy = :playerId',
        ConditionExpression: '#status = :ready',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':ready': 'ready',
          ':claimed': 'claimed',
          ':playerId': playerId,
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    const claimed = res.Attributes as Bundle;

    // Increment reserved count on target shelter
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: roomPk(roomId), SK: shelterSk(claimed.targetShelterId) },
        UpdateExpression: 'SET reserved.#cat = reserved.#cat + :one',
        ExpressionAttributeNames: { '#cat': claimed.category },
        ExpressionAttributeValues: { ':one': 1 },
      })
    );

    return json(200, { ok: true, bundle: claimed });
  } catch (err: unknown) {
    if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
      // Fetch who claimed it + find nearest still-ready bundle
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) } })
      );
      const readyRes = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          FilterExpression: '#status = :ready',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':pk': roomPk(roomId), ':prefix': 'BUNDLE#', ':ready': 'ready' },
        })
      );

      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: roomPk(roomId), SK: 'META' },
          UpdateExpression: 'SET conflictsAvoided = conflictsAvoided + :one',
          ExpressionAttributeValues: { ':one': 1 },
        })
      );

      const nearest = (readyRes.Items?.[0] as Bundle | undefined)?.id ?? null;
      return json(409, {
        error: 'ALREADY_CLAIMED',
        claimedBy: existing.Item?.claimedBy ?? 'another volunteer',
        nearestReadyBundleId: nearest,
      });
    }
    throw err;
  }
}

export async function deliverBundle(roomId: string, bundleId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ playerId: string; shelterId: string }>(event.body);

  const [bundleRes, metaRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) } })),
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: roomPk(roomId), SK: 'META' } })),
  ]);

  const bundle = bundleRes.Item as Bundle | undefined;
  if (!bundle || bundle.status !== 'claimed') {
    return json(400, { error: 'BUNDLE_NOT_CLAIMED' });
  }

  const coldWaveActive = Boolean(metaRes.Item?.coldWaveActive && Date.now() < (metaRes.Item?.coldWaveEndsAt || 0));
  const points = coldWaveActive ? 200 : 100;

  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) },
            UpdateExpression: 'SET #status = :delivered',
            ConditionExpression: '#status = :claimed AND claimedBy = :playerId',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':delivered': 'delivered',
              ':claimed': 'claimed',
              ':playerId': body.playerId,
            },
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: shelterSk(body.shelterId) },
            UpdateExpression: 'SET filled.#cat = filled.#cat + :one, warmth = warmth + :wBonus',
            ExpressionAttributeNames: { '#cat': bundle.category },
            ExpressionAttributeValues: { ':one': 1, ':wBonus': 12 },
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: 'META' },
            UpdateExpression: 'SET score = score + :pts, peopleWarmed = peopleWarmed + :one, totalAttempts = totalAttempts + :one',
            ExpressionAttributeValues: { ':pts': points, ':one': 1 },
          },
        },
      ],
    })
  );

  return json(200, { ok: true, pointsAwarded: points, coldWaveBonus: coldWaveActive });
}

export async function rerouteBundle(roomId: string, bundleId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{ playerId: string; oldShelterId: string; newShelterId: string }>(event.body);
  const existing = await ddb.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) } })
  );
  const bundle = existing.Item as Bundle | undefined;
  if (!bundle) return json(404, { error: 'BUNDLE_NOT_FOUND' });

  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: bundleSk(bundleId) },
            UpdateExpression: 'SET targetShelterId = :newId',
            ConditionExpression: '#status = :claimed AND claimedBy = :playerId AND targetShelterId = :oldId',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':newId': body.newShelterId,
              ':claimed': 'claimed',
              ':playerId': body.playerId,
              ':oldId': body.oldShelterId,
            },
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: shelterSk(body.oldShelterId) },
            UpdateExpression: 'SET reserved.#cat = reserved.#cat - :one',
            ExpressionAttributeNames: { '#cat': bundle.category },
            ExpressionAttributeValues: { ':one': 1 },
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: shelterSk(body.newShelterId) },
            UpdateExpression: 'SET reserved.#cat = reserved.#cat + :one',
            ExpressionAttributeNames: { '#cat': bundle.category },
            ExpressionAttributeValues: { ':one': 1 },
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: { PK: roomPk(roomId), SK: 'META' },
            UpdateExpression: 'SET conflictsAvoided = conflictsAvoided + :one, lastEventText = :msg',
            ExpressionAttributeValues: {
              ':one': 1,
              ':msg': `Atomic reroute complete! Delivery redirected to ${body.newShelterId.toUpperCase()}.`,
            },
          },
        },
      ],
    })
  );

  return json(200, { ok: true, targetShelterId: body.newShelterId });
}

export async function heartbeatPlayer(roomId: string, event: APIGatewayProxyEventV2) {
  const body = parseBody<{
    playerId: string;
    name?: string;
    role: RoleId;
    x: number;
    z: number;
    rotY: number;
    carryingBundleId?: string | null;
  }>(event.body);

  const player: PlayerState = {
    id: body.playerId,
    name: body.name || body.playerId,
    role: body.role || 2,
    x: body.x ?? 0,
    z: body.z ?? 0,
    rotY: body.rotY ?? 0,
    carryingBundleId: body.carryingBundleId ?? null,
    updatedAt: Date.now(),
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: roomPk(roomId),
        SK: playerSk(player.id),
        entityType: 'PLAYER',
        ttl: ttl24h(),
        ...player,
      },
    })
  );

  return json(200, { ok: true });
}
