import { useEffect, useState } from 'react';
import { soundEngine, type AudioSpeakerId } from '../audio/soundEngine';
import { STORY_CHARACTERS } from '../story/storyContent';
import { useGameStore } from '../store/gameStore';

function SpeakerBadge({ speakerId, accent }: { speakerId: AudioSpeakerId; accent: string }) {
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border"
      style={{
        borderColor: `${accent}55`,
        backgroundColor: `${accent}18`,
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        {/* Shoulders */}
        <path
          d="M4.5 20.5c1.1-3.8 4-5.5 7.5-5.5s6.4 1.7 7.5 5.5"
          stroke={accent}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Head */}
        <circle cx="12" cy="9.5" r="3.6" stroke={accent} strokeWidth="1.5" />
        {/* Role-specific tiny silhouette detail */}
        {speakerId === 'asha' && (
          <path d="M8 9.2c0-2.5 1.8-4 4-4s4 1.5 4 4M16 9.8l1.6 1.2" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        )}
        {speakerId === 'rohan' && (
          <path d="M8.6 7.8c1-1.8 5.8-1.8 6.8 0M9.2 15.2l2.8 1.8 2.8-1.8" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        )}
        {speakerId === 'meera' && (
          <path d="M9.6 15.4c.5 1.8 4.3 1.8 4.8 0M12 16.8v1.6" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        )}
        {speakerId === 'kavita' && (
          <path d="M8.8 14.5c1.6 1.3 4.8 1.3 6.4 0M10.8 12.2h2.4" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}

export function RadioDialogue() {
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const dismissDialogue = useGameStore((s) => s.dismissDialogue);
  const mapExpanded = useGameStore((s) => s.mapExpanded);
  const metaStatus = useGameStore((s) => s.meta?.status);

  const [visibleCount, setVisibleCount] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);

  useEffect(() => {
    setVisibleCount(0);
    setHoldProgress(0);
    if (!activeDialogue) return;

    const total = activeDialogue.text.length;
    const holdMs = activeDialogue.holdMs ?? 6200;
    let idx = 0;
    let holdTimer: number | null = null;
    let progressTimer: number | null = null;

    const typeTimer = window.setInterval(() => {
      idx += 1;
      setVisibleCount(idx);
      const ch = activeDialogue.text[idx - 1];
      if (idx % 3 === 1 && ch && /[a-zA-Z0-9]/.test(ch)) {
        soundEngine.radioBlip(activeDialogue.speaker);
      }
      if (idx >= total) {
        window.clearInterval(typeTimer);
        const startHold = performance.now();
        progressTimer = window.setInterval(() => {
          const pct = Math.min(100, ((performance.now() - startHold) / holdMs) * 100);
          setHoldProgress(pct);
        }, 80);
        holdTimer = window.setTimeout(() => {
          dismissDialogue();
        }, holdMs);
      }
    }, 26);

    return () => {
      window.clearInterval(typeTimer);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      if (progressTimer !== null) window.clearInterval(progressTimer);
    };
  }, [activeDialogue, dismissDialogue]);

  // Enter skips/advances active radio dialogue
  useEffect(() => {
    if (!activeDialogue || mapExpanded || metaStatus === 'ended') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter') {
        if (visibleCount < activeDialogue.text.length) {
          setVisibleCount(activeDialogue.text.length);
        } else {
          dismissDialogue();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDialogue, dismissDialogue, mapExpanded, metaStatus, visibleCount]);

  if (!activeDialogue || mapExpanded || metaStatus === 'ended') return null;

  const speaker = STORY_CHARACTERS[activeDialogue.speaker];
  const isTyping = visibleCount < activeDialogue.text.length;
  const shownText = activeDialogue.text.slice(0, visibleCount);

  return (
    <button
      type="button"
      onClick={() => {
        if (isTyping) {
          setVisibleCount(activeDialogue.text.length);
        } else {
          dismissDialogue();
        }
      }}
      className="pointer-events-auto hud-surface fixed left-4 bottom-[204px] z-20 w-[300px] sm:left-5 sm:w-[336px] text-left transition-opacity hover:brightness-110"
      style={{ borderLeft: `2px solid ${speaker.accent}` }}
      title={isTyping ? 'Click or Enter to finish line' : 'Click or Enter to dismiss'}
    >
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <SpeakerBadge speakerId={speaker.id} accent={speaker.accent} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wide text-slate-100">
              {speaker.name}
            </span>
            <span className="truncate text-[9px] uppercase tracking-[0.13em] text-slate-400">
              {speaker.location}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-slate-200">
            {shownText}
            {isTyping && (
              <span
                className="ml-0.5 inline-block h-2.5 w-[2px] align-middle animate-pulse"
                style={{ backgroundColor: speaker.accent }}
              />
            )}
          </p>
        </div>
      </div>
      <div className="h-[2px] w-full bg-slate-500/15 overflow-hidden">
        <div
          className="h-full transition-[width] duration-75"
          style={{
            width: `${isTyping ? 0 : 100 - holdProgress}%`,
            backgroundColor: speaker.accent,
            opacity: 0.7,
          }}
        />
      </div>
    </button>
  );
}
