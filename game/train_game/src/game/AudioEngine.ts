import { RadioStation, TrainKind } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private cricketGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioLowpass: BiquadFilterNode | null = null;
  private carNoiseGain: GainNode | null = null;
  private carNoiseFilter: BiquadFilterNode | null = null;
  private carHumOsc: OscillatorNode | null = null;
  private carHumGain: GainNode | null = null;
  private motoOsc: OscillatorNode | null = null;
  private motoSubOsc: OscillatorNode | null = null;
  private motoBandFilter: BiquadFilterNode | null = null;
  private motoGain: GainNode | null = null;
  private motoNoiseGain: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private sochiMusicBus: GainNode | null = null;
  private sochiMusicGain: GainNode | null = null;
  private sochiMusicActive = false;
  private sochiMusicTimer: number | null = null;
  private sochiMusicStep = 0;
  private sochiCrowdPopTimer = 0;
  private choirBus: GainNode | null = null;
  private choirGain: GainNode | null = null;
  private choirActive = false;
  private choirTimer: number | null = null;
  private choirStep = 0;

  private muted = false;
  private volume = 0.7;
  private initialized = false;
  private radioStation: RadioStation = 'off';
  private radioTimer: number | null = null;
  private talkTimer: number | null = null;
  private radioStep = 0;
  private talkSpeaker: 'male' | 'female' = 'male';
  private talkTurnCount = 0;

  private lastClackTime = 0;
  private lastBellTime = 0;
  private lastStepTime = 0;
  private lastCricketTime = 0;
  private lastScreechTime = 0;

  private caveSubWindGain: GainNode | null = null;
  private caveHowlGain: GainNode | null = null;
  private caveHowlFilter: BiquadFilterNode | null = null;
  private nextCaveDripTimer = 1.6;
  private nextCaveInTimer = 15.0;
  private caveBreathTimer = 0.6;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 3-second pink-ish noise buffer
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buffer;

    // Train low-frequency rumble bed
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = buffer;
    rumbleSrc.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 140;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0;
    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(master);
    rumbleSrc.start();
    this.rumbleFilter = rumbleFilter;
    this.rumbleGain = rumbleGain;

    // Wind draft bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.8;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.03;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    // Rain patter bed
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1200;
    rainFilter.Q.value = 0.45;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;

    // Night crickets
    const cricketGain = ctx.createGain();
    cricketGain.gain.value = 0.024;
    cricketGain.connect(master);
    this.cricketGain = cricketGain;

    // Vintage Desk Radio speaker chain (warm mid-focused speaker EQ)
    const radioHp = ctx.createBiquadFilter();
    radioHp.type = 'highpass';
    radioHp.frequency.value = 160;
    const radioLp = ctx.createBiquadFilter();
    radioLp.type = 'lowpass';
    radioLp.frequency.value = 3200;
    const radioGain = ctx.createGain();
    radioGain.gain.value = 0;
    radioHp.connect(radioLp);
    radioLp.connect(radioGain);
    radioGain.connect(master);
    this.radioLowpass = radioHp; // input node to radio chain
    this.radioGain = radioGain;

    // Gentle non-annoying passing car tire whoosh + soft low engine hum
    const carNoiseSrc = ctx.createBufferSource();
    carNoiseSrc.buffer = buffer;
    carNoiseSrc.loop = true;
    const carNoiseFilter = ctx.createBiquadFilter();
    carNoiseFilter.type = 'lowpass';
    carNoiseFilter.frequency.value = 320;
    const carNoiseGain = ctx.createGain();
    carNoiseGain.gain.value = 0;
    carNoiseSrc.connect(carNoiseFilter);
    carNoiseFilter.connect(carNoiseGain);
    carNoiseGain.connect(master);
    carNoiseSrc.start();
    this.carNoiseFilter = carNoiseFilter;
    this.carNoiseGain = carNoiseGain;

    const carHumOsc = ctx.createOscillator();
    carHumOsc.type = 'triangle';
    carHumOsc.frequency.value = 76;
    const carHumLp = ctx.createBiquadFilter();
    carHumLp.type = 'lowpass';
    carHumLp.frequency.value = 155;
    const carHumGain = ctx.createGain();
    carHumGain.gain.value = 0;
    carHumOsc.connect(carHumLp);
    carHumLp.connect(carHumGain);
    carHumGain.connect(master);
    carHumOsc.start();
    this.carHumOsc = carHumOsc;
    this.carHumGain = carHumGain;

    // Motorcycle 2-stroke raspy exhaust ("пердёж": choppy saw + low-mid sputter)
    const motoOsc = ctx.createOscillator();
    motoOsc.type = 'sawtooth';
    motoOsc.frequency.value = 54;
    const motoSubOsc = ctx.createOscillator();
    motoSubOsc.type = 'sawtooth';
    motoSubOsc.frequency.value = 108;

    const motoBand = ctx.createBiquadFilter();
    motoBand.type = 'bandpass';
    motoBand.frequency.value = 380;
    motoBand.Q.value = 2.1;

    // 18 Hz choppy exhaust pulse modulation
    const motoPulseGate = ctx.createGain();
    motoPulseGate.gain.value = 0.55;
    const motoLfo = ctx.createOscillator();
    motoLfo.type = 'square';
    motoLfo.frequency.value = 18.5;
    const motoLfoDepth = ctx.createGain();
    motoLfoDepth.gain.value = 0.42;
    motoLfo.connect(motoLfoDepth);
    motoLfoDepth.connect(motoPulseGate.gain);

    const motoGain = ctx.createGain();
    motoGain.gain.value = 0;

    motoOsc.connect(motoBand);
    motoSubOsc.connect(motoBand);
    motoBand.connect(motoPulseGate);
    motoPulseGate.connect(motoGain);
    motoGain.connect(master);
    motoOsc.start();
    motoSubOsc.start();
    motoLfo.start();
    this.motoOsc = motoOsc;
    this.motoSubOsc = motoSubOsc;
    this.motoBandFilter = motoBand;
    this.motoGain = motoGain;

    // Raspy exhaust puff noise bed for motorcycles
    const motoNoiseSrc = ctx.createBufferSource();
    motoNoiseSrc.buffer = buffer;
    motoNoiseSrc.loop = true;
    const motoNoiseBp = ctx.createBiquadFilter();
    motoNoiseBp.type = 'bandpass';
    motoNoiseBp.frequency.value = 290;
    motoNoiseBp.Q.value = 2.0;
    const motoNoiseGain = ctx.createGain();
    motoNoiseGain.gain.value = 0;
    motoNoiseSrc.connect(motoNoiseBp);
    motoNoiseBp.connect(motoPulseGate);
    motoNoiseSrc.connect(motoNoiseGain);
    motoNoiseGain.connect(master);
    motoNoiseSrc.start();
    this.motoNoiseGain = motoNoiseGain;

    // Sochi sea surf rolling waves bed
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = buffer;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 380;
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();
    this.oceanFilter = oceanFilter;
    this.oceanGain = oceanGain;

    // Sochi resort crowd hubbub & lively chatter bed
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = buffer;
    crowdSrc.loop = true;
    const crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 620;
    crowdFilter.Q.value = 0.85;
    const crowdGain = ctx.createGain();
    crowdGain.gain.value = 0;
    crowdSrc.connect(crowdFilter);
    crowdFilter.connect(crowdGain);
    crowdGain.connect(master);
    crowdSrc.start();
    this.crowdFilter = crowdFilter;
    this.crowdGain = crowdGain;

    // Sochi Hawaiian music bus with warm tropical acoustic lowpass + 2-tap beach reverb
    const sochiMusicBus = ctx.createGain();
    sochiMusicBus.gain.value = 1.0;

    const sochiWarmLp = ctx.createBiquadFilter();
    sochiWarmLp.type = 'lowpass';
    sochiWarmLp.frequency.value = 2150;

    const sochiMusicGain = ctx.createGain();
    sochiMusicGain.gain.value = 0;

    sochiMusicBus.connect(sochiWarmLp);
    sochiWarmLp.connect(sochiMusicGain);
    sochiMusicGain.connect(master);

    [
      { time: 0.17, gain: 0.28, lp: 1500 },
      { time: 0.31, gain: 0.16, lp: 1150 },
    ].forEach((tap) => {
      const del = ctx.createDelay(0.6);
      del.delayTime.value = tap.time;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = tap.lp;
      const g = ctx.createGain();
      g.gain.value = tap.gain;
      sochiMusicBus.connect(del);
      del.connect(lp);
      lp.connect(g);
      g.connect(sochiMusicGain);
    });

    this.sochiMusicBus = sochiMusicBus;
    this.sochiMusicGain = sochiMusicGain;

    // Warm church choir reverb bus (for August 10 Christian Holiday)
    const choirBus = ctx.createGain();
    choirBus.gain.value = 1.0;
    const choirLp = ctx.createBiquadFilter();
    choirLp.type = 'lowpass';
    choirLp.frequency.value = 1850;
    const choirGain = ctx.createGain();
    choirGain.gain.value = 0;
    choirBus.connect(choirLp);
    choirLp.connect(choirGain);
    choirGain.connect(master);
    [
      { time: 0.22, gain: 0.34 },
      { time: 0.44, gain: 0.22 },
    ].forEach((tap) => {
      const del = ctx.createDelay(0.8);
      del.delayTime.value = tap.time;
      const g = ctx.createGain();
      g.gain.value = tap.gain;
      choirBus.connect(del);
      del.connect(choirLp);
      choirLp.connect(g);
      g.connect(choirGain);
    });
    this.choirBus = choirBus;
    this.choirGain = choirGain;

    // Deep cave subterranean wind & tunnel draft resonance
    const caveSubSrc = ctx.createBufferSource();
    caveSubSrc.buffer = buffer;
    caveSubSrc.loop = true;
    const caveSubLp = ctx.createBiquadFilter();
    caveSubLp.type = 'lowpass';
    caveSubLp.frequency.value = 105;
    const caveSubGain = ctx.createGain();
    caveSubGain.gain.value = 0;
    caveSubSrc.connect(caveSubLp);
    caveSubLp.connect(caveSubGain);
    caveSubGain.connect(master);
    caveSubSrc.start();
    this.caveSubWindGain = caveSubGain;

    const caveHowlSrc = ctx.createBufferSource();
    caveHowlSrc.buffer = buffer;
    caveHowlSrc.loop = true;
    const caveHowlBp = ctx.createBiquadFilter();
    caveHowlBp.type = 'bandpass';
    caveHowlBp.frequency.value = 260;
    caveHowlBp.Q.value = 3.2;
    const caveHowlGain = ctx.createGain();
    caveHowlGain.gain.value = 0;
    caveHowlSrc.connect(caveHowlBp);
    caveHowlBp.connect(caveHowlGain);
    caveHowlGain.connect(master);
    caveHowlSrc.start();
    this.caveHowlFilter = caveHowlBp;
    this.caveHowlGain = caveHowlGain;

    this.initialized = true;
    if (this.radioStation !== 'off') {
      this.startRadioStation(this.radioStation);
    }
    if (this.sochiMusicActive) {
      this.startSochiMusicLoop();
    }
    if (this.choirActive) {
      this.startChoirLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public updateAmbient(
    nowSec: number,
    isNight: boolean,
    brokenWindows: boolean,
    isOutside: boolean,
    isRaining: boolean,
    trainProximity: number,
    trainSpeed: number,
    isHeavyFreight: boolean,
    barrierClosingOrClosed: boolean,
    isTrainNear: boolean,
  ): void {
    if (!this.ctx || !this.initialized || this.muted) return;
    if (this.ctx.state === 'suspended') return;
    const t = this.ctx.currentTime;

    // Wind / outdoor breeze
    if (this.windGain && this.windFilter) {
      const targetWind = isOutside
        ? 0.095
        : brokenWindows
          ? isNight
            ? 0.08
            : 0.06
          : 0.014;
      this.windGain.gain.setTargetAtTime(targetWind, t, 0.35);
      this.windFilter.frequency.setTargetAtTime(isOutside || brokenWindows ? 420 : 200, t, 0.4);
    }

    // Rain patter (muffled inside, crisp outside)
    if (this.rainGain && this.rainFilter) {
      const targetRain = isRaining ? (isOutside ? 0.28 : brokenWindows ? 0.16 : 0.075) : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, t, 0.5);
      this.rainFilter.frequency.setTargetAtTime(isOutside ? 2200 : brokenWindows ? 1400 : 620, t, 0.5);
    }

    // Train low-frequency rumble (much louder & heavier for freight!)
    if (this.rumbleGain && this.rumbleFilter) {
      const mult = isHeavyFreight ? 0.68 : 0.4;
      const outdoorBoost = isOutside ? 1.25 : 1.0;
      this.rumbleGain.gain.setTargetAtTime(trainProximity * mult * outdoorBoost, t, 0.12);
      this.rumbleFilter.frequency.setTargetAtTime(
        (isHeavyFreight ? 130 : 95) + trainProximity * (isHeavyFreight ? 240 : 165),
        t,
        0.15,
      );
    }

    // Rhythmic rail-joint wheel clatter
    if (trainProximity > 0.07 && trainSpeed > 1) {
      const interval = Math.max(0.24, Math.min(0.92, 6.8 / trainSpeed));
      if (nowSec - this.lastClackTime >= interval) {
        this.lastClackTime = nowSec;
        this.playRailClack(trainProximity, isHeavyFreight, isOutside);
      }
    }

    // Heavy freight metal screech & iron grinding
    if (isHeavyFreight && trainProximity > 0.25 && nowSec - this.lastScreechTime > 1.7 + Math.random() * 2.1) {
      this.lastScreechTime = nowSec;
      this.playMetalScreech(trainProximity * (isOutside ? 1.25 : 0.9));
    }

    // Crossing bell when barrier is down or moving (30% quieter!)
    if (barrierClosingOrClosed && (isTrainNear || Math.random() < 0.7)) {
      if (nowSec - this.lastBellTime >= 0.72) {
        this.lastBellTime = nowSec;
        this.playCrossingBell(isOutside ? 0.14 : brokenWindows ? 0.098 : 0.045);
      }
    }

    // Calm night cricket chirps
    if (isNight && !isRaining && nowSec - this.lastCricketTime > 2.2 + Math.random() * 2.5) {
      this.lastCricketTime = nowSec;
      this.playNightCricket(isOutside ? 0.036 : brokenWindows ? 0.024 : 0.01);
    }
  }

  public updateTrafficAudio(
    carProx: number,
    carHeavy: boolean,
    motoProx: number,
    motoApproaching: boolean,
    isOutside: boolean,
    brokenWindows: boolean,
  ): void {
    if (!this.ctx || !this.initialized || this.muted || this.ctx.state === 'suspended') return;
    const t = this.ctx.currentTime;
    const envMult = isOutside ? 1.0 : brokenWindows ? 0.56 : 0.28;

    // Gentle non-annoying car whoosh + soft low engine hum
    if (this.carNoiseGain && this.carNoiseFilter && this.carHumGain && this.carHumOsc) {
      const cTarget = carProx * 0.068 * envMult;
      this.carNoiseGain.gain.setTargetAtTime(cTarget, t, 0.09);
      this.carNoiseFilter.frequency.setTargetAtTime(240 + carProx * 260, t, 0.12);
      this.carHumOsc.frequency.setTargetAtTime(carHeavy ? 56 : 78, t, 0.12);
      this.carHumGain.gain.setTargetAtTime(carProx * (carHeavy ? 0.032 : 0.018) * envMult, t, 0.09);
    }

    // Punchy raspy motorcycle exhaust ("пердёж")
    if (this.motoGain && this.motoOsc && this.motoSubOsc && this.motoBandFilter && this.motoNoiseGain) {
      const mTarget = motoProx * 0.135 * envMult;
      const baseFreq = motoApproaching ? 62 : 47;
      this.motoOsc.frequency.setTargetAtTime(baseFreq, t, 0.1);
      this.motoSubOsc.frequency.setTargetAtTime(baseFreq * 2.02, t, 0.1);
      this.motoBandFilter.frequency.setTargetAtTime(320 + motoProx * 250, t, 0.1);
      this.motoGain.gain.setTargetAtTime(mTarget, t, 0.06);
      this.motoNoiseGain.gain.setTargetAtTime(motoProx * 0.048 * envMult, t, 0.06);
    }
  }

  public updateOceanAudio(active: boolean, elapsedSec: number, insideHotel: boolean): void {
    if (!this.ctx || !this.initialized || !this.oceanGain || !this.oceanFilter) return;
    const t = this.ctx.currentTime;
    if (!active || this.muted || this.ctx.state === 'suspended') {
      this.oceanGain.gain.setTargetAtTime(0, t, 0.25);
      return;
    }
    const waveSwell = 0.55 + 0.45 * Math.sin(elapsedSec * 0.72);
    const mult = insideHotel ? 0.28 : 1.0;
    this.oceanGain.gain.setTargetAtTime((0.08 + waveSwell * 0.085) * mult, t, 0.22);
    this.oceanFilter.frequency.setTargetAtTime(
      insideHotel ? 210 : 280 + waveSwell * 420,
      t,
      0.24,
    );
  }

  public updateSochiAudio(active: boolean, elapsedSec: number, insideHotel: boolean): void {
    this.sochiMusicActive = active;
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;

    if (!active || this.muted || this.ctx.state === 'suspended') {
      this.stopSochiMusicLoop();
      this.crowdGain?.gain.setTargetAtTime(0, t, 0.2);
      this.sochiMusicGain?.gain.setTargetAtTime(0, t, 0.2);
      return;
    }

    if (this.sochiMusicTimer === null) {
      this.startSochiMusicLoop();
    }

    const chatterPulse = 0.85 + 0.15 * Math.sin(elapsedSec * 1.9);
    const targetCrowd = (insideHotel ? 0.072 : 0.115) * chatterPulse;
    this.crowdGain?.gain.setTargetAtTime(targetCrowd, t, 0.25);
    if (this.crowdFilter) {
      this.crowdFilter.frequency.setTargetAtTime(insideHotel ? 560 : 690, t, 0.25);
    }
    this.sochiMusicGain?.gain.setTargetAtTime(insideHotel ? 0.26 : 0.44, t, 0.25);

    if (elapsedSec >= this.sochiCrowdPopTimer) {
      this.sochiCrowdPopTimer = elapsedSec + 0.65 + Math.random() * 0.75;
      this.playSochiCrowdMurmur(insideHotel);
    }
  }

  private startSochiMusicLoop(): void {
    if (!this.ctx || this.sochiMusicTimer !== null) return;
    this.scheduleHawaiianStep();
    this.sochiMusicTimer = window.setInterval(() => {
      if (!this.sochiMusicActive || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.scheduleHawaiianStep();
    }, 390);
  }

  private stopSochiMusicLoop(): void {
    if (this.sochiMusicTimer !== null) {
      window.clearInterval(this.sochiMusicTimer);
      this.sochiMusicTimer = null;
    }
  }

  private scheduleHawaiianStep(): void {
    if (!this.ctx || !this.sochiMusicBus) return;
    const t = this.ctx.currentTime + 0.025;
    const step = this.sochiMusicStep % 64;
    const bar = Math.floor(step / 8);
    const eighth = step % 8;
    this.sochiMusicStep = (this.sochiMusicStep + 1) % 64;

    // Warm authentic Hawaiian Slack-Key & Lap-Steel Progression (C6 | G7 | Fmaj7 | G7 | Cmaj7 | Am7 | F6 | G7)
    const chords: {
      bass: number;
      altBass: number;
      uke: number[];
      steel: (number | null)[];
      steelDur: number;
    }[] = [
      { bass: 130.81, altBass: 196.0, uke: [261.63, 329.63, 392.0, 440.0], steel: [659.25, null, null, 783.99, 880.0, null, null, null], steelDur: 1.45 },
      { bass: 98.0, altBass: 146.83, uke: [246.94, 293.66, 349.23, 440.0], steel: [698.46, null, 659.25, null, 587.33, null, null, null], steelDur: 1.25 },
      { bass: 174.61, altBass: 130.81, uke: [261.63, 349.23, 440.0, 523.25], steel: [523.25, null, 659.25, null, 880.0, null, 783.99, null], steelDur: 1.35 },
      { bass: 98.0, altBass: 146.83, uke: [246.94, 293.66, 392.0, 493.88], steel: [659.25, null, 587.33, null, 493.88, null, 587.33, null], steelDur: 1.2 },
      { bass: 130.81, altBass: 196.0, uke: [261.63, 329.63, 392.0, 493.88], steel: [1046.5, null, null, 987.77, 880.0, null, 783.99, null], steelDur: 1.45 },
      { bass: 110.0, altBass: 164.81, uke: [220.0, 261.63, 329.63, 392.0], steel: [880.0, null, 783.99, null, 659.25, null, null, null], steelDur: 1.35 },
      { bass: 174.61, altBass: 130.81, uke: [220.0, 261.63, 349.23, 440.0], steel: [698.46, null, 783.99, null, 880.0, null, 783.99, null], steelDur: 1.35 },
      { bass: 98.0, altBass: 146.83, uke: [246.94, 293.66, 349.23, 392.0], steel: [587.33, null, 659.25, null, 523.25, null, null, null], steelDur: 1.5 },
    ];

    const c = chords[bar];
    const dest = this.sochiMusicBus;

    // 1. Deep warm acoustic island upright bass
    if (eighth === 0 || eighth === 4) {
      const bf = eighth === 0 ? c.bass : c.altBass;
      const bOsc = this.ctx.createOscillator();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bf, t);
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.22, t + 0.035);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      bOsc.connect(bGain);
      bGain.connect(dest);
      bOsc.start(t);
      bOsc.stop(t + 0.98);
    }

    // 2. Organic Nylon Slack-Key Ukulele & Acoustic Guitar (mellow sine+octave, long ring, human finger strum)
    if (eighth === 0 || eighth === 2 || eighth === 3 || eighth === 5 || eighth === 6) {
      const isUp = eighth === 3 || eighth === 5;
      const amp = eighth === 0 ? 0.085 : 0.056;
      const ringDur = eighth === 0 ? 1.15 : 0.78;
      const ordered = isUp ? [...c.uke].reverse() : c.uke;
      ordered.forEach((f, idx) => {
        if (!this.ctx) return;
        const st = t + idx * 0.022 + Math.random() * 0.005;

        const uFund = this.ctx.createOscillator();
        uFund.type = 'sine';
        uFund.frequency.setValueAtTime(f, st);

        const uOct = this.ctx.createOscillator();
        uOct.type = 'sine';
        uOct.frequency.setValueAtTime(f * 2.0, st);

        const octGain = this.ctx.createGain();
        octGain.gain.setValueAtTime(0.24, st);
        octGain.gain.exponentialRampToValueAtTime(0.04, st + 0.25);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1650, st);
        lp.frequency.exponentialRampToValueAtTime(480, st + ringDur);

        const ug = this.ctx.createGain();
        ug.gain.setValueAtTime(0.001, st);
        ug.gain.linearRampToValueAtTime(amp, st + 0.014);
        ug.gain.exponentialRampToValueAtTime(0.001, st + ringDur);

        uFund.connect(lp);
        uOct.connect(octGain);
        octGain.connect(lp);
        lp.connect(ug);
        ug.connect(dest);

        uFund.start(st);
        uOct.start(st);
        uFund.stop(st + ringDur + 0.04);
        uOct.stop(st + ringDur + 0.04);
      });
    }

    // 3. Soft Hawaiian Ipu gourd / warm bongo tap on gentle offbeats
    if (eighth === 2 || eighth === 6) {
      const ipu = this.ctx.createOscillator();
      ipu.type = 'sine';
      ipu.frequency.setValueAtTime(eighth === 2 ? 155 : 132, t);
      ipu.frequency.exponentialRampToValueAtTime(82, t + 0.075);
      const ig = this.ctx.createGain();
      ig.gain.setValueAtTime(0.001, t);
      ig.gain.linearRampToValueAtTime(0.055, t + 0.008);
      ig.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      ipu.connect(ig);
      ig.connect(dest);
      ipu.start(t);
      ipu.stop(t + 0.1);
    }

    // 4. Singing Hawaiian Lap-Steel Guitar with real 5.5Hz vibrato & long portamento glissando!
    const note = c.steel[eighth];
    if (note) {
      const dur = c.steel[(eighth + 1) % 8] === null ? c.steelDur : 0.72;
      const glideStart = note * 0.84; // smooth 3-semitone steel-bar slide up!

      const sOsc = this.ctx.createOscillator();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(glideStart, t);
      sOsc.frequency.exponentialRampToValueAtTime(note, t + 0.24);

      const sHarm = this.ctx.createOscillator();
      sHarm.type = 'sine';
      sHarm.frequency.setValueAtTime(glideStart * 2.0, t);
      sHarm.frequency.exponentialRampToValueAtTime(note * 2.0, t + 0.24);
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.22;

      // Dedicated Hawaiian vibrato LFO (5.5 Hz pitch waver)
      const vib = this.ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.value = 5.5;
      const vibDepth = this.ctx.createGain();
      vibDepth.gain.setValueAtTime(0, t);
      vibDepth.gain.linearRampToValueAtTime(note * 0.011, t + 0.34);
      vib.connect(vibDepth);
      vibDepth.connect(sOsc.frequency);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1480;

      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.14, t + 0.14);
      sg.gain.setValueAtTime(0.115, t + dur * 0.62);
      sg.gain.exponentialRampToValueAtTime(0.001, t + dur);

      sOsc.connect(lp);
      sHarm.connect(harmGain);
      harmGain.connect(lp);
      lp.connect(sg);
      sg.connect(dest);

      sOsc.start(t);
      sHarm.start(t);
      vib.start(t);
      sOsc.stop(t + dur + 0.04);
      sHarm.stop(t + dur + 0.04);
      vib.stop(t + dur + 0.04);
    }
  }

  private playSochiCrowdMurmur(insideHotel: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const isFemale = Math.random() < 0.52;
    const isLaugh = Math.random() < 0.24;
    const f0 = isFemale ? 210 + Math.random() * 50 : 112 + Math.random() * 38;
    const syllables = isLaugh ? 4 : 3 + Math.floor(Math.random() * 4);
    const volScale = insideHotel ? 0.045 : 0.068;

    let cur = t + 0.02;
    for (let i = 0; i < syllables; i++) {
      const dur = isLaugh ? 0.075 : 0.09 + Math.random() * 0.09;
      const pitch = isLaugh ? f0 * (1.18 - i * 0.05) : f0 * (0.9 + Math.random() * 0.18);

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch, cur);
      osc.frequency.linearRampToValueAtTime(pitch * (isLaugh ? 0.92 : 0.96), cur + dur);

      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = (isFemale ? 740 : 530) + Math.random() * 260;
      f1.Q.value = 3.8;

      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = (isFemale ? 1580 : 1180) + Math.random() * 380;
      f2.Q.value = 4.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, cur);
      g.gain.linearRampToValueAtTime(volScale, cur + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, cur + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(g);
      f2.connect(g);
      g.connect(this.masterGain);
      osc.start(cur);
      osc.stop(cur + dur + 0.02);
      cur += dur + (isLaugh ? 0.035 : 0.045);
    }
  }

  public silenceTraffic(): void {
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;
    this.carNoiseGain?.gain.setTargetAtTime(0, t, 0.05);
    this.carHumGain?.gain.setTargetAtTime(0, t, 0.05);
    this.motoGain?.gain.setTargetAtTime(0, t, 0.05);
    this.motoNoiseGain?.gain.setTargetAtTime(0, t, 0.05);
  }

  public silenceContinuous(): void {
    this.stopSochiMusicLoop();
    this.stopChoirLoop();
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;
    this.carNoiseGain?.gain.setTargetAtTime(0, t, 0.05);
    this.carHumGain?.gain.setTargetAtTime(0, t, 0.05);
    this.motoGain?.gain.setTargetAtTime(0, t, 0.05);
    this.motoNoiseGain?.gain.setTargetAtTime(0, t, 0.05);
    this.rumbleGain?.gain.setTargetAtTime(0, t, 0.05);
    this.oceanGain?.gain.setTargetAtTime(0, t, 0.08);
    this.crowdGain?.gain.setTargetAtTime(0, t, 0.08);
    this.sochiMusicGain?.gain.setTargetAtTime(0, t, 0.08);
    this.choirGain?.gain.setTargetAtTime(0, t, 0.08);
    this.rainGain?.gain.setTargetAtTime(0, t, 0.08);
    this.windGain?.gain.setTargetAtTime(0, t, 0.12);
    this.caveSubWindGain?.gain.setTargetAtTime(0, t, 0.12);
    this.caveHowlGain?.gain.setTargetAtTime(0, t, 0.12);
  }

  private playRailClack(proximity: number, heavy: boolean, isOutside: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const scale = (heavy ? 1.45 : 1.0) * (isOutside ? 1.22 : 1.0);
    const vol = Math.min(0.45, proximity * 0.32 * scale);

    [0, 0.14].forEach((offset) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (heavy ? 240 : 185) + Math.random() * 75;
      filter.Q.value = heavy ? 1.8 : 1.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(vol, t + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + (heavy ? 0.15 : 0.11));

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(t + offset, Math.random() * 1.5, 0.16);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 68 : 82, t + offset);
      osc.frequency.exponentialRampToValueAtTime(32, t + offset + 0.09);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(vol * (heavy ? 0.72 : 0.55), t + offset);
      og.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.11);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.12);
    });
  }

  private playMetalScreech(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = 0.75 + Math.random() * 0.55;

    // Deep heavy freight bogie rumble & muffled brake hiss (no piercing high-frequency squeaks)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220 + Math.random() * 90, t);
    bp.frequency.linearRampToValueAtTime(160, t + dur);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(Math.min(0.12, intensity * 0.095), t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 1.2, dur + 0.05);

    const bass = this.ctx.createOscillator();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(64 + Math.random() * 14, t);
    bass.frequency.exponentialRampToValueAtTime(38, t + dur * 0.7);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, t);
    bg.gain.linearRampToValueAtTime(Math.min(0.06, intensity * 0.048), t + 0.05);
    bg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.75);
    bass.connect(bg);
    bg.connect(this.masterGain);
    bass.start(t);
    bass.stop(t + dur * 0.8);
  }

  /**
   * Unintelligible distant female railway PA loudspeaker announcement (~10s) with spacious outdoor echo.
   */
  public playLoudspeakerAnnouncement(isOutside: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    const hornBus = this.ctx.createBiquadFilter();
    hornBus.type = 'bandpass';
    hornBus.frequency.value = 1320;
    hornBus.Q.value = 1.0;

    const directGain = this.ctx.createGain();
    directGain.gain.value = isOutside ? 0.56 : 0.34;
    hornBus.connect(directGain);
    directGain.connect(this.masterGain);

    // 4-tap spacious outdoor railway echo (210ms, 460ms, 780ms, 1140ms)
    [
      { time: 0.21, amp: 0.65 },
      { time: 0.46, amp: 0.45 },
      { time: 0.78, amp: 0.28 },
      { time: 1.14, amp: 0.16 },
    ].forEach((tap) => {
      if (!this.ctx || !this.masterGain) return;
      const delay = this.ctx.createDelay(1.5);
      delay.delayTime.value = tap.time;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1850 - tap.time * 700;
      const g = this.ctx.createGain();
      g.gain.value = tap.amp * (isOutside ? 0.44 : 0.26);
      hornBus.connect(delay);
      delay.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
    });

    // Opening station chime ("ding-don")
    [660, 523].forEach((freq, i) => {
      if (!this.ctx) return;
      const chime = this.ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.value = freq;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, t + i * 0.24);
      cg.gain.linearRampToValueAtTime(0.36, t + i * 0.24 + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.001, t + i * 0.24 + 0.52);
      chime.connect(cg);
      cg.connect(hornBus);
      chime.start(t + i * 0.24);
      chime.stop(t + i * 0.24 + 0.55);
    });

    // Two full echoing female announcement phrases spanning ~9.6 seconds (+ echo tail > 10s)
    const phrase1 = [
      { start: 0.8, dur: 0.28, f0: 242, f1: 680, f2: 1450 },
      { start: 1.12, dur: 0.24, f0: 256, f1: 420, f2: 1950 },
      { start: 1.4, dur: 0.34, f0: 228, f1: 580, f2: 1320 },
      { start: 1.9, dur: 0.22, f0: 248, f1: 510, f2: 1680 },
      { start: 2.16, dur: 0.28, f0: 262, f1: 720, f2: 1220 },
      { start: 2.48, dur: 0.26, f0: 238, f1: 440, f2: 1840 },
      { start: 2.78, dur: 0.44, f0: 215, f1: 610, f2: 1410 },
      { start: 3.38, dur: 0.24, f0: 240, f1: 490, f2: 1600 },
      { start: 3.66, dur: 0.28, f0: 252, f1: 640, f2: 1380 },
      { start: 3.98, dur: 0.42, f0: 208, f1: 540, f2: 1260 },
    ];

    const phrase2 = [
      { start: 5.1, dur: 0.26, f0: 244, f1: 660, f2: 1510 },
      { start: 5.4, dur: 0.22, f0: 258, f1: 430, f2: 1890 },
      { start: 5.66, dur: 0.32, f0: 232, f1: 590, f2: 1360 },
      { start: 6.14, dur: 0.24, f0: 246, f1: 500, f2: 1710 },
      { start: 6.42, dur: 0.3, f0: 264, f1: 710, f2: 1250 },
      { start: 6.76, dur: 0.25, f0: 236, f1: 450, f2: 1810 },
      { start: 7.06, dur: 0.42, f0: 218, f1: 600, f2: 1420 },
      { start: 7.64, dur: 0.26, f0: 242, f1: 510, f2: 1580 },
      { start: 7.94, dur: 0.28, f0: 254, f1: 620, f2: 1350 },
      { start: 8.26, dur: 0.36, f0: 224, f1: 480, f2: 1620 },
      { start: 8.68, dur: 0.48, f0: 202, f1: 550, f2: 1240 },
    ];

    const syllables = [...phrase1, ...phrase2];

    syllables.forEach((syl) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const st = t + syl.start;

      const glottis = this.ctx.createOscillator();
      glottis.type = 'sawtooth';
      glottis.frequency.setValueAtTime(syl.f0, st);
      glottis.frequency.linearRampToValueAtTime(syl.f0 * 0.92, st + syl.dur);

      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = syl.f1;
      f1.Q.value = 5.0;

      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = syl.f2;
      f2.Q.value = 6.5;

      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, st);
      sg.gain.linearRampToValueAtTime(0.62, st + 0.04);
      sg.gain.setValueAtTime(0.56, st + syl.dur - 0.05);
      sg.gain.exponentialRampToValueAtTime(0.001, st + syl.dur);

      glottis.connect(f1);
      glottis.connect(f2);
      f1.connect(sg);
      f2.connect(sg);
      sg.connect(hornBus);

      glottis.start(st);
      glottis.stop(st + syl.dur + 0.03);

      const cons = this.ctx.createBufferSource();
      cons.buffer = this.noiseBuffer;
      const cbp = this.ctx.createBiquadFilter();
      cbp.type = 'highpass';
      cbp.frequency.value = 1800;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, st);
      cg.gain.linearRampToValueAtTime(0.14, st + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.001, st + 0.06);
      cons.connect(cbp);
      cbp.connect(cg);
      cg.connect(hornBus);
      cons.start(st, Math.random() * 1.5, 0.07);
    });
  }

  public playDogBark(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.24].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const base = idx === 0 ? 235 : 260;
      osc.frequency.setValueAtTime(base * 0.8, st);
      osc.frequency.exponentialRampToValueAtTime(base * 1.15, st + 0.04);
      osc.frequency.exponentialRampToValueAtTime(base * 0.58, st + 0.15);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 540;
      lp.Q.value = 1.8;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.18);
    });
  }

  public playTrainHorn(kind: TrainKind): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    if (kind === 'tram') {
      [0, 0.24].forEach((offset) => {
        if (!this.ctx || !this.masterGain) return;
        [1140, 1785, 2610].forEach((freq, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          const g = this.ctx.createGain();
          const amp = 0.095 / (idx + 1);
          g.gain.setValueAtTime(0.001, t + offset);
          g.gain.linearRampToValueAtTime(amp, t + offset + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0008, t + offset + 0.45);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(t + offset);
          osc.stop(t + offset + 0.48);
        });
      });
      return;
    }

    let freqs = [285, 358];
    let duration = 1.35;
    if (kind === 'express') {
      freqs = [370, 466];
      duration = 0.95;
    } else if (kind === 'elektrichka') {
      freqs = [440, 554];
      duration = 1.05;
    } else if (kind === 'freight' || kind === 'locomotive') {
      freqs = [215, 270];
      duration = 1.75;
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1050;
    filter.Q.value = 1.2;

    const hornGain = this.ctx.createGain();
    hornGain.gain.setValueAtTime(0.001, t);
    hornGain.gain.linearRampToValueAtTime(0.16, t + 0.08);
    hornGain.gain.setValueAtTime(0.15, t + duration - 0.25);
    hornGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    filter.connect(hornGain);
    hornGain.connect(this.masterGain);

    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(f * 0.985, t);
      osc1.frequency.linearRampToValueAtTime(f, t + 0.09);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = f * 1.003;

      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + duration + 0.05);
      osc2.stop(t + duration + 0.05);
    });
  }

  public playBarrierMove(closing: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    const motor = this.ctx.createOscillator();
    motor.type = 'triangle';
    motor.frequency.setValueAtTime(closing ? 135 : 155, t);
    motor.frequency.linearRampToValueAtTime(closing ? 115 : 175, t + 1.8);

    const mFilter = this.ctx.createBiquadFilter();
    mFilter.type = 'lowpass';
    mFilter.frequency.value = 320;

    const mGain = this.ctx.createGain();
    mGain.gain.setValueAtTime(0.001, t);
    mGain.gain.linearRampToValueAtTime(0.046, t + 0.12);
    mGain.gain.setValueAtTime(0.039, t + 1.6);
    mGain.gain.exponentialRampToValueAtTime(0.001, t + 1.95);

    motor.connect(mFilter);
    mFilter.connect(mGain);
    mGain.connect(this.masterGain);
    motor.start(t);
    motor.stop(t + 2.0);

    const creakSrc = this.ctx.createBufferSource();
    creakSrc.buffer = this.noiseBuffer;
    const creakFilter = this.ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.setValueAtTime(closing ? 460 : 580, t);
    creakFilter.frequency.linearRampToValueAtTime(closing ? 320 : 700, t + 1.4);
    creakFilter.Q.value = 6.0;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.001, t);
    cGain.gain.linearRampToValueAtTime(0.025, t + 0.2);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
    creakSrc.connect(creakFilter);
    creakFilter.connect(cGain);
    cGain.connect(this.masterGain);
    creakSrc.start(t, 0.2, 1.8);

    const clunkTime = t + 1.85;
    const clunk = this.ctx.createOscillator();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(95, clunkTime);
    clunk.frequency.exponentialRampToValueAtTime(42, clunkTime + 0.1);
    const clunkGain = this.ctx.createGain();
    clunkGain.gain.setValueAtTime(0.063, clunkTime);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, clunkTime + 0.12);
    clunk.connect(clunkGain);
    clunkGain.connect(this.masterGain);
    clunk.start(clunkTime);
    clunk.stop(clunkTime + 0.13);
  }

  private playCrossingBell(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [760, 1525].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(volume / (i + 1), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.38);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playCarHorn(isMotorcycle: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const pulses = Math.random() < 0.45 ? [0, 0.22] : [0];

    pulses.forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const dur = isMotorcycle ? 0.15 : 0.21;
      const freqs = isMotorcycle ? [590] : [405, 508];

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isMotorcycle ? 1600 : 1250;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(isMotorcycle ? 0.075 : 0.095, t + offset + 0.02);
      gain.gain.setValueAtTime(isMotorcycle ? 0.07 : 0.09, t + offset + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);

      filter.connect(gain);
      gain.connect(this.masterGain);

      freqs.forEach((f) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f * (0.98 + Math.random() * 0.04);
        osc.connect(filter);
        osc.start(t + offset);
        osc.stop(t + offset + dur + 0.02);
      });
    });
  }

  public playFootstep(nowSec: number, hasTrash: boolean, isOutside: boolean, sprint = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    if (nowSec - this.lastStepTime < (sprint ? 0.24 : 0.42)) return;
    this.lastStepTime = nowSec;
    const t = this.ctx.currentTime;

    if (isOutside) {
      // Gravel / grass outdoor crunch
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150 + Math.random() * 350;
      bp.Q.value = 1.2;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.065, t + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      src.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      src.start(t, Math.random() * 2, 0.14);
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + Math.random() * 15, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.08);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.055, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);

    if (hasTrash && Math.random() < 0.65) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2200 + Math.random() * 800;
      bp.Q.value = 2.2;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.045, t + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      src.start(t, Math.random() * 2, 0.12);
    }
  }

  public playMonitorNotice(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const start = t + i * 0.11;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.055, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public setRadioStation(station: RadioStation, isOutside = false): void {
    this.radioStation = station;
    this.stopAllRadioLoops();
    if (!this.ctx || !this.radioGain) return;
    const t = this.ctx.currentTime;
    this.playClick();
    if (station === 'off') {
      this.radioGain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const baseVol = station === 'talk' ? 0.24 : station === 'ambient' ? 0.17 : 0.19;
    this.radioGain.gain.setTargetAtTime(isOutside ? baseVol * 0.26 : baseVol, t, 0.08);
    this.startRadioStation(station);
  }

  public updateRadioAttenuation(isOutside: boolean): void {
    if (!this.ctx || !this.radioGain || this.radioStation === 'off') return;
    const baseVol = this.radioStation === 'talk' ? 0.24 : this.radioStation === 'ambient' ? 0.17 : 0.19;
    this.radioGain.gain.setTargetAtTime(isOutside ? baseVol * 0.26 : baseVol, this.ctx.currentTime, 0.25);
  }

  private startRadioStation(station: RadioStation): void {
    if (!this.ctx || station === 'off') return;
    this.radioStep = 0;
    if (station === 'chanson') {
      this.scheduleChansonStep();
      this.radioTimer = window.setInterval(() => {
        if (this.radioStation !== 'chanson' || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        this.scheduleChansonStep();
      }, 312);
    } else if (station === 'lounge') {
      this.scheduleLoungeStep();
      this.radioTimer = window.setInterval(() => {
        if (this.radioStation !== 'lounge' || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        this.scheduleLoungeStep();
      }, 355);
    } else if (station === 'ambient') {
      this.scheduleAmbientStep();
      this.radioTimer = window.setInterval(() => {
        if (this.radioStation !== 'ambient' || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        this.scheduleAmbientStep();
      }, 1850);
    } else if (station === 'talk') {
      this.scheduleNextTalkPhrase();
    }
  }

  private stopAllRadioLoops(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.talkTimer !== null) {
      window.clearTimeout(this.talkTimer);
      this.talkTimer = null;
    }
  }

  /**
   * Non-cyclic conversational talk radio: randomized male & female speakers,
   * varied phrasing lengths, emotional intonation contours, and natural pauses.
   */
  private scheduleNextTalkPhrase(): void {
    if (this.radioStation !== 'talk') return;

    if (!this.ctx || !this.radioLowpass || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') {
      this.talkTimer = window.setTimeout(() => this.scheduleNextTalkPhrase(), 600);
      return;
    }

    // Decide whether speaker switches (higher chance after 1-2 turns)
    this.talkTurnCount += 1;
    if (this.talkTurnCount >= 2 || Math.random() < 0.62) {
      this.talkSpeaker = this.talkSpeaker === 'male' ? 'female' : 'male';
      this.talkTurnCount = 0;
    }

    const isFemale = this.talkSpeaker === 'female';
    const baseF0 = isFemale ? 196 + Math.random() * 44 : 104 + Math.random() * 32;
    const formantShift = isFemale ? 1.24 : 0.92;

    const moodRoll = Math.random();
    const mood: 'question' | 'statement' | 'excited' | 'calm' =
      moodRoll < 0.25 ? 'question' : moodRoll < 0.55 ? 'statement' : moodRoll < 0.8 ? 'excited' : 'calm';

    const syllableCount =
      mood === 'calm'
        ? 4 + Math.floor(Math.random() * 6)
        : 3 + Math.floor(Math.random() * 9);
    const speedMult = mood === 'excited' ? 0.82 : mood === 'calm' ? 1.18 : 0.9 + Math.random() * 0.22;

    const vowelBank: [number, number][] = [
      [720, 1220], // а
      [510, 1780], // е
      [340, 2150], // и
      [490, 920],  // о
      [330, 740],  // у
      [420, 1460], // ы
    ];

    let cursor = this.ctx.currentTime + 0.04;
    const stressIdx = Math.floor(Math.random() * syllableCount);
    const dest = this.radioLowpass;

    for (let i = 0; i < syllableCount; i++) {
      const sylDur = (0.09 + Math.random() * 0.13) * speedMult;
      const gap = Math.random() < 0.22 ? 0.07 + Math.random() * 0.09 : 0.025 + Math.random() * 0.03;
      const progress = syllableCount > 1 ? i / (syllableCount - 1) : 0.5;

      // Dynamic non-linear pitch contour per mood
      let pitchMult = 1.0;
      if (mood === 'question') {
        pitchMult = 0.94 + progress * 0.28 + (Math.random() - 0.5) * 0.08;
      } else if (mood === 'statement') {
        pitchMult = 1.08 - progress * 0.22 + (Math.random() - 0.5) * 0.07;
      } else if (mood === 'excited') {
        pitchMult = 1.0 + Math.sin(progress * Math.PI * (1.2 + Math.random())) * 0.22 + (Math.random() - 0.5) * 0.12;
      } else {
        pitchMult = 0.96 - progress * 0.1 + (Math.random() - 0.5) * 0.05;
      }
      if (i === stressIdx) pitchMult *= 1.1;

      const f0Start = baseF0 * pitchMult * (0.95 + Math.random() * 0.1);
      const f0End =
        mood === 'question' && i === syllableCount - 1
          ? f0Start * 1.22
          : f0Start * (0.88 + Math.random() * 0.16);

      const vowel = vowelBank[Math.floor(Math.random() * vowelBank.length)];

      const voiceOsc = this.ctx.createOscillator();
      voiceOsc.type = 'sawtooth';
      voiceOsc.frequency.setValueAtTime(f0Start, cursor);
      voiceOsc.frequency.linearRampToValueAtTime(f0End, cursor + sylDur);

      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = vowel[0] * formantShift * (0.94 + Math.random() * 0.12);
      f1.Q.value = 5.5;

      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = vowel[1] * formantShift * (0.92 + Math.random() * 0.16);
      f2.Q.value = 6.5;

      const amp = (i === stressIdx ? 0.48 : 0.34) * (0.85 + Math.random() * 0.3);
      const vg = this.ctx.createGain();
      vg.gain.setValueAtTime(0.001, cursor);
      vg.gain.linearRampToValueAtTime(amp, cursor + 0.022);
      vg.gain.setValueAtTime(amp * 0.85, cursor + sylDur * 0.65);
      vg.gain.exponentialRampToValueAtTime(0.001, cursor + sylDur);

      voiceOsc.connect(f1);
      voiceOsc.connect(f2);
      f1.connect(vg);
      f2.connect(vg);
      vg.connect(dest);

      voiceOsc.start(cursor);
      voiceOsc.stop(cursor + sylDur + 0.02);

      // Soft consonant puff on ~65% of syllables
      if (Math.random() < 0.65) {
        const cons = this.ctx.createBufferSource();
        cons.buffer = this.noiseBuffer;
        const cbp = this.ctx.createBiquadFilter();
        cbp.type = Math.random() < 0.5 ? 'highpass' : 'bandpass';
        cbp.frequency.value = isFemale ? 2300 + Math.random() * 900 : 1650 + Math.random() * 800;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.001, cursor);
        cg.gain.linearRampToValueAtTime(0.11, cursor + 0.01);
        cg.gain.exponentialRampToValueAtTime(0.001, cursor + 0.042);
        cons.connect(cbp);
        cbp.connect(cg);
        cg.connect(dest);
        cons.start(cursor, Math.random() * 1.8, 0.048);
      }

      cursor += sylDur + gap;
    }

    const phraseRealMs = (cursor - this.ctx.currentTime) * 1000;
    const pauseMs = Math.random() < 0.28 ? 550 + Math.random() * 650 : 190 + Math.random() * 340;
    this.talkTimer = window.setTimeout(() => this.scheduleNextTalkPhrase(), Math.max(250, phraseRealMs + pauseMs));
  }

  private scheduleChansonStep(): void {
    if (!this.ctx || !this.radioLowpass || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + 0.02;
    const step = this.radioStep % 64; // 8 bars * 8 eighth-notes per bar
    const bar = Math.floor(step / 8); // 0..7
    const eighth = step % 8; // 0..7
    this.radioStep = (this.radioStep + 1) % 64;

    // Classic Russian minor chanson progression:
    // Am | Am | Dm | Dm | E7 | E7 | Am | E7
    const chords: { bass: number; altBass: number; triad: number[]; lead: (number | null)[] }[] = [
      { bass: 110.0, altBass: 164.81, triad: [220.0, 261.63, 329.63], lead: [440, null, 523.25, 493.88, 440, null, 329.63, null] },
      { bass: 110.0, altBass: 164.81, triad: [220.0, 261.63, 329.63], lead: [329.63, null, 440, 493.88, 523.25, null, 440, null] },
      { bass: 146.83, altBass: 110.0, triad: [293.66, 349.23, 440.0], lead: [587.33, null, 659.25, 587.33, 523.25, 493.88, 440, null] },
      { bass: 146.83, altBass: 110.0, triad: [293.66, 349.23, 440.0], lead: [440, null, 523.25, 493.88, 440, 392.0, 349.23, null] },
      { bass: 164.81, altBass: 123.47, triad: [246.94, 329.63, 415.3], lead: [329.63, null, 415.3, 493.88, 587.33, 523.25, 493.88, null] },
      { bass: 164.81, altBass: 123.47, triad: [246.94, 329.63, 415.3], lead: [493.88, null, 415.3, 440, 493.88, null, 415.3, null] },
      { bass: 110.0, altBass: 164.81, triad: [220.0, 261.63, 329.63], lead: [440, null, 329.63, 392.0, 440, null, 523.25, null] },
      { bass: 164.81, altBass: 123.47, triad: [246.94, 329.63, 415.3], lead: [493.88, 440, 415.3, 392.0, 329.63, null, 246.94, null] },
    ];

    const c = chords[bar];
    const dest = this.radioLowpass;

    if (eighth === 0 || eighth === 4) {
      const bassFreq = eighth === 0 ? c.bass : c.altBass;
      const bOsc = this.ctx.createOscillator();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassFreq, t);
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.44, t + 0.015);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      bOsc.connect(bGain);
      bGain.connect(dest);
      bOsc.start(t);
      bOsc.stop(t + 0.4);
    } else if (eighth === 2 || eighth === 6 || eighth === 7) {
      const isGhost = eighth === 7;
      c.triad.forEach((f, idx) => {
        if (!this.ctx) return;
        const st = t + idx * 0.014;
        const gOsc = this.ctx.createOscillator();
        gOsc.type = 'triangle';
        gOsc.frequency.setValueAtTime(f, st);
        const gGain = this.ctx.createGain();
        gGain.gain.setValueAtTime(0.001, st);
        gGain.gain.linearRampToValueAtTime(isGhost ? 0.08 : 0.16, st + 0.008);
        gGain.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
        gOsc.connect(gGain);
        gGain.connect(dest);
        gOsc.start(st);
        gOsc.stop(st + 0.26);
      });
    }

    if (eighth === 2 || eighth === 6) {
      const brush = this.ctx.createBufferSource();
      brush.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 1.4;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(0.11, t + 0.008);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      brush.connect(bp);
      bp.connect(bg);
      bg.connect(dest);
      brush.start(t, Math.random() * 1.5, 0.09);
    }

    const melodyNote = c.lead[eighth];
    if (melodyNote) {
      const dur = c.lead[(eighth + 1) % 8] === null ? 0.56 : 0.27;
      const reed1 = this.ctx.createOscillator();
      reed1.type = 'sawtooth';
      reed1.frequency.setValueAtTime(melodyNote, t);
      const reed2 = this.ctx.createOscillator();
      reed2.type = 'sawtooth';
      reed2.frequency.setValueAtTime(melodyNote * 1.0045, t);

      const formant = this.ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = 1150;
      formant.Q.value = 1.2;

      const ag = this.ctx.createGain();
      ag.gain.setValueAtTime(0.001, t);
      ag.gain.linearRampToValueAtTime(0.15, t + 0.035);
      ag.gain.setValueAtTime(0.13, t + dur * 0.72);
      ag.gain.exponentialRampToValueAtTime(0.001, t + dur);

      reed1.connect(formant);
      reed2.connect(formant);
      formant.connect(ag);
      ag.connect(dest);

      reed1.start(t);
      reed2.start(t);
      reed1.stop(t + dur + 0.02);
      reed2.stop(t + dur + 0.02);
    }
  }

  /**
   * Station 3: Mellow evening jazz / lo-fi lounge (~84 BPM, Dm9 -> G13 -> Cmaj9 -> A7).
   */
  private scheduleLoungeStep(): void {
    if (!this.ctx || !this.radioLowpass || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + 0.02;
    const step = this.radioStep % 64;
    const bar = Math.floor(step / 8);
    const eighth = step % 8;
    this.radioStep = (this.radioStep + 1) % 64;

    const chords: { bass: number; pad: number[]; lead: (number | null)[] }[] = [
      { bass: 73.42, pad: [261.63, 329.63, 349.23, 440.0], lead: [523.25, null, null, 440.0, 392.0, null, 349.23, null] },
      { bass: 98.0, pad: [246.94, 293.66, 329.63, 440.0], lead: [null, 440.0, 493.88, null, 440.0, 392.0, null, null] },
      { bass: 65.41, pad: [246.94, 293.66, 329.63, 392.0], lead: [392.0, null, 493.88, 523.25, null, null, 440.0, null] },
      { bass: 110.0, pad: [261.63, 311.13, 392.0, 440.0], lead: [null, 392.0, 349.23, null, 329.63, null, null, null] },
      { bass: 73.42, pad: [261.63, 329.63, 349.23, 440.0], lead: [587.33, null, 523.25, null, 440.0, 392.0, 349.23, null] },
      { bass: 98.0, pad: [246.94, 293.66, 329.63, 440.0], lead: [null, 440.0, 392.0, 349.23, null, 329.63, null, null] },
      { bass: 65.41, pad: [246.94, 293.66, 329.63, 392.0], lead: [329.63, null, 392.0, null, 440.0, 493.88, null, null] },
      { bass: 82.41, pad: [246.94, 311.13, 349.23, 415.3], lead: [493.88, null, 440.0, null, 392.0, null, 329.63, null] },
    ];

    const c = chords[bar];
    const dest = this.radioLowpass;

    // Warm upright bass (soft walking feel)
    if (eighth === 0 || eighth === 3 || eighth === 6) {
      const freq = eighth === 6 ? c.bass * 1.5 : c.bass;
      const bOsc = this.ctx.createOscillator();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(freq, t);
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.42, t + 0.025);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      bOsc.connect(bGain);
      bGain.connect(dest);
      bOsc.start(t);
      bOsc.stop(t + 0.6);
    }

    // Soft electric-piano Rhodes chords on bar start & gentle mid-bar swell
    if (eighth === 0 || eighth === 4) {
      const amp = eighth === 0 ? 0.095 : 0.055;
      const dur = eighth === 0 ? 1.35 : 0.95;
      c.pad.forEach((f, idx) => {
        if (!this.ctx) return;
        const st = t + idx * 0.018;
        const ep = this.ctx.createOscillator();
        ep.type = 'sine';
        ep.frequency.setValueAtTime(f, st);
        const eg = this.ctx.createGain();
        eg.gain.setValueAtTime(0.001, st);
        eg.gain.linearRampToValueAtTime(amp, st + 0.045);
        eg.gain.exponentialRampToValueAtTime(0.001, st + dur);
        ep.connect(eg);
        eg.connect(dest);
        ep.start(st);
        ep.stop(st + dur + 0.03);
      });
    }

    // Gentle brushed shaker / soft rim on jazz swing pulse
    if (eighth % 2 === 0 || eighth === 5) {
      const br = this.ctx.createBufferSource();
      br.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = eighth === 2 || eighth === 6 ? 2400 : 4200;
      bp.Q.value = 1.8;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(eighth === 2 || eighth === 6 ? 0.065 : 0.032, t + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      br.connect(bp);
      bp.connect(bg);
      bg.connect(dest);
      br.start(t, Math.random() * 1.6, 0.12);
    }

    // Mellow warm evening melody
    const note = c.lead[eighth];
    if (note) {
      const dur = c.lead[(eighth + 1) % 8] === null ? 0.82 : 0.34;
      const mOsc = this.ctx.createOscillator();
      mOsc.type = 'triangle';
      mOsc.frequency.setValueAtTime(note * 0.992, t);
      mOsc.frequency.linearRampToValueAtTime(note, t + 0.06);

      const mSub = this.ctx.createOscillator();
      mSub.type = 'sine';
      mSub.frequency.setValueAtTime(note, t);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1350;

      const mg = this.ctx.createGain();
      mg.gain.setValueAtTime(0.001, t);
      mg.gain.linearRampToValueAtTime(0.18, t + 0.045);
      mg.gain.setValueAtTime(0.14, t + dur * 0.65);
      mg.gain.exponentialRampToValueAtTime(0.001, t + dur);

      mOsc.connect(lp);
      mSub.connect(lp);
      lp.connect(mg);
      mg.connect(dest);
      mOsc.start(t);
      mSub.start(t);
      mOsc.stop(t + dur + 0.03);
      mSub.stop(t + dur + 0.03);
    }
  }

  public playToiletFlush(tier: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    if (tier <= 1) {
      // Wooden outhouse / floor hole splash
      const plop = this.ctx.createOscillator();
      plop.type = 'sine';
      plop.frequency.setValueAtTime(160, t);
      plop.frequency.exponentialRampToValueAtTime(420, t + 0.08);
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.001, t);
      pg.gain.linearRampToValueAtTime(0.18, t + 0.015);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      plop.connect(pg);
      pg.connect(this.masterGain);
      plop.start(t);
      plop.stop(t + 0.18);
      return;
    }

    if (tier >= 4) {
      // Japanese smart toilet chime before gentle flush
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const st = t + idx * 0.09;
        const ch = this.ctx.createOscillator();
        ch.type = 'sine';
        ch.frequency.value = freq;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.001, st);
        cg.gain.linearRampToValueAtTime(0.075, st + 0.015);
        cg.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
        ch.connect(cg);
        cg.connect(this.masterGain);
        ch.start(st);
        ch.stop(st + 0.36);
      });
    }

    const startOffset = tier >= 4 ? 0.25 : 0;
    const dur = tier === 2 ? 2.1 : 1.55;
    const flushSrc = this.ctx.createBufferSource();
    flushSrc.buffer = this.noiseBuffer;
    flushSrc.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(tier === 2 ? 950 : 1250, t + startOffset);
    bp.frequency.exponentialRampToValueAtTime(380, t + startOffset + dur);
    bp.Q.value = tier === 2 ? 1.4 : 0.9;

    const fg = this.ctx.createGain();
    fg.gain.setValueAtTime(0.001, t + startOffset);
    fg.gain.linearRampToValueAtTime(tier === 4 ? 0.12 : 0.2, t + startOffset + 0.18);
    fg.gain.exponentialRampToValueAtTime(0.001, t + startOffset + dur);

    flushSrc.connect(bp);
    bp.connect(fg);
    fg.connect(this.masterGain);
    flushSrc.start(t + startOffset, 0.1, dur + 0.05);
  }

  public playDoorKnock(creepy: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const offsets = creepy ? [0, 0.34, 0.72] : [0, 0.21, 0.42];
    offsets.forEach((off) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const st = t + off;
      const thud = this.ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(creepy ? 105 : 155, st);
      thud.frequency.exponentialRampToValueAtTime(creepy ? 48 : 68, st + 0.14);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.001, st);
      tg.gain.linearRampToValueAtTime(creepy ? 0.48 : 0.34, st + 0.008);
      tg.gain.exponentialRampToValueAtTime(0.001, st + (creepy ? 0.24 : 0.14));
      thud.connect(tg);
      tg.connect(this.masterGain);
      thud.start(st);
      thud.stop(st + 0.26);

      const tap = this.ctx.createBufferSource();
      tap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = creepy ? 620 : 920;
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, st);
      ng.gain.linearRampToValueAtTime(creepy ? 0.32 : 0.2, st + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.001, st + 0.09);
      tap.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      tap.start(st, Math.random() * 1.2, 0.1);
    });
  }

  public playScreamer(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Harsh dissonant shriek + sub impact
    [415, 587, 830, 1245].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.12, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 1.05);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.15);
    });

    const shriekNoise = this.ctx.createBufferSource();
    shriekNoise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, t);
    bp.frequency.exponentialRampToValueAtTime(750, t + 1.0);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.55, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    shriekNoise.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    shriekNoise.start(t, 0.1, 1.2);
  }

  private playNightCricket(vol: number): void {
    if (!this.ctx || !this.cricketGain) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const start = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 3950 + Math.random() * 140;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.042);
      osc.connect(g);
      g.connect(this.cricketGain);
      osc.start(start);
      osc.stop(start + 0.045);
    }
  }

  public playWaterSplash(big: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = big ? 0.52 : 0.22;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(big ? 880 : 620, t);
    bp.frequency.exponentialRampToValueAtTime(big ? 280 : 340, t + dur);
    bp.Q.value = 0.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(big ? 0.22 : 0.09, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 1.5, dur + 0.05);

    if (big) {
      const bloop = this.ctx.createOscillator();
      bloop.type = 'sine';
      bloop.frequency.setValueAtTime(190, t + 0.04);
      bloop.frequency.exponentialRampToValueAtTime(90, t + 0.22);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.11, t + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      bloop.connect(bg);
      bg.connect(this.masterGain);
      bloop.start(t + 0.04);
      bloop.stop(t + 0.25);
    }
  }

  public playCoffeeSip(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const sip = this.ctx.createBufferSource();
    sip.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.linearRampToValueAtTime(950, t + 0.25);
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    sip.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    sip.start(t, 0.2, 0.3);
  }

  public playCoffeeBrew(durationSec = 3.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // 1. Low espresso/drip pump vibration
    const pump = this.ctx.createOscillator();
    pump.type = 'sawtooth';
    pump.frequency.setValueAtTime(58, t);
    const pumpFilter = this.ctx.createBiquadFilter();
    pumpFilter.type = 'lowpass';
    pumpFilter.frequency.value = 180;
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.001, t);
    pg.gain.linearRampToValueAtTime(0.05, t + 0.18);
    pg.gain.setValueAtTime(0.045, t + durationSec - 0.35);
    pg.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
    pump.connect(pumpFilter);
    pumpFilter.connect(pg);
    pg.connect(this.masterGain);
    pump.start(t);
    pump.stop(t + durationSec + 0.05);

    // 2. Percolating steam hiss & drip bubbles for 3 seconds
    const steam = this.ctx.createBufferSource();
    steam.buffer = this.noiseBuffer;
    steam.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, t);
    bp.frequency.linearRampToValueAtTime(2400, t + durationSec * 0.75);
    bp.Q.value = 1.4;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.065, t + 0.35);
    sg.gain.setValueAtTime(0.075, t + durationSec - 0.4);
    sg.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
    steam.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    steam.start(t, 0.1, durationSec + 0.05);

    // 3. Soft "ready" chime at the end of 3s brew
    const readyT = t + durationSec;
    const chime = this.ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.value = 880;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, readyT);
    cg.gain.linearRampToValueAtTime(0.08, readyT + 0.015);
    cg.gain.exponentialRampToValueAtTime(0.001, readyT + 0.38);
    chime.connect(cg);
    cg.connect(this.masterGain);
    chime.start(readyT);
    chime.stop(readyT + 0.4);
  }

  public playTollPaid(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.06, st + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  public playBanyaSteam(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, t);
    bp.frequency.exponentialRampToValueAtTime(950, t + 1.45);
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, 0.3, 1.55);
  }

  public playDuckSqueak(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.14].forEach((off, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + off;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const base = idx === 0 ? 520 : 590;
      osc.frequency.setValueAtTime(base, st);
      osc.frequency.exponentialRampToValueAtTime(base * 1.38, st + 0.035);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, st + 0.11);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.14, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.115);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.125);
    });
  }

  public playGuitarChord(chordIndex: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const chords = [
      [110.0, 164.81, 220.0, 261.63, 329.63], // Am
      [146.83, 220.0, 293.66, 349.23, 440.0], // Dm
      [98.0, 146.83, 196.0, 246.94, 392.0],   // G
      [130.81, 164.81, 196.0, 261.63, 329.63], // C
      [82.41, 123.47, 164.81, 207.65, 293.66], // E7
    ];
    const notes = chords[Math.abs(chordIndex) % chords.length];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + i * 0.038;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, st);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, st);
      lp.frequency.exponentialRampToValueAtTime(650, st + 1.15);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.09, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + 1.35);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 1.4);
    });
  }

  public playPhoneChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const st = t + i * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = i % 2 === 0 ? 1180 : 1480;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.065, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.06);
    }
  }

  public playBallKick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playBbqSizzle(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3400;
    hp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.2);
    g.gain.setValueAtTime(0.09, t + 3.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.9);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(t, 0.1, 4.0);
  }

  public playPlantWater(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500, t);
    bp.frequency.linearRampToValueAtTime(900, t + 0.55);
    bp.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, 0.2, 0.65);
  }

  public playHarvestChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [392.0, 493.88, 587.33].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.065, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  public playPhoneRing(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Classic retro twin-bell double ring ("trrring - trrring")
    [0, 0.56].forEach((burstOffset) => {
      if (!this.ctx || !this.masterGain) return;
      for (let i = 0; i < 8; i++) {
        const st = t + burstOffset + i * 0.045;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = i % 2 === 0 ? 1140 : 1420;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.075, st + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.04);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(st);
        osc.stop(st + 0.044);
      }
    });
  }

  public playCocktailServe(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    // Ice shaker swish + tropical major chime
    const shake = this.ctx.createBufferSource();
    shake.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 1.4;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.08, t + 0.04);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    shake.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    shake.start(t, 0.25, 0.38);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + 0.22 + idx * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.075, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.35);
    });
  }

  public playShellPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [659.25, 987.77].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.07, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  public playBellDing(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [2093.0, 3135.96].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.01;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.095 : 0.04, st + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.68);
    });
  }

  public playMealServe(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Ceramic plate clink + warm appetizing chord
    [1318.5, 1760.0].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.06, st + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.16);
    });
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + 0.16 + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.065, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  /**
   * Station 4: Endless calm evolving ambient soundscape (non-intrusive warm pads & gentle glass chimes).
   */
  private scheduleAmbientStep(): void {
    if (!this.ctx || !this.radioLowpass) return;
    const t = this.ctx.currentTime + 0.04;
    const step = this.radioStep++;
    const dest = this.radioLowpass;

    // Gentle non-repeating pentatonic pad harmonies (Fmaj9, Dm9, Bbmaj7, C6, Am7)
    const progressions: number[][] = [
      [87.31, 174.61, 220.0, 261.63, 329.63], // Fmaj7
      [73.42, 146.83, 220.0, 261.63, 329.63], // Dm9
      [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
      [65.41, 130.81, 196.0, 220.0, 293.66], // C6/9
      [110.0, 164.81, 220.0, 261.63, 392.0], // Am7
    ];

    const chord = progressions[Math.floor(step / 2) % progressions.length];
    if (step % 2 === 0) {
      // Soft overlapping warm pad swell (~5.2s envelope so notes glide endlessly)
      const rootFreq = chord[0];
      const padToneCount = 3;
      const chosen = [rootFreq];
      for (let k = 0; k < padToneCount; k++) {
        const pick = chord[1 + ((step + k + Math.floor(Math.random() * 2)) % (chord.length - 1))];
        if (!chosen.includes(pick)) chosen.push(pick);
      }

      chosen.forEach((freq, idx) => {
        if (!this.ctx) return;
        const st = t + idx * 0.14;
        const dur = 4.9 + Math.random() * 1.1;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * (idx === 0 ? 1 : 1 + (Math.random() - 0.5) * 0.004), st);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = idx === 0 ? 420 : 880;

        const g = this.ctx.createGain();
        const peak = idx === 0 ? 0.16 : 0.055;
        g.gain.setValueAtTime(0.0005, st);
        g.gain.linearRampToValueAtTime(peak, st + 1.45);
        g.gain.exponentialRampToValueAtTime(0.0005, st + dur);

        osc.connect(lp);
        lp.connect(g);
        g.connect(dest);
        osc.start(st);
        osc.stop(st + dur + 0.1);
      });
    }

    // Whisper-soft shimmer harmonic chime on off-beats (~65% chance)
    if (Math.random() < 0.65) {
      const shimmerNotes = [523.25, 587.33, 659.25, 783.99, 880.0];
      const freq = shimmerNotes[Math.floor(Math.random() * shimmerNotes.length)];
      const st = t + 0.35 + Math.random() * 0.85;
      const dur = 2.6 + Math.random() * 0.9;
      const chime = this.ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(freq, st);

      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0005, st);
      cg.gain.linearRampToValueAtTime(0.028, st + 0.18);
      cg.gain.exponentialRampToValueAtTime(0.0005, st + dur);

      chime.connect(cg);
      cg.connect(dest);
      chime.start(st);
      chime.stop(st + dur + 0.08);
    }
  }

  public playTomatoSplat(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Wet juicy noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(820, t);
    bp.frequency.exponentialRampToValueAtTime(240, t + 0.18);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 1.2, 0.24);

    // Low fleshy impact thud
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, t);
    thud.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.24, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.18);
  }

  public playDriverSwearing(isMotorcycle: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    // Quick startled horn blast
    this.playCarHorn(isMotorcycle);

    // Loud angry rough Russian driver yelling with TV-censored 1kHz bleeps
    let cursor = t + 0.14;
    const sequence: { type: 'voice' | 'bleep'; dur: number; f0?: number; formant?: number }[] = [
      { type: 'voice', dur: 0.11, f0: 138, formant: 680 },
      { type: 'bleep', dur: 0.22 },
      { type: 'voice', dur: 0.13, f0: 152, formant: 790 },
      { type: 'voice', dur: 0.12, f0: 144, formant: 560 },
      { type: 'bleep', dur: 0.26 },
      { type: 'voice', dur: 0.14, f0: 130, formant: 640 },
      { type: 'bleep', dur: 0.19 },
    ];

    sequence.forEach((seg) => {
      if (!this.ctx || !this.masterGain) return;
      if (seg.type === 'bleep') {
        const bleep = this.ctx.createOscillator();
        bleep.type = 'sine';
        bleep.frequency.setValueAtTime(1000, cursor);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.001, cursor);
        bg.gain.linearRampToValueAtTime(0.18, cursor + 0.008);
        bg.gain.setValueAtTime(0.18, cursor + seg.dur - 0.012);
        bg.gain.exponentialRampToValueAtTime(0.001, cursor + seg.dur);
        bleep.connect(bg);
        bg.connect(this.masterGain);
        bleep.start(cursor);
        bleep.stop(cursor + seg.dur + 0.02);
      } else {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        const baseF = (seg.f0 ?? 140) * (0.94 + Math.random() * 0.12);
        osc.frequency.setValueAtTime(baseF * 1.08, cursor);
        osc.frequency.exponentialRampToValueAtTime(baseF * 0.85, cursor + seg.dur);

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(seg.formant ?? 680, cursor);
        bp.Q.value = 3.2;

        const vg = this.ctx.createGain();
        vg.gain.setValueAtTime(0.001, cursor);
        vg.gain.linearRampToValueAtTime(0.24, cursor + 0.015);
        vg.gain.exponentialRampToValueAtTime(0.001, cursor + seg.dur);

        osc.connect(bp);
        bp.connect(vg);
        vg.connect(this.masterGain);
        osc.start(cursor);
        osc.stop(cursor + seg.dur + 0.02);
      }
      cursor += seg.dur + 0.035;
    });
  }

  public playPistolShot(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Sharp pistol crack noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, t);
    bp.frequency.exponentialRampToValueAtTime(320, t + 0.16);
    bp.Q.value = 0.85;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.45, t + 0.005);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t, Math.random() * 1.1, 0.2);

    // Punchy low chamber snap
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.11);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.36, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playSniperShot(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // High-powered rifle supersonic crack + echo tail
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2200, t);
    hp.frequency.exponentialRampToValueAtTime(210, t + 0.48);
    hp.Q.value = 0.7;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.62, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t, Math.random() * 0.9, 0.55);

    const boom = this.ctx.createOscillator();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(210, t);
    boom.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.42, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    boom.connect(bg);
    bg.connect(this.masterGain);
    boom.start(t);
    boom.stop(t + 0.28);
  }

  public playGoreSplat(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, t);
    bp.frequency.exponentialRampToValueAtTime(190, t + 0.22);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.38, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t, Math.random() * 1.2, 0.28);

    const squelch = this.ctx.createOscillator();
    squelch.type = 'sine';
    squelch.frequency.setValueAtTime(185, t);
    squelch.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.28, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    squelch.connect(sg);
    sg.connect(this.masterGain);
    squelch.start(t);
    squelch.stop(t + 0.2);
  }

  public playKatanaSlash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Sharp sweeping air whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.frequency.exponentialRampToValueAtTime(3400, t + 0.08);
    bp.frequency.exponentialRampToValueAtTime(480, t + 0.26);
    bp.Q.value = 1.8;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.5, t + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t, Math.random() * 0.8, 0.3);

    // Metallic katana steel ring
    const ring = this.ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(2200, t);
    ring.frequency.exponentialRampToValueAtTime(1450, t + 0.22);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.11, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    ring.connect(rg);
    rg.connect(this.masterGain);
    ring.start(t);
    ring.stop(t + 0.25);
  }

  public playPlayerHit(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(155, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.42, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.22);
  }

  public playZombieMoan(distanceScale = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 0.72 + Math.random() * 0.55;
    const f0 = 78 + Math.random() * 34;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 1.06, t);
    osc.frequency.linearRampToValueAtTime(f0 * 0.88, t + dur * 0.6);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + dur);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(f0 * 0.5, t);
    osc2.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340 + Math.random() * 140, t);
    bp.frequency.linearRampToValueAtTime(230, t + dur);
    bp.Q.value = 3.4;

    const vol = Math.max(0.02, Math.min(0.2, 0.16 * distanceScale));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
  }

  public playPennywiseLaugh(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Sinister descending maniacal clown cackle ("ха-ха-ха-ха-ха!")
    const notes = [392, 349, 311, 277, 247, 220, 196];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.145;
      const dur = idx === notes.length - 1 ? 0.34 : 0.115;

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.12, st);
      osc.frequency.exponentialRampToValueAtTime(f * 0.84, st + dur);

      const sub = this.ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(f * 0.5, st);
      sub.frequency.exponentialRampToValueAtTime(f * 0.42, st + dur);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 - idx * 55, st);
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.28, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + dur);

      osc.connect(bp);
      sub.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      sub.start(st);
      osc.stop(st + dur + 0.03);
      sub.stop(st + dur + 0.03);
    });
  }

  public playThunder(distantScale = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Sharp lightning crack followed by rolling low-frequency thunder rumble
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1450, t);
    hp.frequency.exponentialRampToValueAtTime(220, t + 0.45);
    hp.Q.value = 0.8;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(0.42 * distantScale, t + 0.01);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.masterGain);
    crack.start(t, Math.random() * 0.5, 0.58);

    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, t + 0.06);
    lp.frequency.exponentialRampToValueAtTime(58, t + 2.4);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, t + 0.05);
    rg.gain.linearRampToValueAtTime(0.48 * distantScale, t + 0.25);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 2.55);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(this.masterGain);
    rumble.start(t + 0.04, 0.2, 2.6);
  }

  public playFireworkPop(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Brief whistle + distant starburst boom + crisp crackle
    const whistle = this.ctx.createOscillator();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(540 + Math.random() * 180, t);
    whistle.frequency.exponentialRampToValueAtTime(1450 + Math.random() * 350, t + 0.22);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, t);
    wg.gain.linearRampToValueAtTime(0.055, t + 0.03);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    whistle.connect(wg);
    wg.connect(this.masterGain);
    whistle.start(t);
    whistle.stop(t + 0.25);

    const popTime = t + 0.21;
    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(145, popTime);
    boom.frequency.exponentialRampToValueAtTime(38, popTime + 0.24);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.24, popTime);
    bg.gain.exponentialRampToValueAtTime(0.001, popTime + 0.28);
    boom.connect(bg);
    bg.connect(this.masterGain);
    boom.start(popTime);
    boom.stop(popTime + 0.3);

    const crackle = this.ctx.createBufferSource();
    crackle.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, popTime);
    bp.frequency.exponentialRampToValueAtTime(620, popTime + 0.45);
    bp.Q.value = 1.1;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, popTime);
    cg.gain.linearRampToValueAtTime(0.22, popTime + 0.015);
    cg.gain.exponentialRampToValueAtTime(0.001, popTime + 0.48);
    crackle.connect(bp);
    bp.connect(cg);
    cg.connect(this.masterGain);
    crackle.start(popTime, Math.random() * 1.1, 0.5);
  }

  public playVillageExplosion(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    [0, 0.14, 0.32].forEach((off, idx) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const st = t + off;
      const blast = this.ctx.createBufferSource();
      blast.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980 - idx * 140, st);
      lp.frequency.exponentialRampToValueAtTime(75, st + 1.45);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, st);
      bg.gain.linearRampToValueAtTime(0.55 - idx * 0.08, st + 0.025);
      bg.gain.exponentialRampToValueAtTime(0.001, st + 1.55);
      blast.connect(lp);
      lp.connect(bg);
      bg.connect(this.masterGain);
      blast.start(st, Math.random() * 0.6, 1.6);

      const sub = this.ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(115, st);
      sub.frequency.exponentialRampToValueAtTime(26, st + 0.75);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.45, st);
      sg.gain.exponentialRampToValueAtTime(0.001, st + 0.8);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(st);
      sub.stop(st + 0.82);
    });
  }

  public playGypsySteal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Quick coin clink / snatch blip when -50р ticks
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playBabkaGrunt(proximityScale = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.03, Math.min(0.24, 0.18 * proximityScale));
    // Two-syllable creaky hunched-grandma groan ("кхэ-крях!")
    [
      { off: 0, dur: 0.16, f0: 155, formant: 610 },
      { off: 0.21, dur: 0.26, f0: 132, formant: 520 },
    ].forEach((syl) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + syl.off;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(syl.f0 * (0.95 + Math.random() * 0.1), st);
      osc.frequency.exponentialRampToValueAtTime(syl.f0 * 0.72, st + syl.dur);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(syl.formant, st);
      bp.Q.value = 4.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + syl.dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + syl.dur + 0.03);
    });
  }

  public playGooseHonk(proximityScale = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.03, Math.min(0.22, 0.16 * proximityScale));
    [0, 0.17].forEach((off, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + off;
      const dur = idx === 0 ? 0.13 : 0.19;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340 + idx * 35, st);
      osc.frequency.linearRampToValueAtTime(280, st + dur);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1120;
      bp.Q.value = 3.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + dur);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + dur + 0.02);
    });
  }

  public updateChurchChoirAudio(active: boolean, proximityScale: number): void {
    this.choirActive = active && proximityScale > 0.02;
    if (!this.ctx || !this.initialized) return;
    const t = this.ctx.currentTime;

    if (!this.choirActive || this.muted || this.ctx.state === 'suspended') {
      this.stopChoirLoop();
      this.choirGain?.gain.setTargetAtTime(0, t, 0.35);
      return;
    }

    if (this.choirTimer === null) {
      this.startChoirLoop();
    }
    this.choirGain?.gain.setTargetAtTime(0.32 * Math.min(1, proximityScale), t, 0.35);
  }

  private startChoirLoop(): void {
    if (!this.ctx || this.choirTimer !== null) return;
    this.scheduleChoirPhrase();
    this.choirTimer = window.setInterval(() => {
      if (!this.choirActive || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.scheduleChoirPhrase();
    }, 2200);
  }

  private stopChoirLoop(): void {
    if (this.choirTimer !== null) {
      window.clearInterval(this.choirTimer);
      this.choirTimer = null;
    }
  }

  private scheduleChoirPhrase(): void {
    if (!this.ctx || !this.choirBus) return;
    const t = this.ctx.currentTime + 0.04;
    const chords = [
      [146.83, 220.0, 293.66, 369.99], // D major warm choral pad
      [123.47, 196.0, 246.94, 329.63], // Bm / Em7
      [164.81, 246.94, 329.63, 392.0], // Em7
      [110.0, 220.0, 277.18, 329.63],  // A major
      [146.83, 220.0, 293.66, 392.0],  // G/D
      [110.0, 196.0, 246.94, 329.63],  // A7sus
    ];
    const chord = chords[this.choirStep % chords.length];
    this.choirStep += 1;

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.choirBus) return;
      const st = t + idx * 0.03;
      const dur = 2.45;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, st);

      // Gentle choral vibrato
      const vib = this.ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.value = 4.6 + idx * 0.2;
      const vg = this.ctx.createGain();
      vg.gain.value = freq * 0.0055;
      vib.connect(vg);
      vg.connect(osc.frequency);

      // Choir vowel formant ("Aaaah" / "Ooooh")
      const formant = this.ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = idx === 0 ? 380 : 640 + idx * 140;
      formant.Q.value = 2.2;

      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.14 : 0.075;
      g.gain.setValueAtTime(0.0005, st);
      g.gain.linearRampToValueAtTime(peak, st + 0.55);
      g.gain.setValueAtTime(peak * 0.88, st + 1.6);
      g.gain.exponentialRampToValueAtTime(0.0005, st + dur);

      osc.connect(formant);
      formant.connect(g);
      g.connect(this.choirBus);

      osc.start(st);
      vib.start(st);
      osc.stop(st + dur + 0.05);
      vib.stop(st + dur + 0.05);
    });
  }

  public playWolfHowl(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 2.6 + Math.random() * 0.6;
    const fBase = 215 + Math.random() * 55;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(fBase * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(fBase * 1.48, t + 0.45);
    osc.frequency.setValueAtTime(fBase * 1.45, t + dur * 0.52);
    osc.frequency.exponentialRampToValueAtTime(fBase * 0.68, t + dur);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(fBase * 0.72 * 1.006, t);
    osc2.frequency.exponentialRampToValueAtTime(fBase * 1.48 * 1.006, t + 0.45);
    osc2.frequency.setValueAtTime(fBase * 1.45 * 1.006, t + dur * 0.52);
    osc2.frequency.exponentialRampToValueAtTime(fBase * 0.68 * 1.006, t + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, t);
    bp.frequency.linearRampToValueAtTime(840, t + 0.5);
    bp.frequency.linearRampToValueAtTime(420, t + dur);
    bp.Q.value = 3.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.32);
    g.gain.setValueAtTime(0.16, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  public playGhostTrainWail(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 2.5;

    // Eerie hollow spectral horn chord + wind shimmer
    [233.08, 277.18, 349.23].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 1.03, t);
      osc.frequency.linearRampToValueAtTime(f * 0.91, t + dur);

      const g = this.ctx.createGain();
      const peak = 0.11 / (idx + 1);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });

    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(760, t);
    bp.frequency.exponentialRampToValueAtTime(340, t + dur);
    bp.Q.value = 4.0;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, t);
    wg.gain.linearRampToValueAtTime(0.14, t + 0.2);
    wg.gain.exponentialRampToValueAtTime(0.001, t + dur);
    wind.connect(bp);
    bp.connect(wg);
    wg.connect(this.masterGain);
    wind.start(t, Math.random() * 0.6, dur + 0.05);
  }

  public playCowMoo(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 1.45;
    const f0 = 112 + Math.random() * 24;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 0.92, t);
    osc.frequency.linearRampToValueAtTime(f0 * 1.12, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, t + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, t);
    bp.frequency.linearRampToValueAtTime(520, t + 0.4);
    bp.frequency.linearRampToValueAtTime(310, t + dur);
    bp.Q.value = 3.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  public updateCaveAudio(
    active: boolean,
    elapsedSec: number,
    isMoving: boolean,
    isSprinting: boolean,
    dt: number,
  ): { caveInTriggered: boolean } {
    let caveInTriggered = false;
    if (!this.ctx || !this.initialized) return { caveInTriggered };
    const t = this.ctx.currentTime;

    if (!active || this.muted || this.ctx.state === 'suspended') {
      this.caveSubWindGain?.gain.setTargetAtTime(0, t, 0.2);
      this.caveHowlGain?.gain.setTargetAtTime(0, t, 0.2);
      return { caveInTriggered };
    }

    // Hollow subterranean wind draft sweeping smoothly through carved bends
    const gust = 0.5 + 0.5 * Math.sin(elapsedSec * 0.37) * Math.cos(elapsedSec * 0.19);
    if (this.caveSubWindGain) {
      this.caveSubWindGain.gain.setTargetAtTime(0.15 + gust * 0.075, t, 0.25);
    }
    if (this.caveHowlGain && this.caveHowlFilter) {
      this.caveHowlGain.gain.setTargetAtTime(0.055 + gust * 0.055, t, 0.25);
      this.caveHowlFilter.frequency.setTargetAtTime(
        190 + gust * 225 + Math.sin(elapsedSec * 0.85) * 28,
        t,
        0.22,
      );
    }

    // Realistic echoing water droplets
    this.nextCaveDripTimer -= dt;
    if (this.nextCaveDripTimer <= 0) {
      this.nextCaveDripTimer = 1.2 + Math.random() * 2.9;
      this.playCaveDrip();
    }

    // Distant subterranean rockslide / avalanche rumble
    this.nextCaveInTimer -= dt;
    if (this.nextCaveInTimer <= 0) {
      this.nextCaveInTimer = 17.0 + Math.random() * 19.0;
      this.playCaveInRumble();
      caveInTriggered = true;
    }

    // Natural player nasal breathing cycle
    this.caveBreathTimer -= dt;
    if (this.caveBreathTimer <= 0) {
      const cycle = isSprinting ? 1.85 : isMoving ? 2.45 : 3.25;
      this.caveBreathTimer = cycle;
      this.playNasalBreath(isMoving || isSprinting);
    }

    return { caveInTriggered };
  }

  public playCaveDrip(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const baseFreq = 680 + Math.random() * 880;
    const vol = 0.048 + Math.random() * 0.036;

    // Physical water droplet bubble resonance chirp + 2 cavern echo taps
    [
      { offset: 0, gainScale: 1.0, lpHz: 4200 },
      { offset: 0.145, gainScale: 0.26, lpHz: 2100 },
      { offset: 0.31, gainScale: 0.1, lpHz: 1400 },
    ].forEach((tap) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + tap.offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, st);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.15, st + 0.034);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = tap.lpHz;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, st);
      g.gain.linearRampToValueAtTime(vol * tap.gainScale, st + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0004, st + 0.058);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.068);
    });

    // Subtle micro-splash surface transient
    const splash = this.ctx.createBufferSource();
    splash.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3100 + Math.random() * 900;
    bp.Q.value = 2.8;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(vol * 0.22, t + 0.003);
    sg.gain.exponentialRampToValueAtTime(0.0005, t + 0.016);
    splash.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    splash.start(t, Math.random() * 1.5, 0.02);
  }

  public playCaveInRumble(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Deep geological sub-earth avalanche roar
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(62, t);
    lp.frequency.linearRampToValueAtTime(145, t + 0.75);
    lp.frequency.exponentialRampToValueAtTime(48, t + 2.8);

    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, t);
    rg.gain.linearRampToValueAtTime(0.32, t + 0.55);
    rg.gain.setValueAtTime(0.26, t + 1.25);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 2.95);

    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(this.masterGain);
    rumble.start(t, Math.random() * 0.2, 3.0);

    // Cascading tumbling rock & gravel bursts echoing down the shaft
    for (let i = 0; i < 7; i++) {
      const st = t + 0.14 + i * 0.21 + Math.random() * 0.08;
      const chunk = this.ctx.createBufferSource();
      chunk.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 210 + Math.random() * 520;
      bp.Q.value = 1.4;
      const cg = this.ctx.createGain();
      const peak = 0.11 * (1 - i * 0.09);
      cg.gain.setValueAtTime(0.001, st);
      cg.gain.linearRampToValueAtTime(peak, st + 0.03);
      cg.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
      chunk.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      chunk.start(st, Math.random() * 2.0, 0.36);
    }
  }

  private playNasalBreath(exerted: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const scale = exerted ? 1.38 : 1.0;

    // Gentle filtered airflow through nose: Inhale then Exhale
    const phases = [
      { offset: 0.0, dur: exerted ? 0.62 : 0.88, freqA: 520, freqB: 1420, peak: 0.026 * scale },
      { offset: exerted ? 0.78 : 1.12, dur: exerted ? 0.78 : 1.12, freqA: 390, freqB: 1080, peak: 0.032 * scale },
    ];

    phases.forEach((ph) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const st = t + ph.offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bpA = this.ctx.createBiquadFilter();
      bpA.type = 'bandpass';
      bpA.frequency.value = ph.freqA;
      bpA.Q.value = 1.8;

      const bpB = this.ctx.createBiquadFilter();
      bpB.type = 'bandpass';
      bpB.frequency.value = ph.freqB;
      bpB.Q.value = 2.6;

      const gA = this.ctx.createGain();
      gA.gain.value = 0.72;
      const gB = this.ctx.createGain();
      gB.gain.value = 0.38;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0005, st);
      env.gain.linearRampToValueAtTime(ph.peak, st + ph.dur * 0.36);
      env.gain.exponentialRampToValueAtTime(0.0005, st + ph.dur);

      src.connect(bpA);
      src.connect(bpB);
      bpA.connect(gA);
      bpB.connect(gB);
      gA.connect(env);
      gB.connect(env);
      env.connect(this.masterGain);

      src.start(st, Math.random() * 1.4, ph.dur + 0.04);
    });
  }

  public playCaveFootstep(nowSec: number, sprint = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    if (nowSec - this.lastStepTime < (sprint ? 0.28 : 0.46)) return;
    this.lastStepTime = nowSec;
    const t = this.ctx.currentTime;

    // Damp cave soil + gravel step + faint hollow tunnel echo
    [
      { offset: 0, gainScale: 1.0 },
      { offset: 0.115, gainScale: 0.24 },
    ].forEach((tap) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const st = t + tap.offset;

      const thump = this.ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(84 + Math.random() * 14, st);
      thump.frequency.exponentialRampToValueAtTime(34, st + 0.09);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.075 * tap.gainScale, st);
      tg.gain.exponentialRampToValueAtTime(0.001, st + 0.1);
      thump.connect(tg);
      tg.connect(this.masterGain);
      thump.start(st);
      thump.stop(st + 0.11);

      const grit = this.ctx.createBufferSource();
      grit.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920 + Math.random() * 340;
      bp.Q.value = 1.4;
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.001, st);
      gg.gain.linearRampToValueAtTime(0.055 * tap.gainScale, st + 0.015);
      gg.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
      grit.connect(bp);
      bp.connect(gg);
      gg.connect(this.masterGain);
      grit.start(st, Math.random() * 2.0, 0.13);
    });
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.028);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  public playOreChip(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.14].forEach((off, idx) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const st = t + off;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1120 : 1480, st);
      osc.frequency.exponentialRampToValueAtTime(440, st + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.12);
    });
  }

  public playFindPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const st = t + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.08, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, st + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.36);
    });
  }

  public dispose(): void {
    this.stopAllRadioLoops();
    this.stopSochiMusicLoop();
    this.stopChoirLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
