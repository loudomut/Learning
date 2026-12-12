import type { PropMaterialType } from './types';

export class CatAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: AudioNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private muted = false;
  private volume = 0.72;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPurrTime = 0;
  private chaseIntervalId: number | null = null;
  private chaseStep = 0;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Retro 11-22 kHz DAC crunch chain: mild 9-bit WaveShaper + 5.2 kHz lowpass roll-off
      const shaper = this.ctx.createWaveShaper();
      const samples = 2048;
      const curve = new Float32Array(samples);
      const levels = 256; // 8-9 bit quantization grit
      for (let i = 0; i < samples; i++) {
        const x = (i * 2) / samples - 1;
        curve[i] = Math.round(x * levels) / levels;
      }
      shaper.curve = curve;

      const retroFilter = this.ctx.createBiquadFilter();
      retroFilter.type = 'lowpass';
      retroFilter.frequency.value = 5200;
      retroFilter.Q.value = 0.7;

      shaper.connect(retroFilter);
      retroFilter.connect(this.masterGain);
      this.sfxBus = shaper;

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startAmbient(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.ambientOsc1) return;
    const now = ctx.currentTime;

    const ambGain = ctx.createGain();
    ambGain.gain.setValueAtTime(0.001, now);
    ambGain.gain.linearRampToValueAtTime(0.042, now + 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    filter.Q.value = 2.4;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 54; // Oppressive mains/fridge hum

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 81.5; // Dark fifth dissonance

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(ambGain);
    ambGain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);

    this.ambientGain = ambGain;
    this.ambientOsc1 = osc1;
    this.ambientOsc2 = osc2;
  }

  public stopAmbient(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    try {
      this.ambientGain.gain.setTargetAtTime(0.0001, now, 0.15);
      const o1 = this.ambientOsc1;
      const o2 = this.ambientOsc2;
      setTimeout(() => {
        try {
          o1?.stop();
          o2?.stop();
        } catch {
          // ignore
        }
      }, 450);
    } catch {
      // ignore
    }
    this.ambientGain = null;
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
  }

  public startChaseMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.chaseIntervalId !== null) return;
    this.chaseStep = 0;

    // 32-step (4-bar) D Phrygian / harmonic minor chase theme so it feels melodic rather than a tiny loop
    const bassFreqs = [
      // Bar 1 (Dm)
      73.42, 73.42, 87.31, 77.78, 73.42, 98.0, 92.5, 69.3,
      // Bar 2 (Dm -> Bb)
      73.42, 73.42, 110.0, 87.31, 77.78, 77.78, 116.54, 103.83,
      // Bar 3 (Gm -> Eb)
      98.0, 98.0, 116.54, 110.0, 77.78, 77.78, 98.0, 87.31,
      // Bar 4 (Bb -> A7 tension turnaround)
      116.54, 110.0, 98.0, 87.31, 110.0, 103.83, 82.41, 69.3,
    ];

    const leadMelody = [
      // Bar 1
      587.33, 0, 622.25, 587.33, 523.25, 0, 466.16, 440.0,
      // Bar 2
      587.33, 0, 698.46, 659.25, 622.25, 587.33, 466.16, 0,
      // Bar 3
      783.99, 0, 739.99, 698.46, 622.25, 0, 587.33, 523.25,
      // Bar 4
      466.16, 523.25, 587.33, 0, 554.37, 0, 440.0, 698.46,
    ];

    const padRoots = [293.66, 233.08, 392.0, 220.0];

    const triggerBeat = () => {
      if (!this.ctx || !this.sfxBus || this.muted) return;
      const now = this.ctx.currentTime;
      const step = this.chaseStep++ % 32;
      const bar = Math.floor(step / 8);

      // Driving tense horror bass pulse
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreqs[step], now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(step % 2 === 0 ? 440 : 270, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(step % 2 === 0 ? 0.13 : 0.075, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.21);

      // Haunting retro synth lead melody
      const leadFreq = leadMelody[step];
      if (leadFreq > 0) {
        const lead = this.ctx.createOscillator();
        lead.type = step >= 16 && step < 24 ? 'square' : 'triangle';
        lead.frequency.setValueAtTime(leadFreq, now);
        lead.frequency.linearRampToValueAtTime(leadFreq * 0.992, now + 0.28);

        const lFilter = this.ctx.createBiquadFilter();
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(1650, now);

        const lGain = this.ctx.createGain();
        lGain.gain.setValueAtTime(0.001, now);
        lGain.gain.linearRampToValueAtTime(0.068, now + 0.025);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        lead.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(this.sfxBus);
        lead.start(now);
        lead.stop(now + 0.32);
      }

      // Atmospheric minor pad chord tone on start of each bar
      if (step % 8 === 0) {
        const pad = this.ctx.createOscillator();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(padRoots[bar], now);

        const pGain = this.ctx.createGain();
        pGain.gain.setValueAtTime(0.001, now);
        pGain.gain.linearRampToValueAtTime(0.045, now + 0.12);
        pGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

        pad.connect(pGain);
        pGain.connect(this.sfxBus);
        pad.start(now);
        pad.stop(now + 1.3);
      }

      // Crisp offbeat percussive tick for chase urgency
      if (step % 4 === 2 && this.noiseBuffer) {
        const tick = this.ctx.createBufferSource();
        tick.buffer = this.noiseBuffer;
        const tFilter = this.ctx.createBiquadFilter();
        tFilter.type = 'highpass';
        tFilter.frequency.value = 2600;
        const tGain = this.ctx.createGain();
        tGain.gain.setValueAtTime(0.032, now);
        tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        tick.connect(tFilter);
        tFilter.connect(tGain);
        tGain.connect(this.sfxBus);
        tick.start(now, 0.2, 0.045);
      }
    };

    triggerBeat();
    this.chaseIntervalId = window.setInterval(triggerBeat, 210);
  }

  public stopChaseMusic(): void {
    if (this.chaseIntervalId !== null) {
      clearInterval(this.chaseIntervalId);
      this.chaseIntervalId = null;
    }
  }

  public startRain(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || this.rainSource) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1450;
    band.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.8);

    src.connect(band);
    band.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    this.rainSource = src;
    this.rainGain = gain;
  }

  public stopRain(): void {
    if (!this.ctx || !this.rainSource || !this.rainGain) return;
    const now = this.ctx.currentTime;
    try {
      this.rainGain.gain.setTargetAtTime(0.0001, now, 0.15);
      const src = this.rainSource;
      setTimeout(() => {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }, 450);
    } catch {
      // ignore
    }
    this.rainSource = null;
    this.rainGain = null;
  }

  public playHandSnatch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.32);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      src.start(now, 0, 0.36);
    }

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.24, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sGain);
    sGain.connect(this.sfxBus);
    sub.start(now);
    sub.stop(now + 0.4);
  }

  public playHorrorSting(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    [110, 116.54, 233.08, 466.16].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 1.35);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 1.35);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(i < 2 ? 0.16 : 0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(now);
      osc.stop(now + 1.45);
    });
  }

  public playWitchLaugh(volumeMult = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.15, Math.min(1.4, volumeMult));
    // 6-note creepy descending cackle ("khe-he-he-ha-ha-ha")
    const notes = [680, 620, 720, 560, 490, 420];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.135;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * (0.96 + Math.random() * 0.08), t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.11);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1180 - idx * 80, t);
      formant.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16 * vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playWitchScream(volumeMult = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const dur = 0.88;
    const vol = Math.max(0.25, Math.min(1.5, volumeMult));

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(640, now);
    osc1.frequency.exponentialRampToValueAtTime(1260, now + 0.16);
    osc1.frequency.exponentialRampToValueAtTime(980, now + 0.45);
    osc1.frequency.exponentialRampToValueAtTime(520, now + dur);

    // Wild frantic vibrato LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(26, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(325, now);
    osc2.frequency.exponentialRampToValueAtTime(610, now + 0.18);
    osc2.frequency.exponentialRampToValueAtTime(270, now + dur);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1450, now);
    formant.frequency.exponentialRampToValueAtTime(950, now + dur);
    formant.Q.value = 2.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * vol, now + 0.045);
    gain.gain.setValueAtTime(0.19 * vol, now + dur * 0.62);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxBus!);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);

    if (this.noiseBuffer) {
      const rasp = ctx.createBufferSource();
      rasp.buffer = this.noiseBuffer;
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 1850;
      rFilter.Q.value = 1.8;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.13 * vol, now + 0.05);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      rasp.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(this.sfxBus!);
      rasp.start(now, 0, dur);
    }
  }

  public playWitchEatAttack(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // 1. Loud witch shriek
    this.playWitchScream(1.45);

    // 2. Pained cat screech right as she grabs Barsik
    const catOsc = ctx.createOscillator();
    catOsc.type = 'sawtooth';
    catOsc.frequency.setValueAtTime(620, now + 0.08);
    catOsc.frequency.exponentialRampToValueAtTime(980, now + 0.22);
    catOsc.frequency.exponentialRampToValueAtTime(340, now + 0.65);

    const catGain = ctx.createGain();
    catGain.gain.setValueAtTime(0.001, now + 0.08);
    catGain.gain.linearRampToValueAtTime(0.28, now + 0.14);
    catGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    catOsc.connect(catGain);
    catGain.connect(this.sfxBus);
    catOsc.start(now + 0.08);
    catOsc.stop(now + 0.72);

    // 3. Visceral wet snapping/biting crunches
    if (this.noiseBuffer) {
      [0.42, 0.78, 1.12].forEach((offset) => {
        const t = now + offset;
        const bite = ctx.createBufferSource();
        bite.buffer = this.noiseBuffer!;
        const bFilter = ctx.createBiquadFilter();
        bFilter.type = 'bandpass';
        bFilter.frequency.setValueAtTime(1100, t);
        bFilter.frequency.exponentialRampToValueAtTime(320, t + 0.18);
        bFilter.Q.value = 1.5;

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.001, t);
        bGain.gain.linearRampToValueAtTime(0.42, t + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

        bite.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.sfxBus!);
        bite.start(t, Math.random() * 0.3, 0.22);

        const thud = ctx.createOscillator();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(140, t);
        thud.frequency.exponentialRampToValueAtTime(42, t + 0.14);
        const tGain = ctx.createGain();
        tGain.gain.setValueAtTime(0.28, t);
        tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        thud.connect(tGain);
        tGain.connect(this.sfxBus!);
        thud.start(t);
        thud.stop(t + 0.16);
      });
    }
  }

  public playBirdChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const base = 2200 + Math.random() * 900;
    const phrases = [0, 0.09, 0.21];
    phrases.forEach((off, i) => {
      const t = now + off;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f0 = base * (i === 1 ? 1.18 : 1.0);
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * (i === 2 ? 1.32 : 1.22), t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.94, t + 0.08);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Initial sharp lightning crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const cFilter = ctx.createBiquadFilter();
    cFilter.type = 'bandpass';
    cFilter.frequency.setValueAtTime(1600, now);
    cFilter.frequency.exponentialRampToValueAtTime(180, now + 0.32);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    crack.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(this.sfxBus);
    crack.start(now, 0, 0.38);

    // Deep rolling thunder rumble
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;
    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'lowpass';
    rFilter.frequency.setValueAtTime(280, now + 0.08);
    rFilter.frequency.exponentialRampToValueAtTime(65, now + 2.1);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now + 0.06);
    rGain.gain.linearRampToValueAtTime(0.36, now + 0.25);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    rumble.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(this.sfxBus);
    rumble.start(now + 0.05);
    rumble.stop(now + 2.25);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Sample-and-hold decimated noise (~12-16 kHz retro PCM crunch) */
  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const hold = Math.max(2, Math.round(ctx.sampleRate / 14000));
    let heldVal = 0;
    for (let i = 0; i < length; i++) {
      if (i % hold === 0) {
        heldVal = Math.round((Math.random() * 2 - 1) * 32) / 32;
      }
      data[i] = heldVal;
    }
    return buffer;
  }

  public playMeow(loud = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const dur = loud ? 0.68 : 0.4;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';

    // Deeper, husky low-pitched tom-cat notes fitting the gritty 90s style
    const baseF = loud ? 255 : 195;
    const peakF = loud ? 375 : 275;
    const endF = loud ? 185 : 145;

    osc1.frequency.setValueAtTime(baseF, now);
    osc1.frequency.exponentialRampToValueAtTime(peakF, now + dur * 0.28);
    osc1.frequency.exponentialRampToValueAtTime(endF, now + dur);

    // Sub-octave chest resonance
    osc2.frequency.setValueAtTime(baseF * 0.5, now);
    osc2.frequency.exponentialRampToValueAtTime(peakF * 0.51, now + dur * 0.28);
    osc2.frequency.exponentialRampToValueAtTime(endF * 0.49, now + dur);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = loud ? 2.4 : 2.8;
    formant.frequency.setValueAtTime(480, now);
    formant.frequency.exponentialRampToValueAtTime(740, now + dur * 0.25);
    formant.frequency.exponentialRampToValueAtTime(360, now + dur);

    const gain = ctx.createGain();
    const peakGain = loud ? 0.42 : 0.24;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.05);
    gain.gain.setValueAtTime(peakGain * 0.85, now + dur * 0.62);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxBus!);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  public playKittenSqueak(volumeMult = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const dur = 0.34;
    const clampedMult = Math.max(0.06, Math.min(1.85, volumeMult));
    const peakGain = 0.085 * clampedMult;
    const pitchVar = 0.96 + Math.random() * 0.08;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(2280 * pitchVar, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(1920 * pitchVar, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(1420 * pitchVar, now + dur);

    // High-pitched harmonic overtone for tiny-kitten squeakiness
    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(2860 * pitchVar, now);
    overtone.frequency.exponentialRampToValueAtTime(3750 * pitchVar, now + 0.09);
    overtone.frequency.exponentialRampToValueAtTime(2480 * pitchVar, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.035);
    gain.gain.setValueAtTime(peakGain * 0.85, now + dur * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(peakGain * 0.34, now + 0.035);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    overtone.connect(oGain);
    gain.connect(this.sfxBus!);
    oGain.connect(this.sfxBus!);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + dur + 0.03);
    overtone.stop(now + dur + 0.03);
  }

  public playMouseSqueak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    [0, 0.075].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450 + idx * 180, t);
      osc.frequency.exponentialRampToValueAtTime(2150, t + 0.04);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  public playDogBark(aggressive = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const bursts = aggressive ? [0, 0.17, 0.34] : [0, 0.22];

    bursts.forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(aggressive ? 155 : 120, t);
      osc.frequency.exponentialRampToValueAtTime(aggressive ? 235 : 175, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.14);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = aggressive ? 950 : 620;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(aggressive ? 0.32 : 0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playPurr(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    if (now - this.lastPurrTime < 0.75) return;
    this.lastPurrTime = now;

    const dur = 0.72;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(27, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.06;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.15);
    gain.gain.linearRampToValueAtTime(0.12, now + dur - 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  public playPawStep(sprinting: boolean, surface: 'wood' | 'tile'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      surface === 'tile' ? 1200 + Math.random() * 250 : 650 + Math.random() * 180;
    filter.Q.value = 2.0;

    const gain = ctx.createGain();
    const vol = sprinting ? 0.075 : 0.042;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);
    src.start(now, Math.random() * 0.5, 0.05);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.12);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playLand(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playSwipe(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);
    src.start(now, Math.random() * 0.4, 0.12);
  }

  public playCrash(material: PropMaterialType): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = material === 'ceramic' ? 2200 : material === 'plastic' ? 1100 : 420;
    filter.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(material === 'ceramic' ? 0.34 : 0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (material === 'ceramic' ? 0.24 : 0.14));

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxBus!);
    src.start(now, 0, 0.25);

    const freqs =
      material === 'ceramic'
        ? [1180, 1920, 2860]
        : material === 'plastic'
          ? [380, 620]
          : [130, 82];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = material === 'book' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (0.95 + Math.random() * 0.1), now);
      if (material === 'book') {
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (material === 'ceramic' ? 0.28 : 0.13));
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  public playLitterDig(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.085;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400 + i * 350, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus!);
      src.start(t, Math.random() * 0.6, 0.08);
    }
  }

  public playToilet(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 2.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);
    src.start(now, 0.1, 0.45);
  }

  public playEat(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.11;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400 + i * 240;
      filter.Q.value = 2.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus!);
      src.start(t, Math.random() * 0.5, 0.06);
    }
  }

  public playScratch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.12);
    filter.Q.value = 3.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);
    src.start(now, Math.random() * 0.5, 0.14);
  }

  public playDoor(open: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(open ? 190 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 260 : 120, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCageLock(locked: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    [420, locked ? 260 : 580].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playOwnerSnore(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(74, now + 0.75);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  public playOwnerYell(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.36);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(620, now);
    formant.frequency.linearRampToValueAtTime(840, now + 0.14);
    formant.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playOwnerStep(distanceFactor = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.02, Math.min(0.16, 0.15 * distanceFactor));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}
