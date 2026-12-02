import Phaser from 'phaser';
import type { FortalezaHudSnapshot } from '../../types/domain';
import type { FortalezaGameBridge } from './fortalezaBridge';
import {
  evaluatePercentageShot,
  PERCENTAGE_ENEMIES,
  type PercentageEnemySpec,
} from './fortalezaData';
import { fortalezaSound } from './fortalezaSound';
import {
  drawArcanePanel,
  drawCitadelWallAndPath,
  drawFortressBackdrop,
  drawProportionalEnemy,
} from './fortalezaVisuals';

interface BeamFx {
  toX: number;
  toY: number;
  color: number;
  ttl: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
}

export class FortressWave2PercentagesScene extends Phaser.Scene {
  private bridge!: FortalezaGameBridge;

  private enemyIndex = 0;
  private enemyX = 1090;
  private cyanPct = 0;
  private magentaPct = 0;
  private integrity = 100;

  private attempts = 0;
  private errorsCount = 0;
  private completed = false;
  private waveStartMs = 0;
  private lastHudPush = 0;

  private statusBanner = PERCENTAGE_ENEMIES[0].hintNote;
  private statusTone: FortalezaHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private enemyLabel!: Phaser.GameObjects.Text;
  private mixHeaderText!: Phaser.GameObjects.Text;
  private cyanValueText!: Phaser.GameObjects.Text;
  private magentaValueText!: Phaser.GameObjects.Text;
  private waveProgressText!: Phaser.GameObjects.Text;

  private activeBeam: BeamFx | null = null;
  private sparks: Spark[] = [];

  constructor() {
    super('OLEADA_2_PORCENTAJES');
  }

  public init(data: { bridge: FortalezaGameBridge }): void {
    this.bridge = data.bridge;
    this.enemyIndex = 0;
    this.enemyX = 1090;
    this.cyanPct = 0;
    this.magentaPct = 0;
    this.integrity = 100;
    this.attempts = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.waveStartMs = Date.now();
    this.lastHudPush = 0;
    this.activeBeam = null;
    this.sparks = [];
    this.statusBanner = PERCENTAGE_ENEMIES[0].hintNote;
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  public create(): void {
    drawFortressBackdrop(this, 'OLEADA 02 / 03', 'MEZCLADOR PORCENTUAL DUAL · COMPLEMENTO AL 100 % Y CONVERSIÓN');

    const bgPanel = this.add.graphics().setDepth(5);
    drawArcanePanel(bgPanel, 24, 412, 1152, 246, 0x06b6d4);

    this.dynamicGraphics = this.add.graphics().setDepth(20);
    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    this.waveProgressText = this.add
      .text(44, 62, 'AUTÓMATA 1 / 4  ·  INTEGRIDAD MURALLA: 100%', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#bae6fd',
        backgroundColor: '#1e1b4bcc',
        padding: { x: 10, y: 5 },
      })
      .setDepth(30);

    this.enemyLabel = this.add
      .text(this.enemyX, 194, '', {
        ...mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#0f172ae6',
        padding: { x: 10, y: 4 },
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.mixHeaderText = this.add
      .text(600, 434, 'MEZCLA TOTAL: 0% CIAN + 0% MAGENTA = 0% (DEBE SUMAR 100%)', {
        ...mono,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(26);

    // Etiquetas de los dos cristales
    this.cyanValueText = this.add
      .text(240, 522, 'CRISTAL CIAN: 0%', {
        ...mono,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.magentaValueText = this.add
      .text(650, 522, 'PLASMA MAGENTA: 0%', {
        ...mono,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f472b6',
      })
      .setOrigin(0.5)
      .setDepth(26);

    // Controles Cian
    this.makeBtn(105, 578, 76, 48, '+25%', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.adjust('CYAN', 25));
    this.makeBtn(193, 578, 76, 48, '+10%', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.adjust('CYAN', 10));
    this.makeBtn(281, 578, 76, 48, '+5%', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.adjust('CYAN', 5));
    this.makeBtn(369, 578, 76, 48, '−5%', 0x1e293b, 0x64748b, '#cbd5e1', () => this.adjust('CYAN', -5));

    // Controles Magenta
    this.makeBtn(515, 578, 76, 48, '+25%', 0x9d174d, 0xf472b6, '#fce7f3', () => this.adjust('MAGENTA', 25));
    this.makeBtn(603, 578, 76, 48, '+10%', 0x9d174d, 0xf472b6, '#fce7f3', () => this.adjust('MAGENTA', 10));
    this.makeBtn(691, 578, 76, 48, '+5%', 0x9d174d, 0xf472b6, '#fce7f3', () => this.adjust('MAGENTA', 5));
    this.makeBtn(779, 578, 76, 48, '−5%', 0x1e293b, 0x64748b, '#cbd5e1', () => this.adjust('MAGENTA', -5));

    // Botones Vaciar y Disparar
    this.makeBtn(896, 578, 108, 48, 'Vaciar', 0x1e1b4b, 0x6366f1, '#cbd5e1', () => this.clearMix(), '13px');
    this.makeBtn(
      1064,
      572,
      192,
      96,
      '⚡ DISPARAR\nMEZCLA\n[Espacio]',
      0x10b981,
      0x6ee7b7,
      '#052e16',
      () => this.fireShot(),
      '15px'
    );

    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.fireShot());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', () => this.fireShot());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE).on('down', () => this.clearMix());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
    });

    this.bridge.emitTelemetry('OLEADA_2_PORCENTAJES', 'SESSION_START', { waveOrder: 2 }, 0);
    this.pushHud(true);
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'OLEADA_2_PORCENTAJES',
      'CHAMBER_RESET',
      { enemyIndex: this.enemyIndex },
      Date.now() - this.waveStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private getCurrentEnemy(): PercentageEnemySpec {
    return PERCENTAGE_ENEMIES[Math.min(this.enemyIndex, PERCENTAGE_ENEMIES.length - 1)];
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
    fontSize = '14px'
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

  private adjust(kind: 'CYAN' | 'MAGENTA', delta: number): void {
    if (this.completed) return;
    if (kind === 'CYAN') {
      this.cyanPct = Phaser.Math.Clamp(this.cyanPct + delta, 0, 100);
    } else {
      this.magentaPct = Phaser.Math.Clamp(this.magentaPct + delta, 0, 100);
    }
    fortalezaSound.playValveCharge((this.cyanPct + this.magentaPct) / 100);
    this.pushHud(true);
  }

  private clearMix(): void {
    if (this.completed) return;
    this.cyanPct = 0;
    this.magentaPct = 0;
    fortalezaSound.playValveCharge(0.05);
    this.pushHud(true);
  }

  private fireShot(): void {
    if (this.completed) return;
    const enemy = this.getCurrentEnemy();
    const res = evaluatePercentageShot(enemy, this.cyanPct, this.magentaPct);
    const durationMs = Date.now() - this.waveStartMs;
    this.attempts += 1;

    this.bridge.emitTelemetry(
      'OLEADA_2_PORCENTAJES',
      'ATTEMPT',
      {
        enemyId: enemy.id,
        cyanPct: this.cyanPct,
        magentaPct: this.magentaPct,
        totalPct: this.cyanPct + this.magentaPct,
        outcome: res.isExact ? 'EXACTO' : 'DESAJUSTE',
      },
      durationMs
    );

    if (res.isExact) {
      fortalezaSound.playBeamFire();
      fortalezaSound.playTargetHit();
      this.activeBeam = { toX: this.enemyX, toY: 282, color: 0x34d399, ttl: 0.34 };
      this.spawnSparks(this.enemyX, 282, 0x22d3ee);
      this.cyanPct = 0;
      this.magentaPct = 0;
      this.statusBanner = res.feedback;
      this.statusTone = 'success';
      this.lastTelemetryLabel = `Escudo ${enemy.targetCyanPct}%/${enemy.targetMagentaPct}% destruido`;

      if (this.enemyIndex + 1 >= PERCENTAGE_ENEMIES.length) {
        this.completeWave();
      } else {
        this.enemyIndex += 1;
        this.enemyX = 1090;
        this.statusBanner = `${res.feedback} Nuevo blanco: ${this.getCurrentEnemy().name} (${this.getCurrentEnemy().shieldLabel}).`;
      }
      this.pushHud(true);
      return;
    }

    this.errorsCount += 1;
    fortalezaSound.playOverload();
    this.activeBeam = { toX: this.enemyX - 36, toY: 282, color: 0xf43f5e, ttl: 0.25 };
    this.spawnSparks(this.enemyX - 34, 282, 0xf43f5e);
    this.statusBanner = res.feedback;
    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Alerta: ${res.errorCode}`;
    this.bridge.emitTelemetry(
      'OLEADA_2_PORCENTAJES',
      'CONCEPTUAL_ERROR',
      {
        errorCode: res.errorCode || 'PORCENTAJE_COMPLEMENTO_100',
        cyanPct: this.cyanPct,
        magentaPct: this.magentaPct,
        targetCyanPct: enemy.targetCyanPct,
      },
      durationMs
    );
    this.pushHud(true);
  }

  private completeWave(): void {
    this.completed = true;
    const durationMs = Date.now() - this.waveStartMs;
    this.bridge.markChamberCompleted('OLEADA_2_PORCENTAJES');
    fortalezaSound.playWaveComplete();
    this.statusBanner = '¡Oleada 2 superada! Preparando Oleada 3: Artillería Cartesiana (x, y)...';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Oleada 2 completada · Evidencia CNEB registrada';

    this.bridge.emitTelemetry(
      'OLEADA_2_PORCENTAJES',
      'CHAMBER_COMPLETED',
      { attempts: this.attempts, errorsCount: this.errorsCount, integrityRemaining: this.integrity },
      durationMs
    );
    this.pushHud(true);

    this.time.delayedCall(1500, () => {
      this.scene.start('OLEADA_3_BALISTICA', { bridge: this.bridge });
    });
  }

  private spawnSparks(x: number, y: number, color: number): void {
    for (let i = 0; i < 18; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 145;
      this.sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0, maxLife: 0.45, color });
    }
  }

  public update(time: number, delta: number): void {
    const dtSec = Math.min(delta, 33) / 1000;
    const enemy = this.getCurrentEnemy();

    if (!this.completed) {
      this.enemyX -= enemy.speedPxPerSec * dtSec;
      if (this.enemyX <= 304) {
        this.integrity = Math.max(0, this.integrity - 20);
        this.enemyX = 760;
        fortalezaSound.playOverload();
        this.spawnSparks(272, 282, 0xf59e0b);
        if (this.integrity <= 0) this.integrity = 100;
        this.statusBanner = `¡${enemy.name} impactó la muralla! Completa exactamente el 100% de ${enemy.shieldLabel}.`;
        this.statusTone = 'warning';
        this.pushHud(true);
      }
    }

    if (this.activeBeam) {
      this.activeBeam.ttl -= dtSec;
      if (this.activeBeam.ttl <= 0) this.activeBeam = null;
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.life += dtSec;
      if (s.life >= s.maxLife) this.sparks.splice(i, 1);
      else {
        s.x += s.vx * dtSec;
        s.y += s.vy * dtSec;
      }
    }

    this.renderDynamic();

    if (time - this.lastHudPush > 240) {
      this.pushHud(false);
      this.lastHudPush = time;
    }
  }

  private renderDynamic(): void {
    const g = this.dynamicGraphics;
    g.clear();
    drawCitadelWallAndPath(g, this.integrity);

    const enemy = this.getCurrentEnemy();
    if (!this.completed) {
      drawProportionalEnemy(g, this.enemyX, 282, 0x06b6d4, enemy.targetCyanPct / 100, 4, 0xec4899);
      this.enemyLabel.setVisible(true);
      this.enemyLabel.setPosition(this.enemyX, 192);
      this.enemyLabel.setText(`${enemy.name}\n${enemy.shieldLabel}`);
    } else {
      this.enemyLabel.setVisible(false);
    }

    if (this.activeBeam) {
      g.lineStyle(12, this.activeBeam.color, 0.25);
      g.beginPath();
      g.moveTo(204, 280);
      g.lineTo(this.activeBeam.toX, this.activeBeam.toY);
      g.strokePath();
      g.lineStyle(4, this.activeBeam.color, 0.98);
      g.beginPath();
      g.moveTo(204, 280);
      g.lineTo(this.activeBeam.toX, this.activeBeam.toY);
      g.strokePath();
    }

    // Barra combinada de mezcla 0..100% (x: 68..1132, y: 454..492)
    const bx = 68;
    const by = 456;
    const bw = 1064;
    const bh = 34;
    const total = this.cyanPct + this.magentaPct;

    g.fillStyle(0x020617, 0.95);
    g.fillRoundedRect(bx, by, bw, bh, 8);

    const cyanW = Math.min(bw, (bw * this.cyanPct) / 100);
    if (cyanW > 0) {
      g.fillStyle(0x06b6d4, 0.9);
      g.fillRoundedRect(bx + 2, by + 2, Math.max(4, cyanW - 2), bh - 4, 6);
    }

    const magStart = bx + cyanW;
    const magW = Math.min(bw - cyanW, (bw * this.magentaPct) / 100);
    if (magW > 0) {
      g.fillStyle(0xec4899, 0.9);
      g.fillRoundedRect(magStart, by + 2, Math.max(4, magW - 2), bh - 4, 6);
    }

    // Divisiones cada 25%
    g.lineStyle(1.5, 0xe2e8f0, 0.45);
    for (const mark of [0.25, 0.5, 0.75]) {
      const mx = bx + bw * mark;
      g.beginPath();
      g.moveTo(mx, by);
      g.lineTo(mx, by + bh);
      g.strokePath();
    }

    const borderCol = total === 100 ? 0x10b981 : total > 100 ? 0xf43f5e : 0x38bdf8;
    g.lineStyle(2.5, borderCol, 1);
    g.strokeRoundedRect(bx, by, bw, bh, 8);

    for (const s of this.sparks) {
      const a = Math.max(0, 1 - s.life / s.maxLife);
      g.fillStyle(s.color, a);
      g.fillCircle(s.x, s.y, 4);
    }

    this.mixHeaderText.setText(
      `MEZCLA TOTAL: ${this.cyanPct}% CIAN + ${this.magentaPct}% MAGENTA = ${total}%  ${
        total === 100 ? '✓ EQUILIBRADA (100%)' : total > 100 ? '✕ EXCEDE 100%' : '(FALTA COMPLETAR 100%)'
      }`
    );
    this.mixHeaderText.setColor(total === 100 ? '#6ee7b7' : total > 100 ? '#fda4af' : '#e2e8f0');
    this.cyanValueText.setText(`CRISTAL CIAN: ${this.cyanPct}%`);
    this.magentaValueText.setText(`PLASMA MAGENTA: ${this.magentaPct}%`);
    this.waveProgressText.setText(
      `AUTÓMATA ${Math.min(this.enemyIndex + 1, PERCENTAGE_ENEMIES.length)} / ${PERCENTAGE_ENEMIES.length}  ·  INTEGRIDAD MURALLA: ${this.integrity}%`
    );
  }

  private pushHud(force: boolean): void {
    if (!force && this.completed) return;
    const enemy = this.getCurrentEnemy();
    const total = this.cyanPct + this.magentaPct;
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'OLEADA_2_PORCENTAJES',
      chamberOrder: 2,
      title: 'Oleada 2 — Mezclador Porcentual y Escudos Duales',
      topic: 'Complemento al 100 % y equivalencia fracción ↔ porcentaje',
      objectiveHint:
        'Ajusta Cian y Magenta hasta sumar exactamente 100 % en la proporción del escudo y pulsa [Espacio] para disparar',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      fortressIntegrity: this.integrity,
      elapsedSec: Math.round((Date.now() - this.waveStartMs) / 1000),
      readouts: [
        { label: 'Escudo', value: enemy.shieldLabel, accent: 'amber' },
        { label: 'Mezcla', value: `${this.cyanPct}% / ${this.magentaPct}%`, accent: total === 100 ? 'emerald' : 'cyan' },
        { label: 'Total', value: `${total}%`, accent: total === 100 ? 'emerald' : total > 100 ? 'rose' : 'slate' },
        { label: 'Autómatas', value: `${this.enemyIndex}/${PERCENTAGE_ENEMIES.length}`, accent: 'emerald' },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
