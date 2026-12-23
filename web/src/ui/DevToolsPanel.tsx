import { liveSim } from '../scene/liveSim';
import { useDevToolsStore, type DevFlags } from '../store/devToolsStore';
import { useGameStore } from '../store/gameStore';

const FLAG_ITEMS: Array<{ key: keyof DevFlags; label: string; color: string; hint: string }> = [
  { key: 'colliders', label: 'Hitboxes (OBB)', color: '#38bdf8', hint: 'Buildings + Van/Courier rings' },
  { key: 'zones', label: 'Zones & Radii', color: '#34d399', hint: 'H0 lock, Shelters, Spikes' },
  { key: 'roadGraph', label: 'Road Graph', color: '#c084fc', hint: 'Nav edges + world bounds' },
  { key: 'grid', label: 'World Grid', color: '#f59e0b', hint: '50u grid + XYZ axes' },
  { key: 'wireframe', label: 'Model Wireframe', color: '#f43f5e', hint: 'Toggle mesh wireframes' },
];

export function DevToolsPanel() {
  const freeCam = useGameStore((s) => s.freeCam);
  const freeCamFog = useGameStore((s) => s.freeCamFog);
  const toggleFreeCamFog = useGameStore((s) => s.toggleFreeCamFog);
  const setModelViewerOpen = useGameStore((s) => s.setModelViewerOpen);
  const pushToast = useGameStore((s) => s.pushToast);

  const open = useDevToolsStore((s) => s.open);
  const setOpen = useDevToolsStore((s) => s.setOpen);
  const flags = useDevToolsStore((s) => s.flags);
  const stats = useDevToolsStore((s) => s.stats);
  const toggleFlag = useDevToolsStore((s) => s.toggleFlag);
  const resetFlags = useDevToolsStore((s) => s.resetFlags);

  if (!freeCam || !open) return null;

  const copyCam = () => {
    const txt = `{ x: ${Math.round(liveSim.freeCamX)}, y: ${Math.round(liveSim.freeCamY)}, z: ${Math.round(liveSim.freeCamZ)}, yaw: ${liveSim.freeCamYaw.toFixed(2)}, pitch: ${liveSim.freeCamPitch.toFixed(2)} }`;
    void navigator.clipboard?.writeText(txt);
    pushToast('Copied camera preset coordinates!', 'info');
  };

  return (
    <aside className="pointer-events-auto hud-surface fixed right-4 top-14 z-30 w-64 overflow-hidden text-xs text-slate-200 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-400/20 px-3.5 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-amber-400">
          Dev Tools
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[10px] text-slate-400 hover:text-white transition"
        >
          Close
        </button>
      </div>

      <div className="divide-y divide-slate-400/15">
        {/* Live Perf Readouts */}
        <section className="grid grid-cols-2 gap-y-2 gap-x-3 px-3.5 py-2.5 font-mono text-[10.5px] tabular-nums">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">FPS</div>
            <div
              className={`text-sm font-semibold ${
                stats.fps >= 50 ? 'text-emerald-300' : stats.fps >= 30 ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {stats.fps || '—'}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Draw Calls</div>
            <div className={`text-sm font-semibold ${stats.drawCalls <= 80 ? 'text-slate-100' : 'text-rose-300'}`}>
              {stats.drawCalls}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Triangles</div>
            <div className="text-slate-200">{stats.triangles.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Geometries</div>
            <div className="text-slate-200">{stats.geometries}</div>
          </div>
        </section>

        {/* Overlay Toggles */}
        <section className="px-3.5 py-2.5 space-y-1.5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Overlays</div>
          {FLAG_ITEMS.map((item) => {
            const on = flags[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleFlag(item.key)}
                className={`flex w-full items-center justify-between rounded-[2px] border px-2.5 py-1.5 text-left transition ${
                  on
                    ? 'border-amber-400/70 bg-amber-400/10 text-white'
                    : 'border-slate-500/25 bg-[#0d1729]/50 text-slate-300 hover:border-slate-400/50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-block h-2 w-2 shrink-0"
                    style={{ backgroundColor: item.color, opacity: on ? 1 : 0.35 }}
                  />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-medium leading-tight">{item.label}</span>
                    <span className="block text-[9px] text-slate-400">{item.hint}</span>
                  </span>
                </span>
                <span className={`font-mono text-[9.5px] ${on ? 'text-amber-300' : 'text-slate-500'}`}>
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleFreeCamFog}
            className="flex w-full items-center justify-between rounded-[2px] border border-slate-500/25 bg-[#0d1729]/50 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-slate-400/50 transition"
          >
            <span>Atmospheric Fog</span>
            <span className={`font-mono text-[9.5px] ${freeCamFog ? 'text-emerald-300' : 'text-amber-300'}`}>
              {freeCamFog ? 'ON' : 'OFF'}
            </span>
          </button>
        </section>

        {/* Quick Actions */}
        <section className="px-3.5 py-2.5 space-y-1.5">
          {liveSim.lastHitColliderIndex >= 0 && (
            <div className="border-l-2 border-l-rose-400 bg-rose-500/10 px-2 py-1 font-mono text-[9.5px] text-rose-200">
              Last Hit #{liveSim.lastHitColliderIndex}
            </div>
          )}
          <button
            type="button"
            onClick={copyCam}
            className="w-full rounded-[2px] border border-slate-500/35 py-1.5 text-[10.5px] font-medium text-slate-200 hover:border-amber-400 hover:text-amber-200 transition"
          >
            Copy Camera XYZ
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setModelViewerOpen(true)}
              className="rounded-[2px] border border-amber-400/45 py-1.5 text-[10px] font-medium text-amber-200 hover:bg-amber-400/15 transition"
            >
              Model Viewer
            </button>
            <button
              type="button"
              onClick={resetFlags}
              className="rounded-[2px] border border-slate-500/30 py-1.5 text-[10px] text-slate-400 hover:text-white transition"
            >
              Reset All
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}
