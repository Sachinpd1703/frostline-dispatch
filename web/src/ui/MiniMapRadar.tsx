import { useEffect, useMemo, useRef } from 'react';
import { liveSim } from '../scene/liveSim';
import { NODES, RING_SAMPLES, RIVER_SAMPLES, ROAD_EDGES, WORLD_HALF } from '../scene/worldGen';
import { useGameStore } from '../store/gameStore';

const SIZE = 144;
const w2m = (wx: number, wz: number): [number, number] => [
  ((wx + WORLD_HALF) / 1200) * SIZE,
  ((wz + WORLD_HALF) / 1200) * SIZE,
];

export function MiniMapRadar() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const district = useGameStore((s) => s.hudMetrics.district);
  const mode = useGameStore((s) => s.mode);

  // Pre-render static river, ring road, arterials, and H0 once
  const bgCanvas = useMemo(() => {
    const off = document.createElement('canvas');
    off.width = SIZE;
    off.height = SIZE;
    const ctx = off.getContext('2d')!;
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // River
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    RIVER_SAMPLES.forEach((p, i) => {
      const [x, y] = w2m(p.x, p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Ring road
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    RING_SAMPLES.forEach((p, i) => {
      const [x, y] = w2m(p.x, p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    // Arterial edges
    ROAD_EDGES.forEach((e) => {
      const [x1, y1] = w2m(NODES[e.a].x, NODES[e.a].z);
      const [x2, y2] = w2m(NODES[e.b].x, NODES[e.b].z);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });

    // H0 Hub
    const [hx, hy] = w2m(NODES.H0.x, NODES.H0.z);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
    return off;
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(bgCanvas, 0, 0);

      const state = useGameStore.getState();

      // Shelters
      for (const s of state.shelters) {
        const [sx, sy] = w2m(s.x, s.z);
        ctx.fillStyle = s.status === 'full' ? '#22c55e' : s.status === 'critical' || s.warmth < 35 ? '#f43f5e' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dropped bundles
      for (const d of liveSim.droppedBundles) {
        const [dx, dy] = w2m(d.x, d.z);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(dx - 2, dy - 2, 4, 4);
      }

      // Winter Chors
      for (const c of liveSim.chors) {
        const [cx, cy] = w2m(c.x, c.z);
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Remote players
      for (const p of state.players) {
        if (p.id === state.playerId) continue;
        const [rx, ry] = w2m(p.x, p.z);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Local player
      const pxWorld = state.mode === 'driving' ? liveSim.vanX : liveSim.walkerX;
      const pzWorld = state.mode === 'driving' ? liveSim.vanZ : liveSim.walkerZ;
      const [px, py] = w2m(pxWorld, pzWorld);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }, 66);

    return () => clearInterval(id);
  }, [bgCanvas]);

  return (
    <div className="pointer-events-auto rounded-2xl border border-slate-700/70 bg-slate-900/80 p-1.5 backdrop-blur-md shadow-xl">
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block rounded-xl bg-slate-950/90" />
      <div className="flex items-center justify-between px-1 pt-1 text-[9px] text-slate-400 font-mono">
        <span className="truncate max-w-[100px] text-sky-300 font-semibold">{district}</span>
        <span>{mode === 'driving' ? 'VAN' : 'FOOT'}</span>
      </div>
    </div>
  );
}
