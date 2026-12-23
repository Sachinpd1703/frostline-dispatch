import { useState, type FormEvent } from 'react';
import { useGameStore } from '../store/gameStore';
import { useSocialStore } from '../store/socialStore';

export function FriendsDrawer() {
  const open = useSocialStore((s) => s.drawerOpen);
  const setOpen = useSocialStore((s) => s.setDrawerOpen);
  const setAuthModalOpen = useSocialStore((s) => s.setAuthModalOpen);
  const user = useSocialStore((s) => s.user);
  const friends = useSocialStore((s) => s.friends);
  const incoming = useSocialStore((s) => s.incomingRequests);
  const logout = useSocialStore((s) => s.logout);
  const sendFriendRequest = useSocialStore((s) => s.sendFriendRequest);
  const respondRequest = useSocialStore((s) => s.respondRequest);
  const removeFriend = useSocialStore((s) => s.removeFriend);
  const sendInvite = useSocialStore((s) => s.sendInvite);

  const roomId = useGameStore((s) => s.roomId);
  const pushToast = useGameStore((s) => s.pushToast);

  const [tagInput, setTagInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!tagInput.trim()) return;
    setStatusMsg(null);
    const res = await sendFriendRequest(tagInput.trim());
    setStatusMsg({ ok: res.ok, text: res.msg });
    if (res.ok) setTagInput('');
  };

  return (
    <aside className="pointer-events-auto hud-surface fixed right-4 top-14 bottom-16 z-40 flex w-72 flex-col overflow-hidden text-xs text-slate-200 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-400/20 px-3.5 py-2.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-amber-400">
          Friends
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[11px] text-slate-400 hover:text-white transition"
        >
          Close
        </button>
      </div>

      {!user ? (
        <div className="p-4 space-y-3">
          <p className="text-xs leading-relaxed text-slate-300">
            Create a simple account to add friends, see when they&apos;re online, and send 1-click room invites.
          </p>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setAuthModalOpen(true);
            }}
            className="w-full rounded-[2px] bg-slate-100 py-2 text-xs font-semibold text-slate-950 hover:bg-white transition"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-400/15">
          {/* My Profile */}
          <section className="px-3.5 py-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-semibold text-slate-100">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: user.color }}
                />
                {user.username}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-[10px] text-slate-400 hover:text-rose-300 transition"
              >
                Sign Out
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Your Tag</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(user.tag);
                  pushToast(`Copied tag ${user.tag}`, 'info');
                }}
                className="font-mono text-amber-300 hover:text-amber-200 transition"
                title="Click to copy Friend Tag"
              >
                {user.tag}
              </button>
            </div>
          </section>

          {/* Add Friend */}
          <section className="px-3.5 py-3 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Add Friend
            </div>
            <form onSubmit={(e) => void handleAdd(e)} className="flex gap-1.5">
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="name#1234"
                className="flex-1 min-w-0 rounded-[2px] border border-slate-400/25 bg-[#09101d]/85 px-2.5 py-1.5 text-[11px] font-mono text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-[2px] border border-amber-400/60 px-2.5 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-400/15 transition"
              >
                Add
              </button>
            </form>
            {statusMsg && (
              <div
                className={`text-[10.5px] ${
                  statusMsg.ok ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {statusMsg.text}
              </div>
            )}
          </section>

          {/* Incoming Requests */}
          {incoming.length > 0 && (
            <section className="px-3.5 py-3 space-y-2">
              <div className="text-[10px] uppercase tracking-[0.14em] text-amber-400">
                Requests ({incoming.length})
              </div>
              <div className="space-y-1.5">
                {incoming.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 bg-[#0d1729]/60 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">{r.username}</div>
                      <div className="font-mono text-[9.5px] text-slate-400">{r.tag}</div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, 'accept')}
                        className="rounded-[2px] bg-emerald-500/20 border border-emerald-400/60 px-1.5 py-0.5 text-[10px] text-emerald-200 hover:bg-emerald-500/30"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, 'decline')}
                        className="rounded-[2px] border border-slate-500/30 px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Friends List */}
          <section className="px-3.5 py-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                Friends
              </span>
              <span className="font-mono text-[10px] text-slate-400">{friends.length}</span>
            </div>
            {friends.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                No friends yet. Share your tag above!
              </div>
            ) : (
              <div className="space-y-1.5">
                {friends.map((f) => {
                  const dotColor =
                    f.status === 'in_room'
                      ? 'bg-amber-400'
                      : f.status === 'online'
                        ? 'bg-emerald-400'
                        : 'bg-slate-600';
                  const statusLabel =
                    f.status === 'in_room'
                      ? `In ${f.roomId}`
                      : f.status === 'online'
                        ? 'Online'
                        : 'Offline';
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 bg-[#0d1729]/50 px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-block h-2 w-2 rounded-full ${dotColor}`} />
                          <span className="truncate font-medium text-slate-100">
                            {f.username}
                          </span>
                        </div>
                        <div className="pl-3.5 text-[9.5px] text-slate-400">{statusLabel}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {roomId && (
                          <button
                            type="button"
                            onClick={() => void sendInvite(f.id, roomId, f.username)}
                            className="rounded-[2px] border border-amber-400/60 px-2 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-amber-400/15 transition"
                          >
                            Invite
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeFriend(f.id)}
                          className="text-[10px] text-slate-600 hover:text-rose-300 transition"
                          title="Remove friend"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </aside>
  );
}
