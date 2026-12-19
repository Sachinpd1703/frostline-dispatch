class SfxEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.08, slideTo?: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    }
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  pack() {
    this.tone(420, 0.11, 'triangle', 0.07, 640);
  }

  claim() {
    this.tone(520, 0.12, 'sine', 0.08, 780);
  }

  conflict() {
    this.tone(240, 0.18, 'sawtooth', 0.06, 150);
  }

  deliver() {
    this.tone(523.25, 0.14, 'sine', 0.08);
    setTimeout(() => this.tone(659.25, 0.18, 'sine', 0.08), 80);
    setTimeout(() => this.tone(783.99, 0.25, 'sine', 0.09), 160);
  }

  alert() {
    this.tone(440, 0.22, 'square', 0.05, 330);
  }
}

export const sfx = new SfxEngine();
