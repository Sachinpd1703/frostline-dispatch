import { useEffect, useState } from 'react';
import { isLiveAwsMode } from '../api/client';
import { CATEGORY_COLORS, NODES, type WorldLayout } from '../scene/worldGen';
import { MAX_FOOT_CARGO, MAX_VAN_CARGO, useGameStore } from '../store/gameStore';
import type { BundleCategory, RoleId } from '../types/game';
import { MiniMapRadar } from './MiniMapRadar';

const ROLE_LABELS: Record<RoleId, string> = {
  1: '[1] Supply',
  2: '[2] Volunteer',
  3: '[3] Dispatcher',
};

const FREE_CAM_SPOTS: Array<{ label: string; x: number; y: number; z: number; yaw: number; pitch: number }> = [
  { label: 'Overview', x: 0, y: 290, z: 460, yaw: 0, pitch: -0.58 },
  { label: 'H0 Piers', x: NODES.H0.x - 10, y: 38, z: NODES.H0.z + 55, yaw: -0.1, pitch: -0.45 },
  { label: 'Central Br', x: NODES.CB_E.x + 55, y: 34, z: NODES.CB_E.z + 40, yaw: 0.92, pitch: -0.42 },
  { label: 'Old Market', x: NODES.M1.x + 48, y: 38, z: NODES.M1.z + 52, yaw: 0.72, pitch: -0.45 },
  { label: 'Clock C1', x: NODES.C1.x + 58, y: 36, z: NODES.C1.z + 58, yaw: 0.78, pitch: -0.38 },
  { label: 'S1 Ridge', x: NODES.S1.x + 42, y: 30, z: NODES.S1.z + 48, yaw: 0.72, pitch: -0.38 },
  { label: 'S2 Civic', x: NODES.S2.x + 42, y: 30, z: NODES.S2.z + 48, yaw: 0.72, pitch: -0.38 },
  { label: 'S3 Cres', x: NODES.S3.x + 55, y: 42, z: NODES.S3.z + 65, yaw: 0.7, pitch: -0.44 },
];

export function HUD({ layout }: { layout: WorldLayout }) {
  const seed = useGameStore((s) => s.seed);
  const roomId = useGameStore((s) => s.roomId);
  const role = useGameStore((s) => s.role);
  const mode = useGameStore((s) => s.mode);
  const meta = useGameStore((s) => s.meta);
  const shelters = useGameStore((s) => s.shelters);
  const bundles = useGameStore((s) => s.bundles);
  const vanCargo = useGameStore((s) => s.vanCargo);
  const footCargo = useGameStore((s) => s.footCargo);
  const flatTire = useGameStore((s) => s.flatTire);
  const localBonusScore = useGameStore((s) => s.localBonusScore);
  const localDeliveries = useGameStore((s) => s.localDeliveries);
  const autoStockActive = useGameStore((s) => s.autoStockActive);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const reroutePrompt = useGameStore((s) => s.reroutePrompt);
  const toasts = useGameStore((s) => s.toasts);
  const muted = useGameStore((s) => s.muted);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const hudMetrics = useGameStore((s) => s.hudMetrics);

  const setRole = useGameStore((s) => s.setRole);
  const freeCam = useGameStore((s) => s.freeCam);
  const freeCamFog = useGameStore((s) => s.freeCamFog);
  const toggleFreeCam = useGameStore((s) => s.toggleFreeCam);
  const toggleFreeCamFog = useGameStore((s) => s.toggleFreeCamFog);
  const teleportFreeCam = useGameStore((s) => s.teleportFreeCam);
  const toggleMapExpanded = useGameStore((s) => s.toggleMapExpanded);
  const setMapExpanded = useGameStore((s) => s.setMapExpanded);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startOrJoinRoom = useGameStore((s) => s.startOrJoinRoom);
  const regenWorld = useGameStore((s) => s.regenWorld);
  const packBundle = useGameStore((s) => s.packBundle);
  const claimBundle = useGameStore((s) => s.claimBundle);
  const rerouteCarry = useGameStore((s) => s.rerouteCarry);
  const triggerEvent = useGameStore((s) => s.triggerEvent);
  const setPriority = useGameStore((s) => s.setPriority);
  const submitScore = useGameStore((s) => s.submitScore);
  const resetToLobby = useGameStore((s) => s.resetToLobby);

  const [joinCode, setJoinCode] = useState('');
  const [playerName, setPlayerName] = useState('Volunteer 1');
  const [now, setNow] = useState(Date.now());
  const [scoreSubmitted, setScoreSubmitted] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        toggleMapExpanded();
        return;
      }
      if (e.code === 'Escape' && useGameStore.getState().mapExpanded) {
        setMapExpanded(false);
        return;
      }
      if (k === '4' || k === 'f') {
        toggleFreeCam();
        return;
      }
      const st = useGameStore.getState();
      if (!st.roomId) return;
      if (k === '1') setRole(1);
      else if (k === '2') setRole(2);
      else if (k === '3') setRole(3);
      else if (!st.freeCam && st.role === 1) {
        if (k === 'q') void packBundle('blankets');
        else if (k === 'w') void packBundle('jackets');
        else if (k === 'e') void packBundle('coats');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setRole, packBundle, toggleFreeCam, toggleMapExpanded, setMapExpanded]);

  useEffect(() => {
    if (meta?.status === 'ended' && !scoreSubmitted) {
      setScoreSubmitted(true);
      void submitScore();
    }
    if (meta?.status === 'active' && scoreSubmitted) {
      setScoreSubmitted(false);
    }
  }, [meta?.status, scoreSubmitted, submitScore]);

  if (!roomId || !meta) {
    if (freeCam) {
      return (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex flex-col items-center gap-2 px-3">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-400/45 bg-slate-900/90 px-3 py-2 backdrop-blur-md shadow-2xl">
            <span className="rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300 border border-amber-400/35">
              Free Cam
            </span>
            <span className="font-mono text-[11px] text-slate-200 px-1.5">
              {hudMetrics.freeCamReadout || 'Drag to look · WASD fly · E/Q up/down'}
            </span>
            <button
              onClick={toggleFreeCamFog}
              className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                freeCamFog
                  ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              }`}
            >
              {freeCamFog ? 'Fog: ON' : 'Fog: OFF'}
            </button>
            <button
              onClick={toggleFreeCam}
              className="rounded-lg bg-sky-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-sky-300 transition"
            >
              Back to Lobby [F]
            </button>
          </div>
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/85 px-2.5 py-1.5 backdrop-blur-md">
            {FREE_CAM_SPOTS.map((spot) => (
              <button
                key={spot.label}
                onClick={() => teleportFreeCam(spot.x, spot.y, spot.z, spot.yaw, spot.pitch)}
                className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-300 transition"
              >
                {spot.label}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-slate-700/60 bg-slate-900/75 px-3 py-1 text-[10px] text-slate-300 backdrop-blur-md">
            <strong className="text-white">Drag</strong> Look &bull; <strong className="text-white">WASD</strong> Fly &bull;{' '}
            <strong className="text-white">E/Space</strong> Up &bull; <strong className="text-white">Q/C</strong> Down &bull;{' '}
            <strong className="text-white">Shift</strong> Boost &bull; <strong className="text-white">Scroll</strong> Speed
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-md rounded-3xl border border-sky-400/35 bg-slate-900/90 p-7 text-center shadow-2xl">
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className="rounded-full bg-sky-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-sky-300 border border-sky-400/30">
              1200×1200 Organic Winter World
            </span>
            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-300 border border-slate-700">
              {isLiveAwsMode() ? 'AWS DynamoDB Live' : 'Local 2-Tab Sync'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-br from-white via-sky-100 to-sky-400 bg-clip-text text-transparent">
            Frostline Dispatch
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
            Free-roam across 5 snowy districts. Drive from <strong className="text-cyan-300">H0 Hub</strong>, press{' '}
            <strong className="text-white">E</strong> to step out on foot, load <strong className="text-amber-300">winter bundles</strong>{' '}
            (DynamoDB atomic claims), dodge <strong className="text-orange-400">spike barricades</strong> &amp;{' '}
            <strong className="text-sky-300">black ice</strong>, and scare <strong className="text-purple-300">Winter Chors</strong> with{' '}
            <strong className="text-white">Space</strong>.
          </p>

          <div className="mt-5 space-y-3 text-left">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Callsign
              </label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                placeholder="Volunteer 1"
              />
            </div>

            <button
              onClick={() => void startOrJoinRoom(undefined, playerName)}
              className="w-full rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-400 py-3.5 text-sm font-extrabold text-slate-950 hover:brightness-110 active:scale-[0.98] transition shadow-xl shadow-sky-500/25"
            >
              Start Night Shift (3:00)
            </button>

            <button
              onClick={toggleFreeCam}
              className="w-full rounded-xl border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 py-2 text-xs font-bold text-amber-300 transition"
            >
              Inspect Map (Free Cam · F)
            </button>

            <div className="flex gap-2 pt-2 border-t border-slate-800">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="JOIN ROOM CODE"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono uppercase text-white focus:border-sky-400 focus:outline-none"
              />
              <button
                onClick={() => joinCode.trim() && void startOrJoinRoom(joinCode.trim(), playerName)}
                className="rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-bold text-white transition"
              >
                Join
              </button>
            </div>
          </div>

          <div className="mt-4 text-[11px] text-slate-400">
            <strong className="text-slate-200">WASD</strong> Move &bull; <strong className="text-slate-200">E</strong>{' '}
            Exit/Load/Repair &bull; <strong className="text-slate-200">Space</strong> Horn &bull;{' '}
            <strong className="text-slate-200">1/2/3</strong> Cameras
          </div>
        </div>
      </div>
    );
  }

  const remainingSec = Math.max(0, Math.ceil((meta.endsAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, '0');
  const readyBundles = bundles.filter((b) => b.status === 'ready');
  const totalScore = meta.score + localBonusScore;
  const totalDeliveries = Math.max(meta.peopleWarmed, localDeliveries);
  const repairDashOffset = 226.2 * (1 - hudMetrics.repairPct / 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 px-3 py-1.5 backdrop-blur-md">
            <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Warmth Saved</div>
            <div className="text-lg sm:text-xl font-extrabold text-amber-400 font-mono leading-tight">{totalScore}</div>
          </div>
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 px-3 py-1.5 backdrop-blur-md">
            <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Delivered</div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-400 font-mono leading-tight">{totalDeliveries}</div>
          </div>
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 px-3 py-1.5 backdrop-blur-md">
            <div className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">Shift</div>
            <div className={`text-lg sm:text-xl font-extrabold font-mono leading-tight ${remainingSec < 30 ? 'text-rose-400' : 'text-white'}`}>
              {mins}:{secs}
            </div>
          </div>

          {/* Shelter Demand Badges */}
          <div className="hidden lg:flex rounded-2xl border border-slate-700/70 bg-slate-900/75 px-2.5 py-2 gap-2 backdrop-blur-md">
            {shelters.map((s) => {
              const urgent = s.status === 'critical' || s.warmth < 35;
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                    s.status === 'full'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                      : urgent
                        ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                        : 'border-slate-700 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <span>{s.name.split(' ')[0]}</span>
                  <span className="flex gap-0.5">
                    {(['blankets', 'jackets', 'coats'] as BundleCategory[]).map((cat) => (
                      <span
                        key={cat}
                        className="w-2 h-2 rounded-sm inline-block"
                        style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                      />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Camera / Role Switcher */}
        <div className="pointer-events-auto rounded-2xl border border-slate-700/70 bg-slate-900/75 p-1 flex items-center gap-1 backdrop-blur-md">
          {([1, 2, 3] as RoleId[]).map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition ${
                !freeCam && role === r
                  ? 'bg-gradient-to-br from-sky-400 to-cyan-500 text-slate-950 font-extrabold shadow-lg shadow-sky-500/30'
                  : 'text-slate-200 hover:bg-slate-800/70'
              }`}
            >
              {ROLE_LABELS[r]}
            </button>
          ))}
          <button
            onClick={toggleFreeCam}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition ${
              freeCam
                ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 font-extrabold shadow-lg shadow-amber-500/30'
                : 'text-amber-300 hover:bg-slate-800/70'
            }`}
            title="Toggle Free Cam (4 or F)"
          >
            [4] Free Cam
          </button>
        </div>

        {/* Room Code, Seed + Regen, Audio */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {meta.coldWaveActive && (
            <div className="animate-pulse rounded-xl border border-rose-500/70 bg-rose-950/90 px-2.5 py-1.5 text-[11px] font-bold text-rose-200">
              COLD WAVE 2x
            </div>
          )}
          <button
            onClick={() => {
              void navigator.clipboard?.writeText(roomId);
              useGameStore.getState().pushToast(`Copied room code ${roomId}`, 'info');
            }}
            className="rounded-xl border border-slate-700 bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-mono font-bold text-sky-300 hover:bg-slate-800"
            title="Copy Room Code"
          >
            {roomId}
          </button>
          <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/75 px-2.5 py-1.5">
            <span className="text-[10px] text-slate-400 uppercase font-bold">Seed</span>
            <span className="font-mono text-[11px] text-sky-300 font-bold">{seed}</span>
            <button
              onClick={() => void regenWorld()}
              className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/35 hover:bg-sky-400 hover:text-slate-950 transition"
            >
              Regen
            </button>
          </div>
          <button
            onClick={toggleMute}
            className="rounded-xl border border-slate-700 bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
        </div>
      </div>

      {/* TOASTS — tucked neatly under the top bar */}
      <div className="flex flex-col items-center gap-1.5 mt-2 mb-auto">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold shadow-xl border backdrop-blur-md ${
              t.kind === 'error'
                ? 'border-rose-500/70 bg-rose-950/90 text-rose-200'
                : t.kind === 'warn'
                  ? 'border-amber-400/60 bg-amber-950/90 text-amber-200'
                  : t.kind === 'success'
                    ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200'
                    : 'border-sky-400/50 bg-slate-900/90 text-sky-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* BOTTOM ROW */}
      <div className="flex items-end justify-between gap-3 w-full">
        <MiniMapRadar layout={layout} />

        {/* Bottom-Center Dock: Role Panels, Free Cam Inspector, Prompts & Controls */}
        <div className="flex flex-col items-center gap-1.5 mb-0.5 max-w-2xl">
          {!freeCam && hudMetrics.actionPrompt && (
            <div className="rounded-full border border-amber-400/55 bg-slate-900/85 px-4 py-1.5 text-xs sm:text-sm font-bold text-amber-300 backdrop-blur-md shadow-lg">
              {hudMetrics.actionPrompt}
            </div>
          )}

          {freeCam && (
            <div className="pointer-events-auto rounded-2xl border border-amber-400/45 bg-slate-900/90 px-3 py-2 backdrop-blur-md space-y-1.5 shadow-xl">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-[10px] uppercase tracking-widest text-amber-300 font-extrabold">
                  Free Cam
                </span>
                <span className="font-mono text-[11px] text-slate-200">
                  {hudMetrics.freeCamReadout || 'Drag Look · WASD Fly · E/Q Up/Down'}
                </span>
                <button
                  onClick={toggleFreeCamFog}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                    freeCamFog
                      ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  }`}
                >
                  {freeCamFog ? 'Fog: ON' : 'Fog: OFF'}
                </button>
                <button
                  onClick={toggleFreeCam}
                  className="rounded-lg bg-slate-700 hover:bg-slate-600 px-2 py-0.5 text-[10px] font-bold text-white"
                >
                  Exit [F]
                </button>
              </div>
              <div className="flex flex-wrap justify-center gap-1 pt-1 border-t border-slate-800">
                {FREE_CAM_SPOTS.map((spot) => (
                  <button
                    key={spot.label}
                    onClick={() => teleportFreeCam(spot.x, spot.y, spot.z, spot.yaw, spot.pitch)}
                    className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-300 transition"
                  >
                    {spot.label}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-slate-400 text-center">
                Drag Look &bull; WASD Fly &bull; E/Space Up &bull; Q/C Down &bull; Shift Boost &bull; Scroll Speed
              </div>
            </div>
          )}

          {!freeCam && role === 1 && (
            <div className="pointer-events-auto rounded-2xl border border-cyan-400/40 bg-slate-900/85 px-4 py-2 backdrop-blur-md flex flex-wrap items-center justify-center gap-2.5 shadow-xl">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold">H0 Collection Hub Dock</div>
                <div className="text-[11px] text-slate-200">
                  Ready: <strong className="text-white font-mono">{readyBundles.length}</strong>/10 · Blocked:{' '}
                  <strong className="text-emerald-400 font-mono">{meta.conflictsAvoided}</strong>
                </div>
              </div>
              {(
                [
                  ['blankets', 'Q · Blanket', 'bg-amber-400 text-slate-950'],
                  ['jackets', 'W · Jacket', 'bg-teal-400 text-slate-950'],
                  ['coats', 'E · Kids Coat', 'bg-rose-400 text-slate-950'],
                ] as Array<[BundleCategory, string, string]>
              ).map(([cat, label, cls]) => (
                <button
                  key={cat}
                  onClick={() => void packBundle(cat)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${cls}`}
                >
                  + {label}
                </button>
              ))}
            </div>
          )}

          {!freeCam && role === 3 && (
            <div className="pointer-events-auto rounded-2xl border border-sky-400/35 bg-slate-900/85 px-3 py-2 backdrop-blur-md space-y-1.5 shadow-xl">
              <div className="flex flex-wrap justify-center gap-1.5">
                {shelters.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => void setPriority(s.id)}
                    className={`rounded-xl border px-2.5 py-1 text-left text-[11px] transition ${
                      meta.priorityShelterId === s.id
                        ? 'border-rose-400 bg-rose-950/75 text-white'
                        : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-bold">{s.name}</div>
                    <div className="text-[10px] text-slate-400">
                      Warmth {s.warmth}% · {s.status.toUpperCase()}
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800 text-[10px]">
                <span className="text-slate-400">Drag/Q/E to Orbit · Scroll to Zoom</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => void triggerEvent('WALKIN_FULL')}
                    className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-0.5 font-semibold text-emerald-300"
                  >
                    Trigger Walk-In Full
                  </button>
                  <button
                    onClick={() => void triggerEvent('COLD_WAVE')}
                    className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-0.5 font-semibold text-rose-300"
                  >
                    Trigger Cold Wave (2x)
                  </button>
                </div>
              </div>
            </div>
          )}

          {!freeCam && role === 2 && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-900/80 px-3 py-1.5 backdrop-blur-md">
              {readyBundles.slice(0, 3).map((b) => (
                <button
                  key={b.id}
                  onClick={() => void claimBundle(b.id, 'van')}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                    b.id === highlightedBundleId
                      ? 'border-white bg-amber-400 text-slate-950 animate-pulse'
                      : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-sky-400'
                  }`}
                >
                  Claim {b.category}
                </button>
              ))}
              {autoStockActive && (
                <span className="rounded-lg border border-cyan-400/45 bg-cyan-950/75 px-2 py-1 text-[10px] font-bold text-cyan-200">
                  AUTO-STOCK
                </span>
              )}
            </div>
          )}

          {!freeCam && (
            <div className="hidden md:flex rounded-xl border border-slate-700/70 bg-slate-900/75 px-3 py-1 text-[10px] text-slate-300 items-center gap-2.5 backdrop-blur-md">
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">WASD</kbd> Move
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">E</kbd> Enter/Exit/Claim
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">Shift+E</kbd> Repair Tire
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">Space</kbd> Horn
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">Drag/Scroll</kbd> Cam
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">M</kbd> Map
              </span>
              <span className="opacity-40">&bull;</span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white font-bold">1/2/3/4</kbd> Cameras
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right: Speedometer, Tires, 6-Slot Cargo, Stability */}
        <div className="pointer-events-auto rounded-2xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2.5 min-w-[180px] sm:min-w-[215px] space-y-2 backdrop-blur-md shadow-xl">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-2xl sm:text-3xl font-extrabold font-mono text-white">{hudMetrics.speedMph}</span>
              <span className="text-[10px] text-slate-400 ml-1 uppercase font-semibold">mph</span>
            </div>
            <div
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                flatTire
                  ? 'bg-rose-500/25 text-rose-300 border-rose-500/50 animate-pulse'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
              }`}
            >
              {flatTire ? 'FLAT TIRE' : 'TIRES OK'}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[9px] uppercase font-bold text-slate-400 mb-1">
              <span>Van Cargo</span>
              <span className="font-mono text-sky-300">
                {vanCargo.length}/{MAX_VAN_CARGO}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: MAX_VAN_CARGO }).map((_, i) => {
                const b = vanCargo[i];
                return (
                  <div
                    key={i}
                    className="h-3 rounded-sm border border-slate-700"
                    style={b ? { backgroundColor: CATEGORY_COLORS[b.category] } : undefined}
                  />
                );
              })}
            </div>
          </div>

          {mode === 'onFoot' && (
            <div>
              <div className="flex justify-between text-[9px] uppercase font-bold text-slate-400 mb-1">
                <span>In Arms</span>
                <span className="font-mono text-amber-300">
                  {footCargo.length}/{MAX_FOOT_CARGO}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {Array.from({ length: MAX_FOOT_CARGO }).map((_, i) => {
                  const b = footCargo[i];
                  return (
                    <div
                      key={i}
                      className="h-2.5 rounded-sm border border-slate-700"
                      style={b ? { backgroundColor: CATEGORY_COLORS[b.category] } : undefined}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="flex justify-between text-[9px] uppercase font-bold text-slate-400 mb-0.5">
              <span>Stability</span>
              <span className="font-mono">{hudMetrics.wobblePct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hudMetrics.wobblePct > 70 ? 'bg-rose-500' : hudMetrics.wobblePct > 35 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${hudMetrics.wobblePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Radial SVG Tire Repair Progress Ring */}
      {hudMetrics.repairPct > 0 && (
        <div className="fixed inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="rounded-full border border-amber-400/60 bg-slate-900/90 p-3 flex flex-col items-center justify-center backdrop-blur-md">
            <svg width="88" height="88" className="-rotate-90">
              <circle cx="44" cy="44" r="36" stroke="rgba(148,163,184,0.25)" strokeWidth="8" fill="none" />
              <circle
                cx="44"
                cy="44"
                r="36"
                stroke="#f59e0b"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="226.2"
                strokeDashoffset={repairDashOffset}
              />
            </svg>
            <div className="absolute text-[10px] font-extrabold uppercase tracking-wider text-amber-300 text-center">
              Patching
              <br />
              <span className="font-mono text-xs text-white">{hudMetrics.repairPct}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Atomic Mid-Route Reroute Prompt */}
      {reroutePrompt && (
        <div className="pointer-events-auto fixed inset-x-0 top-24 mx-auto max-w-md rounded-2xl border border-amber-400 bg-slate-900/95 p-4 shadow-2xl z-30">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Sudden Walk-In Donation · Atomic Reroute
          </div>
          <p className="mt-1 text-sm text-slate-200">
            <strong>{reroutePrompt.fullShelterName}</strong> is now FULL! Reroute atomically via DynamoDB transaction:
          </p>
          <div className="mt-3 flex gap-2">
            {shelters
              .filter((s) => s.id !== reroutePrompt.fullShelterId && s.status !== 'full')
              .map((s) => (
                <button
                  key={s.id}
                  onClick={() => void rerouteCarry(s.id)}
                  className="flex-1 rounded-lg bg-amber-500 hover:bg-amber-400 py-2 text-xs font-bold text-slate-950"
                >
                  Reroute → {s.name.split(' ')[0]}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Shift Summary & Leaderboard Modal */}
      {meta.status === 'ended' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/95 p-6 shadow-2xl">
            <div className="text-xs font-semibold uppercase tracking-widest text-sky-400">Shift Complete</div>
            <h2 className="mt-1 text-2xl font-bold text-white">Winter Relief Summary</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-slate-800/80 p-3">
                <div className="text-xs text-slate-400">Warmth Saved</div>
                <div className="text-xl font-bold text-amber-400">{totalScore}</div>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <div className="text-xs text-slate-400">Deliveries</div>
                <div className="text-xl font-bold text-sky-400">{totalDeliveries}</div>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <div className="text-xs text-slate-400">Conflicts Blocked</div>
                <div className="text-xl font-bold text-emerald-400">{meta.conflictsAvoided}</div>
              </div>
            </div>

            {leaderboard.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Live Leaderboard
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {leaderboard.slice(0, 5).map((entry, idx) => (
                    <div
                      key={`${entry.roomId}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-slate-800/60 px-3 py-1.5 text-xs"
                    >
                      <span className="text-slate-200">
                        #{idx + 1} {entry.teamName}
                      </span>
                      <span className="font-mono font-bold text-amber-400">{entry.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={resetToLobby}
              className="mt-5 w-full rounded-lg bg-sky-500 hover:bg-sky-400 py-2.5 text-sm font-bold text-slate-950"
            >
              Play Another Shift
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
