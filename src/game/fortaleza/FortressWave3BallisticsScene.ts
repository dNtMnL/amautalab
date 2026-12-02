import Phaser from 'phaser';
import type { FortalezaHudSnapshot } from '../../types/domain';
import type { FortalezaGameBridge } from './fortalezaBridge';
import {
  BALLISTIC_TARGETS,
  simulateBallisticShot,
  type BallisticPoint,
  type BallisticSimulationResult,
  type BallisticTargetSpec,
} from './fortalezaData';
import { fortalezaSound } from './fortalezaSound';
import { drawArcanePanel, drawFortressBackdrop } from './fortalezaVisuals';

// Geometría del plano cartesiano holográfico (origen (0,0) en esquina inferior izquierda del gráfico)
const GRID_ORIGIN_X = 116;
const GRID_ORIGIN_Y = 496;
const SCALE_X = 82; // 12 u * 82 = 984 px (hasta x = 1100)
const SCALE_Y = 60; // 7 u * 60 = 420 px (hasta y = 76)

interface Explosion {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
}

export class FortressWave3BallisticsScene extends Phaser.Scene {
  private bridge!: FortalezaGameBridge;

  private targetIndex = 0;
  private angleDeg = 45;
  private v0 = 8.5;

  private isFiring = false;
  private activeShot: BallisticSimulationResult | null = null;
  private shotAnimIndex = 0;
  private ghostTrail: BallisticPoint[] = [];

  private attempts = 0;
  private errorsCount = 0;
  private completed = false;
  private waveStartMs = 0;
  private lastImpactText = '—';

  private statusBanner = BALLISTIC_TARGETS[0].hintNote;
  private statusTone: FortalezaHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private gridGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private angleText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private componentsText!: Phaser.GameObjects.Text;
  private targetTagText!: Phaser.GameObjects.Text;
  private wallTagText!: Phaser.GameObjects.Text;

  private explosions: Explosion[] = [];

  constructor() {
    super('OLEADA_3_BALISTICA');
  }

  public init(data: { bridge: FortalezaGameBridge }): void {
    this.bridge = data.bridge;
    this.targetIndex = 0;
    this.angleDeg = 45;
    this.v0 = 8.5;
    this.isFiring = false;
    this.activeShot = null;
    this.shotAnimIndex = 0;
    this.ghostTrail = [];
    this.attempts = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.waveStartMs = Date.now();
    this.lastImpactText = '—';
    this.explosions = [];
    this.statusBanner = BALLISTIC_TARGETS[0].hintNote;
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  private toScreenX(cx: number): number {
    return GRID_ORIGIN_X + cx * SCALE_X;
  }

  private toScreenY(cy: number): number {
    return GRID_ORIGIN_Y - cy * SCALE_Y;
  }

  private getTarget(): BallisticTargetSpec {
    return BALLISTIC_TARGETS[Math.min(this.targetIndex, BALLISTIC_TARGETS.length - 1)];
  }

  public create(): void {
    drawFortressBackdrop(this, 'OLEADA 03 / 03', 'ARTILLERÍA CARTESIANA (x, y) · ÁNGULOS DE ELEVACIÓN Y TIRO PARABÓLICO');

    this.gridGraphics = this.add.graphics().setDepth(8);
    this.dynamicGraphics = this.add.graphics().setDepth(20);

    this.drawCartesianGrid();

    const controlBg = this.add.graphics().setDepth(12);
    drawArcanePanel(controlBg, 24, 536, 1152, 126, 0x8b5cf6);

    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    this.targetTagText = this.add
      .text(0, 0, '', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#6ee7b7',
        backgroundColor: '#022c22dd',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.wallTagText = this.add
      .text(0, 0, '', {
        ...mono,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fda4af',
        backgroundColor: '#4c0519cc',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(30);

    // Panel de calibración de Ángulo (θ)
    this.angleText = this.add
      .text(245, 558, 'ÁNGULO θ: 45°  [↑ / ↓]', {
        ...mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#c4b5fd',
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.makeBtn(82, 608, 66, 44, '−5°', 0x1e1b4b, 0x7c3aed, '#e9d5ff', () => this.adjustAngle(-5));
    this.makeBtn(156, 608, 62, 44, '30°', 0x312e81, 0x8b5cf6, '#c4b5fd', () => this.setAngle(30));
    this.makeBtn(226, 608, 62, 44, '45°', 0x312e81, 0x8b5cf6, '#c4b5fd', () => this.setAngle(45));
    this.makeBtn(296, 608, 62, 44, '60°', 0x312e81, 0x8b5cf6, '#c4b5fd', () => this.setAngle(60));
    this.makeBtn(370, 608, 66, 44, '+5°', 0x6d28d9, 0xc084fc, '#ffffff', () => this.adjustAngle(5));

    // Panel de calibración de Velocidad Inicial (v0)
    this.speedText = this.add
      .text(650, 558, 'VELOCIDAD v₀: 8.5 u/s  [← / →]', {
        ...mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.makeBtn(510, 608, 76, 44, '−1.0', 0x1e293b, 0x64748b, '#cbd5e1', () => this.adjustSpeed(-1.0));
    this.makeBtn(594, 608, 76, 44, '−0.5', 0x1e293b, 0x64748b, '#cbd5e1', () => this.adjustSpeed(-0.5));
    this.makeBtn(706, 608, 76, 44, '+0.5', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.adjustSpeed(0.5));
    this.makeBtn(790, 608, 76, 44, '+1.0', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.adjustSpeed(1.0));

    this.componentsText = this.add
      .text(650, 646, '', {
        ...mono,
        fontSize: '11px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(25);

    // Botón Disparar Mortero
    this.makeBtn(
      1020,
      598,
      250,
      82,
      '🚀 DISPARAR MORTERO\n[Espacio]',
      0x10b981,
      0x6ee7b7,
      '#052e16',
      () => this.fireMortar(),
      '15px'
    );

    // Teclado
    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP).on('down', () => this.adjustAngle(5));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN).on('down', () => this.adjustAngle(-5));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT).on('down', () => this.adjustSpeed(0.5));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT).on('down', () => this.adjustSpeed(-0.5));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.fireMortar());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', () => this.fireMortar());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
    });

    this.bridge.emitTelemetry('OLEADA_3_BALISTICA', 'SESSION_START', { waveOrder: 3 }, 0);
    this.pushHud(true);
  }

  private drawCartesianGrid(): void {
    const g = this.gridGraphics;
    g.clear();
    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '11px', color: '#94a3b8' };

    // Fondo del plano cartesiano
    g.fillStyle(0x09071a, 0.9);
    g.fillRect(GRID_ORIGIN_X, this.toScreenY(7), 12 * SCALE_X, 7 * SCALE_Y);

    // Cuadrícula entera (x: 0..12, y: 0..7)
    g.lineStyle(1, 0x312e81, 0.55);
    for (let x = 0; x <= 12; x += 1) {
      const sx = this.toScreenX(x);
      g.beginPath();
      g.moveTo(sx, this.toScreenY(0));
      g.lineTo(sx, this.toScreenY(7));
      g.strokePath();
      this.add.text(sx, GRID_ORIGIN_Y + 12, `${x}`, mono).setOrigin(0.5).setDepth(10);
    }

    for (let y = 0; y <= 7; y += 1) {
      const sy = this.toScreenY(y);
      g.beginPath();
      g.moveTo(this.toScreenX(0), sy);
      g.lineTo(this.toScreenX(12), sy);
      g.strokePath();
      this.add.text(GRID_ORIGIN_X - 18, sy, `${y}`, mono).setOrigin(0.5).setDepth(10);
    }

    // Ejes X e Y principales en brillo violeta/cian
    g.lineStyle(2.5, 0x8b5cf6, 0.95);
    g.beginPath();
    g.moveTo(GRID_ORIGIN_X, GRID_ORIGIN_Y);
    g.lineTo(this.toScreenX(12) + 14, GRID_ORIGIN_Y);
    g.moveTo(GRID_ORIGIN_X, GRID_ORIGIN_Y);
    g.lineTo(GRID_ORIGIN_X, this.toScreenY(7) - 12);
    g.strokePath();

    this.add
      .text(this.toScreenX(12) + 26, GRID_ORIGIN_Y, 'X', { ...mono, fontStyle: 'bold', color: '#c4b5fd' })
      .setOrigin(0.5)
      .setDepth(10);
    this.add
      .text(GRID_ORIGIN_X, this.toScreenY(7) - 20, 'Y', { ...mono, fontStyle: 'bold', color: '#c4b5fd' })
      .setOrigin(0.5)
      .setDepth(10);
  }

  private makeBtn(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    bg: number,
    border: number,
    color: string,
    onClick: () => void,
    fontSize = '13px'
  ): void {
    const r = this.add.rectangle(x, y, w, h, bg, 0.96).setStrokeStyle(2, border, 1).setDepth(25);
    r.setInteractive({ useHandCursor: true });
    this.add
      .text(x, y, label, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(26);
    r.on('pointerover', () => r.setFillStyle(bg, 1).setScale(1.03));
    r.on('pointerout', () => r.setFillStyle(bg, 0.96).setScale(1));
    r.on('pointerdown', onClick);
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'OLEADA_3_BALISTICA',
      'CHAMBER_RESET',
      { targetIndex: this.targetIndex },
      Date.now() - this.waveStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private setAngle(deg: number): void {
    if (this.isFiring || this.completed) return;
    this.angleDeg = Phaser.Math.Clamp(Math.round(deg / 5) * 5, 15, 75);
    fortalezaSound.playValveCharge(this.angleDeg / 75);
    this.pushHud(true);
  }

  private adjustAngle(delta: number): void {
    this.setAngle(this.angleDeg + delta);
  }

  private adjustSpeed(delta: number): void {
    if (this.isFiring || this.completed) return;
    this.v0 = Phaser.Math.Clamp(Number((this.v0 + delta).toFixed(1)), 6.0, 14.0);
    fortalezaSound.playValveCharge((this.v0 - 6) / 8);
    this.pushHud(true);
  }

  private fireMortar(): void {
    if (this.isFiring || this.completed) return;
    const target = this.getTarget();
    this.activeShot = simulateBallisticShot(this.angleDeg, this.v0, target);
    this.shotAnimIndex = 1;
    this.isFiring = true;
    this.attempts += 1;
    fortalezaSound.playMortarLaunch();
    this.statusBanner = `Disparo #${this.attempts}: θ=${this.angleDeg}°, v₀=${this.v0.toFixed(1)} u/s...`;
    this.statusTone = 'info';
    this.pushHud(true);
  }

  private resolveShot(): void {
    if (!this.activeShot) return;
    const shot = this.activeShot;
    const target = this.getTarget();
    const durationMs = Date.now() - this.waveStartMs;

    this.isFiring = false;
    this.ghostTrail = [...shot.points];
    this.lastImpactText = `(${shot.impactX.toFixed(1)}, ${shot.impactY.toFixed(1)})`;

    this.bridge.emitTelemetry(
      'OLEADA_3_BALISTICA',
      'ATTEMPT',
      {
        targetId: target.id,
        angleDeg: this.angleDeg,
        v0: this.v0,
        impactX: shot.impactX,
        impactY: shot.impactY,
        outcome: shot.outcome,
        deltaUnits: shot.deltaUnits,
      },
      durationMs
    );

    const sx = this.toScreenX(shot.impactX);
    const sy = this.toScreenY(shot.impactY);

    if (shot.outcome === 'TARGET') {
      fortalezaSound.playTargetHit();
      this.spawnExplosion(sx, sy, 0x34d399);
      this.statusBanner = shot.feedback;
      this.statusTone = 'success';
      this.lastTelemetryLabel = `Impacto en (${target.targetX}, ${target.targetY}) · Δd=${shot.deltaUnits}`;

      if (this.targetIndex + 1 >= BALLISTIC_TARGETS.length) {
        this.completeFortress();
      } else {
        this.targetIndex += 1;
        this.ghostTrail = [];
        this.statusBanner = `${shot.feedback} Nuevo blanco: ${this.getTarget().name} en (${this.getTarget().targetX}, ${this.getTarget().targetY}).`;
      }
      this.pushHud(true);
      return;
    }

    this.errorsCount += 1;
    fortalezaSound.playOverload();
    this.spawnExplosion(sx, sy, 0xf43f5e);
    this.statusBanner = shot.feedback;
    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Alerta: ${shot.errorCode} · Δd=${shot.deltaUnits}`;
    this.bridge.emitTelemetry(
      'OLEADA_3_BALISTICA',
      'CONCEPTUAL_ERROR',
      {
        errorCode: shot.errorCode || 'BALISTICA_ALCANCE_CORTO',
        angleDeg: this.angleDeg,
        v0: this.v0,
        impactX: shot.impactX,
        impactY: shot.impactY,
        deltaUnits: shot.deltaUnits,
      },
      durationMs
    );
    this.pushHud(true);
  }

  private completeFortress(): void {
    this.completed = true;
    const durationMs = Date.now() - this.waveStartMs;
    this.bridge.markChamberCompleted('OLEADA_3_BALISTICA');
    fortalezaSound.playWaveComplete();
    this.statusBanner =
      '¡La Fortaleza de las Proporciones ha sido defendida al 100 %! Evidencias matemáticas CNEB sincronizadas.';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Módulo Matemática completado · Evidencia CNEB final';

    this.bridge.emitTelemetry(
      'OLEADA_3_BALISTICA',
      'CHAMBER_COMPLETED',
      { attempts: this.attempts, errorsCount: this.errorsCount },
      durationMs
    );

    this.bridge.emitTelemetry(
      'OLEADA_3_BALISTICA',
      'LAB_COMPLETED',
      {
        completedChambersCount: this.bridge.completedChambers.size,
        totalDurationMs: Date.now() - this.bridge.sessionStartTimestamp,
      },
      Date.now() - this.bridge.sessionStartTimestamp
    );

    this.pushHud(true);
    this.time.delayedCall(950, () => {
      this.bridge.notifyFortressCompleted();
    });
  }

  private spawnExplosion(x: number, y: number, color: number): void {
    for (let i = 0; i < 20; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 160;
      this.explosions.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0, maxLife: 0.5, color });
    }
  }

  public update(_time: number, delta: number): void {
    const dtSec = Math.min(delta, 33) / 1000;

    if (this.isFiring && this.activeShot) {
      this.shotAnimIndex += Math.max(1, Math.round(dtSec * 150));
      if (this.shotAnimIndex >= this.activeShot.points.length) {
        this.shotAnimIndex = this.activeShot.points.length - 1;
        this.resolveShot();
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i -= 1) {
      const ex = this.explosions[i];
      ex.life += dtSec;
      if (ex.life >= ex.maxLife) this.explosions.splice(i, 1);
      else {
        ex.x += ex.vx * dtSec;
        ex.y += ex.vy * dtSec;
      }
    }

    this.renderDynamic();
  }

  private renderDynamic(): void {
    const g = this.dynamicGraphics;
    g.clear();
    const target = this.getTarget();

    // 1. Muralla intermedia protectora
    const wx = this.toScreenX(target.wallX);
    const ww = target.wallWidth * SCALE_X;
    const wh = target.wallHeight * SCALE_Y;
    g.fillStyle(0x4c1d95, 0.92);
    g.fillRoundedRect(wx - ww / 2, GRID_ORIGIN_Y - wh, ww, wh, 5);
    g.lineStyle(2, 0xf43f5e, 0.95);
    g.strokeRoundedRect(wx - ww / 2, GRID_ORIGIN_Y - wh, ww, wh, 5);

    this.wallTagText.setPosition(wx, GRID_ORIGIN_Y - wh - 16);
    this.wallTagText.setText(`MURO x=${target.wallX}, h=${target.wallHeight}`);

    // 2. Generador Enemigo en (targetX, targetY) + pedestal si y > 0
    const tx = this.toScreenX(target.targetX);
    const ty = this.toScreenY(target.targetY);
    if (target.targetY > 0) {
      g.fillStyle(0x1e1b4b, 0.9);
      g.fillRect(tx - 16, ty + 18, 32, GRID_ORIGIN_Y - (ty + 18));
      g.lineStyle(1.5, 0x6366f1, 0.8);
      g.strokeRect(tx - 16, ty + 18, 32, GRID_ORIGIN_Y - (ty + 18));
    }

    if (!this.completed) {
      g.lineStyle(2, 0x34d399, 0.5);
      g.strokeCircle(tx, ty, target.hitRadius * SCALE_X * 0.6);
      g.fillStyle(0x064e3b, 0.95);
      g.fillCircle(tx, ty, 20);
      g.lineStyle(2.5, 0x34d399, 1);
      g.strokeCircle(tx, ty, 20);
      g.fillStyle(0x6ee7b7, 1);
      g.fillCircle(tx, ty, 7);

      this.targetTagText.setVisible(true);
      this.targetTagText.setPosition(tx, ty - 34);
      this.targetTagText.setText(`${target.name} (${target.targetX}, ${target.targetY})`);
    } else {
      this.targetTagText.setVisible(false);
    }

    // 3. Estela fantasma del último ensayo (fomenta convergencia sistemática!)
    if (this.ghostTrail.length > 2) {
      g.lineStyle(2, 0xfbbf24, 0.35);
      g.beginPath();
      this.ghostTrail.forEach((pt, idx) => {
        const px = this.toScreenX(pt.x);
        const py = this.toScreenY(pt.y);
        if (idx === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.strokePath();
    }

    // 4. Trayectoria parcial de puntería (primeros 35% de la parábola como guía táctica)
    const preview = simulateBallisticShot(this.angleDeg, this.v0, target);
    const previewCount = Math.max(8, Math.floor(preview.points.length * 0.35));
    g.fillStyle(0x38bdf8, 0.72);
    for (let i = 3; i < previewCount; i += 4) {
      const pt = preview.points[i];
      if (pt.x <= 12 && pt.y >= 0 && pt.y <= 7) {
        g.fillCircle(this.toScreenX(pt.x), this.toScreenY(pt.y), 2.8);
      }
    }

    // 5. Proyectil en vuelo activo
    if (this.isFiring && this.activeShot) {
      g.lineStyle(3, 0x22d3ee, 0.9);
      g.beginPath();
      for (let i = 0; i <= this.shotAnimIndex; i += 1) {
        const pt = this.activeShot.points[i];
        const px = this.toScreenX(pt.x);
        const py = this.toScreenY(pt.y);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();

      const head = this.activeShot.points[this.shotAnimIndex];
      const hx = this.toScreenX(head.x);
      const hy = this.toScreenY(head.y);
      g.fillStyle(0x38bdf8, 0.35);
      g.fillCircle(hx, hy, 14);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(hx, hy, 6.5);
    }

    // 6. Mortero de la Fortaleza en el origen (0, 0)
    const rad = (this.angleDeg * Math.PI) / 180;
    g.fillStyle(0x312e81, 1);
    g.fillCircle(GRID_ORIGIN_X, GRID_ORIGIN_Y, 18);
    g.lineStyle(2, 0xa78bfa, 1);
    g.strokeCircle(GRID_ORIGIN_X, GRID_ORIGIN_Y, 18);
    // Cañón orientado al ángulo θ
    g.lineStyle(9, 0x94a3b8, 1);
    g.beginPath();
    g.moveTo(GRID_ORIGIN_X, GRID_ORIGIN_Y);
    g.lineTo(GRID_ORIGIN_X + Math.cos(rad) * 34, GRID_ORIGIN_Y - Math.sin(rad) * 34);
    g.strokePath();
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(GRID_ORIGIN_X + Math.cos(rad) * 34, GRID_ORIGIN_Y - Math.sin(rad) * 34, 4.5);

    // 7. Explosiones
    for (const ex of this.explosions) {
      const a = Math.max(0, 1 - ex.life / ex.maxLife);
      g.fillStyle(ex.color, a);
      g.fillCircle(ex.x, ex.y, 4.5);
    }

    // Actualizar textos de consola
    const vx = (this.v0 * Math.cos(rad)).toFixed(1);
    const vy = (this.v0 * Math.sin(rad)).toFixed(1);
    this.angleText.setText(`ÁNGULO θ: ${this.angleDeg}°  [↑ / ↓]`);
    this.speedText.setText(`VELOCIDAD v₀: ${this.v0.toFixed(1)} u/s  [← / →]`);
    this.componentsText.setText(`Componentes: vₓ = ${vx} u/s  ·  vᵧ = ${vy} u/s  ·  g = 10 u/s²`);
  }

  private pushHud(force: boolean): void {
    if (!force && this.completed) return;
    const target = this.getTarget();
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'OLEADA_3_BALISTICA',
      chamberOrder: 3,
      title: 'Oleada 3 — Artillería Cartesiana y Ángulos Parabólicos',
      topic: 'Plano cartesiano (x, y), ángulo θ y trayectoria parabólica',
      objectiveHint:
        '↑/↓ ajusta ángulo θ (30°, 45°, 60°) · ←/→ ajusta velocidad v₀ · Espacio dispara mortero parabólico',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      fortressIntegrity: 100,
      elapsedSec: Math.round((Date.now() - this.waveStartMs) / 1000),
      readouts: [
        { label: 'Blanco', value: `(${target.targetX}, ${target.targetY})`, accent: 'emerald' },
        { label: 'Ángulo θ', value: `${this.angleDeg}°`, accent: 'amber' },
        { label: 'Velocidad', value: `${this.v0.toFixed(1)} u/s`, accent: 'cyan' },
        { label: 'Últ. Impacto', value: this.lastImpactText, accent: 'slate' },
        { label: 'Generadores', value: `${this.targetIndex}/${BALLISTIC_TARGETS.length}`, accent: 'emerald' },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
