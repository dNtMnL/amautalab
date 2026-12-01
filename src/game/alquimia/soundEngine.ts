class LabSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastBeamTick = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playJump(): void {
    this.playTone(230, 460, 0.12, 'triangle', 0.07);
  }

  public playBeamTick(mode: 'CRYO' | 'THERMAL'): void {
    const now = performance.now();
    if (now - this.lastBeamTick < 95) return;
    this.lastBeamTick = now;
    if (mode === 'CRYO') {
      this.playTone(880 + Math.random() * 160, 1220, 0.07, 'sine', 0.028);
    } else {
      this.playTone(170 + Math.random() * 45, 115, 0.08, 'sawtooth', 0.022);
    }
  }

  public playFreeze(): void {
    this.playTone(720, 1480, 0.22, 'triangle', 0.09);
    setTimeout(() => this.playTone(1080, 1680, 0.18, 'sine', 0.07), 65);
  }

  public playMelt(): void {
    this.playTone(460, 220, 0.2, 'sine', 0.07);
  }

  public playSteam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 0.35;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.Q.setValueAtTime(1.2, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playSwitchActivate(): void {
    this.playTone(440, 660, 0.14, 'triangle', 0.09);
    setTimeout(() => this.playTone(660, 880, 0.2, 'sine', 0.09), 90);
  }

  public playPistonLaunch(): void {
    this.playTone(150, 58, 0.24, 'sawtooth', 0.11);
    setTimeout(() => this.playTone(320, 480, 0.1, 'triangle', 0.06), 40);
  }

  public playErrorBuzz(): void {
    this.playTone(190, 125, 0.22, 'sawtooth', 0.075);
  }

  public playChamberComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, freq * 1.01, 0.24, 'triangle', 0.09), idx * 95);
    });
  }
}

export const labSound = new LabSoundEngine();
