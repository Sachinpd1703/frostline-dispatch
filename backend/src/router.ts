import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { json } from './db/dynamo.js';
import { claimBundle, deliverBundle, heartbeatPlayer, packBundle, rerouteBundle, syncPlayerPos } from './handlers/gameplay.js';
import {
  createRoom,
  getLeaderboard,
  getRoomState,
  postLeaderboard,
  setPriority,
  startRoom,
  triggerEvent,
} from './handlers/room.js';
import { handleSocialApi } from './handlers/social.js';

export async function handler(event: APIGatewayProxyEventV2) {
  const method = event.requestContext.http.method.toUpperCase();
  const path = event.rawPath || '/';

  if (method === 'OPTIONS') return json(204, {});

  try {
    if (
      path.startsWith('/auth/') ||
      path.startsWith('/social/') ||
      path.startsWith('/friends/') ||
      path.startsWith('/invites/')
    ) {
      return await handleSocialApi(method, path, event);
    }

    if (method === 'POST' && path === '/rooms') return await createRoom(event);
    if (method === 'GET' && path === '/leaderboard') return await getLeaderboard();
    if (method === 'POST' && path === '/leaderboard') return await postLeaderboard(event);

    const roomMatch = path.match(/^\/rooms\/([^/]+)$/);
    if (method === 'GET' && roomMatch) return await getRoomState(roomMatch[1]);

    const startMatch = path.match(/^\/rooms\/([^/]+)\/start$/);
    if (method === 'POST' && startMatch) return await startRoom(startMatch[1]);

    const posMatch = path.match(/^\/rooms\/([^/]+)\/pos$/);
    if (method === 'POST' && posMatch) return await syncPlayerPos(posMatch[1], event);

    const eventMatch = path.match(/^\/rooms\/([^/]+)\/event$/);
    if (method === 'POST' && eventMatch) return await triggerEvent(eventMatch[1], event);

    const priorityMatch = path.match(/^\/rooms\/([^/]+)\/priority$/);
    if (method === 'POST' && priorityMatch) return await setPriority(priorityMatch[1], event);

    const packMatch = path.match(/^\/rooms\/([^/]+)\/bundles$/);
    if (method === 'POST' && packMatch) return await packBundle(packMatch[1], event);

    const playerMatch = path.match(/^\/rooms\/([^/]+)\/player$/);
    if (method === 'POST' && playerMatch) return await heartbeatPlayer(playerMatch[1], event);

    const claimMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/claim$/);
    if (method === 'POST' && claimMatch) return await claimBundle(claimMatch[1], claimMatch[2], event);

    const deliverMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/deliver$/);
    if (method === 'POST' && deliverMatch) return await deliverBundle(deliverMatch[1], deliverMatch[2], event);

    const rerouteMatch = path.match(/^\/rooms\/([^/]+)\/bundles\/([^/]+)\/reroute$/);
    if (method === 'POST' && rerouteMatch) return await rerouteBundle(rerouteMatch[1], rerouteMatch[2], event);

    return json(404, { error: 'ROUTE_NOT_FOUND', method, path });
  } catch (err) {
    console.error('Unhandled API error', err);
    return json(500, { error: 'INTERNAL_ERROR', message: (err as Error).message });
  }
}
