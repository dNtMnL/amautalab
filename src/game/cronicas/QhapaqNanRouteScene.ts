import Phaser from 'phaser';
import type { CronicasHudSnapshot, HistoriaChamberId } from '../../types/domain';
import { drawAndeanBackdrop } from './andeanVisuals';
import type { CronicasGameBridge } from './cronicasBridge';
import {
  CRONICAS_HEIGHT,
  CRONICAS_WIDTH,
  ROUTE_SEGMENTS,
  type RouteSegmentSpec,
} from './cronicasData';
import { andeanSound } from './cronicasSound';

interface SnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export class QhapaqNanRouteScene extends Phaser.Scene {
  private bridge!: CronicasGameBridge;
  private segment!: RouteSegmentSpec;

  private chasquiX = 88;
  private chasquiY = 516;
  private chasquiVy = 0;
  private isGrounded = true;
  private facing = 1;
  private runPhase = 0;

  private stamina = 100;
  private cocaBoostTimer = 0;
  private frostTimer = 0;
  private frostActive = false;
  private hitCooldown = 0;
  private lastErrorAt = 0;
  private lastHudPush = 0;
  private routeStartMs = 0;
  private arrived = false;
  private lastShelterX = 88;

  private statusBanner = '';
  private statusTone: CronicasHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private roadGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private weatherText!: Phaser.GameObjects.Text;
  private distanceText!: Phaser.GameObjects.Text;

  private snowParticles: SnowParticle[] = [];

  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    c: Phaser.Input.Keyboard.Key;
    f: Phaser.Input.Keyboard.Key;
    r: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super('QHAPAQ_NAN_ROUTE');
  }

  public init(data: { bridge: CronicasGameBridge; targetChamberId?: HistoriaChamberId }): void {
    this.bridge = data.bridge;
    const target: HistoriaChamberId = data.targetChamberId ?? 'TAMBO_1_QUIPU';
    this.segment = ROUTE_SEGMENTS[target];
    this.chasquiX = 88;
    this.chasquiY = 516;
    this.chasquiVy = 0;
    this.isGrounded = true;
    this.facing = 1;
    this.runPhase = 0;
    this.stamina = 100;
    this.cocaBoostTimer = 0;
    this.frostTimer = 2.6;
    this.frostActive = false;
    this.hitCooldown = 0;
    this.lastErrorAt = 0;
    this.lastHudPush = 0;
    this.routeStartMs = Date.now();
    this.arrived = false;
    this.lastShelterX = 88;
    this.statusBanner = this.segment.briefing;
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
    this.snowParticles = [];
  }

  public create(): void {
    drawAndeanBackdrop(this, {
      skyTop: this.segment.skyTop,
      skyBottom: this.segment.skyBottom,
      mountainFar: this.segment.mountainFar,
      mountainNear: this.segment.mountainNear,
      headerCode: `QHAPAQ ÑAN · ${this.segment.id}`,
      headerTitle: `${this.segment.originName.toUpperCase()}  →  ${this.segment.destinationName.toUpperCase()}  (${this.segment.altitudeLabel})`,
    });

    this.roadGraphics = this.add.graphics().setDepth(10);
    this.dynamicGraphics = this.add.graphics().setDepth(25);
    this.fxGraphics = this.add.graphics().setDepth(40);

    this.drawStaticRoadAndLandmarks();

    this.weatherText = this.add
      .text(CRONICAS_WIDTH / 2, 66, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#bae6fd',
        backgroundColor: '#0c0a09cc',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(35);

    this.distanceText = this.add
      .text(1110, 422, `${this.segment.destinationName.toUpperCase()}\n▼ LLEGADA`, {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fcd34d',
        align: 'center',
        backgroundColor: '#1c1917d9',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(30);

    for (const sh of this.segment.shelters) {
      this.add
        .text(sh.x, 426, `${sh.label}\n(Descanso +Aliento)`, {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fde68a',
          align: 'center',
        })
        .setOrigin(0.5)
        .setDepth(20);
    }

    // Teclado
    const kb = this.input.keyboard!;
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      c: kb.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      f: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      r: kb.addKey(Phaser.Input.Keyboard.KeyCodes.R),
    };

    const tryJump = () => {
      if (this.arrived || !this.isGrounded) return;
      this.chasquiVy = -520;
      this.isGrounded = false;
      this.stamina = Math.max(0, this.stamina - 3.5);
      andeanSound.playJump();
    };
    this.keys.up.on('down', tryJump);
    this.keys.w.on('down', tryJump);
    this.keys.space.on('down', tryJump);
    this.keys.c.on('down', () => this.consumeProvision('COCA'));
    this.keys.f.on('down', () => this.consumeProvision('CHARQUI'));
    this.keys.r.on('down', () =>
      this.scene.restart({ bridge: this.bridge, targetChamberId: this.segment.nextChamberId })
    );

    if (this.segment.hasFrostGusts) {
      for (let i = 0; i < 65; i += 1) {
        this.snowParticles.push({
          x: Math.random() * CRONICAS_WIDTH,
          y: 44 + Math.random() * (CRONICAS_HEIGHT - 80),
          vx: -240 - Math.random() * 140,
          vy: 140 + Math.random() * 110,
          r: 1.5 + Math.random() * 2.5,
        });
      }
    }

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.scene.restart({ bridge: this.bridge, targetChamberId: this.segment.nextChamberId }),
      goToChamber: (chamberId, skipRoute) => {
        if (skipRoute) {
          this.scene.start(chamberId, { bridge: this.bridge });
        } else {
          this.scene.start('QHAPAQ_NAN_ROUTE', { bridge: this.bridge, targetChamberId: chamberId });
        }
      },
      consumeProvision: (good) => this.consumeProvision(good),
    });

    this.bridge.emitTelemetry(
      this.segment.nextChamberId,
      'SESSION_START',
      { stage: 'RUTA', segment: this.segment.id, altitude: this.segment.altitudeLabel },
      0
    );
    this.pushHud(true);
  }

  private consumeProvision(good: 'COCA' | 'CHARQUI'): void {
    if (this.arrived) return;
    if (this.bridge.inventory[good] <= 0) {
      this.statusBanner = `No te queda ${good === 'COCA' ? 'hoja de coca' : 'charqui'} en la alforja. Descansa en un Chasquiwasi.`;
      this.statusTone = 'warning';
      this.pushHud(true);
      return;
    }

    this.bridge.inventory[good] -= 1;
    if (good === 'COCA') {
      this.stamina = Math.min(100, this.stamina + 42);
      this.cocaBoostTimer = 6;
      this.statusBanner = 'Chacchaste hoja de coca: +42 aliento y alivio contra la fatiga de altura.';
    } else {
      this.stamina = Math.min(100, this.stamina + 55);
      this.statusBanner = 'Comiste charqui de llama: +55 aliento recuperado para continuar el camino.';
    }
    this.statusTone = 'success';
    this.lastTelemetryLabel = `Provisión usada: ${good}`;
    andeanSound.playBarterAccept();
    this.bridge.emitTelemetry(
      this.segment.nextChamberId,
      'PARAMETER_CHANGE',
      { action: 'CONSUMIR_PROVISION', good, staminaAfter: Math.round(this.stamina) },
      Date.now() - this.routeStartMs
    );
    this.pushHud(true);
  }

  private drawStaticRoadAndLandmarks(): void {
    const g = this.roadGraphics;
    g.clear();

    // Andenes de cultivo en ladera de fondo
    g.fillStyle(0x292524, 0.55);
    g.fillRect(0, 468, CRONICAS_WIDTH, 74);
    g.lineStyle(2, 0x57534e, 0.7);
    for (let ay = 480; ay <= 520; ay += 18) {
      g.beginPath();
      g.moveTo(0, ay);
      g.lineTo(CRONICAS_WIDTH, ay);
      g.strokePath();
    }

    // Calzada empedrada del Qhapaq Ñan
    g.fillStyle(0x1c1917, 1);
    g.fillRect(0, 540, CRONICAS_WIDTH, 140);
    g.fillStyle(this.segment.roadColor, 0.95);
    g.fillRect(0, 540, CRONICAS_WIDTH, 34);

    // Losas de piedra del camino inca
    g.lineStyle(2, 0x292524, 0.85);
    for (let sx = 0; sx < CRONICAS_WIDTH; sx += 46) {
      g.strokeRect(sx, 540, 44, 17);
      g.strokeRect(sx + 20, 557, 44, 17);
    }

    // Muro bajo lateral del Qhapaq Ñan
    g.fillStyle(0x44403c, 1);
    g.fillRect(0, 532, CRONICAS_WIDTH, 9);

    // Refugios Chasquiwasi
    for (const sh of this.segment.shelters) {
      g.fillStyle(0x44403c, 1);
      g.fillRoundedRect(sh.x - 34, 468, 68, 64, 4);
      g.lineStyle(2, 0x78716c, 1);
      g.strokeRoundedRect(sh.x - 34, 468, 68, 64, 4);
      // Techo de ichu dorado
      g.fillStyle(0xca8a04, 1);
      g.fillTriangle(sh.x - 42, 472, sh.x, 444, sh.x + 42, 472);
      // Puerta trapezoidal inca iluminada
      g.fillStyle(0xf59e0b, 0.35);
      g.beginPath();
      g.moveTo(sh.x - 13, 532);
      g.lineTo(sh.x - 9, 492);
      g.lineTo(sh.x + 9, 492);
      g.lineTo(sh.x + 13, 532);
      g.closePath();
      g.fillPath();
    }

    // Obstáculos físicos del terreno
    for (const ob of this.segment.obstacles) {
      if (ob.kind === 'ROCK') {
        g.fillStyle(0x57534e, 1);
        g.fillTriangle(ob.x - 24, 540, ob.x - 4, 502, ob.x + 22, 540);
        g.fillStyle(0x78716c, 0.9);
        g.fillTriangle(ob.x - 14, 540, ob.x - 2, 508, ob.x + 8, 540);
      } else if (ob.kind === 'STREAM') {
        g.fillStyle(0x0284c7, 0.9);
        g.fillRect(ob.x - 28, 538, 56, 20);
        g.lineStyle(2, 0x7dd3fc, 0.9);
        g.beginPath();
        g.moveTo(ob.x - 24, 544);
        g.lineTo(ob.x + 24, 544);
        g.strokePath();
      } else {
        // Escalinata inca de piedra alta
        g.fillStyle(0x78716c, 1);
        g.fillRect(ob.x - 26, 524, 52, 16);
        g.fillRect(ob.x - 16, 510, 32, 14);
        g.lineStyle(1.5, 0xa8a29e, 0.8);
        g.strokeRect(ob.x - 16, 510, 32, 14);
      }
    }

    // Portada trapezoidal del Tambo destino a la derecha (x=1115)
    g.fillStyle(0x44403c, 1);
    g.fillRect(1078, 448, 86, 92);
    g.fillStyle(0x292524, 1);
    g.fillRect(1070, 440, 102, 14);
    g.lineStyle(2.5, 0xf59e0b, 0.9);
    g.strokeRect(1078, 448, 86, 92);
    // Vano trapezoidal cálido
    g.fillStyle(0xfbbf24, 0.3);
    g.beginPath();
    g.moveTo(1100, 540);
    g.lineTo(1107, 470);
    g.lineTo(1135, 470);
    g.lineTo(1142, 540);
    g.closePath();
    g.fillPath();
  }

  public update(time: number, delta: number): void {
    const dtSec = Math.min(delta, 33) / 1000;
    const hasWarmCloak = this.bridge.inventory.LANA >= 2;

    if (this.cocaBoostTimer > 0) this.cocaBoostTimer = Math.max(0, this.cocaBoostTimer - dtSec);
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dtSec);

    // Ciclo de heladas en el Tramo 3 (Puna)
    if (this.segment.hasFrostGusts && !this.arrived) {
      this.frostTimer -= dtSec;
      if (this.frostTimer <= 0) {
        this.frostActive = !this.frostActive;
        this.frostTimer = this.frostActive ? 3.4 : 4.2;
      }
    }

    const insideShelter = this.segment.shelters.some((sh) => Math.abs(this.chasquiX - sh.x) < 42);
    if (insideShelter) {
      this.lastShelterX = this.segment.shelters.find((sh) => Math.abs(this.chasquiX - sh.x) < 42)!.x;
    }

    if (!this.arrived) {
      const moveLeft = this.keys.left.isDown || this.keys.a.isDown;
      const moveRight = this.keys.right.isDown || this.keys.d.isDown;
      const sprinting = this.keys.shift.isDown && this.stamina > 12;

      let speed = sprinting ? 305 : 215;
      if (this.cocaBoostTimer > 0) speed *= 1.15;
      if (this.frostActive && !insideShelter && !hasWarmCloak) speed *= 0.56;

      let vx = 0;
      if (moveRight && !moveLeft) {
        vx = speed - (insideShelter ? 0 : this.segment.windStrength);
        this.facing = 1;
      } else if (moveLeft && !moveRight) {
        vx = -speed;
        this.facing = -1;
      }

      this.chasquiX = Phaser.Math.Clamp(this.chasquiX + vx * dtSec, 44, 1122);

      // Física vertical de salto (gravedad)
      if (!this.isGrounded) {
        this.chasquiVy += 1320 * dtSec;
        this.chasquiY += this.chasquiVy * dtSec;
        if (this.chasquiY >= 516) {
          this.chasquiY = 516;
          this.chasquiVy = 0;
          this.isGrounded = true;
        }
      }

      // Animación de carrera
      if (Math.abs(vx) > 20 && this.isGrounded) {
        this.runPhase += dtSec * (sprinting ? 15 : 10);
      } else {
        this.runPhase = 0;
      }

      // Gestión de aliento / resistencia
      if (insideShelter) {
        this.stamina = Math.min(100, this.stamina + 38 * dtSec);
      } else if (Math.abs(vx) > 20) {
        const drainMult = (sprinting ? 1.75 : 1.0) * (this.cocaBoostTimer > 0 ? 0.5 : 1.0);
        this.stamina = Math.max(0, this.stamina - this.segment.staminaDrainPerSec * drainMult * dtSec);
      } else {
        this.stamina = Math.min(100, this.stamina + 9 * dtSec);
      }

      // Efecto de helada en puna sin abrigo de lana
      if (this.frostActive && !insideShelter) {
        if (hasWarmCloak) {
          this.stamina = Math.max(0, this.stamina - 2.5 * dtSec);
        } else {
          this.stamina = Math.max(0, this.stamina - 19 * dtSec);
          if (time - this.lastErrorAt > 4200) {
            this.lastErrorAt = time;
            this.statusBanner =
              '¡Helada en la puna (-8 °C) sin abrigo de lana! Guarece en un refugio o trueca Lana de Alpaca en Vilcashuamán.';
            this.statusTone = 'warning';
            this.lastTelemetryLabel = 'Alerta: HELADA_SIN_ABRIGO';
            andeanSound.playWarning();
            this.bridge.emitTelemetry(
              this.segment.nextChamberId,
              'CONCEPTUAL_ERROR',
              { errorCode: 'HELADA_SIN_ABRIGO', lanaInInventory: this.bridge.inventory.LANA },
              Date.now() - this.routeStartMs
            );
            this.pushHud(true);
          }
        }
      }

      // Colisiones con obstáculos del camino
      if (this.hitCooldown <= 0) {
        for (const ob of this.segment.obstacles) {
          const hitX = Math.abs(this.chasquiX - ob.x) < 22;
          const hitY = this.chasquiY > 498;
          if (hitX && hitY) {
            this.hitCooldown = 0.85;
            this.chasquiX = Math.max(44, this.chasquiX - 38);
            this.stamina = Math.max(0, this.stamina - 10);
            this.statusBanner =
              ob.kind === 'STREAM'
                ? '¡Tropezaste en el arroyo! Salta con [Espacio] o [W/↑] para mantener tu ritmo.'
                : '¡Obstáculo en el Qhapaq Ñan! Salta con [Espacio] o [W/↑] para superarlo.';
            this.statusTone = 'warning';
            andeanSound.playWarning();
            this.pushHud(true);
          }
        }
      }

      // Agotamiento total -> descanso forzado en último Chasquiwasi (sin softlock)
      if (this.stamina <= 0.5) {
        this.chasquiX = this.lastShelterX;
        this.chasquiY = 516;
        this.stamina = 65;
        this.statusBanner =
          'Te agotaste en la ruta y descansaste en el Chasquiwasi anterior. Gestiona tu trote y provisiones.';
        this.statusTone = 'warning';
        this.lastTelemetryLabel = 'Alerta: AGOTAMIENTO_RUTA';
        andeanSound.playWarning();
        this.bridge.emitTelemetry(
          this.segment.nextChamberId,
          'CONCEPTUAL_ERROR',
          { errorCode: 'AGOTAMIENTO_RUTA', segment: this.segment.id },
          Date.now() - this.routeStartMs
        );
        this.pushHud(true);
      }

      // Llegada al Tambo destino!
      if (this.chasquiX >= 1078) {
        this.arrived = true;
        andeanSound.playPututo();
        this.statusBanner = `¡Llegaste a ${this.segment.destinationName}! Tocando el pututo para anunciar tu arribo...`;
        this.statusTone = 'success';
        this.lastTelemetryLabel = `Arribo completado: ${this.segment.destinationName}`;
        this.bridge.emitTelemetry(
          this.segment.nextChamberId,
          'PHASE_TRANSITION',
          {
            stage: 'RUTA_COMPLETADA',
            segment: this.segment.id,
            remainingStamina: Math.round(this.stamina),
            protectedByWool: hasWarmCloak,
          },
          Date.now() - this.routeStartMs
        );
        this.pushHud(true);
        this.time.delayedCall(1100, () => {
          this.scene.start(this.segment.nextChamberId, { bridge: this.bridge });
        });
      }
    }

    this.renderDynamic(dtSec, insideShelter, hasWarmCloak);

    if (time - this.lastHudPush > 180) {
      this.pushHud(false);
      this.lastHudPush = time;
    }
  }

  private renderDynamic(dtSec: number, insideShelter: boolean, hasWarmCloak: boolean): void {
    const g = this.dynamicGraphics;
    g.clear();

    // Llamas pastando en los andenes de fondo
    for (const lx of [220, 410, 955]) {
      g.fillStyle(0xd6d3d1, 0.8);
      g.fillRoundedRect(lx - 11, 476, 22, 10, 4);
      g.fillRect(lx + 7, 466, 5, 12);
      g.fillCircle(lx + 11, 466, 4);
      g.lineStyle(2, 0xa8a29e, 0.8);
      g.beginPath();
      g.moveTo(lx - 7, 486);
      g.lineTo(lx - 7, 495);
      g.moveTo(lx + 7, 486);
      g.lineTo(lx + 7, 495);
      g.strokePath();
    }

    // Dibujo del Chasqui animado
    const x = this.chasquiX;
    const y = this.chasquiY;
    const bob = Math.sin(this.runPhase) * 3;
    const leg = Math.sin(this.runPhase) * 9;

    // Sombra
    g.fillStyle(0x0c0a09, 0.45);
    g.fillEllipse(x, 538, 28, 7);

    // Aura térmica de poncho de alpaca en la puna
    if (this.segment.hasFrostGusts && hasWarmCloak) {
      g.lineStyle(2, 0x38bdf8, 0.55);
      g.strokeCircle(x, y - 4, 28);
    }

    // Piernas corriendo
    g.lineStyle(5, 0x78350f, 1);
    g.beginPath();
    g.moveTo(x - 4, y + 6);
    g.lineTo(x - 6 - leg, y + 22);
    g.moveTo(x + 4, y + 6);
    g.lineTo(x + 6 + leg, y + 22);
    g.strokePath();

    // Alforja / chuspa a la espalda
    g.fillStyle(0xb45309, 1);
    g.fillRoundedRect(x - this.facing * 15 - 5, y - 12 + bob, 11, 18, 4);

    // Unku (túnica inca con franja tocapu dorada; poncho azul si lleva lana en puna)
    g.fillStyle(hasWarmCloak && this.segment.hasFrostGusts ? 0x1d4ed8 : 0xdc2626, 1);
    g.fillRoundedRect(x - 11, y - 14 + bob, 22, 24, 5);
    g.fillStyle(0xfacc15, 0.95);
    g.fillRect(x - 11, y - 2 + bob, 22, 5);

    // Cabeza + llauto (vincha imperial con pluma)
    g.fillStyle(0xd97706, 1);
    g.fillCircle(x, y - 23 + bob, 9.5);
    g.fillStyle(0xfacc15, 1);
    g.fillRect(x - 9, y - 29 + bob, 18, 3.5);
    g.fillStyle(0xef4444, 1);
    g.fillTriangle(x - this.facing * 3, y - 30 + bob, x - this.facing * 9, y - 39 + bob, x + this.facing * 2, y - 30 + bob);

    // Pututo en mano
    g.fillStyle(0xfef3c7, 1);
    g.fillEllipse(x + this.facing * 14, y - 6 + bob, 11, 7);

    // Barra diegética de aliento sobre el chasqui
    const barW = 42;
    g.fillStyle(0x0c0a09, 0.8);
    g.fillRoundedRect(x - barW / 2, y - 48, barW, 6, 3);
    const stamColor = this.stamina > 50 ? 0x22c55e : this.stamina > 25 ? 0xf59e0b : 0xef4444;
    g.fillStyle(stamColor, 1);
    g.fillRoundedRect(x - barW / 2 + 1, y - 47, Math.max(0, ((barW - 2) * this.stamina) / 100), 4, 2);

    // Efectos de helada / nieve
    this.fxGraphics.clear();
    if (this.segment.hasFrostGusts && this.frostActive) {
      this.fxGraphics.fillStyle(0xbae6fd, 0.14);
      this.fxGraphics.fillRect(0, 42, CRONICAS_WIDTH, CRONICAS_HEIGHT - 42);
      this.fxGraphics.fillStyle(0xf0f9ff, 0.85);
      for (const p of this.snowParticles) {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        if (p.x < 0) p.x = CRONICAS_WIDTH;
        if (p.y > CRONICAS_HEIGHT) p.y = 44;
        this.fxGraphics.fillCircle(p.x, p.y, p.r);
      }
    }

    // Banner climático en pantalla
    if (this.segment.hasFrostGusts) {
      if (this.frostActive) {
        this.weatherText.setText(
          insideShelter
            ? '❄ RÁFAGA DE HELADA (-8 °C) · PROTEGIDO EN REFUGIO ✓'
            : hasWarmCloak
            ? '❄ RÁFAGA DE HELADA (-8 °C) · PONCHO DE LANA DE ALPACA PROTEGIENDO ✓'
            : '❄ ¡RÁFAGA DE HELADA (-8 °C)! SIN ABRIGO DE LANA — BUSCA UN REFUGIO'
        );
        this.weatherText.setColor(insideShelter || hasWarmCloak ? '#6ee7b7' : '#fca5a5');
      } else {
        this.weatherText.setText(
          hasWarmCloak
            ? 'ALTIPLANO PUNA (4 250 m) · PONCHO DE LANA ACTIVO · AVANZA AL PUENTE'
            : 'ALTIPLANO PUNA (4 250 m) · HELADA PRÓXIMA · SIN ABRIGO DE LANA'
        );
        this.weatherText.setColor('#bae6fd');
      }
    } else {
      const remPct = Math.max(0, Math.round(((1078 - this.chasquiX) / (1078 - 88)) * 100));
      this.weatherText.setText(
        insideShelter
          ? 'CHASQUIWASI · RECUPERANDO ALIENTO (+38/s) ✓'
          : `QHAPAQ ÑAN · RESTA ${remPct}% DEL TRAMO · [WASD/Flechas] Correr · [Espacio] Saltar · [Shift] Trote`
      );
      this.weatherText.setColor(insideShelter ? '#6ee7b7' : '#fde68a');
    }
    void this.distanceText;
  }

  private pushHud(force: boolean): void {
    if (!force && this.arrived) return;
    const order = this.segment.nextChamberId === 'TAMBO_1_QUIPU' ? 1 : this.segment.nextChamberId === 'TAMBO_2_TRUEQUE' ? 2 : 3;
    const hasWarm = this.bridge.inventory.LANA >= 2;

    this.bridge.callbacks.onHudUpdate({
      chamberId: this.segment.nextChamberId,
      chamberOrder: order,
      stage: 'RUTA',
      title: this.segment.title,
      topic: `${this.segment.altitudeLabel} · Piso ${this.segment.ecoFloor}`,
      objectiveHint:
        'A/D o Flechas: correr · Espacio/W: saltar obstáculos · Shift: trote chasqui · C: coca · F: charqui',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      elapsedSec: Math.round((Date.now() - this.routeStartMs) / 1000),
      stamina: Math.round(this.stamina),
      inventory: { ...this.bridge.inventory },
      readouts: [
        {
          label: 'Aliento',
          value: `${Math.round(this.stamina)}%`,
          accent: this.stamina > 50 ? 'emerald' : this.stamina > 25 ? 'amber' : 'rose',
        },
        { label: 'Altitud', value: this.segment.altitudeLabel, accent: 'amber' },
        {
          label: 'Abrigo Lana',
          value: hasWarm ? `ACTIVO (${this.bridge.inventory.LANA})` : `SIN ABRIGO (${this.bridge.inventory.LANA})`,
          accent: hasWarm ? 'cyan' : this.segment.hasFrostGusts ? 'rose' : 'slate',
        },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
