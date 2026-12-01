class AndeanSoundEngine {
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

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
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
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  /** Llamado grave de caracola andina (Pututo) al llegar a un tambo o superar una jornada. */
  public playPututo(): void {
    this.playTone(196, 224, 0.36, 'sawtooth', 0.055);
    setTimeout(() => this.playTone(224, 293.66, 0.42, 'triangle', 0.075), 160);
  }

  /** Chasquido seco de cuerda al cargar sacos o marcar un quipu. */
  public playKnotClick(): void {
    this.playTone(340, 210, 0.07, 'triangle', 0.065);
  }

  /** Salto ligero del chasqui en el Qhapaq Ñan. */
  public playJump(): void {
    this.playTone(260, 420, 0.11, 'sine', 0.06);
  }

  /** Melodía pentatónica andina (Re menor pentatónica) de quena al lograr un acierto. */
  public playSuccessPentatonic(): void {
    const notes = [293.66, 349.23, 392.0, 440.0, 523.25];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.006, 0.2, 'triangle', 0.07), idx * 80);
    });
  }

  /** Acorde corto cálido para trueque aceptado o viajero verificado. */
  public playBarterAccept(): void {
    this.playTone(392.0, 440.0, 0.14, 'triangle', 0.075);
    setTimeout(() => this.playTone(523.25, 587.33, 0.22, 'sine', 0.075), 90);
  }

  /** Sello de madera grave al inspeccionar o detener un infiltrado. */
  public playStamp(): void {
    this.playTone(155, 78, 0.14, 'square', 0.06);
  }

  /** Alerta grave suave para error conceptual (sin estridencia). */
  public playWarning(): void {
    this.playTone(220, 165, 0.2, 'sawtooth', 0.055);
  }
}

export const andeanSound = new AndeanSoundEngine();
