import { useEffect, useState } from 'react';
import { CATEGORY_COLORS, NODES, type WorldLayout } from '../scene/worldGen';
import { getShiftEpilogue, LOBBY_STORY_LINES } from '../story/storyContent';
import { MAX_FOOT_CARGO, MAX_VAN_CARGO, useGameStore } from '../store/gameStore';
import { useDevToolsStore } from '../store/devToolsStore';
import { useSocialStore } from '../store/socialStore';
import type { BundleCategory, RoleId } from '../types/game';
import { AuthModal } from './AuthModal';
import { DevToolsPanel } from './DevToolsPanel';
import { FriendsDrawer } from './FriendsDrawer';
import { InviteBanner } from './InviteBanner';
import { MiniMapRadar } from './MiniMapRadar';
import { ModelViewerModal } from './ModelViewerModal';
import { RadioDialogue } from './RadioDialogue';
import { DispatcherDashboard, SupplyDashboard } from './RoleDashboards';

const ROLE_LABELS: Record<RoleId, string> = {
  1: '1 Supply',
  2: '2 Volunteer',
  3: '3 Dispatcher',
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

const CONTROLS_REF: Array<[string, string]> = [
  ['WASD', 'Move / Drive'],
  ['E', 'Enter · Exit · Claim'],
  ['Shift + E', 'Repair Flat Tire'],
  ['R', 'Unstuck to Road'],
  ['Space', 'Horn / Scare Chors'],
  ['Drag / Scroll', 'Camera Orbit / Zoom'],
  ['M', 'Full Town Map'],
  ['1 / 2 / 3 / 4', 'Roles & Free Cam'],
];

function FreeCamToolbar({
  readout,
  fogOn,
  exitLabel,
  onToggleFog,
  onExit,
  onTeleport,
}: {
  readout: string;
  fogOn: boolean;
  exitLabel: string;
  onToggleFog: () => void;
  onExit: () => void;
  onTeleport: (x: number, y: number, z: number, yaw: number, pitch: number) => void;
}) {
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1.5">
      <div className="hud-surface flex flex-wrap items-center justify-center gap-3 px-3.5 py-1.5 text-[11px]">
        <span className="font-semibold uppercase tracking-[0.14em] text-amber-400">Free Cam</span>
        <span className="h-3 w-px bg-slate-600/60" />
        <span className="font-mono tabular-nums text-slate-200">
          {readout || 'Drag Look · WASD Fly · E/Q Up/Down'}
        </span>
        <span className="h-3 w-px bg-slate-600/60" />
        <button
          type="button"
          onClick={onToggleFog}
          className={`text-[11px] font-medium transition ${
            fogOn ? 'text-slate-300 hover:text-white' : 'text-amber-300 hover:text-amber-200'
          }`}
        >
          Fog {fogOn ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={() => useDevToolsStore.getState().toggleOpen()}
          className="text-[11px] font-medium text-sky-300 hover:text-sky-200 transition"
        >
          Dev Tools
        </button>
        <button
          type="button"
          onClick={onExit}
          className="border-b border-amber-400/70 text-[11px] font-semibold text-white hover:text-amber-300 transition"
        >
          {exitLabel}
        </button>
      </div>
      <div className="hud-text-shadow flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-2 text-[10px] tracking-wide text-slate-300">
        {FREE_CAM_SPOTS.map((spot) => (
          <button
            key={spot.label}
            type="button"
            onClick={() => onTeleport(spot.x, spot.y, spot.z, spot.yaw, spot.pitch)}
            className="hover:text-amber-300 transition"
          >
            {spot.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function HUD({ layout }: { layout: WorldLayout }) {
  const seed = useGameStore((s) => s.seed);
  const roomId = useGameStore((s) => s.roomId);
  const role = useGameStore((s) => s.role);
  const mode = useGameStore((s) => s.mode);
  const meta = useGameStore((s) => s.meta);
  const shelters = useGameStore((s) => s.shelters);
  const players = useGameStore((s) => s.players);
  const bundles = useGameStore((s) => s.bundles);
  const vanCargo = useGameStore((s) => s.vanCargo);
  const footCargo = useGameStore((s) => s.footCargo);
  const flatTire = useGameStore((s) => s.flatTire);
  const localBonusScore = useGameStore((s) => s.localBonusScore);
  const localDeliveries = useGameStore((s) => s.localDeliveries);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const reroutePrompt = useGameStore((s) => s.reroutePrompt);
  const toasts = useGameStore((s) => s.toasts);
  const muted = useGameStore((s) => s.muted);
  const audioMix = useGameStore((s) => s.audioMix);
  const setAudioMix = useGameStore((s) => s.setAudioMix);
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
  const mapExpanded = useGameStore((s) => s.mapExpanded);
  const modelViewerOpen = useGameStore((s) => s.modelViewerOpen);
  const setModelViewerOpen = useGameStore((s) => s.setModelViewerOpen);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startOrJoinRoom = useGameStore((s) => s.startOrJoinRoom);
  const startRoomShift = useGameStore((s) => s.startRoomShift);
  const regenWorld = useGameStore((s) => s.regenWorld);
  const packBundle = useGameStore((s) => s.packBundle);
  const claimBundle = useGameStore((s) => s.claimBundle);
  const rerouteCarry = useGameStore((s) => s.rerouteCarry);
  const submitScore = useGameStore((s) => s.submitScore);
  const resetToLobby = useGameStore((s) => s.resetToLobby);

  const [joinCode, setJoinCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('room')?.toUpperCase() || '';
  });
  const socialUser = useSocialStore((s) => s.user);
  const socialFriends = useSocialStore((s) => s.friends);
  const incomingReqs = useSocialStore((s) => s.incomingRequests);
  const setAuthModalOpen = useSocialStore((s) => s.setAuthModalOpen);
  const toggleFriendsDrawer = useSocialStore((s) => s.toggleDrawer);
  const sendFriendInvite = useSocialStore((s) => s.sendInvite);
  const [playerName, setPlayerName] = useState('Volunteer 1');

  useEffect(() => {
    if (socialUser?.username) setPlayerName(socialUser.username);
  }, [socialUser?.username]);
  const [now, setNow] = useState(Date.now());
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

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
      if (e.code === 'Escape') {
        if (useGameStore.getState().modelViewerOpen) {
          setModelViewerOpen(false);
          return;
        }
        if (useGameStore.getState().mapExpanded) {
          setMapExpanded(false);
          return;
        }
        setMenuOpen(false);
        setAudioOpen(false);
        setConfirmExit(false);
        return;
      }
      if (k === '4' || k === 'f') {
        toggleFreeCam();
        return;
      }
      if (e.key === '?') {
        setMenuOpen((prev) => !prev);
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

  // LOBBY & PRE-SHIFT FREE CAM
  if (!roomId || !meta) {
    if (freeCam) {
      return (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-end justify-between gap-4 px-4 pb-3 sm:px-5 sm:pb-4">
          <div className="hud-scrim-bottom fixed inset-x-0 bottom-0 h-32 -z-10" />
          <MiniMapRadar layout={layout} />
          <div className="mx-auto">
            <FreeCamToolbar
              readout={hudMetrics.freeCamReadout}
              fogOn={freeCamFog}
              exitLabel="Back [F]"
              onToggleFog={toggleFreeCamFog}
              onExit={toggleFreeCam}
              onTeleport={teleportFreeCam}
            />
          </div>
          <div className="hidden sm:block w-[172px]" />
          <DevToolsPanel />
          {modelViewerOpen && <ModelViewerModal />}
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060b16]/65 p-6">
        {/* Top-Right Account & Friends Trigger */}
        <div className="pointer-events-auto fixed right-5 top-4 z-40 flex items-center gap-3 text-xs">
          {socialUser ? (
            <button
              type="button"
              onClick={toggleFriendsDrawer}
              className="hud-surface flex items-center gap-2 px-3 py-1.5 text-[11px] font-medium text-slate-100 hover:border-amber-400/60 transition"
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: socialUser.color }}
              />
              <span className="font-mono">{socialUser.tag}</span>
              <span className="text-slate-400">· Friends</span>
              {incomingReqs.length > 0 && (
                <span className="rounded-[2px] bg-amber-400 px-1 text-[9px] font-bold text-slate-950">
                  {incomingReqs.length}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hud-surface px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-400/60 hover:text-white transition"
            >
              Sign In / Friends
            </button>
          )}
        </div>
        <InviteBanner />
        <FriendsDrawer />
        <AuthModal />
        {toasts.length > 0 && (
          <div className="pointer-events-none fixed top-5 inset-x-0 flex flex-col items-center gap-1 z-50">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`border-l-2 bg-[#09101d]/92 px-3 py-1.5 text-xs font-medium ${
                  t.kind === 'error'
                    ? 'border-rose-400 text-rose-200'
                    : t.kind === 'warn'
                      ? 'border-amber-400 text-amber-200'
                      : t.kind === 'success'
                        ? 'border-emerald-400 text-emerald-200'
                        : 'border-slate-300 text-slate-100'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        )}
        <div className="w-full max-w-sm">
          <h1 className="hud-text-shadow text-4xl font-semibold tracking-tight text-slate-50">
            Frostline Dispatch
          </h1>
          <p className="hud-text-shadow mt-1.5 text-sm text-slate-300">
            Winter relief logistics · 5:00 shift
          </p>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setStoryOpen((prev) => !prev)}
              className="hud-text-shadow text-[11px] font-medium text-amber-300/90 hover:text-amber-200 transition"
            >
              {storyOpen ? 'Hide Story' : 'Why We Drive'}
            </button>
            {storyOpen && (
              <div className="hud-surface mt-2 border-l-2 border-l-amber-400 px-3 py-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-200">
                {LOBBY_STORY_LINES.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            )}
          </div>

          <div className="mt-7 space-y-4 border-t border-slate-400/20 pt-5">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                Callsign
              </label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-[2px] border border-slate-400/25 bg-[#09101d]/85 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-slate-200 focus:outline-none"
                placeholder="Volunteer 1"
              />
            </div>

            <button
              type="button"
              onClick={() => void startOrJoinRoom(undefined, playerName)}
              className="w-full rounded-[2px] bg-slate-100 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white transition"
            >
              Start Shift
            </button>

            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Room code"
                className="flex-1 rounded-[2px] border border-slate-400/25 bg-[#09101d]/85 px-3 py-2 text-xs font-mono uppercase tracking-wider text-slate-100 placeholder-slate-500 focus:border-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => joinCode.trim() && void startOrJoinRoom(joinCode.trim(), playerName)}
                className="rounded-[2px] border border-slate-400/30 bg-[#09101d]/75 px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-200 hover:text-white transition"
              >
                Join
              </button>
            </div>

            <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={toggleFreeCam}
                  className="hud-text-shadow text-amber-300/90 hover:text-amber-200 border-b border-transparent hover:border-amber-300/60 pb-0.5 transition"
                >
                  Inspect Map [F]
                </button>
                <button
                  type="button"
                  onClick={() => setModelViewerOpen(true)}
                  className="hud-text-shadow text-slate-200 hover:text-amber-200 border-b border-transparent hover:border-amber-300/60 pb-0.5 transition"
                >
                  View Models
                </button>
              </div>
              <span className="text-[11px] text-slate-500">WASD · E · M</span>
            </div>
          </div>
        </div>
        <ModelViewerModal />
      </div>
    );
  }

  const copyInviteLink = (code: string) => {
    const url = `${window.location.origin}/?room=${encodeURIComponent(code)}`;
    void navigator.clipboard?.writeText(url);
    useGameStore.getState().pushToast(`Copied invite link for ${code}!`, 'success');
  };

  // IN-GAME HUD
  const remainingSec = meta.status === 'lobby' ? 300 : Math.max(0, Math.ceil((meta.endsAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, '0');
  const readyBundles = bundles.filter((b) => b.status === 'ready');
  const totalScore = meta.score + localBonusScore;
  const totalDeliveries = Math.max(meta.peopleWarmed, localDeliveries);
  const repairDashOffset = 226.2 * (1 - hudMetrics.repairPct / 100);
  const rankedPlayers = [...players].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  // WAITING ROOM LOBBY (before host clicks Begin Shift)
  if (meta.status === 'lobby') {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060b16]/65 p-6">
        <div className="hud-surface w-full max-w-md p-6 shadow-2xl space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
                Room Lobby
              </div>
              <div className="mt-1 font-mono text-3xl font-bold tracking-[0.18em] text-white">
                {roomId}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyInviteLink(roomId)}
              className="rounded-[2px] border border-amber-400/50 px-3 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-400/15 transition"
            >
              Copy Invite Link
            </button>
          </div>

          <div className="border-t border-slate-400/15 pt-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-slate-400">
              <span>Players Joined</span>
              <span className="font-mono text-slate-200">{players.length}</span>
            </div>
            <div className="divide-y divide-slate-400/10 max-h-40 overflow-y-auto">
              {players.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-100">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: p.color || '#38bdf8' }}
                    />
                    <span className="font-medium">{p.name}</span>
                    {p.id === meta.hostPlayerId && (
                      <span className="text-[9px] uppercase tracking-wider text-amber-400">Host</span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400">{ROLE_LABELS[p.role]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => void startRoomShift()}
              className="flex-1 rounded-[2px] bg-slate-100 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white transition"
            >
              Begin Shift (5:00)
            </button>
            <button
              type="button"
              onClick={resetToLobby}
              className="rounded-[2px] border border-slate-500/35 px-4 py-2.5 text-xs text-slate-300 hover:text-white transition"
            >
              Leave
            </button>
          </div>

          {socialUser && socialFriends.length > 0 && (
            <div className="border-t border-slate-400/15 pt-3 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                Quick Invite Friends
              </div>
              <div className="flex flex-wrap gap-1.5">
                {socialFriends.slice(0, 6).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => void sendFriendInvite(f.id, roomId, f.username)}
                    className="flex items-center gap-1.5 rounded-[2px] border border-slate-500/35 px-2 py-1 text-[10.5px] text-slate-200 hover:border-amber-400 hover:text-amber-200 transition"
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        f.status === 'online'
                          ? 'bg-emerald-400'
                          : f.status === 'in_room'
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                      }`}
                    />
                    {f.username}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-[10.5px] leading-relaxed text-slate-400">
            Share the invite link or room code with friends on the same Wi-Fi/Hotspot. Everyone who joins competes for the top score while warming the town!
          </p>
        </div>
        <FriendsDrawer />
        <AuthModal />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Subtle Top & Bottom Edge Scrims for Legibility */}
      <div className="hud-scrim-top fixed inset-x-0 top-0 h-20 -z-10" />
      <div className="hud-scrim-bottom fixed inset-x-0 bottom-0 h-32 -z-10" />

      {/* TOP BAR */}
      <header className="relative flex items-start justify-between gap-4 px-4 pt-3 sm:px-5 sm:pt-3.5">
        {/* Left: Timer + Warmth + Delivered inline */}
        <div className="hud-text-shadow flex items-baseline gap-4 text-slate-200">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Shift</span>
            <span
              className={`font-mono text-lg font-semibold tabular-nums leading-none ${
                remainingSec < 30 ? 'text-rose-400' : 'text-slate-50'
              }`}
            >
              {mins}:{secs}
            </span>
          </div>
          <span className="h-3.5 w-px self-center bg-slate-400/25" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Warmth</span>
            <span className="font-mono text-base font-semibold tabular-nums leading-none text-amber-400">
              {totalScore}
            </span>
          </div>
          <div className="hidden sm:flex items-baseline gap-1.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Delivered</span>
            <span className="font-mono text-base font-semibold tabular-nums leading-none text-slate-100">
              {totalDeliveries}
            </span>
          </div>
        </div>

        {/* Center: Plain Underline Tabs */}
        <nav className="pointer-events-auto hud-text-shadow flex items-center gap-4 sm:gap-5">
          {([1, 2, 3] as RoleId[]).map((r) => {
            const active = !freeCam && role === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`border-b-2 pb-1 text-xs transition ${
                  active
                    ? 'border-slate-100 font-semibold text-white'
                    : 'border-transparent font-medium text-slate-400 hover:text-slate-200'
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleFreeCam}
            title="Toggle Free Cam (4 or F)"
            className={`border-b-2 pb-1 text-xs transition ${
              freeCam
                ? 'border-amber-400 font-semibold text-amber-300'
                : 'border-transparent font-medium text-amber-300/75 hover:text-amber-200'
            }`}
          >
            4 Free Cam
          </button>
        </nav>

        {/* Right: Cold Wave (only when active) + Audio + Menu Popover */}
        <div className="pointer-events-auto relative flex items-center gap-4">
          {meta.coldWaveActive && (
            <span className="hud-text-shadow text-[11px] font-semibold uppercase tracking-[0.12em] text-rose-400 animate-pulse">
              Cold Wave ×2
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setAudioOpen(false);
              setMenuOpen(false);
              if (socialUser) toggleFriendsDrawer();
              else setAuthModalOpen(true);
            }}
            className="hud-text-shadow flex items-center gap-1 border-b-2 border-transparent pb-0.5 text-xs font-medium text-slate-300 hover:text-white transition"
            title="Friends & Invites"
          >
            <span>{socialUser ? 'Friends' : 'Sign In'}</span>
            {incomingReqs.length > 0 && (
              <span className="rounded-[2px] bg-amber-400 px-1 text-[9px] font-bold text-slate-950">
                {incomingReqs.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setAudioOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            className={`hud-text-shadow border-b-2 pb-0.5 text-xs font-medium transition ${
              audioOpen
                ? 'border-amber-400 text-amber-300'
                : muted
                  ? 'border-transparent text-rose-300/85 hover:text-rose-200'
                  : 'border-transparent text-slate-300 hover:text-white'
            }`}
            title="Sound, Music & Ambience Mix"
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setAudioOpen(false);
            }}
            className={`hud-text-shadow border-b-2 pb-0.5 text-xs font-medium transition ${
              menuOpen
                ? 'border-slate-100 text-white'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
            title="Room, Shelters & Controls (?)"
          >
            Menu
          </button>

          {audioOpen && (
            <div className="hud-surface absolute right-0 top-7 z-40 w-56 p-3.5 text-xs text-slate-200 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Alpine Audio
                </span>
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`border-b pb-0.5 text-[10px] font-semibold uppercase tracking-wider transition ${
                    muted
                      ? 'border-rose-400 text-rose-300 hover:text-rose-200'
                      : 'border-amber-400/70 text-amber-300 hover:text-amber-200'
                  }`}
                >
                  {muted ? 'Unmute' : 'Mute'}
                </button>
              </div>
              {([
                ['master', 'Master'],
                ['music', 'Music'],
                ['ambience', 'Ambience'],
                ['sfx', 'SFX'],
              ] as const).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {Math.round(audioMix[key] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(audioMix[key] * 100)}
                    onChange={(e) => setAudioMix({ [key]: Number(e.target.value) / 100 })}
                    className="hud-slider"
                    aria-label={`${label} volume`}
                  />
                </div>
              ))}
            </div>
          )}

          {menuOpen && (
            <div className="hud-surface absolute right-0 top-7 z-40 w-64 p-3.5 text-xs text-slate-200 shadow-2xl space-y-3.5">
              {/* Room & Seed */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Room</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(roomId);
                        useGameStore.getState().pushToast(`Copied room code ${roomId}`, 'info');
                      }}
                      className="font-mono font-semibold text-slate-100 hover:text-amber-300 transition"
                      title="Copy Room Code"
                    >
                      {roomId}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyInviteLink(roomId)}
                      className="border-b border-amber-400/60 text-[10px] text-amber-300 hover:text-amber-200 transition"
                    >
                      Invite
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Seed</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-300">{seed}</span>
                    <button
                      type="button"
                      onClick={() => void regenWorld()}
                      className="border-b border-slate-500 text-[10px] font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300 transition"
                    >
                      Regen
                    </button>
                  </div>
                </div>
              </div>

              {/* Shelters */}
              <div className="border-t border-slate-400/15 pt-2.5 space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Shelters</div>
                {shelters.map((s) => {
                  const urgent = s.status === 'critical' || s.warmth < 35;
                  return (
                    <div key={s.id} className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 text-slate-200">
                        <span
                          className={`inline-block h-1.5 w-1.5 rounded-full ${
                            s.status === 'full'
                              ? 'bg-emerald-400'
                              : urgent
                                ? 'bg-rose-400'
                                : 'bg-amber-400'
                          }`}
                        />
                        {s.name.split(' ')[0]}
                      </span>
                      <span className="flex items-center gap-2 font-mono tabular-nums text-[10px]">
                        <span className="flex gap-0.5">
                          {(['blankets', 'jackets', 'coats'] as BundleCategory[]).map((cat) => (
                            <span
                              key={cat}
                              className="inline-block h-1.5 w-1.5"
                              style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                            />
                          ))}
                        </span>
                        <span className={urgent ? 'text-rose-300' : 'text-slate-300'}>{s.warmth}%</span>
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Controls Reference */}
              <div className="border-t border-slate-400/15 pt-2.5 space-y-1">
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1">Controls</div>
                {CONTROLS_REF.map(([keyLabel, desc]) => (
                  <div key={keyLabel} className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-200">{keyLabel}</span>
                    <span className="text-slate-400">{desc}</span>
                  </div>
                ))}
              </div>

              {/* Model Viewer & Exit Shift */}
              <div className="border-t border-slate-400/15 pt-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    useGameStore.getState().unstuckToNearestRoad();
                  }}
                  className="w-full rounded-[2px] border border-sky-400/45 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-400/15 transition"
                >
                  Unstuck to Road [R]
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmExit(false);
                    setModelViewerOpen(true);
                  }}
                  className="w-full rounded-[2px] border border-amber-400/45 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-400/15 transition"
                >
                  Model Viewer
                </button>
                {!confirmExit ? (
                  <button
                    type="button"
                    onClick={() => setConfirmExit(true)}
                    className="w-full rounded-[2px] border border-slate-500/35 py-1.5 text-[11px] font-medium text-rose-300 hover:border-rose-400/60 hover:bg-rose-500/10 transition"
                  >
                    Exit Shift
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmExit(false);
                        setMenuOpen(false);
                        resetToLobby();
                      }}
                      className="rounded-[2px] border border-rose-400/70 bg-rose-500/20 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 transition"
                    >
                      Confirm Exit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmExit(false)}
                      className="rounded-[2px] border border-slate-500/35 py-1.5 text-[11px] text-slate-300 hover:text-white transition"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Live Multiplayer Race Scoreboard (shown when 2+ players in room) */}
      {!freeCam && players.length > 1 && meta.status === 'active' && (
        <div className="pointer-events-none fixed left-4 top-12 z-20 w-44 hud-surface px-2.5 py-2 space-y-1">
          <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Room Race
          </div>
          {rankedPlayers.slice(0, 5).map((p, idx) => (
            <div key={p.id} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 min-w-0 text-slate-100">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color || '#38bdf8' }}
                />
                <span className="truncate">
                  {idx === 0 ? '🏆 ' : ''}
                  {p.name}
                </span>
              </span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-amber-300">
                {p.score ?? 0}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* TOASTS — slim inline left-border notifications */}
      <div className="mt-2 mb-auto flex flex-col items-center gap-1">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`border-l-2 bg-[#09101d]/82 px-3 py-1 text-xs font-medium ${
              t.kind === 'error'
                ? 'border-rose-400 text-rose-200'
                : t.kind === 'warn'
                  ? 'border-amber-400 text-amber-200'
                  : t.kind === 'success'
                    ? 'border-emerald-400 text-emerald-200'
                    : 'border-slate-300 text-slate-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* BOTTOM ROW */}
      <div className="flex w-full items-end justify-between gap-4 px-4 pb-3 sm:px-5 sm:pb-4">
        <MiniMapRadar layout={layout} />

        {/* Bottom-Center: Bare Action Prompt + Single-Line Role / Free Cam Toolbar */}
        <div className="flex max-w-2xl flex-col items-center gap-2 pb-0.5">
          {!freeCam && hudMetrics.actionPrompt && (
            <div className="hud-text-shadow text-xs sm:text-sm font-semibold tracking-wide text-amber-300">
              {hudMetrics.actionPrompt}
            </div>
          )}

          {freeCam && (
            <FreeCamToolbar
              readout={hudMetrics.freeCamReadout}
              fogOn={freeCamFog}
              exitLabel="Exit [F]"
              onToggleFog={toggleFreeCamFog}
              onExit={toggleFreeCam}
              onTeleport={teleportFreeCam}
            />
          )}

          {!freeCam && role === 2 && hudMetrics.nearH0 && readyBundles.length > 0 && (
            <div className="pointer-events-auto hud-surface flex flex-wrap items-center justify-center gap-3 px-3.5 py-1.5 text-[11px]">
              {readyBundles.slice(0, 3).map((b) => {
                const isHl = b.id === highlightedBundleId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => void claimBundle(b.id, 'van')}
                    className={`flex items-center gap-1.5 border-b pb-0.5 font-medium transition ${
                      isHl
                        ? 'border-amber-400 text-amber-300'
                        : 'border-transparent text-slate-200 hover:border-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2"
                      style={{ backgroundColor: CATEGORY_COLORS[b.category] }}
                    />
                    Claim {b.category}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom-Right: Bare Typographic Readout */}
        <div className="hud-text-shadow flex min-w-[138px] sm:min-w-[162px] flex-col items-end gap-2">
          <div className="flex flex-col items-end">
            {flatTire && (
              <span className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-400 animate-pulse">
                Flat Tire · Shift+E
              </span>
            )}
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none text-slate-50">
                {hudMetrics.speedMph}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
                mph
              </span>
            </div>
          </div>

          <div className="w-full space-y-1.5">
            <div>
              <div className="mb-0.5 flex items-baseline justify-between text-[9px] uppercase tracking-[0.14em] text-slate-400">
                <span>Cargo</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {vanCargo.length}/{MAX_VAN_CARGO}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1">
                {Array.from({ length: MAX_VAN_CARGO }).map((_, i) => {
                  const b = vanCargo[i];
                  return (
                    <div
                      key={i}
                      className={`h-1.5 ${b ? '' : 'bg-slate-400/20'}`}
                      style={b ? { backgroundColor: CATEGORY_COLORS[b.category] } : undefined}
                    />
                  );
                })}
              </div>
            </div>

            {mode === 'onFoot' && (
              <div>
                <div className="mb-0.5 flex items-baseline justify-between text-[9px] uppercase tracking-[0.14em] text-slate-400">
                  <span>Arms</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {footCargo.length}/{MAX_FOOT_CARGO}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {Array.from({ length: MAX_FOOT_CARGO }).map((_, i) => {
                    const b = footCargo[i];
                    return (
                      <div
                        key={i}
                        className={`h-1.5 ${b ? '' : 'bg-slate-400/20'}`}
                        style={b ? { backgroundColor: CATEGORY_COLORS[b.category] } : undefined}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="mb-0.5 flex items-baseline justify-between text-[9px] uppercase tracking-[0.14em] text-slate-400">
                <span>Stability</span>
                <span className="font-mono tabular-nums text-slate-300">{hudMetrics.wobblePct}%</span>
              </div>
              <div className="h-[2px] w-full bg-slate-400/20 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hudMetrics.wobblePct > 70
                      ? 'bg-rose-400'
                      : hudMetrics.wobblePct > 35
                        ? 'bg-amber-400'
                        : 'bg-slate-200'
                  }`}
                  style={{ width: `${hudMetrics.wobblePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right-Side Role Operational Dashboards (Supply / Dispatcher) */}
      {!freeCam && !mapExpanded && !modelViewerOpen && meta.status === 'active' && role === 1 && <SupplyDashboard />}
      {!freeCam && !mapExpanded && !modelViewerOpen && meta.status === 'active' && role === 3 && <DispatcherDashboard />}

      {/* Radio Comms Dialogue Card (Bottom-Left above minimap) */}
      <RadioDialogue />

      {/* 3D Model Viewer / Inspector Modal */}
      {modelViewerOpen && <ModelViewerModal />}
      <DevToolsPanel />

      {/* Social Overlays */}
      <InviteBanner />
      <FriendsDrawer />
      <AuthModal />

      {/* Minimal Floating Tire Repair Ring */}
      {hudMetrics.repairPct > 0 && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <svg width="88" height="88" className="-rotate-90">
              <circle cx="44" cy="44" r="36" stroke="rgba(226,232,240,0.2)" strokeWidth="4" fill="none" />
              <circle
                cx="44"
                cy="44"
                r="36"
                stroke="#f59e0b"
                strokeWidth="4"
                fill="none"
                strokeDasharray="226.2"
                strokeDashoffset={repairDashOffset}
              />
            </svg>
            <div className="hud-text-shadow absolute text-center">
              <div className="text-[9px] uppercase tracking-[0.14em] text-amber-300">Patching</div>
              <div className="font-mono text-xs font-semibold tabular-nums text-white">
                {hudMetrics.repairPct}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Atomic Mid-Route Reroute Prompt */}
      {reroutePrompt && (
        <div className="pointer-events-auto hud-surface fixed inset-x-0 top-16 z-30 mx-auto max-w-md border-l-2 border-l-amber-400 p-4 shadow-2xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-400">
            Shelter Full · Reroute
          </div>
          <p className="mt-1 text-xs text-slate-200">
            <strong className="text-white">{reroutePrompt.fullShelterName}</strong> reached capacity.
            Redirect active delivery:
          </p>
          <div className="mt-3 flex gap-2">
            {shelters
              .filter((s) => s.id !== reroutePrompt.fullShelterId && s.status !== 'full')
              .map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void rerouteCarry(s.id)}
                  className="flex-1 rounded-[2px] bg-amber-400 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 transition"
                >
                  {s.name.split(' ')[0]}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Shift Summary & Leaderboard Modal */}
      {meta.status === 'ended' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060b16]/75 p-4">
          <div className="hud-surface w-full max-w-md p-6 shadow-2xl">
            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
              Shift Complete
            </div>
            <h2 className="mt-1 text-2xl font-semibold text-slate-50">Winter Relief Summary</h2>
            <p className="mt-2.5 border-l-2 border-l-amber-400/80 pl-3 text-xs leading-relaxed text-slate-300">
              {getShiftEpilogue(
                totalDeliveries,
                shelters.length > 0
                  ? Math.round(shelters.reduce((sum, s) => sum + s.warmth, 0) / shelters.length)
                  : 0,
                meta.coldWaveActive,
              )}
            </p>

            <div className="mt-5 grid grid-cols-3 border-y border-slate-400/20 py-3.5 text-center">
              <div>
                <div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">Warmth</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-amber-400">
                  {totalScore}
                </div>
              </div>
              <div className="border-x border-slate-400/20">
                <div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">Delivered</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-50">
                  {totalDeliveries}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">Blocked</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-200">
                  {meta.conflictsAvoided}
                </div>
              </div>
            </div>

            {/* Room Race Winner Podium */}
            {rankedPlayers.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-amber-400">
                  {rankedPlayers.length > 1 ? `🏆 Winner: ${rankedPlayers[0].name}` : 'Your Run'}
                </div>
                <div className="divide-y divide-slate-400/10 border-y border-slate-400/15">
                  {rankedPlayers.slice(0, 6).map((p, idx) => (
                    <div key={p.id} className="flex items-center justify-between py-1.5 text-xs">
                      <span className="flex items-center gap-2 text-slate-100">
                        <span className="font-mono text-slate-500">#{idx + 1}</span>
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: p.color || '#38bdf8' }}
                        />
                        <span>{p.name}</span>
                      </span>
                      <span className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                        <span className="text-slate-400">{p.deliveries ?? 0} del</span>
                        <span className="font-semibold text-amber-300">{p.score ?? 0}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leaderboard.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Leaderboard
                </div>
                <div className="max-h-36 divide-y divide-slate-400/10 overflow-y-auto">
                  {leaderboard.slice(0, 5).map((entry, idx) => (
                    <div
                      key={`${entry.roomId}-${idx}`}
                      className="flex items-center justify-between py-1.5 text-xs"
                    >
                      <span className="text-slate-200">
                        <span className="mr-2 font-mono text-slate-500">#{idx + 1}</span>
                        {entry.teamName}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-amber-400">
                        {entry.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={resetToLobby}
              className="mt-5 w-full rounded-[2px] bg-slate-100 py-2.5 text-xs font-semibold text-slate-950 hover:bg-white transition"
            >
              Play Another Shift
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
