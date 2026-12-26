/**
 * Procedural Web Audio synthesizer for Aurelia: Sunstone Quest.
 * Zero external audio assets — all music & SFX are synthesized cleanly in real time.
 */

export class AureliaAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;

  private musicVolume = 0.45;
  private sfxVolume = 0.72;
  private muted = false;
  private currentNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  private currentBpm = 104;
  private isPlayingMusic = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.isPlayingMusic) {
      this.startMusicLoop();
    }
  }

  public setVolumes(musicVol: number, sfxVol: number, muted: boolean): void {
    this.musicVolume = Math.min(1, Math.max(0, musicVol));
    this.sfxVolume = Math.min(1, Math.max(0, sfxVol));
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.24, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.42, now, 0.02);
  }

  public setBiomeMusic(notes: number[], bpm: number): void {
    this.currentNotes = notes.length >= 5 ? notes : this.currentNotes;
    this.currentBpm = Math.max(70, Math.min(150, bpm));
    if (this.isPlayingMusic) {
      this.stopMusicLoop();
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    const intervalMs = Math.round((60 / this.currentBpm) * 500);
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 5, 6, 4, 2, 3, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.stepIdx++;
      const noteIdx = pattern[step % pattern.length] % this.currentNotes.length;
      const freq = this.currentNotes[noteIdx];

      // Plucked marimba / harp lead note
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = step % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.28, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(env);
      env.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.52);

      // Warm drone bass pulse every 8 steps
      if (step % 8 === 0) {
        const bass = this.ctx.createOscillator();
        const bEnv = this.ctx.createGain();
        const bFilter = this.ctx.createBiquadFilter();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(this.currentNotes[0] * 0.5, now);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(420, now);
        bEnv.gain.setValueAtTime(0.0001, now);
        bEnv.gain.linearRampToValueAtTime(0.32, now + 0.14);
        bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        bass.connect(bFilter);
        bFilter.connect(bEnv);
        bEnv.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 2.0);
      }

      // Soft airy high harmonic chime on accent beats
      if (step % 16 === 4 || step % 16 === 12) {
        const chime = this.ctx.createOscillator();
        const cEnv = this.ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(freq * 2, now);
        cEnv.gain.setValueAtTime(0.0001, now);
        cEnv.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
        cEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
        chime.connect(cEnv);
        cEnv.connect(this.musicGain);
        chime.start(now);
        chime.stop(now + 0.75);
      }
    }, intervalMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.isPlayingMusic = false;
  }

  public dispose(): void {
    this.stopMusicLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.35,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  private noise(duration: number, filterFreq: number, gainPeak = 0.25): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = 1.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gainPeak, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(t0);
  }

  public playUiClick(): void {
    this.unlock();
    this.tone(540, 760, 0.075, 'triangle', 0.22);
  }

  public playJump(double = false): void {
    if (double) {
      this.tone(360, 760, 0.16, 'sine', 0.26);
      this.tone(540, 1020, 0.12, 'triangle', 0.14, 0.03);
    } else {
      this.tone(220, 480, 0.14, 'triangle', 0.24);
    }
  }

  public playLand(): void {
    this.tone(130, 58, 0.09, 'sine', 0.22);
    this.noise(0.05, 520, 0.1);
  }

  public playStep(): void {
    const jitter = 0.88 + Math.random() * 0.24;
    this.noise(0.04, 640 * jitter, 0.06);
  }

  public playDashSlash(): void {
    this.noise(0.16, 1800, 0.3);
    this.tone(520, 160, 0.18, 'sawtooth', 0.18);
  }

  public playCoin(combo = 1): void {
    const pitchBoost = Math.min(8, Math.max(0, combo - 1));
    const base = 740 * Math.pow(1.06, pitchBoost);
    this.tone(base, base * 1.25, 0.12, 'sine', 0.26);
    this.tone(base * 1.5, base * 1.5, 0.18, 'triangle', 0.16, 0.055);
  }

  public playHeart(): void {
    this.tone(523.25, 659.25, 0.14, 'sine', 0.28);
    this.tone(659.25, 783.99, 0.18, 'sine', 0.26, 0.08);
    this.tone(783.99, 1046.5, 0.26, 'triangle', 0.2, 0.16);
  }

  public playSunstone(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.tone(f, f * 1.01, 0.55, 'triangle', 0.24, i * 0.07);
    });
  }

  public playCheckpoint(): void {
    this.tone(440, 440, 0.16, 'triangle', 0.24);
    this.tone(659.25, 659.25, 0.28, 'sine', 0.24, 0.09);
  }

  public playBounce(): void {
    this.tone(190, 620, 0.22, 'sine', 0.34);
    this.tone(310, 880, 0.16, 'triangle', 0.18, 0.03);
  }

  public playCrateBreak(): void {
    this.noise(0.14, 700, 0.34);
    this.tone(180, 72, 0.12, 'square', 0.16);
  }

  public playEnemyHit(defeated = false): void {
    this.tone(175, 64, 0.12, 'square', 0.22);
    this.noise(0.08, 1200, 0.24);
    if (defeated) {
      this.tone(320, 640, 0.18, 'triangle', 0.26, 0.06);
      this.tone(480, 960, 0.22, 'sine', 0.2, 0.12);
    }
  }

  public playTelegraph(): void {
    this.tone(360, 260, 0.14, 'sawtooth', 0.09);
  }

  public playPlayerHurt(): void {
    this.tone(210, 78, 0.24, 'sawtooth', 0.3);
    this.noise(0.16, 480, 0.26);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this.tone(f, f, 0.45, 'triangle', 0.28, i * 0.1);
    });
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 293.66, 220.0];
    notes.forEach((f, i) => {
      this.tone(f, f * 0.96, 0.38, 'triangle', 0.26, i * 0.14);
    });
  }
}
