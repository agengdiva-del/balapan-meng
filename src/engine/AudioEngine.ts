import { EngineSoundProfile, WeatherType } from '../types/game';

function makeExhaustSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Asymmetric soft saturation simulates 4-stroke exhaust pulse compression
    const biased = x + 0.08 * x * x;
    curve[i] = Math.tanh(biased * drive);
  }
  return curve;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private subOsc: OscillatorNode | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private osc3: OscillatorNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;

  private subGain: GainNode | null = null;
  private osc1Gain: GainNode | null = null;
  private osc2Gain: GainNode | null = null;
  private osc3Gain: GainNode | null = null;

  private exhaustShaper: WaveShaperNode | null = null;
  private exhaustBark: BiquadFilterNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private turboFilter: BiquadFilterNode | null = null;
  private turboGain: GainNode | null = null;
  private skidGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private started = false;
  private profile: EngineSoundProfile = 'v8-na';
  private lastThrottle = 0;
  private lastCrackTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.44, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setProfile(profile: EngineSoundProfile): void {
    this.profile = profile;
    if (!this.osc1 || !this.osc2 || !this.osc3 || !this.subOsc) return;

    if (profile === 'ev-whine') {
      this.subOsc.type = 'sine';
      this.osc1.type = 'sine';
      this.osc2.type = 'triangle';
      this.osc3.type = 'sine';
    } else if (profile === 'v10-screamer' || profile === 'v12-hyper') {
      this.subOsc.type = 'triangle';
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'sawtooth';
      this.osc3.type = 'sawtooth';
    } else {
      // Deep GT3 V8 / Twin-Turbo race engine character
      this.subOsc.type = 'triangle';
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'sawtooth';
      this.osc3.type = 'square';
    }
  }

  public init(): void {
    if (this.started) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.44;
    this.masterGain.connect(this.ctx.destination);

    // Exhaust saturation & acoustic formant chain
    this.exhaustShaper = this.ctx.createWaveShaper();
    this.exhaustShaper.curve = makeExhaustSaturationCurve(2.4);
    this.exhaustShaper.oversample = '2x';

    this.exhaustBark = this.ctx.createBiquadFilter();
    this.exhaustBark.type = 'peaking';
    this.exhaustBark.frequency.value = 640;
    this.exhaustBark.Q.value = 1.6;
    this.exhaustBark.gain.value = 5.5;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    // 4-voice cylinder + sub-harmonic bank
    this.subOsc = this.ctx.createOscillator();
    this.osc1 = this.ctx.createOscillator();
    this.osc2 = this.ctx.createOscillator();
    this.osc3 = this.ctx.createOscillator();

    this.subGain = this.ctx.createGain();
    this.osc1Gain = this.ctx.createGain();
    this.osc2Gain = this.ctx.createGain();
    this.osc3Gain = this.ctx.createGain();

    this.subGain.gain.value = 0.48;
    this.osc1Gain.gain.value = 0.34;
    this.osc2Gain.gain.value = 0.26;
    this.osc3Gain.gain.value = 0.12;

    // Cam-lope / cylinder-flutter LFO on engine filter cutoff
    this.lfoOsc = this.ctx.createOscillator();
    this.lfoOsc.type = 'sine';
    this.lfoOsc.frequency.value = 15;
    this.lfoGain = this.ctx.createGain();
    this.lfoGain.gain.value = 45;
    this.lfoOsc.connect(this.lfoGain);
    this.lfoGain.connect(this.engineFilter.frequency);

    this.setProfile(this.profile);

    this.subOsc.connect(this.subGain);
    this.osc1.connect(this.osc1Gain);
    this.osc2.connect(this.osc2Gain);
    this.osc3.connect(this.osc3Gain);

    this.subGain.connect(this.exhaustShaper);
    this.osc1Gain.connect(this.exhaustShaper);
    this.osc2Gain.connect(this.exhaustShaper);
    this.osc3Gain.connect(this.exhaustShaper);

    this.exhaustShaper.connect(this.exhaustBark);
    this.exhaustBark.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.subOsc.start();
    this.osc1.start();
    this.osc2.start();
    this.osc3.start();
    this.lfoOsc.start();

    // Shared white noise buffer for turbo spool, tire skid & rain ambience
    const bufferSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    // Twin-Turbo spool whistle bandpass
    const turboSrc = this.ctx.createBufferSource();
    turboSrc.buffer = this.noiseBuffer;
    turboSrc.loop = true;
    this.turboFilter = this.ctx.createBiquadFilter();
    this.turboFilter.type = 'bandpass';
    this.turboFilter.frequency.value = 1800;
    this.turboFilter.Q.value = 12.0;
    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;
    turboSrc.connect(this.turboFilter);
    this.turboFilter.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);
    turboSrc.start();

    // Tire screech bandpass
    const skidSrc = this.ctx.createBufferSource();
    skidSrc.buffer = this.noiseBuffer;
    skidSrc.loop = true;
    const skidFilter = this.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1220;
    skidFilter.Q.value = 4.2;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.masterGain);
    skidSrc.start();

    // Rain ambience lowpass
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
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
    if (
      !this.started ||
      !this.ctx ||
      !this.subOsc ||
      !this.osc1 ||
      !this.osc2 ||
      !this.osc3 ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.exhaustBark ||
      !this.lfoOsc ||
      !this.lfoGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;

    if (!isRacing) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const rpmClamped = Math.max(0.05, Math.min(1, rpmNorm));

    // Authentic engine fundamental firing frequencies (Hz)
    let f0 = 34 + rpmClamped * 142;
    let h2 = 1.007; // twin-bank slight phase detune
    let h3 = 1.5; // fifth harmonic motorsport bark
    let turboAmount = 0.018;

    if (this.profile === 'ev-whine') {
      f0 = 150 + rpmClamped * 680;
      h2 = 2.0;
      h3 = 3.0;
      turboAmount = 0.008;
    } else if (this.profile === 'v10-screamer') {
      f0 = 46 + rpmClamped * 205;
      h2 = 1.005;
      h3 = 1.25;
      turboAmount = 0.0;
    } else if (this.profile === 'v12-hyper') {
      f0 = 52 + rpmClamped * 225;
      h2 = 1.006;
      h3 = 1.5;
      turboAmount = 0.01;
    } else if (this.profile === 'lmp-hybrid') {
      f0 = 42 + rpmClamped * 175;
      h2 = 1.33;
      h3 = 2.0;
      turboAmount = 0.022;
    } else if (this.profile === 'i4-turbo') {
      f0 = 38 + rpmClamped * 136;
      h2 = 2.0;
      h3 = 1.5;
      turboAmount = 0.024;
    } else {
      // GT3 Twin-Turbo V8 roar (v8-na / v6-twinturbo)
      f0 = 33 + Math.pow(rpmClamped, 1.08) * 148;
      h2 = 1.009;
      h3 = 1.498;
      turboAmount = 0.02;
    }

    this.subOsc.frequency.setTargetAtTime(f0 * 0.5, now, 0.025);
    this.osc1.frequency.setTargetAtTime(f0, now, 0.025);
    this.osc2.frequency.setTargetAtTime(f0 * h2, now, 0.025);
    this.osc3.frequency.setTargetAtTime(f0 * h3, now, 0.025);

    // Exhaust burble LFO slows down to chunky cam-lope at idle & speeds up at overrun
    this.lfoOsc.frequency.setTargetAtTime(11 + rpmClamped * 24, now, 0.05);
    this.lfoGain.gain.setTargetAtTime(throttle > 0.2 ? 32 : 95, now, 0.05);

    // Intake & exhaust bark formant sweep
    const cutoff = 230 + rpmClamped * 1950 + throttle * 920;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.035);
    this.exhaustBark.frequency.setTargetAtTime(420 + rpmClamped * 680, now, 0.04);

    const masterVol = 0.11 + throttle * 0.13 + rpmClamped * 0.08;
    this.engineGain.gain.setTargetAtTime(masterVol, now, 0.035);

    // Turbo spool under boost
    if (this.turboFilter && this.turboGain) {
      const boost = Math.max(0, (rpmClamped - 0.35) / 0.65) * (0.25 + throttle * 0.75);
      this.turboFilter.frequency.setTargetAtTime(1450 + rpmClamped * 3100, now, 0.05);
      this.turboGain.gain.setTargetAtTime(boost * turboAmount, now, 0.06);
    }

    // Subtle overrun exhaust crackle on sudden throttle lift at high RPM
    if (
      this.lastThrottle > 0.65 &&
      throttle < 0.15 &&
      rpmClamped > 0.55 &&
      this.profile !== 'ev-whine' &&
      now - this.lastCrackTime > 0.45
    ) {
      this.lastCrackTime = now;
      this.triggerExhaustPop(0.55);
    }
    this.lastThrottle = throttle;

    if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(Math.min(0.18, skidIntensity * 0.18), now, 0.04);
    }
    if (this.rainGain) {
      const targetRain = weather === 'storm' ? 0.12 : weather === 'rain' ? 0.06 : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }
  }

  private triggerExhaustPop(intensity = 1.0): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Deep exhaust thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
    gain.gain.setValueAtTime(0.24 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // Filtered exhaust crackle + turbo wastegate flutter burst
    if (this.noiseBuffer) {
      const burst = this.ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
      bp.Q.value = 3.5;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16 * intensity, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      burst.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      burst.start(now);
      burst.stop(now + 0.13);
    }
  }

  public playShiftPop(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    if (this.profile === 'ev-whine') return;
    this.triggerExhaustPop(1.0);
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
