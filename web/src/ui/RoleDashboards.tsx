import { CATEGORY_COLORS } from '../scene/worldGen';
import { STORY_CHARACTERS } from '../story/storyContent';
import { useGameStore } from '../store/gameStore';
import type { BundleCategory } from '../types/game';

const CATEGORIES: Array<{ id: BundleCategory; key: string; label: string }> = [
  { id: 'blankets', key: 'Q', label: 'Blanket' },
  { id: 'jackets', key: 'W', label: 'Jacket' },
  { id: 'coats', key: 'E', label: 'Kids Coat' },
];

function shelterCode(id: string): string {
  if (id === 'shelter-a') return 'S1';
  if (id === 'shelter-b') return 'S2';
  if (id === 'shelter-c') return 'S3';
  return id.toUpperCase();
}

/**
 * Right-side docked Supply Desk (Role 1).
 * Uses exact ADR-028 flat `.hud-surface` hairline aesthetic; clears top bar & bottom-right speedometer.
 */
export function SupplyDashboard() {
  const meta = useGameStore((s) => s.meta);
  const shelters = useGameStore((s) => s.shelters);
  const bundles = useGameStore((s) => s.bundles);
  const autoStockActive = useGameStore((s) => s.autoStockActive);
  const highlightedBundleId = useGameStore((s) => s.highlightedBundleId);
  const packBundle = useGameStore((s) => s.packBundle);

  if (!meta) return null;

  const readyBundles = bundles.filter((b) => b.status === 'ready');
  const priorityId = meta.priorityShelterId || 'shelter-a';
  const priorityCode = shelterCode(priorityId);

  return (
    <aside className="pointer-events-auto hud-surface fixed right-4 top-14 bottom-[112px] z-20 flex w-[320px] sm:w-[340px] flex-col overflow-hidden text-xs text-slate-200 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-400/20 px-3.5 py-2.5">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-amber-400">
            Supply Desk · H0
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5 font-mono text-[11px] tabular-nums text-slate-300">
            <span>
              Ready <strong className="text-white">{readyBundles.length}</strong>/10
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Blocked <strong className="text-slate-100">{meta.conflictsAvoided}</strong>
            </span>
          </div>
        </div>
        {autoStockActive && (
          <span className="border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-300">
            Auto-Stock
          </span>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-400/15">
        {/* Pack Station */}
        <section className="px-3.5 py-3 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Pack Bundle
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              Target → <strong className="text-slate-200">{priorityCode}</strong>
            </span>
          </div>
          <div className="space-y-1.5">
            {CATEGORIES.map((cat) => {
              const catReady = readyBundles.filter((b) => b.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => void packBundle(cat.id)}
                  className="flex w-full items-center justify-between rounded-[2px] border border-slate-400/20 bg-[#0d1729]/60 px-2.5 py-2 text-left transition hover:border-amber-400/60 hover:bg-[#13213a]"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[cat.id] }}
                    />
                    <span className="font-mono text-[10px] font-semibold text-amber-300">
                      [{cat.key}]
                    </span>
                    <span className="text-xs font-medium text-slate-100">{cat.label}</span>
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-slate-400">
                    {catReady} ready
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ready Queue */}
        <section className="px-3.5 py-3 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Ready Dock Queue
            </span>
            <span className="font-mono text-[10px] tabular-nums text-slate-400">
              {readyBundles.length} items
            </span>
          </div>
          {readyBundles.length === 0 ? (
            <div className="border border-dashed border-slate-500/25 px-2.5 py-3 text-center text-[11px] text-slate-500">
              Dock empty — press Q, W, or E to pack
            </div>
          ) : (
            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {readyBundles.map((b) => {
                const isHl = b.id === highlightedBundleId;
                return (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between border-l-2 bg-[#0d1729]/50 px-2.5 py-1.5 text-[11px] ${
                      isHl ? 'border-l-amber-400 text-amber-200' : 'border-l-slate-600/70 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-block h-2 w-2 shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS[b.category] }}
                      />
                      <span className="capitalize truncate">{b.category}</span>
                    </span>
                    <span className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-slate-400">
                      <span>→ {shelterCode(b.targetShelterId)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Shelter Demand */}
        <section className="px-3.5 py-3 space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
            Shelter Demand
          </div>
          <div className="space-y-2.5">
            {shelters.map((s) => {
              const urgent = s.status === 'critical' || s.warmth < 35;
              const isPriority = meta.priorityShelterId === s.id;
              return (
                <div key={s.id} className="space-y-1">
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-medium text-slate-100">
                      <span className="font-mono text-[10px] text-slate-400">
                        {shelterCode(s.id)}
                      </span>
                      <span>{s.name.split(' ')[0]}</span>
                      {isPriority && (
                        <span className="text-[9px] uppercase tracking-wider text-rose-400">
                          Priority
                        </span>
                      )}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        s.status === 'full'
                          ? 'text-emerald-300'
                          : urgent
                            ? 'text-rose-300'
                            : 'text-slate-300'
                      }`}
                    >
                      {s.status === 'full' ? 'FULL' : `${s.warmth}%`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CATEGORIES.map((cat) => {
                      const filled = s.filled[cat.id];
                      const needed = Math.max(1, s.needed[cat.id]);
                      const pct = Math.min(100, Math.round((filled / needed) * 100));
                      return (
                        <div key={cat.id} className="space-y-0.5">
                          <div className="flex justify-between font-mono text-[9px] tabular-nums text-slate-400">
                            <span>{cat.label.split(' ')[0].slice(0, 3).toUpperCase()}</span>
                            <span>
                              {filled}/{needed}
                            </span>
                          </div>
                          <div className="h-[2px] w-full bg-slate-500/20 overflow-hidden">
                            <div
                              className="h-full"
                              style={{ width: `${pct}%`, backgroundColor: CATEGORY_COLORS[cat.id] }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}

/**
 * Right-side docked Dispatcher Desk (Role 3).
 * Uses exact ADR-028 flat `.hud-surface` hairline aesthetic; clears top bar & bottom-right speedometer.
 */
export function DispatcherDashboard() {
  const meta = useGameStore((s) => s.meta);
  const shelters = useGameStore((s) => s.shelters);
  const bundles = useGameStore((s) => s.bundles);
  const radioLog = useGameStore((s) => s.radioLog);
  const setPriority = useGameStore((s) => s.setPriority);
  const triggerEvent = useGameStore((s) => s.triggerEvent);

  if (!meta) return null;

  const readyCount = bundles.filter((b) => b.status === 'ready').length;
  const claimedCount = bundles.filter((b) => b.status === 'claimed').length;
  const deliveredCount = bundles.filter((b) => b.status === 'delivered').length;

  return (
    <aside className="pointer-events-auto hud-surface fixed right-4 top-14 bottom-[112px] z-20 flex w-[320px] sm:w-[340px] flex-col overflow-hidden text-xs text-slate-200 shadow-2xl">
      {/* Header */}
      <div className="border-b border-slate-400/20 px-3.5 py-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-amber-400">
          Dispatch Desk
        </div>
        <div className="mt-1.5 grid grid-cols-3 divide-x divide-slate-400/15 text-center font-mono tabular-nums">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Ready</div>
            <div className="text-sm font-semibold text-white">{readyCount}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Transit</div>
            <div className="text-sm font-semibold text-amber-300">{claimedCount}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Done</div>
            <div className="text-sm font-semibold text-emerald-300">{deliveredCount}</div>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-400/15">
        {/* Shelter Status Cards */}
        <section className="px-3.5 py-3 space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
            Shelters & Priority
          </div>
          <div className="space-y-2">
            {shelters.map((s) => {
              const active = meta.priorityShelterId === s.id;
              const urgent = s.status === 'critical' || s.warmth < 35;
              const isFull = s.status === 'full';
              const statusColor = isFull
                ? 'text-emerald-300'
                : urgent
                  ? 'text-rose-300'
                  : 'text-slate-300';
              return (
                <div
                  key={s.id}
                  className={`border-l-2 bg-[#0d1729]/55 px-2.5 py-2 space-y-1.5 ${
                    active
                      ? 'border-l-rose-400'
                      : isFull
                        ? 'border-l-emerald-400/70'
                        : urgent
                          ? 'border-l-rose-400/70'
                          : 'border-l-slate-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                        {shelterCode(s.id)}
                      </span>
                      <span className="font-medium text-slate-100">{s.name.split(' ')[0]}</span>
                      <span className={`ml-2 font-mono text-[9px] uppercase ${statusColor}`}>
                        {s.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void setPriority(s.id)}
                      className={`rounded-[2px] border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider transition ${
                        active
                          ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                          : 'border-slate-500/35 text-slate-300 hover:border-amber-400 hover:text-amber-200'
                      }`}
                    >
                      {active ? 'Pinned' : 'Pin'}
                    </button>
                  </div>

                  {/* Warmth Bar */}
                  <div className="flex items-center gap-2">
                    <div className="h-[3px] flex-1 bg-slate-500/20 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isFull ? 'bg-emerald-400' : urgent ? 'bg-rose-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.min(100, s.warmth)}%` }}
                      />
                    </div>
                    <span className={`font-mono text-[10px] tabular-nums ${statusColor}`}>
                      {s.warmth}%
                    </span>
                  </div>

                  {/* Category Needs */}
                  <div className="flex items-center justify-between font-mono text-[9px] tabular-nums text-slate-400">
                    {CATEGORIES.map((cat) => (
                      <span key={cat.id} className="flex items-center gap-1">
                        <span
                          className="inline-block h-1.5 w-1.5"
                          style={{ backgroundColor: CATEGORY_COLORS[cat.id] }}
                        />
                        {s.filled[cat.id]}/{s.needed[cat.id]}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Dynamic Events */}
        <section className="px-3.5 py-3 space-y-2">
          <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
            Live Events
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => void triggerEvent('WALKIN_FULL')}
              className={`rounded-[2px] border py-1.5 text-[10px] font-medium transition ${
                meta.walkInTriggered
                  ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                  : 'border-slate-500/35 text-slate-200 hover:border-amber-400'
              }`}
            >
              Walk-In Full (S2)
            </button>
            <button
              type="button"
              onClick={() => void triggerEvent('COLD_WAVE')}
              className={`rounded-[2px] border py-1.5 text-[10px] font-medium transition ${
                meta.coldWaveActive
                  ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                  : 'border-slate-500/35 text-slate-200 hover:border-rose-400'
              }`}
            >
              Cold Wave ×2
            </button>
          </div>
        </section>

        {/* Shift Radio Log */}
        <section className="px-3.5 py-3 space-y-2">
          <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
            Radio Log
          </div>
          {radioLog.length === 0 ? (
            <div className="text-[11px] text-slate-500">No transmissions yet.</div>
          ) : (
            <div className="space-y-2">
              {radioLog
                .slice()
                .reverse()
                .map((entry) => {
                  const sp = STORY_CHARACTERS[entry.speaker];
                  return (
                    <div
                      key={entry.id}
                      className="border-l-2 pl-2 text-[10.5px] leading-snug text-slate-300"
                      style={{ borderLeftColor: sp.accent }}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[9.5px]">
                        <span className="font-semibold text-slate-100">{sp.name}</span>
                        <span className="uppercase tracking-wider text-slate-500">
                          {sp.location}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-300">{entry.text}</p>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
