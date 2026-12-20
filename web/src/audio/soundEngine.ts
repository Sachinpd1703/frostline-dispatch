export type AudioSpeakerId = 'asha' | 'rohan' | 'meera' | 'kavita';

export interface AudioMix {
  master: number;
  music: number;
  ambience: number;
  sfx: number;
}

const STORAGE_KEY = 'frostline_audio_v2';

const DEFAULT_MIX: AudioMix = {
  master: 1,
  music: 1,
  ambience: 1,
  sfx: 1,
};

// Warm F major / alpine night pentatonic frequencies
const CHORD_CALM: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [146.83, 220.0, 261.63, 329.63], // Dm9-ish
  [233.08, 293.66, 349.23, 440.0], // Bbmaj7
];

const CHORD_COLD: number[][] = [
  [146.83, 220.0, 261.63, 329.63], // Dm7/9
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [233.08, 293.66, 349.23, 440.0], // Bbmaj7
  [196.0, 261.63, 329.63, 392.0],  // C6/G
];

const PENTATONIC = [349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0];

const SPEAKER_PITCH: Record<AudioSpeakerId, { base: number; span: number; type: OscillatorType }> = {
  asha: { base: 390, span: 75, type: 'sine' },
  rohan: { base: 275, span: 55, type: 'triangle' },
  meera: { base: 465, span: 70, type: 'sine' },
  kavita: { base: 335, span: 65, type: 'sine' },
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function loadPersistedAudio(): { muted: boolean; mix: AudioMix } {
  if (typeof window === 'undefined') return { muted: false, mix: { ...DEFAULT_MIX } };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { muted: false, mix: { ...DEFAULT_MIX } };
    const parsed = JSON.parse(raw) as Partial<{ muted: boolean; mix: Partial<AudioMix> }>;
    return {
      muted: Boolean(parsed.muted),
      mix: {
        master: typeof parsed.mix?.master === 'number' ? clamp01(parsed.mix.master) : DEFAULT_MIX.master,
        music: typeof parsed.mix?.music === 'number' ? clamp01(parsed.mix.music) : DEFAULT_MIX.music,
        ambience: typeof parsed.mix?.ambience === 'number' ? clamp01(parsed.mix.ambience) : DEFAULT_MIX.ambience,
        sfx: typeof parsed.mix?.sfx === 'number' ? clamp01(parsed.mix.sfx) : DEFAULT_MIX.sfx,
      },
    };
  } catch {
    return { muted: false, mix: { ...DEFAULT_MIX } };
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private tireRollFilter: BiquadFilterNode | null = null;
  private tireRollGain: GainNode | null = null;

  private schedulerTimer: number | null = null;
  private chordIdx = 0;
  private nextChordAt = 0;
  private nextPluckAt = 0;
  private nextCrackleAt = 0;
  private started = false;

  // Live primitive targets updated from useFrame with zero allocations
  private coldWaveTarget = 0;
  private warmthTarget = 0.4;
  private hearthTarget = 0;
  private inMenuTarget = true;

  public muted = false;
  public mix: AudioMix = { ...DEFAULT_MIX };

  constructor() {
    const persisted = loadPersistedAudio();
    this.muted = persisted.muted;
    this.mix = persisted.mix;
  }

  private persist() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted: this.muted, mix: this.mix }));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  setMuted(next: boolean) {
    this.muted = next;
    this.persist();
    if (this.masterGain && this.ctx) {
      const target = next ? 0 : this.mix.master;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    if (!next) {
      this.unlock();
    }
  }

  setMix(partial: Partial<AudioMix>) {
    this.mix = {
      master: partial.master !== undefined ? clamp01(partial.master) : this.mix.master,
      music: partial.music !== undefined ? clamp01(partial.music) : this.mix.music,
      ambience: partial.ambience !== undefined ? clamp01(partial.ambience) : this.mix.ambience,
      sfx: partial.sfx !== undefined ? clamp01(partial.sfx) : this.mix.sfx,
    };
    this.persist();
    this.applyBusGains();
  }

  private applyBusGains() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.ambienceGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.mix.master, now, 0.06);
    this.musicGain.gain.setTargetAtTime(this.mix.music * 0.42, now, 0.12);
    this.ambienceGain.gain.setTargetAtTime(this.mix.ambience * 0.55, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(this.mix.sfx * 0.85, now, 0.04);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish noise filter for cozy wind & snow crunch
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
      }
    }
    return buf;
  }

  private createReverbImpulse(ctx: AudioContext, seconds = 2.6, decay = 2.4): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const w = (Math.random() * 2 - 1) * env;
        // Gentle lowpass smoothing for warm alpine tail
        last = last * 0.65 + w * 0.35;
        data[i] = last;
      }
    }
    return buf;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.started && this.ctx) {
      this.started = true;
      this.nextChordAt = this.ctx.currentTime + 0.15;
      this.nextPluckAt = this.ctx.currentTime + 1.8;
      this.nextCrackleAt = this.ctx.currentTime + 0.8;
      this.startScheduler();
    }
  }

  private initGraph(ctx: AudioContext) {
    // Master safety compressor
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.015;
    this.compressor.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.mix.master;
    this.masterGain.connect(this.compressor);
    this.compressor.connect(ctx.destination);

    // Silky procedural convolution reverb bus
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.42;
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createReverbImpulse(ctx);
    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 2600;
    this.reverbSend.connect(convolver);
    convolver.connect(reverbLp);
    reverbLp.connect(this.masterGain);

    // Music bus with gentle breathing lowpass
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 1150;
    this.musicFilter.Q.value = 0.7;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.mix.music * 0.42;
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(this.reverbSend);

    // Ambience bus
    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = this.mix.ambience * 0.55;
    this.ambienceGain.connect(this.masterGain);

    // SFX bus
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.mix.sfx * 0.85;
    this.sfxGain.connect(this.masterGain);
    const sfxRevSend = ctx.createGain();
    sfxRevSend.gain.value = 0.28;
    this.sfxGain.connect(sfxRevSend);
    sfxRevSend.connect(this.reverbSend);

    // Shared noise buffer for wind, crackle, and footsteps
    this.noiseBuffer = this.createNoiseBuffer(ctx, 3.2);

    // Continuous looping winter wind
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 290;
    this.windFilter.Q.value = 0.9;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.14;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambienceGain);
    windSrc.start();

    // Hearth crackle gain bus (routed partially through reverb)
    this.hearthGain = ctx.createGain();
    this.hearthGain.gain.value = 0.0;
    this.hearthGain.connect(this.ambienceGain);

    // Rich warm winter utility van engine + subtle diesel chug + tire-on-snow roll
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 1.4;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 52;
    const oscG = ctx.createGain();
    oscG.gain.value = 0.45;

    this.engineHarmOsc = ctx.createOscillator();
    this.engineHarmOsc.type = 'triangle';
    this.engineHarmOsc.frequency.value = 78;
    const harmG = ctx.createGain();
    harmG.gain.value = 0.28;

    this.engineSubOsc = ctx.createOscillator();
    this.engineSubOsc.type = 'sine';
    this.engineSubOsc.frequency.value = 26;
    const subG = ctx.createGain();
    subG.gain.value = 0.65;

    // Subtle rhythmic engine cylinder pulse
    this.engineLfo = ctx.createOscillator();
    this.engineLfo.type = 'sine';
    this.engineLfo.frequency.value = 7.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.032;
    this.engineLfo.connect(lfoDepth);
    lfoDepth.connect(this.engineGain.gain);

    this.engineOsc.connect(oscG);
    this.engineHarmOsc.connect(harmG);
    this.engineSubOsc.connect(subG);
    oscG.connect(this.engineFilter);
    harmG.connect(this.engineFilter);
    subG.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ambienceGain);
    this.engineOsc.start();
    this.engineHarmOsc.start();
    this.engineSubOsc.start();
    this.engineLfo.start();

    // Tire-on-snow / winter road rolling noise
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = this.noiseBuffer;
    tireSrc.loop = true;
    this.tireRollFilter = ctx.createBiquadFilter();
    this.tireRollFilter.type = 'bandpass';
    this.tireRollFilter.frequency.value = 460;
    this.tireRollFilter.Q.value = 0.85;
    this.tireRollGain = ctx.createGain();
    this.tireRollGain.gain.value = 0.0;
    tireSrc.connect(this.tireRollFilter);
    this.tireRollFilter.connect(this.tireRollGain);
    this.tireRollGain.connect(this.ambienceGain);
    tireSrc.start();

    this.applyBusGains();
  }

  private startScheduler() {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      this.tickScheduler();
    }, 260);
  }

  private tickScheduler() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Slow evolving alpine pad chord every ~6.4s
    if (now >= this.nextChordAt) {
      const chords = this.coldWaveTarget > 0.5 ? CHORD_COLD : CHORD_CALM;
      const chord = chords[this.chordIdx % chords.length];
      this.chordIdx += 1;
      const dur = 7.4;
      this.playPadChord(chord, now, dur);
      this.nextChordAt = now + 6.4;
    }

    // 2. Sparse pentatonic kalimba / celesta plucks
    if (now >= this.nextPluckAt) {
      const chance = this.inMenuTarget ? 0.55 : this.coldWaveTarget > 0.5 ? 0.48 : 0.78;
      if (Math.random() < chance) {
        const noteIdx = Math.floor(Math.random() * PENTATONIC.length);
        const freq = PENTATONIC[noteIdx] * (Math.random() < 0.25 ? 0.5 : 1);
        this.playKalimbaNote(freq, now, 0.095 + this.warmthTarget * 0.04, 1.5);
        // Occasional gentle harmonic echo
        if (Math.random() < 0.35) {
          const idx2 = Math.min(PENTATONIC.length - 1, noteIdx + (Math.random() < 0.5 ? 2 : 1));
          this.playKalimbaNote(PENTATONIC[idx2], now + 0.32, 0.065, 1.3);
        }
      }
      this.nextPluckAt = now + (this.coldWaveTarget > 0.5 ? 1.9 : 1.25) + Math.random() * 1.4;
    }

    // 3. Proximity-faded hearth crackle pops near shelters
    if (this.hearthTarget > 0.08 && now >= this.nextCrackleAt) {
      this.playHearthCrackle(now, this.hearthTarget);
      this.nextCrackleAt = now + 0.14 + Math.random() * 0.45;
    }

    // 4. Gentle breathing wind sweep
    if (this.windFilter && this.windGain) {
      const drift = Math.sin(now * 0.21) * 65 + Math.cos(now * 0.11) * 35;
      const baseFreq = this.coldWaveTarget > 0.5 ? 410 : 285;
      this.windFilter.frequency.setTargetAtTime(Math.max(150, baseFreq + drift), now, 0.45);
      const targetWind = this.inMenuTarget
        ? 0.12
        : 0.14 + this.coldWaveTarget * 0.18 + Math.sin(now * 0.17) * 0.025;
      this.windGain.gain.setTargetAtTime(Math.max(0.04, targetWind), now, 0.5);
    }

    // 5. Adaptive music warmth lowpass
    if (this.musicFilter) {
      const baseCutoff = this.coldWaveTarget > 0.5 ? 780 : 1080;
      const warmthLift = this.warmthTarget * 720;
      this.musicFilter.frequency.setTargetAtTime(baseCutoff + warmthLift, now, 0.65);
    }
  }

  private playPadChord(freqs: number[], startTime: number, dur: number) {
    if (!this.ctx || !this.musicFilter) return;
    const ctx = this.ctx;
    const chordGain = ctx.createGain();
    const peak = this.inMenuTarget ? 0.11 : 0.135;
    chordGain.gain.setValueAtTime(0.0001, startTime);
    chordGain.gain.linearRampToValueAtTime(peak, startTime + 1.9);
    chordGain.gain.setValueAtTime(peak * 0.85, startTime + dur - 2.2);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    chordGain.connect(this.musicFilter);

    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], startTime);
      // Slight analog warmth detune
      osc.detune.setValueAtTime((i - 1.5) * 3.8, startTime);
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = i === 0 ? 0.42 : 0.24;
      osc.connect(voiceGain);
      voiceGain.connect(chordGain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.08);
    }
  }

  private playKalimbaNote(freq: number, startTime: number, gainVal: number, dur: number) {
    if (!this.ctx || !this.musicFilter) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    // Subtle bell overtone for dopamine sparkle
    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainVal, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, startTime);
    og.gain.linearRampToValueAtTime(gainVal * 0.22, startTime + 0.008);
    og.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.45);

    osc.connect(g);
    overtone.connect(og);
    g.connect(this.musicFilter);
    og.connect(this.musicFilter);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + dur + 0.05);
    overtone.stop(startTime + dur * 0.5 + 0.05);
  }

  private playHearthCrackle(startTime: number, intensity: number) {
    if (!this.ctx || !this.noiseBuffer || !this.hearthGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.2, this.noiseBuffer.duration - 0.12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + Math.random() * 2400, startTime);
    bp.Q.value = 3.2;

    const g = ctx.createGain();
    const peak = (0.04 + Math.random() * 0.07) * intensity;
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peak, startTime + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045 + Math.random() * 0.04);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.hearthGain);
    src.start(startTime, offset, 0.1);
  }

  /**
   * Zero-allocation live mix update (called ~10 Hz from VehicleController).
   */
  updateMix(
    speedMph: number,
    hearthProximity: number,
    coldWave: boolean,
    onFoot: boolean,
    inMenu: boolean,
    avgWarmthPct: number,
  ) {
    this.coldWaveTarget = coldWave ? 1 : 0;
    this.hearthTarget = clamp01(hearthProximity);
    this.inMenuTarget = inMenu;
    this.warmthTarget = clamp01(avgWarmthPct / 100);

    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.hearthGain) {
      this.hearthGain.gain.setTargetAtTime(inMenu ? 0 : this.hearthTarget * 0.45, now, 0.25);
    }

    if (this.engineGain && this.engineOsc && this.engineSubOsc && this.engineFilter) {
      if (inMenu || onFoot) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.16);
        if (this.tireRollGain) this.tireRollGain.gain.setTargetAtTime(0, now, 0.14);
      } else {
        const ratio = clamp01(speedMph / 38);
        // Simulate gentle 2-step transmission shift feel
        const gearMod = ratio < 0.42 ? ratio / 0.42 : 0.45 + ((ratio - 0.42) / 0.58) * 0.55;
        const freq = 48 + gearMod * 64;
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
        if (this.engineHarmOsc) this.engineHarmOsc.frequency.setTargetAtTime(freq * 1.5, now, 0.08);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.08);
        if (this.engineLfo) this.engineLfo.frequency.setTargetAtTime(7.0 + ratio * 9.5, now, 0.1);
        this.engineFilter.frequency.setTargetAtTime(165 + ratio * 240, now, 0.12);
        this.engineGain.gain.setTargetAtTime(0.14 + ratio * 0.15, now, 0.12);

        if (this.tireRollGain && this.tireRollFilter) {
          this.tireRollFilter.frequency.setTargetAtTime(340 + ratio * 520, now, 0.12);
          this.tireRollGain.gain.setTargetAtTime(speedMph > 1 ? 0.04 + ratio * 0.18 : 0, now, 0.14);
        }
      }
    }
  }

  private getSfxOut(): { ctx: AudioContext; out: GainNode } | null {
    this.unlock();
    if (this.muted || !this.ctx || !this.sfxGain) return null;
    return { ctx: this.ctx, out: this.sfxGain };
  }

  private sfxTone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.09,
    slideTo?: number,
    delay = 0,
  ) {
    const target = this.getSfxOut();
    if (!target) return;
    const { ctx, out } = target;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  /** Cozy ascending kalimba double-pluck on packing */
  pack() {
    this.sfxTone(440, 0.24, 'sine', 0.095);
    this.sfxTone(587.33, 0.34, 'sine', 0.075, undefined, 0.055);
  }

  /** Crisp warm latch chime on bundle claim */
  claim() {
    this.sfxTone(523.25, 0.22, 'sine', 0.1);
    this.sfxTone(698.46, 0.36, 'triangle', 0.075, undefined, 0.05);
  }

  /** Gentle low muted wood-knock when another player claimed first */
  conflict() {
    this.sfxTone(240, 0.16, 'triangle', 0.07, 175);
    this.sfxTone(190, 0.18, 'sine', 0.055, 145, 0.08);
  }

  /** Dopamine major-9th celesta/kalimba bloom that climbs with delivery streak */
  deliver(streak = 1) {
    const step = Math.min(4, Math.max(0, streak - 1));
    const baseIdx = step;
    const n0 = PENTATONIC[baseIdx] ?? 349.23;
    const n1 = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + 2)] ?? 440;
    const n2 = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + 3)] ?? 523.25;
    const n3 = n2 * 1.5;

    // Warm resonant bloom
    this.sfxTone(n0 * 0.5, 0.9, 'sine', 0.09);
    this.sfxTone(n0, 0.72, 'sine', 0.095, undefined, 0.01);
    this.sfxTone(n1, 0.76, 'sine', 0.09, undefined, 0.075);
    this.sfxTone(n2, 0.85, 'triangle', 0.08, undefined, 0.14);
    this.sfxTone(n3, 1.05, 'sine', 0.065, undefined, 0.21);
  }

  chime(base = 523.25) {
    this.sfxTone(base, 0.32, 'sine', 0.085);
    this.sfxTone(base * 1.25, 0.36, 'sine', 0.075, undefined, 0.07);
    this.sfxTone(base * 1.5, 0.45, 'sine', 0.07, undefined, 0.14);
  }

  /** Warm rounded two-tone emergency horn */
  horn() {
    this.sfxTone(349.23, 0.32, 'triangle', 0.075);
    this.sfxTone(440.0, 0.34, 'triangle', 0.065);
  }

  tirePop() {
    this.sfxTone(220, 0.32, 'triangle', 0.11, 52);
    this.sfxTone(1200, 0.28, 'sine', 0.025, 340, 0.02);
  }

  ratchet() {
    this.sfxTone(540, 0.065, 'triangle', 0.045, 390);
  }

  thud() {
    this.sfxTone(122, 0.16, 'sine', 0.11, 44);
  }

  /** Heavy metallic van cab door latch & soft thud on enter/exit */
  vanDoor() {
    this.sfxTone(145, 0.13, 'triangle', 0.12, 48);
    this.sfxTone(420, 0.045, 'square', 0.025, 220, 0.015);
  }

  alert() {
    this.sfxTone(392.0, 0.2, 'triangle', 0.065);
    this.sfxTone(329.63, 0.26, 'sine', 0.06, undefined, 0.13);
  }

  /** Subtle character-voiced radio typewriter blip */
  radioBlip(speakerId: AudioSpeakerId) {
    const target = this.getSfxOut();
    if (!target) return;
    const { ctx, out } = target;
    const voice = SPEAKER_PITCH[speakerId] ?? SPEAKER_PITCH.asha;
    const freq = voice.base + (Math.random() - 0.5) * voice.span;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(freq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Soft snow crunch footstep synced to gaitPhase */
  footstep(sprint = false) {
    const target = this.getSfxOut();
    if (!target || !this.noiseBuffer) return;
    const { ctx, out } = target;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.2, this.noiseBuffer.duration - 0.16);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(sprint ? 920 + Math.random() * 240 : 680 + Math.random() * 220, now);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    const peak = sprint ? 0.09 : 0.055;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (sprint ? 0.09 : 0.11));
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, offset, 0.14);
  }
}

export const soundEngine = new SoundEngine();
