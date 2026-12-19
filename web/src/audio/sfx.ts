class SfxEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  unlock() {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private getCtx(): AudioContext | null {
    this.unlock();
    return this.muted ? null : this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.08, slideTo?: number, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  pack() {
    this.tone(420, 0.12, 'triangle', 0.07, 640);
  }

  claim() {
    this.tone(520, 0.14, 'triangle', 0.08, 780);
  }

  conflict() {
    this.tone(240, 0.18, 'sawtooth', 0.06, 150);
  }

  deliver() {
    this.tone(523.25, 0.22, 'triangle', 0.09);
    this.tone(659.25, 0.24, 'triangle', 0.08, undefined, 0.06);
    this.tone(783.99, 0.3, 'triangle', 0.08, undefined, 0.12);
  }

  chime(base = 523.25) {
    this.tone(base, 0.22, 'triangle', 0.09);
    this.tone(base * 1.25, 0.24, 'triangle', 0.08, undefined, 0.06);
    this.tone(base * 1.5, 0.3, 'triangle', 0.08, undefined, 0.12);
  }

  horn() {
    this.tone(360, 0.32, 'sawtooth', 0.055);
    this.tone(455, 0.32, 'sawtooth', 0.05);
  }

  tirePop() {
    this.tone(240, 0.38, 'sawtooth', 0.12, 48);
    this.tone(1800, 0.45, 'square', 0.025, 400, 0.02);
  }

  ratchet() {
    this.tone(620, 0.06, 'square', 0.035, 380);
  }

  thud() {
    this.tone(130, 0.16, 'sine', 0.12, 42);
  }

  alert() {
    this.tone(300, 0.12, 'square', 0.055);
    this.tone(220, 0.18, 'square', 0.055, undefined, 0.12);
  }
}

export const sfx = new SfxEngine();
