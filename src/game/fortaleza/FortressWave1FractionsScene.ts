import Phaser from 'phaser';
import type { FortalezaHudSnapshot } from '../../types/domain';
import type { FortalezaGameBridge } from './fortalezaBridge';
import {
  evaluateFractionShot,
  formatEighthsFraction,
  FRACTION_ENEMIES,
  type FractionEnemySpec,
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

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
}

export class FortressWave1FractionsScene extends Phaser.Scene {
  private bridge!: FortalezaGameBridge;

  private enemyIndex = 0;
  private enemyX = 1090;
  private loadedEighths = 0;
  private integrity = 100;

  private attempts = 0;
  private errorsCount = 0;
  private completed = false;
  private waveStartMs = 0;
  private lastHudPush = 0;

  private statusBanner =
    'Combina las válvulas (1/2, 1/4, 1/8) para cargar la fracción exacta del escudo enemigo y dispara [Espacio].';
  private statusTone: FortalezaHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private enemyLabel!: Phaser.GameObjects.Text;
  private tankReadoutText!: Phaser.GameObjects.Text;
  private waveProgressText!: Phaser.GameObjects.Text;

  private activeBeam: BeamFx | null = null;
  private particles: BurstParticle[] = [];

  constructor() {
    super('OLEADA_1_FRACCIONES');
  }

  public init(data: { bridge: FortalezaGameBridge }): void {
    this.bridge = data.bridge;
    this.enemyIndex = 0;
    this.enemyX = 1085;
    this.loadedEighths = 0;
    this.integrity = 100;
    this.attempts = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.waveStartMs = Date.now();
    this.lastHudPush = 0;
    this.activeBeam = null;
    this.particles = [];
    this.statusBanner = FRACTION_ENEMIES[0].hintNote;
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  public create(): void {
    drawFortressBackdrop(this, 'OLEADA 01 / 03', 'REACTORES DE FRACCIONES VISUALES · EQUIVALENCIAS Y SUMA');

    const bgPanel = this.add.graphics().setDepth(5);
    drawArcanePanel(bgPanel, 24, 422, 1152, 236, 0x7c3aed);

    this.dynamicGraphics = this.add.graphics().setDepth(20);

    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    this.waveProgressText = this.add
      .text(44, 62, 'GÓLEM 1 / 4  ·  INTEGRIDAD MURALLA: 100%', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#e9d5ff',
        backgroundColor: '#1e1b4bcc',
        padding: { x: 10, y: 5 },
      })
      .setDepth(30);

    this.enemyLabel = this.add
      .text(this.enemyX, 196, '', {
        ...mono,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#0f172ae6',
        padding: { x: 10, y: 4 },
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.add
      .text(46, 438, 'TANQUE DE ENERGÍA DEL REACTOR (DIVIDIDO EN OCTAVOS)', {
        ...mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#c4b5fd',
      })
      .setDepth(25);

    this.tankReadoutText = this.add
      .text(266, 616, 'CARGA ACTUAL: 0  (0/8)', {
        ...mono,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.add
      .text(534, 438, 'VÁLVULAS FRACCIONARIAS [TECLAS 1 · 2 · 3]', {
        ...mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#c4b5fd',
      })
      .setDepth(25);

    // Botones interactivos de válvulas
    this.makeBtn(594, 514, 126, 76, '+ 1/2\n(4/8) [1]', 0x0e7490, 0x38bdf8, '#e0f2fe', () => this.addFraction(4));
    this.makeBtn(736, 514, 126, 76, '+ 1/4\n(2/8) [2]', 0x6d28d9, 0xc084fc, '#f3e8ff', () => this.addFraction(2));
    this.makeBtn(878, 514, 126, 76, '+ 1/8\n(1/8) [3]', 0xbe185d, 0xf472b6, '#fce7f3', () => this.addFraction(1));

    this.makeBtn(736, 608, 224, 42, 'Vaciar Tanque [0]', 0x1e1b4b, 0x6366f1, '#cbd5e1', () => this.clearTank(), '13px');

    this.makeBtn(
      1064,
      542,
      196,
      132,
      '⚡ DISPARAR\nRAYO\n[Espacio]',
      0x10b981,
      0x6ee7b7,
      '#052e16',
      () => this.fireShot(),
      '17px'
    );

    // Teclado
    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE).on('down', () => this.addFraction(4));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO).on('down', () => this.addFraction(2));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE).on('down', () => this.addFraction(1));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ZERO).on('down', () => this.clearTank());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE).on('down', () => this.clearTank());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.fireShot());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', () => this.fireShot());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
    });

    this.bridge.emitTelemetry('OLEADA_1_FRACCIONES', 'SESSION_START', { waveOrder: 1 }, 0);
    this.pushHud(true);
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'OLEADA_1_FRACCIONES',
      'CHAMBER_RESET',
      { enemyIndex: this.enemyIndex },
      Date.now() - this.waveStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private getCurrentEnemy(): FractionEnemySpec {
    return FRACTION_ENEMIES[Math.min(this.enemyIndex, FRACTION_ENEMIES.length - 1)];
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
    fontSize = '15px'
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

  private addFraction(eighths: number): void {
    if (this.completed) return;
    const next = this.loadedEighths + eighths;
    if (next > 8) {
      // Sobrecarga física del tanque (> 1 entero)
      this.loadedEighths = 0;
      this.errorsCount += 1;
      fortalezaSound.playOverload();
      this.spawnBurst(266, 530, 0xf43f5e);
      this.statusBanner =
        '¡Sobrecarga del reactor (> 1 entero / 8/8)! El tanque se descargó por seguridad. Revisa cuánto espacio quedaba.';
      this.statusTone = 'warning';
      this.lastTelemetryLabel = 'Alerta: FRACCION_SOBRECARGA';
      this.bridge.emitTelemetry(
        'OLEADA_1_FRACCIONES',
        'CONCEPTUAL_ERROR',
        { errorCode: 'FRACCION_SOBRECARGA', attemptedEighths: next, target: this.getCurrentEnemy().displayFraction },
        Date.now() - this.waveStartMs
      );
      this.pushHud(true);
      return;
    }

    this.loadedEighths = next;
    fortalezaSound.playValveCharge(this.loadedEighths / 8);
    this.pushHud(true);
  }

  private clearTank(): void {
    if (this.completed) return;
    this.loadedEighths = 0;
    fortalezaSound.playValveCharge(0.05);
    this.pushHud(true);
  }

  private fireShot(): void {
    if (this.completed) return;
    if (this.loadedEighths === 0) {
      this.statusBanner = 'El tanque está vacío (0). Abre las válvulas de 1/2, 1/4 o 1/8 antes de disparar.';
      this.statusTone = 'warning';
      fortalezaSound.playOverload();
      this.pushHud(true);
      return;
    }

    const enemy = this.getCurrentEnemy();
    const res = evaluateFractionShot(enemy, this.loadedEighths);
    const durationMs = Date.now() - this.waveStartMs;
    this.attempts += 1;

    this.bridge.emitTelemetry(
      'OLEADA_1_FRACCIONES',
      'ATTEMPT',
      {
        enemyId: enemy.id,
        target: enemy.displayFraction,
        loadedEighths: this.loadedEighths,
        outcome: res.isExact ? 'EXACTO' : 'DESAJUSTE',
        deltaEighths: res.deltaEighths,
      },
      durationMs
    );

    if (res.isExact) {
      fortalezaSound.playBeamFire();
      fortalezaSound.playTargetHit();
      this.activeBeam = { toX: this.enemyX, toY: 282, color: 0x34d399, ttl: 0.32 };
      this.spawnBurst(this.enemyX, 282, enemy.colorHex);
      this.loadedEighths = 0;
      this.statusBanner = res.feedback;
      this.statusTone = 'success';
      this.lastTelemetryLabel = `Escudo ${enemy.displayFraction} neutralizado`;

      if (this.enemyIndex + 1 >= FRACTION_ENEMIES.length) {
        this.completeWave();
      } else {
        this.enemyIndex += 1;
        this.enemyX = 1090;
        this.statusBanner = `${res.feedback} Nuevo enemigo: ${this.getCurrentEnemy().name} (${this.getCurrentEnemy().displayFraction}).`;
      }
      this.pushHud(true);
      return;
    }

    // Disparo desviado por escudo enemigo
    this.errorsCount += 1;
    fortalezaSound.playOverload();
    this.activeBeam = { toX: this.enemyX - 36, toY: 282, color: 0xf43f5e, ttl: 0.25 };
    this.spawnBurst(this.enemyX - 34, 282, 0xf43f5e);
    this.statusBanner = res.feedback;
    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Alerta: ${res.errorCode}`;
    this.bridge.emitTelemetry(
      'OLEADA_1_FRACCIONES',
      'CONCEPTUAL_ERROR',
      {
        errorCode: res.errorCode || 'FRACCION_EQUIVALENCIA_ERRONEA',
        target: enemy.displayFraction,
        loadedEighths: this.loadedEighths,
      },
      durationMs
    );
    this.pushHud(true);
  }

  private completeWave(): void {
    this.completed = true;
    const durationMs = Date.now() - this.waveStartMs;
    this.bridge.markChamberCompleted('OLEADA_1_FRACCIONES');
    fortalezaSound.playWaveComplete();
    this.statusBanner = '¡Oleada 1 superada! Accediendo a Oleada 2: Mezclador Porcentual y Escudos Duales...';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Oleada 1 completada · Evidencia CNEB registrada';

    this.bridge.emitTelemetry(
      'OLEADA_1_FRACCIONES',
      'CHAMBER_COMPLETED',
      { attempts: this.attempts, errorsCount: this.errorsCount, integrityRemaining: this.integrity },
      durationMs
    );
    this.pushHud(true);

    this.time.delayedCall(1450, () => {
      this.scene.start('OLEADA_2_PORCENTAJES', { bridge: this.bridge });
    });
  }

  private spawnBurst(x: number, y: number, color: number): void {
    for (let i = 0; i < 18; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 150;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
        color,
      });
    }
  }

  public update(time: number, delta: number): void {
    const dtSec = Math.min(delta, 33) / 1000;
    const enemy = this.getCurrentEnemy();

    if (!this.completed) {
      this.enemyX -= enemy.speedPxPerSec * dtSec;
      if (this.enemyX <= 304) {
        // Impacto contra la muralla -> absorbe daño y empuja atrás (sin softlock)
        this.integrity = Math.max(0, this.integrity - 20);
        this.enemyX = 760;
        fortalezaSound.playOverload();
        this.spawnBurst(272, 282, 0xf59e0b);
        if (this.integrity <= 0) {
          this.integrity = 100;
          this.statusBanner = 'La muralla se recargó de emergencia. Ajusta la fracción del escudo antes de que se acerque.';
        } else {
          this.statusBanner = `¡${enemy.name} golpeó la muralla! Integridad al ${this.integrity}%. Iguala ${enemy.displayFraction} para destruirlo.`;
        }
        this.statusTone = 'warning';
        this.pushHud(true);
      }
    }

    if (this.activeBeam) {
      this.activeBeam.ttl -= dtSec;
      if (this.activeBeam.ttl <= 0) this.activeBeam = null;
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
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
      drawProportionalEnemy(g, this.enemyX, 282, enemy.colorHex, enemy.targetEighths / 8, enemy.denominator);
      this.enemyLabel.setVisible(true);
      this.enemyLabel.setPosition(this.enemyX, 194);
      this.enemyLabel.setText(`${enemy.name}\nESCUDO: ${enemy.displayFraction}`);
    } else {
      this.enemyLabel.setVisible(false);
    }

    // Rayo disparado
    if (this.activeBeam) {
      g.lineStyle(12, this.activeBeam.color, 0.28);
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

    // Tanque visual fraccionario (x: 46..486, y: 472..582, dividido en 8 octavos claros!)
    const tx = 48;
    const ty = 476;
    const tw = 436;
    const th = 104;
    g.fillStyle(0x020617, 0.95);
    g.fillRoundedRect(tx, ty, tw, th, 10);

    const fillW = (tw * this.loadedEighths) / 8;
    if (fillW > 0) {
      const match = !this.completed && this.loadedEighths === enemy.targetEighths;
      g.fillStyle(match ? 0x10b981 : 0x8b5cf6, 0.85);
      g.fillRoundedRect(tx + 2, ty + 2, Math.max(4, fillW - 4), th - 4, 8);
    }

    // Marcas de octavos y cuartos en el tanque
    for (let i = 1; i < 8; i += 1) {
      const mx = tx + (tw * i) / 8;
      const isQuarter = i % 2 === 0;
      g.lineStyle(isQuarter ? 2.2 : 1.2, isQuarter ? 0xe2e8f0 : 0x64748b, isQuarter ? 0.8 : 0.55);
      g.beginPath();
      g.moveTo(mx, ty);
      g.lineTo(mx, ty + th);
      g.strokePath();
    }

    g.lineStyle(2.5, 0xa78bfa, 0.95);
    g.strokeRoundedRect(tx, ty, tw, th, 10);

    // Partículas
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      g.fillStyle(p.color, a);
      g.fillCircle(p.x, p.y, 4);
    }

    this.tankReadoutText.setText(
      `CARGA ACTUAL: ${formatEighthsFraction(this.loadedEighths)}  (${this.loadedEighths}/8)`
    );
    this.waveProgressText.setText(
      `GÓLEM ${Math.min(this.enemyIndex + 1, FRACTION_ENEMIES.length)} / ${FRACTION_ENEMIES.length}  ·  INTEGRIDAD MURALLA: ${this.integrity}%`
    );
  }

  private pushHud(force: boolean): void {
    if (!force && this.completed) return;
    const enemy = this.getCurrentEnemy();
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'OLEADA_1_FRACCIONES',
      chamberOrder: 1,
      title: 'Oleada 1 — Reactores de Fracciones Visuales',
      topic: 'Equivalencias y suma heterogénea (1/2, 1/4, 1/8)',
      objectiveHint:
        'Teclas 1 (+1/2), 2 (+1/4), 3 (+1/8), 0 (vaciar) y Espacio para disparar cuando la carga iguale el escudo',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      fortressIntegrity: this.integrity,
      elapsedSec: Math.round((Date.now() - this.waveStartMs) / 1000),
      readouts: [
        { label: 'Objetivo', value: enemy.displayFraction, accent: 'amber' },
        { label: 'Tanque', value: `${formatEighthsFraction(this.loadedEighths)} (${this.loadedEighths}/8)`, accent: 'cyan' },
        { label: 'Gólems', value: `${this.enemyIndex}/${FRACTION_ENEMIES.length}`, accent: 'emerald' },
        { label: 'Muralla', value: `${this.integrity}%`, accent: this.integrity > 50 ? 'emerald' : 'rose' },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
