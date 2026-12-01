import Phaser from 'phaser';
import type { AlquimiaHudSnapshot, SurfaceMaterialId, ThermalToolMode } from '../../types/domain';
import type { AlquimiaGameBridge } from './gameBridge';
import {
  drawAirlockDoor,
  drawLaboratoryBackdrop,
  drawSteelPlatform,
  drawThermalBeam,
  drawVectorArrow,
} from './labVisuals';
import {
  CHAMBER2_TRACK,
  GAME_HEIGHT,
  GAME_WIDTH,
  MATTER_GRAVITY_TICK,
  PIXELS_PER_METER,
  SURFACE_MATERIALS,
} from './physicsConstants';
import { LabScientistController } from './playerController';
import { labSound } from './soundEngine';

type CartPhase = 'READY' | 'RAMP' | 'AIR' | 'RUNWAY' | 'SETTLED';

interface TrailDot {
  x: number;
  y: number;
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

export class Chamber2DynamicsScene extends Phaser.Scene {
  private bridge!: AlquimiaGameBridge;
  private player!: LabScientistController;
  private cartBody!: MatterJS.BodyType;

  private staticGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;

  private massKg: 10 | 25 | 40 = 25;
  private impulseN = 250;
  private surface: SurfaceMaterialId = 'MADERA';

  private cartPhase: CartPhase = 'READY';
  private rampProgress = 0;
  private launchV0 = 0;
  private lastOutcome: 'IDLE' | 'CHASM' | 'SHORT' | 'TARGET' | 'OVERRUN' = 'IDLE';
  private lastDeltaMeters: number | null = null;
  private previousStopX: number | null = null;
  private settleTimerMs = 0;
  private pistonExtend = 0;

  private liveSpeedMs = 0;
  private liveKineticEnergyJ = 0;
  private liveFrictionN = 0;

  private attempts = 0;
  private errorsCount = 0;
  private chamberCompleted = false;
  private chamberStartMs = 0;
  private lastHudPush = 0;
  private lastSurfaceBeamSwitchAt = 0;
  private toolMode: ThermalToolMode = 'CRYO';

  private statusBanner =
    'Ajusta masa (kg), fuerza del pistón (N) y superficie (μ). Presiona [E] o [Espacio] para lanzar la vagoneta.';
  private statusTone: AlquimiaHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private trail: TrailDot[] = [];
  private sparks: Spark[] = [];

  private surfaceLabel!: Phaser.GameObjects.Text;
  private vectorLegendText!: Phaser.GameObjects.Text;
  private cartReadoutText!: Phaser.GameObjects.Text;

  constructor() {
    super('CAMARA_2_DINAMICA');
  }

  public init(data: { bridge: AlquimiaGameBridge }): void {
    this.bridge = data.bridge;
    this.toolMode = this.bridge.activeToolMode;
    this.massKg = 25;
    this.impulseN = 250;
    this.surface = 'MADERA';
    this.cartPhase = 'READY';
    this.rampProgress = 0;
    this.lastOutcome = 'IDLE';
    this.lastDeltaMeters = null;
    this.previousStopX = null;
    this.settleTimerMs = 0;
    this.pistonExtend = 0;
    this.attempts = 0;
    this.errorsCount = 0;
    this.chamberCompleted = false;
    this.chamberStartMs = Date.now();
    this.lastHudPush = 0;
    this.trail = [];
    this.sparks = [];
    this.statusBanner =
      'Calibra masa (kg), fuerza del pistón (N) y superficie de frenado (μ). Lanza con [E] o el botón del panel.';
    this.statusTone = 'info';
  }

  public create(): void {
    this.input.mouse?.disableContextMenu();
    drawLaboratoryBackdrop(this, 'CÁMARA 02 / 03', 'DINÁMICA NEWTONIANA · FUERZA, MASA Y FRICCIÓN');

    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    // Static boundaries
    const addStatic = (x: number, y: number, w: number, h: number, label: string) =>
      this.matter.add.rectangle(x, y, w, h, { isStatic: true, label, friction: 0.05, frictionStatic: 0.05 });

    addStatic(GAME_WIDTH / 2, 18, GAME_WIDTH, 36, 'ceiling');
    addStatic(14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_left');
    addStatic(GAME_WIDTH - 14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_right');

    // Control gantry for scientist on the left
    addStatic(95, 512, 145, 48, 'gantry_left');

    // Landing & braking runway (x: 610..1130, top at y=458)
    addStatic(870, 488, 520, 60, 'braking_runway');

    // Magnetic overrun bumper at right end
    addStatic(CHAMBER2_TRACK.bumperX + 18, 424, 36, 90, 'overrun_bumper');

    // Cart Matter.js rigid body (always dynamic with finite mass; gravity toggled via ignoreGravity)
    this.cartBody = this.matter.add.rectangle(CHAMBER2_TRACK.startX, CHAMBER2_TRACK.startY, 54, 30, {
      chamfer: { radius: 8 },
      density: 0.002,
      friction: 0,
      frictionStatic: 0,
      frictionAir: 0,
      restitution: 0.05,
      ignoreGravity: true,
      isSensor: true,
      label: 'test_cart',
    });
    MatterLib.Body.setInertia(this.cartBody, Infinity);

    this.player = new LabScientistController(this, 88, 456);

    this.staticGraphics = this.add.graphics().setDepth(10);
    this.dynamicGraphics = this.add.graphics().setDepth(24);
    this.fxGraphics = this.add.graphics().setDepth(45);

    this.drawStaticTrack();

    this.surfaceLabel = this.add
      .text(870, 502, '', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fef3c7',
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.add
      .text(CHAMBER2_TRACK.targetCenterX, 412, 'ZONA OBJETIVO\n(DETENER AQUÍ)', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#34d399',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.add
      .text(530, 588, 'ABISMO EXPERIMENTAL · REQUIERE IMPULSO SUFICIENTE', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f87171',
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.vectorLegendText = this.add
      .text(
        48,
        74,
        'VECTORES EN VIVO:   → Velocidad (v)   ← Rozamiento (fᵣ = μ·m·g)   ↓ Peso (W = m·g)',
        {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#94a3b8',
          backgroundColor: '#0f172acc',
          padding: { x: 10, y: 5 },
        }
      )
      .setDepth(30);

    this.cartReadoutText = this.add
      .text(CHAMBER2_TRACK.startX, CHAMBER2_TRACK.startY - 46, '25 kg · 250 N', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e2e8f0',
        backgroundColor: '#0f172ad9',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(32);

    // Keyboard shortcuts for fast physical calibration
    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.E).on('down', () => this.launchCart());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.launchCart());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.resetCartOnly(true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE).on('down', () => this.setSurface('HIELO'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO).on('down', () => this.setSurface('MADERA'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE).on('down', () => this.setSurface('BASALTO'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z).on('down', () => this.cycleMass(-1));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.X).on('down', () => this.cycleMass(1));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP).on('down', () => this.setImpulse(this.impulseN + 50));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN).on('down', () => this.setImpulse(this.impulseN - 50));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => {
      this.toolMode = this.toolMode === 'CRYO' ? 'THERMAL' : 'CRYO';
      this.bridge.activeToolMode = this.toolMode;
      this.pushHud(true);
    });

    this.bridge.registerSceneCommands({
      setToolMode: (mode) => {
        this.toolMode = mode;
        this.pushHud(true);
      },
      restartChamber: () => {
        this.bridge.emitTelemetry(
          'CAMARA_2_DINAMICA',
          'CHAMBER_RESET',
          { attempts: this.attempts },
          Date.now() - this.chamberStartMs
        );
        this.scene.restart({ bridge: this.bridge });
      },
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
      setChamber2Mass: (m) => this.setMass(m),
      setChamber2Impulse: (f) => this.setImpulse(f),
      setChamber2Surface: (s) => this.setSurface(s),
      launchChamber2Cart: () => this.launchCart(),
    });

    this.bridge.emitTelemetry('CAMARA_2_DINAMICA', 'SESSION_START', { chamberOrder: 2 }, 0);
    this.pushHud(true);
  }

  private drawStaticTrack(): void {
    const g = this.staticGraphics;
    g.clear();

    // Left gantry
    drawSteelPlatform(g, 95, 512, 145, 48, 0x38bdf8);

    // Launch track base + inclined ramp polygon (from x=160,y=486 -> x=320,y=486 -> x=450,y=438)
    g.fillStyle(0x1e293b, 1);
    g.beginPath();
    g.moveTo(160, 486);
    g.lineTo(315, 486);
    g.lineTo(CHAMBER2_TRACK.rampLipX, 438);
    g.lineTo(CHAMBER2_TRACK.rampLipX, 656);
    g.lineTo(160, 656);
    g.closePath();
    g.fillPath();

    // Steel launch rail top highlight
    g.lineStyle(5, 0x64748b, 1);
    g.beginPath();
    g.moveTo(160, 486);
    g.lineTo(315, 486);
    g.lineTo(CHAMBER2_TRACK.rampLipX, 438);
    g.strokePath();

    g.lineStyle(2, 0x38bdf8, 0.85);
    g.beginPath();
    g.moveTo(315, 484);
    g.lineTo(CHAMBER2_TRACK.rampLipX, 436);
    g.strokePath();

    // Chasm hazard floor
    g.fillStyle(0x450a0a, 0.55);
    g.fillRect(450, 616, 160, 40);
    g.lineStyle(2, 0xef4444, 0.9);
    g.beginPath();
    g.moveTo(450, 618);
    g.lineTo(610, 618);
    g.strokePath();

    // Landing runway support substructure
    g.fillStyle(0x0f172a, 1);
    g.fillRect(610, 476, 520, 180);
    g.lineStyle(2, 0x334155, 1);
    g.strokeRect(610, 476, 520, 180);

    // Meter scale markings along landing runway (distance from target center)
    g.lineStyle(1, 0x475569, 0.8);
    for (let x = 650; x <= 1100; x += 50) {
      g.beginPath();
      g.moveTo(x, 476);
      g.lineTo(x, 488);
      g.strokePath();
    }

    // Overrun Magnetic Bumper
    g.fillStyle(0x7f1d1d, 1);
    g.fillRoundedRect(CHAMBER2_TRACK.bumperX, 384, 34, 76, 6);
    g.lineStyle(2.5, 0xf87171, 1);
    g.strokeRoundedRect(CHAMBER2_TRACK.bumperX, 384, 34, 76, 6);
  }

  private cycleMass(delta: -1 | 1): void {
    const masses: (10 | 25 | 40)[] = [10, 25, 40];
    const idx = masses.indexOf(this.massKg);
    const next = masses[Phaser.Math.Clamp(idx + delta, 0, 2)];
    this.setMass(next);
  }

  private setMass(massKg: 10 | 25 | 40): void {
    if (this.chamberCompleted) return;
    if (this.cartPhase !== 'READY') this.resetCartOnly(false);
    if (this.massKg === massKg) return;
    this.massKg = massKg;
    this.lastTelemetryLabel = `Masa ajustada: ${massKg} kg`;
    this.bridge.emitTelemetry(
      'CAMARA_2_DINAMICA',
      'PARAMETER_CHANGE',
      { parameter: 'massKg', value: massKg, impulseN: this.impulseN, surface: this.surface },
      Date.now() - this.chamberStartMs
    );
    this.pushHud(true);
  }

  private setImpulse(impulseN: number): void {
    if (this.chamberCompleted) return;
    if (this.cartPhase !== 'READY') this.resetCartOnly(false);
    const clamped = Phaser.Math.Clamp(Math.round(impulseN / 50) * 50, 150, 450);
    if (this.impulseN === clamped) return;
    this.impulseN = clamped;
    this.lastTelemetryLabel = `Fuerza del pistón: ${clamped} N`;
    this.bridge.emitTelemetry(
      'CAMARA_2_DINAMICA',
      'PARAMETER_CHANGE',
      { parameter: 'impulseN', value: clamped, massKg: this.massKg, surface: this.surface },
      Date.now() - this.chamberStartMs
    );
    this.pushHud(true);
  }

  private setSurface(surface: SurfaceMaterialId): void {
    if (this.chamberCompleted) return;
    if (this.cartPhase !== 'READY') this.resetCartOnly(false);
    if (this.surface === surface) return;
    this.surface = surface;
    if (surface === 'HIELO') labSound.playFreeze();
    else labSound.playSwitchActivate();
    this.lastTelemetryLabel = `Superficie: ${SURFACE_MATERIALS[surface].label} (μ=${SURFACE_MATERIALS[surface].mu})`;
    this.bridge.emitTelemetry(
      'CAMARA_2_DINAMICA',
      'PARAMETER_CHANGE',
      { parameter: 'surface', value: surface, mu: SURFACE_MATERIALS[surface].mu, massKg: this.massKg, impulseN: this.impulseN },
      Date.now() - this.chamberStartMs
    );
    this.pushHud(true);
  }

  private launchCart(): void {
    if (this.chamberCompleted) return;
    if (this.cartPhase === 'SETTLED') {
      this.resetCartOnly(false);
    }
    if (this.cartPhase !== 'READY') return;

    this.attempts += 1;
    this.cartPhase = 'RAMP';
    this.rampProgress = 0;
    this.pistonExtend = 1;
    this.trail = [];
    this.launchV0 = CHAMBER2_TRACK.workEnergyScale * Math.sqrt(this.impulseN / this.massKg);
    this.lastOutcome = 'IDLE';
    this.statusBanner = `Lanzamiento #${this.attempts}: m=${this.massKg} kg, F=${this.impulseN} N, μ=${SURFACE_MATERIALS[this.surface].mu}...`;
    this.statusTone = 'info';
    labSound.playPistonLaunch();
    this.pushHud(true);
  }

  private resetCartOnly(announce: boolean): void {
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;
    this.cartPhase = 'READY';
    this.rampProgress = 0;
    this.settleTimerMs = 0;
    this.liveSpeedMs = 0;
    this.liveKineticEnergyJ = 0;
    this.liveFrictionN = 0;
    (this.cartBody as unknown as { ignoreGravity: boolean }).ignoreGravity = true;
    this.cartBody.isSensor = true;
    MatterLib.Body.setPosition(this.cartBody, { x: CHAMBER2_TRACK.startX, y: CHAMBER2_TRACK.startY });
    MatterLib.Body.setVelocity(this.cartBody, { x: 0, y: 0 });
    MatterLib.Body.setAngle(this.cartBody, 0);
    if (announce) {
      this.statusBanner = 'Vagoneta reposicionada. Ajusta una variable y realiza un nuevo ensayo.';
      this.statusTone = 'info';
      this.pushHud(true);
    }
  }

  public update(time: number, delta: number): void {
    const dt = Math.min(delta, 33);
    const dtSec = dt / 1000;
    const tickRatio = dt / 16.6667;
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    // Scientist stays on control gantry (can move within gantry and aim thermal beam at the runway)
    this.player.update(dt, this.toolMode, { allowMove: true, allowJump: false });
    const pPos = this.player.getPosition();
    if (pPos.x < 48) MatterLib.Body.setPosition(this.player.body, { x: 48, y: pPos.y });
    if (pPos.x > 142) MatterLib.Body.setPosition(this.player.body, { x: 142, y: pPos.y });

    // Thermal Modulator can also freeze/bake the braking runway directly in-world!
    this.fxGraphics.clear();
    const pointer = this.input.activePointer;
    if (!this.chamberCompleted && (pointer.leftButtonDown() || pointer.rightButtonDown())) {
      const mode: ThermalToolMode = pointer.rightButtonDown() ? 'THERMAL' : this.toolMode;
      const origin = this.player.getNozzleOrigin();
      drawThermalBeam(this.fxGraphics, origin.x, origin.y, pointer.worldX, pointer.worldY, mode, time);
      labSound.playBeamTick(mode);

      // If aiming at braking runway, allow changing surface thermally
      if (
        this.cartPhase === 'READY' &&
        pointer.worldX >= 610 &&
        pointer.worldX <= 1120 &&
        pointer.worldY >= 435 &&
        pointer.worldY <= 510 &&
        time - this.lastSurfaceBeamSwitchAt > 650
      ) {
        this.lastSurfaceBeamSwitchAt = time;
        if (mode === 'CRYO') {
          this.setSurface('HIELO');
        } else if (this.surface === 'HIELO') {
          this.setSurface('MADERA');
        } else {
          this.setSurface('BASALTO');
        }
      }
    }

    this.pistonExtend = Math.max(0, this.pistonExtend - dtSec * 3.5);

    // Cart simulation state machine
    if (this.cartPhase === 'RAMP') {
      this.rampProgress += dtSec * (2.2 + this.launchV0 * 0.14);
      const t = Math.min(1, this.rampProgress);
      let cx: number;
      let cy: number;
      if (t < 0.45) {
        const u = t / 0.45;
        cx = Phaser.Math.Linear(CHAMBER2_TRACK.startX, 315, u);
        cy = CHAMBER2_TRACK.startY;
      } else {
        const u = (t - 0.45) / 0.55;
        cx = Phaser.Math.Linear(315, CHAMBER2_TRACK.rampLipX, u);
        cy = Phaser.Math.Linear(CHAMBER2_TRACK.startY, CHAMBER2_TRACK.rampLipY, u);
      }
      MatterLib.Body.setPosition(this.cartBody, { x: cx, y: cy });
      this.liveSpeedMs = Number(((this.launchV0 * t * 60) / PIXELS_PER_METER).toFixed(2));
      this.liveKineticEnergyJ = Math.round(0.5 * this.massKg * this.liveSpeedMs * this.liveSpeedMs);
      this.liveFrictionN = 0;

      if (t >= 1) {
        // Enter real Matter.js ballistic flight!
        this.cartPhase = 'AIR';
        const rad = (CHAMBER2_TRACK.launchAngleDeg * Math.PI) / 180;
        const vx = this.launchV0 * Math.cos(rad);
        const vy = -this.launchV0 * Math.sin(rad);
        (this.cartBody as unknown as { ignoreGravity: boolean }).ignoreGravity = false;
        this.cartBody.isSensor = false;
        MatterLib.Body.setPosition(this.cartBody, { x: CHAMBER2_TRACK.rampLipX, y: CHAMBER2_TRACK.rampLipY });
        MatterLib.Body.setInertia(this.cartBody, Infinity);
        MatterLib.Body.setVelocity(this.cartBody, { x: vx, y: vy });
      }
    } else if (this.cartPhase === 'READY' || this.cartPhase === 'SETTLED') {
      // Keep cart locked stationary without toggling isStatic
      MatterLib.Body.setVelocity(this.cartBody, { x: 0, y: 0 });
      if (this.cartPhase === 'READY') {
        MatterLib.Body.setPosition(this.cartBody, { x: CHAMBER2_TRACK.startX, y: CHAMBER2_TRACK.startY });
      }
    } else if (this.cartPhase === 'AIR') {
      const pos = this.cartBody.position;
      const vel = this.cartBody.velocity;
      const speedPxTick = Math.hypot(vel.x, vel.y);
      this.liveSpeedMs = Number(((speedPxTick * 60) / PIXELS_PER_METER).toFixed(2));
      this.liveKineticEnergyJ = Math.round(0.5 * this.massKg * this.liveSpeedMs * this.liveSpeedMs);
      this.liveFrictionN = 0;

      if (this.trail.length === 0 || Math.hypot(pos.x - this.trail[this.trail.length - 1].x, pos.y - this.trail[this.trail.length - 1].y) > 14) {
        this.trail.push({ x: pos.x, y: pos.y });
      }

      // Check chasm fall
      if (pos.y > 570 && pos.x < CHAMBER2_TRACK.chasmEndX + 10) {
        this.resolveAttempt('CHASM', pos.x);
      } else if (pos.x >= CHAMBER2_TRACK.chasmEndX && pos.y >= CHAMBER2_TRACK.cartCenterOnRunwayY - 2) {
        // Touchdown on landing braking runway!
        this.cartPhase = 'RUNWAY';
        (this.cartBody as unknown as { ignoreGravity: boolean }).ignoreGravity = true;
        this.cartBody.isSensor = true;
        MatterLib.Body.setPosition(this.cartBody, { x: pos.x, y: CHAMBER2_TRACK.cartCenterOnRunwayY });
        MatterLib.Body.setVelocity(this.cartBody, { x: vel.x, y: 0 });
      } else if (pos.x >= CHAMBER2_TRACK.bumperX - 24) {
        this.resolveAttempt('OVERRUN', CHAMBER2_TRACK.bumperX - 24);
      }
    } else if (this.cartPhase === 'RUNWAY') {
      const pos = this.cartBody.position;
      const vel = this.cartBody.velocity;
      const mu = SURFACE_MATERIALS[this.surface].mu;
      const aBrake = (mu + CHAMBER2_TRACK.rollingBaseMu) * CHAMBER2_TRACK.brakingGravityScale * tickRatio;

      let nextVx = vel.x;
      if (Math.abs(nextVx) <= aBrake) {
        nextVx = 0;
      } else {
        nextVx -= Math.sign(nextVx) * aBrake;
      }

      MatterLib.Body.setPosition(this.cartBody, { x: pos.x, y: CHAMBER2_TRACK.cartCenterOnRunwayY });
      MatterLib.Body.setVelocity(this.cartBody, { x: nextVx, y: 0 });

      this.liveSpeedMs = Number(((Math.abs(nextVx) * 60) / PIXELS_PER_METER).toFixed(2));
      this.liveKineticEnergyJ = Math.round(0.5 * this.massKg * this.liveSpeedMs * this.liveSpeedMs);
      this.liveFrictionN = Math.abs(nextVx) > 0.05 ? Number((mu * this.massKg * 9.81).toFixed(1)) : 0;

      // Friction sparks / frost spray
      if (Math.abs(nextVx) > 0.6 && Math.random() < 0.7) {
        const sparkColor =
          this.surface === 'HIELO' ? 0xbae6fd : this.surface === 'MADERA' ? 0xfbbf24 : 0xf97316;
        this.sparks.push({
          x: pos.x - 16,
          y: pos.y + 15,
          vx: -nextVx * 18 - Math.random() * 40,
          vy: -25 - Math.random() * 55,
          life: 0,
          maxLife: 0.28,
          color: sparkColor,
        });
      }

      // Check overrun bumper hit
      if (pos.x >= CHAMBER2_TRACK.bumperX - 28) {
        this.spawnImpactSparks(CHAMBER2_TRACK.bumperX - 4, 434, 0xf87171);
        this.resolveAttempt('OVERRUN', CHAMBER2_TRACK.bumperX - 28);
      } else if (Math.abs(nextVx) < 0.05) {
        // Cart stopped cleanly on runway!
        this.settleTimerMs += dt;
        if (this.settleTimerMs >= 260) {
          if (pos.x >= CHAMBER2_TRACK.targetStartX && pos.x <= CHAMBER2_TRACK.targetEndX) {
            this.resolveAttempt('TARGET', pos.x);
          } else if (pos.x < CHAMBER2_TRACK.targetStartX) {
            this.resolveAttempt('SHORT', pos.x);
          } else {
            this.resolveAttempt('OVERRUN', pos.x);
          }
        }
      }
    }

    this.updateSparks(dtSec);
    this.renderScene(time);

    if (time - this.lastHudPush > 110) {
      this.pushHud(false);
      this.lastHudPush = time;
    }
  }

  private resolveAttempt(outcome: 'CHASM' | 'SHORT' | 'TARGET' | 'OVERRUN', finalX: number): void {
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;
    this.cartPhase = 'SETTLED';
    this.lastOutcome = outcome;
    this.previousStopX = outcome === 'CHASM' ? null : finalX;
    this.liveSpeedMs = 0;
    this.liveKineticEnergyJ = 0;
    this.liveFrictionN = 0;
    (this.cartBody as unknown as { ignoreGravity: boolean }).ignoreGravity = true;
    this.cartBody.isSensor = true;
    MatterLib.Body.setVelocity(this.cartBody, { x: 0, y: 0 });

    const deltaMeters = Number(((finalX - CHAMBER2_TRACK.targetCenterX) / PIXELS_PER_METER).toFixed(2));
    this.lastDeltaMeters = deltaMeters;
    const durationMs = Date.now() - this.chamberStartMs;

    this.bridge.emitTelemetry(
      'CAMARA_2_DINAMICA',
      'ATTEMPT',
      {
        attemptNumber: this.attempts,
        massKg: this.massKg,
        impulseN: this.impulseN,
        surface: this.surface,
        mu: SURFACE_MATERIALS[this.surface].mu,
        outcome,
        deltaMeters,
      },
      durationMs
    );

    if (outcome === 'TARGET') {
      this.chamberCompleted = true;
      this.bridge.markChamberCompleted('CAMARA_2_DINAMICA');
      labSound.playChamberComplete();
      this.statusBanner = `¡Equilibrio dinámico exacto (Δx = ${deltaMeters >= 0 ? '+' : ''}${deltaMeters} m)! Avanzando a Cámara 3: Arquímedes...`;
      this.statusTone = 'success';
      this.lastTelemetryLabel = 'Cámara 2 completada · Convergencia registrada';
      this.spawnImpactSparks(finalX, 440, 0x34d399);

      this.bridge.emitTelemetry(
        'CAMARA_2_DINAMICA',
        'CHAMBER_COMPLETED',
        {
          attempts: this.attempts,
          errorsCount: this.errorsCount,
          winningMassKg: this.massKg,
          winningImpulseN: this.impulseN,
          winningSurface: this.surface,
          deltaMeters,
        },
        durationMs
      );
      this.pushHud(true);

      this.time.delayedCall(1550, () => {
        this.scene.start('CAMARA_3_ARQUIMEDES', { bridge: this.bridge });
      });
      return;
    }

    this.errorsCount += 1;
    labSound.playErrorBuzz();

    let errorCode = 'FRICCION_EXCESIVA_FRENADO_CORTO';
    if (outcome === 'CHASM') {
      errorCode = 'IMPULSO_INSUFICIENTE_ABISMO';
      this.statusBanner = `Cayó al abismo (F/m insuficiente). Aumenta la Fuerza (N) o reduce la Masa (kg).`;
      this.spawnImpactSparks(finalX, 610, 0xef4444);
    } else if (outcome === 'OVERRUN') {
      errorCode = 'EXCESO_ENERGIA_CINETICA';
      this.statusBanner = `Pasó la meta (Δx = +${Math.abs(deltaMeters)} m). Usa mayor fricción (Madera/Basalto), menor Fuerza o más Masa.`;
    } else {
      errorCode = 'FRICCION_EXCESIVA_FRENADO_CORTO';
      this.statusBanner = `Frenó antes de la meta (Δx = ${deltaMeters} m). Reduce fricción (μ), aumenta Fuerza o reduce Masa.`;
    }

    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Ensayo #${this.attempts}: ${outcome} (Δx ${deltaMeters} m)`;
    this.bridge.emitTelemetry(
      'CAMARA_2_DINAMICA',
      'CONCEPTUAL_ERROR',
      {
        errorCode,
        massKg: this.massKg,
        impulseN: this.impulseN,
        surface: this.surface,
        deltaMeters,
      },
      durationMs
    );
    this.pushHud(true);

    this.time.delayedCall(1450, () => {
      if (!this.chamberCompleted && this.cartPhase === 'SETTLED') {
        this.resetCartOnly(false);
        this.pushHud(true);
      }
    });
  }

  private spawnImpactSparks(x: number, y: number, color: number): void {
    for (let i = 0; i < 16; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        color,
      });
    }
  }

  private updateSparks(dtSec: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.life += dtSec;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 260 * dtSec;
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
    }
  }

  private renderScene(timeMs: number): void {
    const g = this.dynamicGraphics;
    g.clear();

    const mat = SURFACE_MATERIALS[this.surface];

    // Braking runway surface strip (visually changes by material!)
    g.fillStyle(mat.colorHex, 0.92);
    g.fillRect(610, 458, 520, 18);
    g.fillStyle(mat.accentHex, 0.65);
    if (this.surface === 'HIELO') {
      g.fillRect(614, 460, 512, 4);
      g.lineStyle(1.5, 0xe0f2fe, 0.6);
      for (let ix = 630; ix < 1100; ix += 42) {
        g.beginPath();
        g.moveTo(ix, 474);
        g.lineTo(ix + 12, 460);
        g.strokePath();
      }
    } else if (this.surface === 'MADERA') {
      g.lineStyle(1.5, 0x78350f, 0.9);
      for (let wx = 610; wx < 1130; wx += 28) {
        g.beginPath();
        g.moveTo(wx, 458);
        g.lineTo(wx, 476);
        g.strokePath();
      }
    } else {
      // Basalto rough jagged grip bumps
      g.fillStyle(0x94a3b8, 0.75);
      for (let bx = 616; bx < 1122; bx += 14) {
        g.fillTriangle(bx, 458, bx + 6, 453, bx + 12, 458);
      }
    }

    // Target Calibration Zone (x: 895..1005)
    const targetPulse = this.chamberCompleted ? 0.42 : 0.18 + 0.08 * Math.sin(timeMs * 0.007);
    g.fillStyle(0x10b981, targetPulse);
    g.fillRect(CHAMBER2_TRACK.targetStartX, 430, CHAMBER2_TRACK.targetEndX - CHAMBER2_TRACK.targetStartX, 28);
    g.lineStyle(2.5, 0x34d399, 0.95);
    g.strokeRect(CHAMBER2_TRACK.targetStartX, 454, CHAMBER2_TRACK.targetEndX - CHAMBER2_TRACK.targetStartX, 10);

    // Previous attempt ghost marker (helps scientific convergence!)
    if (this.previousStopX !== null && !this.chamberCompleted) {
      g.lineStyle(2, 0xfbbf24, 0.7);
      g.beginPath();
      g.moveTo(this.previousStopX, 428);
      g.lineTo(this.previousStopX, 458);
      g.strokePath();
      g.fillStyle(0xfbbf24, 0.85);
      g.fillTriangle(this.previousStopX - 5, 424, this.previousStopX + 5, 424, this.previousStopX, 431);
    }

    // Pneumatic piston visual behind cart
    const chargeRatio = (this.impulseN - 150) / 300;
    const pistonHeadX = 166 + this.pistonExtend * 42;
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(148, 454, 24, 30, 4);
    g.fillStyle(0xf97316, 0.35 + chargeRatio * 0.65);
    g.fillRect(152, 460, 16, 18);
    g.fillStyle(0x94a3b8, 1);
    g.fillRect(172, 464, pistonHeadX - 172, 10);
    g.fillStyle(0xe2e8f0, 1);
    g.fillRoundedRect(pistonHeadX - 4, 454, 10, 30, 3);

    // Ballistic trajectory dotted trail
    g.fillStyle(0x38bdf8, 0.55);
    for (const dot of this.trail) {
      g.fillCircle(dot.x, dot.y, 3);
    }

    // Draw Experimental Rail Cart
    const cx = this.cartBody.position.x;
    const cy = this.cartBody.position.y;
    const tilt = this.cartPhase === 'RAMP' && this.rampProgress > 0.45 ? -0.34 : 0;

    // Stacked physical mass blocks on top of cart (1, 2, or 3 steel plates!)
    const plates = this.massKg === 10 ? 1 : this.massKg === 25 ? 2 : 3;
    for (let i = 0; i < plates; i += 1) {
      const py = cy - 19 - i * 10;
      g.fillStyle(0x475569, 1);
      g.fillRoundedRect(cx - 18, py, 36, 9, 2);
      g.lineStyle(1.5, 0x94a3b8, 0.9);
      g.strokeRoundedRect(cx - 18, py, 36, 9, 2);
      g.fillStyle(0x38bdf8, 0.8);
      g.fillRect(cx - 8, py + 3, 16, 3);
    }

    // Cart chassis
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(cx - 27, cy - 11, 54, 22, 6);
    g.lineStyle(2.5, this.chamberCompleted ? 0x34d399 : 0x38bdf8, 1);
    g.strokeRoundedRect(cx - 27, cy - 11, 54, 22, 6);
    // Wheels
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(cx - 16, cy + 12, 7);
    g.fillCircle(cx + 16, cy + 12, 7);
    g.lineStyle(2, 0xcbd5e1, 1);
    g.strokeCircle(cx - 16, cy + 12, 7);
    g.strokeCircle(cx + 16, cy + 12, 7);

    // Real-time Physics Vectors originating from cart center!
    // 1) Weight vector W = m*g downward
    drawVectorArrow(g, cx, cy, 0, 22 + plates * 12, 0x94a3b8, 2.5);
    // 2) Velocity vector v
    if (this.cartPhase === 'AIR' || this.cartPhase === 'RUNWAY') {
      const vx = this.cartBody.velocity.x;
      const vy = this.cartBody.velocity.y;
      drawVectorArrow(g, cx, cy, vx * 9.5, vy * 9.5, 0x22d3ee, 3.5);
    } else if (this.cartPhase === 'READY') {
      // Preview impulse vector proportional to F/m!
      const previewLen = 28 + (this.impulseN / this.massKg) * 2.2;
      drawVectorArrow(g, cx + 28, cy, Math.min(110, previewLen), -12, 0x38bdf8, 3);
    }
    // 3) Friction force vector f_r opposing motion on runway
    if (this.cartPhase === 'RUNWAY' && Math.abs(this.cartBody.velocity.x) > 0.1) {
      const fLen = Math.min(115, 22 + this.liveFrictionN * 0.42);
      drawVectorArrow(g, cx, cy + 14, -fLen, 0, 0xf59e0b, 3.5);
    }

    // Exit Airlock Door on far right
    drawAirlockDoor(g, 1142, 332, this.chamberCompleted, timeMs);

    // Sparks
    for (const s of this.sparks) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      g.fillStyle(s.color, alpha);
      g.fillCircle(s.x, s.y, 3);
    }

    // Labels
    this.surfaceLabel.setText(`PISTA DE FRENADO: ${mat.label.toUpperCase()}  ·  μ = ${mat.mu.toFixed(2)}`);
    this.cartReadoutText.setPosition(cx, cy - 34 - plates * 10);
    this.cartReadoutText.setText(
      this.cartPhase === 'READY'
        ? `${this.massKg} kg · F=${this.impulseN} N (a=${(this.impulseN / this.massKg).toFixed(1)} m/s²)`
        : `v=${this.liveSpeedMs.toFixed(1)} m/s · Ek=${this.liveKineticEnergyJ} J`
    );
    void tilt;
    void MATTER_GRAVITY_TICK;
  }

  private pushHud(force: boolean): void {
    if (!force && this.chamberCompleted) return;
    const mat = SURFACE_MATERIALS[this.surface];
    const snapshot: AlquimiaHudSnapshot = {
      chamberId: 'CAMARA_2_DINAMICA',
      chamberOrder: 2,
      chamberTitle: 'Cámara 2 — Dinámica: Fuerza, Masa y Fricción',
      physicsTopic: 'Segunda Ley de Newton (a = F/m) · Rozamiento (fᵣ = μ·m·g)',
      toolMode: this.toolMode,
      objectiveHint:
        'Ajusta Masa (Z/X), Fuerza (↑/↓) y Superficie (1/2/3 o Rayo Térmico sobre la pista) · Lanza con [E] o [Espacio]',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      labCompleted: this.bridge.completedChambers.size >= 3,
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      readouts: [
        { label: 'Masa (m)', value: `${this.massKg} kg`, accent: 'slate' },
        { label: 'Pistón (F)', value: `${this.impulseN} N`, accent: 'amber' },
        { label: 'Fricción (μ)', value: `${mat.mu.toFixed(2)} (${this.surface})`, accent: this.surface === 'HIELO' ? 'cyan' : 'amber' },
        { label: 'Velocidad', value: `${this.liveSpeedMs.toFixed(1)} m/s`, accent: 'cyan' },
        {
          label: 'Último Δx',
          value: this.lastDeltaMeters === null ? '—' : `${this.lastDeltaMeters >= 0 ? '+' : ''}${this.lastDeltaMeters} m`,
          accent: this.lastOutcome === 'TARGET' ? 'emerald' : this.lastOutcome === 'IDLE' ? 'slate' : 'rose',
        },
      ],
      chamber2: {
        massKg: this.massKg,
        impulseN: this.impulseN,
        surface: this.surface,
        isLaunching: this.cartPhase !== 'READY',
        lastOutcome: this.lastOutcome,
        lastDeltaMeters: this.lastDeltaMeters,
        liveSpeedMs: this.liveSpeedMs,
        liveKineticEnergyJ: this.liveKineticEnergyJ,
        liveFrictionN: this.liveFrictionN,
        attempts: this.attempts,
      },
      lastTelemetryLabel: this.lastTelemetryLabel,
    };
    this.bridge.callbacks.onHudUpdate(snapshot);
  }
}
