import { useGameStore } from '../store/gameStore';
import { useSocialStore } from '../store/socialStore';

export function InviteBanner() {
  const invites = useSocialStore((s) => s.invites);
  const user = useSocialStore((s) => s.user);
  const dismissInvite = useSocialStore((s) => s.dismissInvite);
  const startOrJoinRoom = useGameStore((s) => s.startOrJoinRoom);
  const currentRoomId = useGameStore((s) => s.roomId);

  if (invites.length === 0) return null;
  const inv = invites[0];
  // Hide if already inside that exact room
  if (currentRoomId === inv.roomId) return null;

  return (
    <div
      className="pointer-events-auto hud-surface fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-3 px-3.5 py-2 text-xs text-slate-100 shadow-2xl"
      style={{ borderLeft: `2px solid ${inv.color}` }}
    >
      <div>
        <strong className="text-white">{inv.fromName}</strong>{' '}
        <span className="text-slate-300">invited you to room</span>{' '}
        <span className="font-mono font-semibold text-amber-300">{inv.roomId}</span>
      </div>
      <button
        type="button"
        onClick={async () => {
          await dismissInvite(inv.id);
          await startOrJoinRoom(inv.roomId, user?.username);
        }}
        className="rounded-[2px] bg-amber-400 px-2.5 py-1 text-[10px] font-semibold text-slate-950 hover:bg-amber-300 transition"
      >
        Join
      </button>
      <button
        type="button"
        onClick={() => void dismissInvite(inv.id)}
        className="text-[10px] text-slate-400 hover:text-white transition"
      >
        Dismiss
      </button>
    </div>
  );
}
