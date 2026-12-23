import { create } from 'zustand';

export interface DevFlags {
  colliders: boolean;
  zones: boolean;
  roadGraph: boolean;
  grid: boolean;
  wireframe: boolean;
}

export interface DevStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
}

interface DevToolsState {
  open: boolean;
  flags: DevFlags;
  stats: DevStats;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  toggleFlag: (key: keyof DevFlags) => void;
  resetFlags: () => void;
  setStats: (stats: DevStats) => void;
}

const DEFAULT_FLAGS: DevFlags = {
  colliders: false,
  zones: false,
  roadGraph: false,
  grid: false,
  wireframe: false,
};

export const useDevToolsStore = create<DevToolsState>((set) => ({
  open: false,
  flags: { ...DEFAULT_FLAGS },
  stats: { fps: 0, drawCalls: 0, triangles: 0, geometries: 0 },
  setOpen: (open) => set({ open }),
  toggleOpen: () => set((s) => ({ open: !s.open })),
  toggleFlag: (key) =>
    set((s) => ({
      flags: { ...s.flags, [key]: !s.flags[key] },
    })),
  resetFlags: () => set({ flags: { ...DEFAULT_FLAGS } }),
  setStats: (stats) => set({ stats }),
}));
