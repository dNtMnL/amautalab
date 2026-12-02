class FortalezaSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  public playValveCharge(ratio01: number): void {
    const base = 320 + Math.max(0, Math.min(1, ratio01)) * 420;
    this.playTone(base, base * 1.15, 0.09, 'triangle', 0.065);
  }

  public playBeamFire(): void {
    this.playTone(680, 1240, 0.16, 'sine', 0.08);
    setTimeout(() => this.playTone(520, 960, 0.18, 'triangle', 0.07), 50);
  }

  public playMortarLaunch(): void {
    this.playTone(170, 62, 0.24, 'sawtooth', 0.09);
  }

  public playTargetHit(): void {
    const freqs = [440, 554.37, 659.25];
    freqs.forEach((f, idx) => setTimeout(() => this.playTone(f, f * 1.02, 0.18, 'triangle', 0.08), idx * 55));
  }

  public playOverload(): void {
    this.playTone(230, 95, 0.25, 'sawtooth', 0.08);
  }

  public playWaveComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => setTimeout(() => this.playTone(f, f * 1.01, 0.24, 'triangle', 0.085), idx * 90));
  }
}

export const fortalezaSound = new FortalezaSoundEngine();
