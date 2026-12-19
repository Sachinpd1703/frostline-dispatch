import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

const rawClient = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLE_NAME = process.env.TABLE_NAME || 'FrostlineTable';

export const roomPk = (roomId: string) => `ROOM#${roomId.toUpperCase()}`;
export const bundleSk = (bundleId: string) => `BUNDLE#${bundleId}`;
export const shelterSk = (shelterId: string) => `SHELTER#${shelterId}`;
export const playerSk = (playerId: string) => `PLAYER#${playerId}`;
export const ttl24h = () => Math.floor(Date.now() / 1000) + 86400;

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function json(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

export function parseBody<T>(raw?: string): T {
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}
