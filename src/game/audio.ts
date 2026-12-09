/**
 * Procedural Stratospheric Audio Engine (Web Audio API)
 * Strictly authentic acoustic layers:
 *  - Stratospheric storm wind howl
 *  - High-voltage Tesla coil hum & crackle
 *  - Steel suspension cable resonance singing in wind
 *  - Deep rolling thunder with metallic hull reverberation
 *  - Mechanical tool effects, footsteps, carabiner snap, microwave beam, respirator breath
 */
export class StratosAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windHowlGain: GainNode | null = null;
  private windHowlFilter: BiquadFilterNode | null = null;
  private teslaGain: GainNode | null = null;
  private cableGain: GainNode | null = null;
  private cableOsc: OscillatorNode | null = null;
  private beamGain: GainNode | null = null;
  private weldGain: GainNode | null = null;
  private breathGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  private muted = false;
  private breathPhase = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.7;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 4-second looping pink/brown-ish noise buffer
      const length = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      this.noiseBuffer = buf;

      // 1. Low stratospheric wind roar
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.9;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.28;
      windSrc.connect(windFilter).connect(windGain).connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // 2. High-altitude wind howl (narrow resonant bandpass)
      const howlSrc = ctx.createBufferSource();
      howlSrc.buffer = buf;
      howlSrc.loop = true;
      const howlFilter = ctx.createBiquadFilter();
      howlFilter.type = 'bandpass';
      howlFilter.frequency.value = 520;
      howlFilter.Q.value = 6.5;
      const howlGain = ctx.createGain();
      howlGain.gain.value = 0.08;
      howlSrc.connect(howlFilter).connect(howlGain).connect(master);
      howlSrc.start();
      this.windHowlFilter = howlFilter;
      this.windHowlGain = howlGain;

      // 3. Tesla coil 100Hz + 200Hz industrial buzz
      const teslaOsc1 = ctx.createOscillator();
      teslaOsc1.type = 'sawtooth';
      teslaOsc1.frequency.value = 100;
      const teslaFilter = ctx.createBiquadFilter();
      teslaFilter.type = 'bandpass';
      teslaFilter.frequency.value = 280;
      teslaFilter.Q.value = 2.2;
      const teslaGain = ctx.createGain();
      teslaGain.gain.value = 0.02;
      teslaOsc1.connect(teslaFilter).connect(teslaGain).connect(master);
      teslaOsc1.start();
      this.teslaGain = teslaGain;

      // 4. Steel suspension cable singing resonance
      const cableOsc = ctx.createOscillator();
      cableOsc.type = 'triangle';
      cableOsc.frequency.value = 148;
      const cableFilter = ctx.createBiquadFilter();
      cableFilter.type = 'bandpass';
      cableFilter.frequency.value = 160;
      cableFilter.Q.value = 9;
      const cableGain = ctx.createGain();
      cableGain.gain.value = 0.015;
      cableOsc.connect(cableFilter).connect(cableGain).connect(master);
      cableOsc.start();
      this.cableOsc = cableOsc;
      this.cableGain = cableGain;

      // 5. Microwave transmitter resonant beam hum (silent until active)
      const beamOsc = ctx.createOscillator();
      beamOsc.type = 'sawtooth';
      beamOsc.frequency.value = 62;
      const beamFilter = ctx.createBiquadFilter();
      beamFilter.type = 'lowpass';
      beamFilter.frequency.value = 180;
      const beamGain = ctx.createGain();
      beamGain.gain.value = 0;
      beamOsc.connect(beamFilter).connect(beamGain).connect(master);
      beamOsc.start();
      this.beamGain = beamGain;

      // 6. Arc welder loop (silent until welding)
      const weldSrc = ctx.createBufferSource();
      weldSrc.buffer = buf;
      weldSrc.loop = true;
      const weldFilter = ctx.createBiquadFilter();
      weldFilter.type = 'bandpass';
      weldFilter.frequency.value = 2200;
      weldFilter.Q.value = 1.6;
      const weldGain = ctx.createGain();
      weldGain.gain.value = 0;
      weldSrc.connect(weldFilter).connect(weldGain).connect(master);
      weldSrc.start();
      this.weldGain = weldGain;

      // 7. Helmet oxygen respirator breathing (filtered noise envelope)
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = buf;
      breathSrc.loop = true;
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = 780;
      breathFilter.Q.value = 2.8;
      const breathGain = ctx.createGain();
      breathGain.gain.value = 0;
      breathSrc.connect(breathFilter).connect(breathGain).connect(master);
      breathSrc.start();
      this.breathGain = breathGain;

      this.initialized = true;
    } catch {
      // Gracefully ignore audio errors in locked contexts
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateAmbience(
    dt: number,
    windIntensity: number,
    capacitorCharge: number,
    isExposed: boolean,
    beamActive: boolean,
    welding: boolean,
    oxygenLevel: number,
    inGameplay: boolean,
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    const exposureMult = isExposed ? 1.0 : 0.42;
    const wGain = (0.14 + windIntensity * 0.42) * exposureMult;
    this.windGain?.gain.setTargetAtTime(wGain, now, 0.15);
    this.windFilter?.frequency.setTargetAtTime(220 + windIntensity * 640 * exposureMult, now, 0.15);

    this.windHowlGain?.gain.setTargetAtTime(windIntensity * 0.16 * exposureMult, now, 0.2);
    this.windHowlFilter?.frequency.setTargetAtTime(
      420 + windIntensity * 460 + Math.sin(now * 0.9) * 85,
      now,
      0.18,
    );

    this.teslaGain?.gain.setTargetAtTime(0.012 + capacitorCharge * 0.065, now, 0.12);

    this.cableGain?.gain.setTargetAtTime(isExposed ? 0.015 + windIntensity * 0.045 : 0.005, now, 0.2);
    this.cableOsc?.frequency.setTargetAtTime(132 + windIntensity * 58 + Math.sin(now * 1.7) * 6, now, 0.15);

    this.beamGain?.gain.setTargetAtTime(beamActive ? 0.22 : 0, now, 0.18);
    this.weldGain?.gain.setTargetAtTime(welding ? 0.24 : 0, now, 0.04);

    // Subtle muffled breathing inside Enes Öztürk's helmet when low O2 or exposed
    if (inGameplay && this.breathGain) {
      const strain = Math.max(0, 1 - oxygenLevel);
      const rate = 0.34 + strain * 0.55;
      this.breathPhase += dt * rate * Math.PI * 2;
      const env = Math.pow(Math.max(0, Math.sin(this.breathPhase)), 2.4);
      const amp = (0.012 + strain * 0.075) * env;
      this.breathGain.gain.setTargetAtTime(amp, now, 0.08);
    } else if (this.breathGain) {
      this.breathGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  /** Rolling thunder with metallic hull resonance */
  public playThunder(proximity = 0.7): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 2.6 + Math.random() * 1.8;

    // Initial electrical crack if close
    if (proximity > 0.45) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.value = 900;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.32 * proximity, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      crack.connect(cf).connect(cg).connect(this.masterGain);
      crack.start(now);
      crack.stop(now + 0.26);
    }

    // Deep thunder rumble
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190 + proximity * 140, now);
    lp.frequency.exponentialRampToValueAtTime(48, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.55 * proximity, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);

    // Metallic hull echo groan
    const hull = this.ctx.createOscillator();
    hull.type = 'sine';
    hull.frequency.setValueAtTime(74, now + 0.05);
    hull.frequency.exponentialRampToValueAtTime(42, now + 1.4);
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.14 * proximity, now + 0.05);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    hull.connect(hg).connect(this.masterGain);
    hull.start(now + 0.05);
    hull.stop(now + 1.5);
  }

  /** High-voltage Arc-Lance discharge */
  public playArcLance(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(og).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    const spark = this.ctx.createBufferSource();
    spark.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3100;
    bp.Q.value = 1.2;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.28, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    spark.connect(bp).connect(sg).connect(this.masterGain);
    spark.start(now);
    spark.stop(now + 0.16);
  }

  /** Metallic carabiner clip / mechanical breaker clank */
  public playMetallicClick(pitch = 1.0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(190 * pitch, now + 0.065);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100 * pitch;
    bp.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(bp).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Steel grating footstep */
  public playFootstep(isGlass = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isGlass ? 1650 : 880 + Math.random() * 220;
    bp.Q.value = isGlass ? 5 : 2.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(bp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.07);
  }

  /** Heavy metallic explosion (drone / turret / capacitor overload) */
  public playExplosion(scale = 1.0): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 0.9 * scale);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45 * Math.min(scale, 1.3), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95 * scale);
    src.connect(lp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.0 * scale);
  }

  /** Pneumatic cable snap warning */
  public playCableSnap(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
