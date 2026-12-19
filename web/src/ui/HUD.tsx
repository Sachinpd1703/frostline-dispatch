import { useEffect, useState } from 'react';
import { isLiveAwsMode } from '../api/client';
import { useGameStore } from '../store/gameStore';
import type { BundleCategory, RoleId } from '../types/game';

const ROLE_LABELS: Record<RoleId, { title: string; hint: string }> = {
  1: { title: '1 · Supply Team', hint: 'Pack donations onto the Ready Board (Q/W/E)' },
  2: { title: '2 · Volunteer', hint: 'Claim a bundle, drive (WASD) or toggle Auto-Drive' },
  3: { title: '3 · Dispatcher', hint: 'Pin urgent shelters & manage Cold Wave surges' },
};

export function HUD() {
  const roomId = useGameStore((s) => s.roomId);
  const role = useGameStore((s) => s.role);
  const meta = useGameStore((s) => s.meta);
  const shelters = useGameStore((s) => s.shelters);
  const bundles = useGameStore((s) => s.bundles);
  const autoDrive = useGameStore((s) => s.autoDrive);
  const carryingBundleId = useGameStore((s) => s.carryingBundleId);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const reroutePrompt = useGameStore((s) => s.reroutePrompt);
  const toasts = useGameStore((s) => s.toasts);
  const muted = useGameStore((s) => s.muted);
  const leaderboard = useGameStore((s) => s.leaderboard);

  const setRole = useGameStore((s) => s.setRole);
  const setAutoDrive = useGameStore((s) => s.setAutoDrive);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startOrJoinRoom = useGameStore((s) => s.startOrJoinRoom);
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

  // Smooth 1s HUD countdown tick
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  // Keyboard shortcuts: 1/2/3 role switch, Q/W/E quick pack
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!useGameStore.getState().roomId) return;
      const k = e.key.toLowerCase();
      if (k === '1') setRole(1);
      else if (k === '2') setRole(2);
      else if (k === '3') setRole(3);
      else if (useGameStore.getState().role === 1) {
        if (k === 'q') void packBundle('blankets');
        else if (k === 'w') void packBundle('jackets');
        else if (k === 'e') void packBundle('coats');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setRole, packBundle]);

  // Auto-submit score when shift ends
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
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-900/95 p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Winter Hacks · 3D Co-op
            </span>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300 border border-slate-700">
              {isLiveAwsMode() ? 'AWS DynamoDB Live' : 'Local 2-Tab Sync'}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Frostline Dispatch</h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Coordinate winter relief across a 3D snow-covered town. Pack donations, race to claim bundles, and deliver
            before warmth drops to zero.
          </p>

          <div className="mt-5 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Your Callsign</label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                placeholder="Volunteer 1"
              />
            </div>

            <button
              onClick={() => void startOrJoinRoom(undefined, playerName)}
              className="w-full rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2.5 text-sm transition"
            >
              Start New 3-Min Shift
            </button>

            <div className="flex gap-2 pt-2 border-t border-slate-800">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE (e.g. A7K9P2)"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm uppercase text-white focus:border-sky-500 focus:outline-none"
              />
              <button
                onClick={() => joinCode.trim() && void startOrJoinRoom(joinCode.trim(), playerName)}
                className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-4 py-2 text-sm font-medium text-white transition"
              >
                Join
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const remainingSec = Math.max(0, Math.ceil((meta.endsAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, '0');
  const readyBundles = bundles.filter((b) => b.status === 'ready');
  const carriedBundle = bundles.find((b) => b.id === carryingBundleId) || null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-900/85 px-4 py-2.5 backdrop-blur-md">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Room</div>
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(roomId);
                useGameStore.getState().pushToast(`Copied room code ${roomId}`, 'info');
              }}
              className="font-mono text-sm font-bold text-sky-400 hover:underline"
              title="Copy room code"
            >
              {roomId}
            </button>
          </div>
          <div className="h-7 w-px bg-slate-700" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Shift Timer</div>
            <div className={`font-mono text-lg font-bold ${remainingSec < 30 ? 'text-rose-400' : 'text-white'}`}>
              {mins}:{secs}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-700" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Warmth Saved</div>
            <div className="font-mono text-lg font-bold text-amber-400">{meta.score}</div>
          </div>
          <div className="h-7 w-px bg-slate-700" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Conflicts Blocked</div>
            <div className="font-mono text-lg font-bold text-emerald-400">{meta.conflictsAvoided}</div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {meta.coldWaveActive && (
            <div className="animate-pulse rounded-xl border border-rose-500/70 bg-rose-950/90 px-3.5 py-2 text-xs font-bold text-rose-200">
              COLD WAVE SURGE · 2x BONUS ACTIVE
            </div>
          )}
          <button
            onClick={toggleMute}
            className="rounded-xl border border-slate-700 bg-slate-900/85 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            {muted ? 'Audio: Off' : 'Audio: On'}
          </button>
        </div>
      </div>

      {/* Event Ticker & Toasts */}
      <div className="flex flex-col items-center gap-2">
        {meta.lastEventText && (
          <div className="rounded-full border border-slate-700/80 bg-slate-900/80 px-4 py-1 text-xs text-slate-200 backdrop-blur">
            {meta.lastEventText}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-lg ${
                t.kind === 'error'
                  ? 'bg-rose-600 text-white'
                  : t.kind === 'warn'
                    ? 'bg-amber-500 text-slate-950'
                    : t.kind === 'success'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-100'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Controls & Role Panel */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-end md:justify-between">
        {/* Role Switcher */}
        <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/85 p-3 backdrop-blur-md">
          <div className="flex gap-1.5">
            {([1, 2, 3] as RoleId[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  role === r ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {ROLE_LABELS[r].title}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-slate-400">{ROLE_LABELS[role].hint}</div>
        </div>

        {/* Role Action Panel */}
        <div className="pointer-events-auto rounded-xl border border-slate-700/70 bg-slate-900/90 p-3 backdrop-blur-md max-w-xl w-full md:w-auto">
          {role === 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['blankets', 'Q · Blankets', 'bg-amber-500 text-slate-950'],
                  ['jackets', 'W · Adult Jackets', 'bg-teal-400 text-slate-950'],
                  ['coats', 'E · Kids Coats', 'bg-rose-400 text-slate-950'],
                ] as Array<[BundleCategory, string, string]>
              ).map(([cat, label, cls]) => (
                <button
                  key={cat}
                  onClick={() => void packBundle(cat)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold hover:opacity-90 transition ${cls}`}
                >
                  + {label}
                </button>
              ))}
              <span className="ml-2 text-xs text-slate-300">Ready on Dock: {readyBundles.length}</span>
            </div>
          )}

          {role === 2 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
                  {carriedBundle
                    ? `Carrying ${carriedBundle.category.toUpperCase()} → ${carriedBundle.targetShelterId.toUpperCase()}`
                    : `Ready Board (${readyBundles.length} available)`}
                </span>
                {carriedBundle && (
                  <button
                    onClick={() => setAutoDrive(!autoDrive)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      autoDrive ? 'bg-emerald-500 text-slate-950' : 'bg-sky-500 text-slate-950'
                    }`}
                  >
                    {autoDrive ? 'Auto-Drive: ON' : 'Auto-Drive to Shelter'}
                  </button>
                )}
              </div>
              {!carriedBundle && (
                <div className="flex flex-wrap gap-1.5">
                  {readyBundles.length === 0 ? (
                    <span className="text-xs text-slate-400">No bundles ready — press 1 to pack at Hub!</span>
                  ) : (
                    readyBundles.slice(0, 5).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => void claimBundle(b.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          b.id === highlightedBundleId
                            ? 'border-white bg-amber-400 text-slate-950 animate-pulse'
                            : 'border-slate-600 bg-slate-800 text-white hover:border-sky-400'
                        }`}
                      >
                        Claim {b.category}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {role === 3 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {shelters.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => void setPriority(s.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                      meta.priorityShelterId === s.id
                        ? 'border-rose-400 bg-rose-950/70 text-white'
                        : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-[11px] text-slate-400">
                      Warmth {s.warmth}% · {s.status.toUpperCase()}
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex gap-2 pt-1 border-t border-slate-800">
                <span className="text-[11px] text-slate-400 self-center">Demo Triggers:</span>
                <button
                  onClick={() => void triggerEvent('WALKIN_FULL')}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-emerald-300"
                >
                  Trigger Walk-In Full
                </button>
                <button
                  onClick={() => void triggerEvent('COLD_WAVE')}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-rose-300"
                >
                  Trigger Cold Wave (2x)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Atomic Mid-Route Reroute Prompt */}
      {reroutePrompt && (
        <div className="pointer-events-auto fixed inset-x-0 top-24 mx-auto max-w-md rounded-2xl border border-amber-400 bg-slate-900/95 p-4 shadow-2xl">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Sudden Walk-In Donation · Atomic Reroute
          </div>
          <p className="mt-1 text-sm text-slate-200">
            <strong>{reroutePrompt.fullShelterName}</strong> is now FULL! Reroute your bundle atomically via DynamoDB
            transaction:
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
                <div className="text-xl font-bold text-amber-400">{meta.score}</div>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <div className="text-xs text-slate-400">Deliveries</div>
                <div className="text-xl font-bold text-sky-400">{meta.peopleWarmed}</div>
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
