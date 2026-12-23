export interface SocialUser {
  id: string;
  username: string;
  tag: string;
  color: string;
}

export interface FriendEntry extends SocialUser {
  status: 'online' | 'in_room' | 'offline';
  roomId: string | null;
}

export interface IncomingFriendRequest extends SocialUser {
  fromId: string;
}

export interface OutgoingFriendRequest extends SocialUser {
  toId: string;
}

export interface RoomInvite {
  id: string;
  roomId: string;
  fromName: string;
  fromTag: string;
  color: string;
  createdAt: number;
}

export interface SocialSnapshot {
  friends: FriendEntry[];
  incomingRequests: IncomingFriendRequest[];
  outgoingRequests: OutgoingFriendRequest[];
  invites: RoomInvite[];
}

const TOKEN_KEY = 'frostline_auth_token';
const AWS_API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';
const SOCIAL_API_URL = AWS_API_URL || (import.meta.env.DEV ? '/api' : '');

export const isSocialAvailable = () => Boolean(SOCIAL_API_URL);

export function getSavedToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function reqJson<T>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const t = opts.token ?? getSavedToken();
  if (t) headers.Authorization = `Bearer ${t}`;
  const res = await fetch(`${SOCIAL_API_URL}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export const socialClient = {
  async register(username: string, password: string) {
    return reqJson<{ token?: string; user?: SocialUser; error?: string }>('/auth/register', {
      method: 'POST',
      body: { username, password },
    });
  },
  async login(username: string, password: string) {
    return reqJson<{ token?: string; user?: SocialUser; error?: string }>('/auth/login', {
      method: 'POST',
      body: { username, password },
    });
  },
  async me(token: string) {
    return reqJson<{ user?: SocialUser }>('/auth/me', { token });
  },
  async logout() {
    return reqJson<{ ok?: boolean }>('/auth/logout', { method: 'POST' });
  },
  async heartbeat(roomId: string | null) {
    return reqJson<SocialSnapshot>('/social/heartbeat', {
      method: 'POST',
      body: { roomId },
    });
  },
  async sendFriendRequest(tag: string) {
    return reqJson<SocialSnapshot & { status?: string; error?: string }>('/friends/request', {
      method: 'POST',
      body: { tag },
    });
  },
  async respondFriendRequest(requestId: string, action: 'accept' | 'decline') {
    return reqJson<SocialSnapshot & { error?: string }>('/friends/respond', {
      method: 'POST',
      body: { requestId, action },
    });
  },
  async removeFriend(friendId: string) {
    return reqJson<SocialSnapshot>('/friends/remove', {
      method: 'POST',
      body: { friendId },
    });
  },
  async sendInvite(toUserId: string, roomId: string) {
    return reqJson<{ ok?: boolean; error?: string }>('/invites/send', {
      method: 'POST',
      body: { toUserId, roomId },
    });
  },
  async dismissInvite(inviteId: string) {
    return reqJson<SocialSnapshot>('/invites/dismiss', {
      method: 'POST',
      body: { inviteId },
    });
  },
};
