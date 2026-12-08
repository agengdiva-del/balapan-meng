import { EngineSoundProfile, WeatherType } from '../types/game';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private skidGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = false;
  private started = false;
  private profile: EngineSoundProfile = 'v8-na';

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setProfile(profile: EngineSoundProfile): void {
    this.profile = profile;
    if (!this.osc1 || !this.osc2) return;
    if (profile === 'ev-whine') {
      this.osc1.type = 'sine';
      this.osc2.type = 'triangle';
    } else if (profile === 'v10-screamer' || profile === 'v12-hyper') {
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'sawtooth';
    } else {
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'triangle';
    }
  }

  public init(): void {
    if (this.started) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    // Engine dual-oscillator synth
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.osc1 = this.ctx.createOscillator();
    this.osc2 = this.ctx.createOscillator();
    this.setProfile(this.profile);

    this.osc1.connect(this.engineFilter);
    this.osc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.osc1.start();
    this.osc2.start();

    // Shared white noise buffer for tire skid & rain ambience
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    // Tire screech bandpass
    const skidSrc = this.ctx.createBufferSource();
    skidSrc.buffer = noiseBuffer;
    skidSrc.loop = true;
    const skidFilter = this.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1150;
    skidFilter.Q.value = 4.5;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.masterGain);
    skidSrc.start();

    // Rain ambience lowpass
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 850;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    this.started = true;
  }

  public update(
    rpmNorm: number,
    throttle: number,
    skidIntensity: number,
    weather: WeatherType,
    isRacing: boolean,
  ): void {
    if (!this.started || !this.ctx || !this.osc1 || !this.osc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (!isRacing) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const baseFreq =
      this.profile === 'ev-whine'
        ? 160 + rpmNorm * 620
        : this.profile === 'v10-screamer' || this.profile === 'v12-hyper'
          ? 58 + rpmNorm * 210
          : this.profile === 'i4-turbo'
            ? 46 + rpmNorm * 145
            : 44 + rpmNorm * 165;

    const harmonicRatio =
      this.profile === 'ev-whine'
        ? 2.0
        : this.profile === 'v10-screamer'
          ? 1.5
          : this.profile === 'lmp-hybrid'
            ? 1.33
            : 0.5;

    this.osc1.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.osc2.frequency.setTargetAtTime(baseFreq * harmonicRatio, now, 0.03);
    this.engineFilter.frequency.setTargetAtTime(280 + rpmNorm * 1850 + throttle * 450, now, 0.04);
    this.engineGain.gain.setTargetAtTime(0.08 + throttle * 0.11 + rpmNorm * 0.07, now, 0.04);

    if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(Math.min(0.18, skidIntensity * 0.18), now, 0.04);
    }
    if (this.rainGain) {
      const targetRain = weather === 'storm' ? 0.12 : weather === 'rain' ? 0.06 : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }
  }

  public playShiftPop(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    if (this.profile === 'ev-whine') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playImpact(strength: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    gain.gain.setValueAtTime(Math.min(0.45, 0.15 + strength * 0.3), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.35 : 0.15));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.38 : 0.18));
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
