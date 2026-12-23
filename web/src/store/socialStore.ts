import { create } from 'zustand';
import {
  getSavedToken,
  isSocialAvailable,
  saveToken,
  socialClient,
  type FriendEntry,
  type IncomingFriendRequest,
  type OutgoingFriendRequest,
  type RoomInvite,
  type SocialUser,
} from '../api/socialClient';
import { useGameStore } from './gameStore';

interface SocialState {
  user: SocialUser | null;
  token: string | null;
  authModalOpen: boolean;
  drawerOpen: boolean;
  friends: FriendEntry[];
  incomingRequests: IncomingFriendRequest[];
  outgoingRequests: OutgoingFriendRequest[];
  invites: RoomInvite[];

  setAuthModalOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleDrawer: () => void;

  restoreSession: () => Promise<void>;
  register: (username: string, password: string) => Promise<string | null>;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  pollSocial: () => Promise<void>;

  sendFriendRequest: (tag: string) => Promise<{ ok: boolean; msg: string }>;
  respondRequest: (requestId: string, action: 'accept' | 'decline') => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  sendInvite: (toUserId: string, roomId: string, friendName?: string) => Promise<void>;
  dismissInvite: (inviteId: string) => Promise<void>;
}

export const useSocialStore = create<SocialState>((set, get) => ({
  user: null,
  token: null,
  authModalOpen: false,
  drawerOpen: false,
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  invites: [],

  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),

  restoreSession: async () => {
    if (!isSocialAvailable()) return;
    const saved = getSavedToken();
    if (!saved) return;
    try {
      const res = await socialClient.me(saved);
      if (res.ok && res.data.user) {
        set({ user: res.data.user, token: saved });
        void get().pollSocial();
      } else {
        saveToken(null);
      }
    } catch {
      // ignore offline
    }
  },

  register: async (username, password) => {
    try {
      const res = await socialClient.register(username, password);
      if (!res.ok || !res.data.token || !res.data.user) {
        return res.data.error || 'Could not create account.';
      }
      saveToken(res.data.token);
      set({ user: res.data.user, token: res.data.token, authModalOpen: false });
      useGameStore.getState().pushToast(`Welcome, ${res.data.user.tag}!`, 'success');
      void get().pollSocial();
      return null;
    } catch {
      return 'Server unreachable.';
    }
  },

  login: async (username, password) => {
    try {
      const res = await socialClient.login(username, password);
      if (!res.ok || !res.data.token || !res.data.user) {
        return res.data.error || 'Invalid username or password.';
      }
      saveToken(res.data.token);
      set({ user: res.data.user, token: res.data.token, authModalOpen: false });
      useGameStore.getState().pushToast(`Signed in as ${res.data.user.tag}`, 'success');
      void get().pollSocial();
      return null;
    } catch {
      return 'Server unreachable.';
    }
  },

  logout: async () => {
    try {
      await socialClient.logout();
    } catch {
      // ignore
    }
    saveToken(null);
    set({
      user: null,
      token: null,
      drawerOpen: false,
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      invites: [],
    });
    useGameStore.getState().pushToast('Signed out.', 'info');
  },

  pollSocial: async () => {
    if (!get().user || !isSocialAvailable()) return;
    try {
      const roomId = useGameStore.getState().roomId;
      const res = await socialClient.heartbeat(roomId);
      if (res.status === 401) {
        saveToken(null);
        set({ user: null, token: null });
        return;
      }
      if (res.ok) {
        set({
          friends: res.data.friends || [],
          incomingRequests: res.data.incomingRequests || [],
          outgoingRequests: res.data.outgoingRequests || [],
          invites: res.data.invites || [],
        });
      }
    } catch {
      // ignore transient error
    }
  },

  sendFriendRequest: async (tag) => {
    try {
      const res = await socialClient.sendFriendRequest(tag);
      if (!res.ok) {
        return { ok: false, msg: res.data.error || 'Failed to send request.' };
      }
      set({
        friends: res.data.friends || [],
        incomingRequests: res.data.incomingRequests || [],
        outgoingRequests: res.data.outgoingRequests || [],
        invites: res.data.invites || [],
      });
      return {
        ok: true,
        msg: res.data.status === 'accepted' ? 'Friend added!' : 'Friend request sent!',
      };
    } catch {
      return { ok: false, msg: 'Server unreachable.' };
    }
  },

  respondRequest: async (requestId, action) => {
    const res = await socialClient.respondFriendRequest(requestId, action);
    if (res.ok) {
      set({
        friends: res.data.friends || [],
        incomingRequests: res.data.incomingRequests || [],
        outgoingRequests: res.data.outgoingRequests || [],
        invites: res.data.invites || [],
      });
      useGameStore.getState().pushToast(
        action === 'accept' ? 'Friend request accepted!' : 'Request declined.',
        action === 'accept' ? 'success' : 'info'
      );
    }
  },

  removeFriend: async (friendId) => {
    const res = await socialClient.removeFriend(friendId);
    if (res.ok) {
      set({
        friends: res.data.friends || [],
        incomingRequests: res.data.incomingRequests || [],
        outgoingRequests: res.data.outgoingRequests || [],
        invites: res.data.invites || [],
      });
    }
  },

  sendInvite: async (toUserId, roomId, friendName) => {
    const res = await socialClient.sendInvite(toUserId, roomId);
    if (res.ok) {
      useGameStore.getState().pushToast(
        `Invited ${friendName || 'friend'} to room ${roomId}!`,
        'success'
      );
    } else {
      useGameStore.getState().pushToast(res.data.error || 'Could not send invite.', 'error');
    }
  },

  dismissInvite: async (inviteId) => {
    const res = await socialClient.dismissInvite(inviteId);
    if (res.ok) {
      set({ invites: res.data.invites || [] });
    } else {
      set((s) => ({ invites: s.invites.filter((i) => i.id !== inviteId) }));
    }
  },
}));
