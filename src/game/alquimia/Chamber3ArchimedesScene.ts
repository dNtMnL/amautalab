import Phaser from 'phaser';
import type { AlquimiaHudSnapshot, ThermalToolMode } from '../../types/domain';
import type { AlquimiaGameBridge } from './gameBridge';
import {
  drawAirlockDoor,
  drawLaboratoryBackdrop,
  drawSteelPlatform,
  drawThermalBeam,
} from './labVisuals';
import {
  ARCHIMEDES_PHYSICS,
  computeArchimedesNetGravityFactor,
  GAME_HEIGHT,
  GAME_WIDTH,
  THERMAL_PHYSICS,
} from './physicsConstants';
import { LabScientistController } from './playerController';
import { labSound } from './soundEngine';

interface GlacierSource {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tempC: number;
  meltProgress: number; // 0 = intact ice, 1 = completely melted
  waterContribution: number;
  collider: MatterJS.BodyType | null;
}

interface DropParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: number;
}

export class Chamber3ArchimedesScene extends Phaser.Scene {
  private bridge!: AlquimiaGameBridge;
  private player!: LabScientistController;

  private balsaSphere!: MatterJS.BodyType;
  private ironSphere!: MatterJS.BodyType;
  private surfaceIceBridge: MatterJS.BodyType | null = null;

  private staticGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;

  private glacierLeft!: GlacierSource;
  private glacierRight!: GlacierSource;
  private ironIceShelf!: GlacierSource;

  private waterLevel = 0; // 0.0 -> 1.0
  private steamReserve = 0; // evaporated water that can be condensed back with Cryo!
  private tankTempC = 16;
  private surfaceFrozen = false;

  private upperSensorActive = false;
  private bottomSensorActive = false;
  private vaultUnlocked = false;
  private chamberCompleted = false;

  private chamberStartMs = 0;
  private lastHudPush = 0;
  private lastErrorLogAt = 0;
  private errorsCount = 0;
  private transitionsCount = 0;
  private toolMode: ThermalToolMode = 'THERMAL';
  private statusBanner =
    'Funde los bloques glaciares y el soporte de hielo (+120 °C) para inundar el tanque y activar ambos sensores de densidad.';
  private statusTone: AlquimiaHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private particles: DropParticle[] = [];

  private tankStatusText!: Phaser.GameObjects.Text;
  private balsaText!: Phaser.GameObjects.Text;
  private ironText!: Phaser.GameObjects.Text;
  private vaultText!: Phaser.GameObjects.Text;

  constructor() {
    super('CAMARA_3_ARQUIMEDES');
  }

  public init(data: { bridge: AlquimiaGameBridge }): void {
    this.bridge = data.bridge;
    this.toolMode = 'THERMAL';
    this.bridge.activeToolMode = 'THERMAL';
    this.waterLevel = 0;
    this.steamReserve = 0;
    this.tankTempC = 16;
    this.surfaceFrozen = false;
    this.surfaceIceBridge = null;
    this.upperSensorActive = false;
    this.bottomSensorActive = false;
    this.vaultUnlocked = false;
    this.chamberCompleted = false;
    this.chamberStartMs = Date.now();
    this.lastHudPush = 0;
    this.lastErrorLogAt = 0;
    this.errorsCount = 0;
    this.transitionsCount = 0;
    this.particles = [];
    this.statusBanner =
      'Funde los bloques glaciares y el soporte de hielo (+120 °C) para activar flotabilidad (balsa) e inmersión (hierro).';
    this.statusTone = 'info';
  }

  public create(): void {
    this.input.mouse?.disableContextMenu();
    drawLaboratoryBackdrop(this, 'CÁMARA 03 / 03', 'PRINCIPIO DE ARQUÍMEDES · DENSIDAD Y SÍNTESIS HIDRÁULICA');

    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    const addStatic = (x: number, y: number, w: number, h: number, label: string, friction = 0.08) =>
      this.matter.add.rectangle(x, y, w, h, { isStatic: true, label, friction, frictionStatic: friction });

    // Outer chamber enclosure
    addStatic(GAME_WIDTH / 2, 18, GAME_WIDTH, 36, 'ceiling');
    addStatic(GAME_WIDTH / 2, GAME_HEIGHT - 12, GAME_WIDTH, 24, 'floor_outer');
    addStatic(14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_left');
    addStatic(GAME_WIDTH - 14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_right');

    // Left observation platform (top y=290, x: 25..295)
    addStatic(160, 312, 270, 44, 'deck_left');
    // Right exit vault platform (top y=290, x: 835..1175)
    addStatic(1005, 312, 340, 44, 'deck_right');

    // Tank walls & bottom floor
    addStatic(303, 456, 24, 300, 'tank_wall_left');
    addStatic(827, 456, 24, 300, 'tank_wall_right');
    addStatic(565, 608, 548, 36, 'tank_floor'); // top at y=590

    // Upper glacier ice blocks (above tank on drainage grate)
    this.glacierLeft = {
      id: 'glaciar_izq',
      x: 455,
      y: 146,
      w: 156,
      h: 52,
      tempC: -15,
      meltProgress: 0,
      waterContribution: 0.38,
      collider: null,
    };
    this.glacierRight = {
      id: 'glaciar_der',
      x: 675,
      y: 146,
      w: 156,
      h: 52,
      tempC: -15,
      meltProgress: 0,
      waterContribution: 0.38,
      collider: null,
    };
    // Ice shelf inside tank supporting the Iron Sphere initially
    this.ironIceShelf = {
      id: 'soporte_hielo_hierro',
      x: 685,
      y: 428,
      w: 112,
      h: 22,
      tempC: -15,
      meltProgress: 0,
      waterContribution: 0.24,
      collider: addStatic(685, 428, 112, 22, 'iron_ice_shelf', 0.04),
    };

    // Sphere 1: Balsa Wood (rho = 0.35 g/cm^3 -> FLOATS!)
    this.balsaSphere = this.matter.add.circle(445, 562, 24, {
      friction: 0.05,
      frictionAir: 0.04,
      restitution: 0.15,
      density: 0.001,
      label: 'sphere_balsa',
    });
    MatterLib.Body.setInertia(this.balsaSphere, Infinity);

    // Sphere 2: Forged Iron (rho = 7.87 g/cm^3 -> SINKS!)
    this.ironSphere = this.matter.add.circle(685, 390, 24, {
      friction: 0.05,
      frictionAir: 0.025,
      restitution: 0.06,
      density: 0.008,
      label: 'sphere_iron',
    });
    MatterLib.Body.setInertia(this.ironSphere, Infinity);

    this.player = new LabScientistController(this, 130, 246);

    this.staticGraphics = this.add.graphics().setDepth(10);
    this.dynamicGraphics = this.add.graphics().setDepth(24);
    this.fxGraphics = this.add.graphics().setDepth(45);

    this.drawStaticStructure();

    const monoStyle = {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
    };

    this.add
      .text(565, 96, 'DEPÓSITO GLACIAR SUPERIOR (-15 °C) · FUNDIR CON +120 °C', {
        ...monoStyle,
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(28);

    this.add
      .text(445, 304, 'SENSOR SUPERIOR\n(FLOTABILIDAD)', {
        ...monoStyle,
        fontSize: '9px',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(28);

    this.add
      .text(685, 622, 'SENSOR DE FONDO (INMERSIÓN)', {
        ...monoStyle,
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(28);

    this.tankStatusText = this.add
      .text(565, 574, 'NIVEL H₂O: 0% · ρ_agua = 1.00 g/cm³', {
        ...monoStyle,
        color: '#e0f2fe',
        backgroundColor: '#0f172ad9',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(32);

    this.balsaText = this.add
      .text(445, 530, 'BALSA\n0.35 g/cm³', { ...monoStyle, fontSize: '10px', color: '#fde68a', align: 'center' })
      .setOrigin(0.5)
      .setDepth(32);

    this.ironText = this.add
      .text(685, 358, 'HIERRO\n7.87 g/cm³', { ...monoStyle, fontSize: '10px', color: '#cbd5e1', align: 'center' })
      .setOrigin(0.5)
      .setDepth(32);

    this.vaultText = this.add
      .text(1095, 174, 'BÓVEDA FINAL · 0/2 SENSORES', { ...monoStyle, fontSize: '10px', color: '#f87171' })
      .setOrigin(0.5)
      .setDepth(32);

    // Keys
    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => {
      this.toolMode = this.toolMode === 'CRYO' ? 'THERMAL' : 'CRYO';
      this.bridge.activeToolMode = this.toolMode;
      this.pushHud(true);
    });
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE).on('down', () => {
      this.toolMode = 'CRYO';
      this.bridge.activeToolMode = 'CRYO';
      this.pushHud(true);
    });
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO).on('down', () => {
      this.toolMode = 'THERMAL';
      this.bridge.activeToolMode = 'THERMAL';
      this.pushHud(true);
    });
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      setToolMode: (mode) => {
        this.toolMode = mode;
        this.pushHud(true);
      },
      restartChamber: () => this.restartSelf(),
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
    });

    this.bridge.emitTelemetry('CAMARA_3_ARQUIMEDES', 'SESSION_START', { chamberOrder: 3 }, 0);
    this.pushHud(true);
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'CAMARA_3_ARQUIMEDES',
      'CHAMBER_RESET',
      { waterLevelPct: Math.round(this.waterLevel * 100) },
      Date.now() - this.chamberStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private drawStaticStructure(): void {
    const g = this.staticGraphics;
    g.clear();

    // Left & Right platforms
    drawSteelPlatform(g, 160, 312, 270, 44, 0x38bdf8);
    drawSteelPlatform(g, 1005, 312, 340, 44, 0x10b981);

    // Perforated glacier drainage grate above tank
    g.fillStyle(0x334155, 1);
    g.fillRect(350, 174, 430, 10);
    g.fillStyle(0x0b1324, 1);
    for (let gx = 366; gx < 765; gx += 24) {
      g.fillRect(gx, 174, 12, 10);
    }

    // Glass Hydrostatic Tank Frame
    g.fillStyle(0x091122, 0.85);
    g.fillRect(315, 290, 500, 300);
    g.lineStyle(4, 0x475569, 1);
    g.strokeRect(315, 290, 500, 300);

    // Internal vertical guide chutes for Balsa (x=445) & Iron (x=685)
    g.lineStyle(2, 0x334155, 0.85);
    g.beginPath();
    g.moveTo(415, 316);
    g.lineTo(415, 590);
    g.moveTo(475, 316);
    g.lineTo(475, 590);
    g.moveTo(655, 316);
    g.lineTo(655, 590);
    g.moveTo(715, 316);
    g.lineTo(715, 590);
    g.strokePath();

    // Tank volume graduations
    g.lineStyle(1, 0x64748b, 0.7);
    for (let y = 320; y <= 560; y += 30) {
      g.beginPath();
      g.moveTo(315, y);
      g.lineTo(327, y);
      g.moveTo(803, y);
      g.lineTo(815, y);
      g.strokePath();
    }
  }

  private getWaterSurfaceY(): number {
    return Phaser.Math.Linear(
      ARCHIMEDES_PHYSICS.tankBottomY,
      ARCHIMEDES_PHYSICS.tankFullSurfaceY,
      Phaser.Math.Clamp(this.waterLevel, 0, 1)
    );
  }

  public update(time: number, delta: number): void {
    const dt = Math.min(delta, 33);
    const dtSec = dt / 1000;
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    this.player.update(dt, this.toolMode, {
      allowMove: !this.chamberCompleted,
      allowJump: !this.chamberCompleted,
    });

    // Thermal modulator beam (extra range in Chamber 3 to comfortably reach glaciers & tank from left deck!)
    this.fxGraphics.clear();
    const pointer = this.input.activePointer;
    if (!this.chamberCompleted && (pointer.leftButtonDown() || pointer.rightButtonDown())) {
      const mode: ThermalToolMode = pointer.rightButtonDown() ? 'THERMAL' : this.toolMode;
      this.handleThermalBeam(pointer.worldX, pointer.worldY, mode, dtSec, time);
    }

    // Apply Real Archimedes Buoyancy Physics to both spheres inside the tank!
    this.applyArchimedesBuoyancy(MatterLib, this.balsaSphere, 445, ARCHIMEDES_PHYSICS.balsaDensityGcm3, dtSec);
    this.applyArchimedesBuoyancy(MatterLib, this.ironSphere, 685, ARCHIMEDES_PHYSICS.ironDensityGcm3, dtSec);

    // Check dual hydrostatic sensors
    const prevUpper = this.upperSensorActive;
    const prevBottom = this.bottomSensorActive;

    this.upperSensorActive = this.balsaSphere.position.y <= 355 && this.waterLevel >= 0.82;
    this.bottomSensorActive = this.ironSphere.position.y >= 554 && this.ironIceShelf.meltProgress >= 0.99;

    if (!prevUpper && this.upperSensorActive) {
      labSound.playSwitchActivate();
      this.lastTelemetryLabel = 'Sensor Superior activado (Madera Balsa flota: ρ < 1.0)';
      this.bridge.emitTelemetry(
        'CAMARA_3_ARQUIMEDES',
        'PARAMETER_CHANGE',
        { sensor: 'UPPER_BUOYANCY', densityGcm3: ARCHIMEDES_PHYSICS.balsaDensityGcm3, waterLevelPct: Math.round(this.waterLevel * 100) },
        Date.now() - this.chamberStartMs
      );
      this.pushHud(true);
    }
    if (!prevBottom && this.bottomSensorActive) {
      labSound.playSwitchActivate();
      this.lastTelemetryLabel = 'Sensor de Fondo activado (Hierro se hunde: ρ > 1.0)';
      this.bridge.emitTelemetry(
        'CAMARA_3_ARQUIMEDES',
        'PARAMETER_CHANGE',
        { sensor: 'BOTTOM_PRESSURE', densityGcm3: ARCHIMEDES_PHYSICS.ironDensityGcm3, waterLevelPct: Math.round(this.waterLevel * 100) },
        Date.now() - this.chamberStartMs
      );
      this.pushHud(true);
    }

    const bothActive = this.upperSensorActive && this.bottomSensorActive;
    if (bothActive && !this.vaultUnlocked) {
      this.vaultUnlocked = true;
      labSound.playSwitchActivate();
      this.statusBanner = this.surfaceFrozen
        ? '¡Ambos sensores activos y puente de hielo listo! Cruza hacia la bóveda final.'
        : '¡Bóveda desbloqueada! Ahora congela la superficie del tanque (-20 °C) para cruzar hacia la salida.';
      this.statusTone = 'success';
      this.pushHud(true);
    }

    // Safety buoy if player drops into liquid tank water
    const pPos = this.player.getPosition();
    if (!this.surfaceFrozen && pPos.x > 315 && pPos.x < 815 && pPos.y > 325) {
      this.player.teleport(180, 245);
      this.statusBanner =
        this.waterLevel < 0.85
          ? 'Inunda completamente el tanque fundiendo los glaciares (+120 °C) y luego congela la superficie (-20 °C).'
          : 'Congela la superficie del tanque lleno con Rayo Criogénico (-20 °C) para caminar sobre el hielo.';
      this.statusTone = 'warning';
      this.pushHud(true);
    }

    // Check Exit Vault completion
    if (!this.chamberCompleted && this.vaultUnlocked && Math.hypot(pPos.x - 1095, pPos.y - 244) < 52) {
      this.completeLab();
    }

    this.updateParticles(dtSec);
    this.renderDynamicElements(time);

    if (time - this.lastHudPush > 180) {
      this.pushHud(false);
      this.lastHudPush = time;
    }
  }

  private handleThermalBeam(
    targetX: number,
    targetY: number,
    mode: ThermalToolMode,
    dtSec: number,
    timeMs: number
  ): void {
    const origin = this.player.getNozzleOrigin();
    const dx = targetX - origin.x;
    const dy = targetY - origin.y;
    const dist = Math.hypot(dx, dy);
    const maxRange = 760; // Extended range across the large hydrostatic laboratory
    const clampedDist = Math.min(dist, maxRange);
    const endX = origin.x + (dx / (dist || 1)) * clampedDist;
    const endY = origin.y + (dy / (dist || 1)) * clampedDist;

    drawThermalBeam(this.fxGraphics, origin.x, origin.y, endX, endY, mode, timeMs);
    labSound.playBeamTick(mode);

    // 1. Check hits on the 3 ice sources (Left Glacier, Right Glacier, Iron Ice Shelf)
    const sources = [this.glacierLeft, this.glacierRight, this.ironIceShelf];
    for (const src of sources) {
      if (src.meltProgress >= 1) continue;
      const inBox =
        Math.abs(endX - src.x) <= src.w / 2 + 24 && Math.abs(endY - src.y) <= src.h / 2 + 24;
      if (!inBox) continue;

      if (mode === 'THERMAL') {
        src.tempC = Math.min(24, src.tempC + 46 * dtSec);
        if (src.tempC >= 0) {
          const prevMelt = src.meltProgress;
          src.meltProgress = Math.min(1, src.meltProgress + dtSec * 0.62);
          const added = (src.meltProgress - prevMelt) * src.waterContribution;
          this.waterLevel = Math.min(1, this.waterLevel + added);

          // Falling water droplets into tank
          if (Math.random() < 0.8) {
            this.particles.push({
              x: src.x + (Math.random() - 0.5) * src.w * 0.7,
              y: src.y + src.h / 2,
              vx: (Math.random() - 0.5) * 18,
              vy: 140 + Math.random() * 80,
              life: 0,
              maxLife: 0.7,
              radius: 3.5,
              color: 0x38bdf8,
            });
          }

          if (src.meltProgress >= 1) {
            labSound.playMelt();
            this.transitionsCount += 1;
            if (src.collider) {
              this.matter.world.remove(src.collider);
              src.collider = null;
            }
            this.lastTelemetryLabel = `${src.id} fundido → nivel H₂O ${Math.round(this.waterLevel * 100)}%`;
            this.bridge.emitTelemetry(
              'CAMARA_3_ARQUIMEDES',
              'PHASE_TRANSITION',
              {
                target: src.id,
                fromState: 'SOLID',
                toState: 'LIQUID',
                waterLevelPct: Math.round(this.waterLevel * 100),
              },
              Date.now() - this.chamberStartMs
            );
            this.pushHud(true);
          }
        }
      } else {
        // Cooling already-frozen ice shelf
        if (src.id === 'soporte_hielo_hierro') {
          this.logConceptualError(
            'CONGELACION_ESFERA_SIN_FUNDIR',
            'El soporte ya es hielo sólido (-15 °C). Usa Rayo Calorífico (+120 °C) para fundirlo y liberar el hierro.'
          );
        }
      }
      return;
    }

    // 2. Check hits on Tank Water Surface / Steam Cloud (x: 315..815, y: 210..590)
    if (endX >= 315 && endX <= 815 && endY >= 210 && endY <= 590) {
      // Condense evaporated steam back to water if Cryo is aimed at tank
      if (mode === 'CRYO' && this.steamReserve > 0.01) {
        const condensed = Math.min(this.steamReserve, dtSec * 0.35);
        this.steamReserve -= condensed;
        this.waterLevel = Math.min(1, this.waterLevel + condensed);
      }

      if (this.waterLevel < 0.08) return;

      const deltaTemp = mode === 'CRYO' ? -THERMAL_PHYSICS.cryoRatePerSec * dtSec : THERMAL_PHYSICS.thermalRatePerSec * dtSec;
      this.tankTempC = Phaser.Math.Clamp(this.tankTempC + deltaTemp, THERMAL_PHYSICS.minTempC, THERMAL_PHYSICS.maxTempC);

      // Freeze surface crust at <= 0 °C
      if (this.tankTempC <= 0 && !this.surfaceFrozen) {
        if (this.waterLevel < 0.85) {
          this.logConceptualError(
            'CONGELACION_TANQUE_INCOMPLETO',
            'Congelaste el tanque antes de llenarlo. Funde todos los bloques glaciares (+120 °C) primero.'
          );
        }
        this.setSurfaceFrozen(true);
      } else if (this.tankTempC > 2 && this.surfaceFrozen) {
        this.setSurfaceFrozen(false);
      } else if (this.tankTempC >= 100 && this.waterLevel > 0.25) {
        // Evaporating tank water reduces level (conservation of mass -> stored in steamReserve!)
        const evap = Math.min(this.waterLevel - 0.2, dtSec * 0.22);
        this.waterLevel -= evap;
        this.steamReserve += evap;
        if (Math.random() < 0.65) {
          this.particles.push({
            x: 350 + Math.random() * 430,
            y: this.getWaterSurfaceY(),
            vx: (Math.random() - 0.5) * 20,
            vy: -95 - Math.random() * 45,
            life: 0,
            maxLife: 1.0,
            radius: 6,
            color: 0xe2e8f0,
          });
        }
        this.logConceptualError(
          'EVAPORACION_NIVEL_HIDRAULICO',
          'Estás evaporando el agua del tanque y reduciendo la flotabilidad. Enfría el vapor (-20 °C) para condensarlo.'
        );
      }
    }
  }

  private setSurfaceFrozen(frozen: boolean): void {
    this.surfaceFrozen = frozen;
    this.transitionsCount += 1;

    if (frozen && !this.surfaceIceBridge) {
      const surfaceY = this.getWaterSurfaceY();
      this.surfaceIceBridge = this.matter.add.rectangle(565, surfaceY + 7, 548, 18, {
        isStatic: true,
        friction: 0.02,
        frictionStatic: 0.02,
        label: 'tank_ice_crust',
      });
      labSound.playFreeze();
      this.lastTelemetryLabel = 'Superficie del tanque solidificada (puente de hielo)';
      if (this.vaultUnlocked && this.waterLevel >= 0.85) {
        this.statusBanner = '¡Puente de hielo solidificado sobre el tanque! Camina hacia la Bóveda Final abierta.';
        this.statusTone = 'success';
      }
      this.bridge.emitTelemetry(
        'CAMARA_3_ARQUIMEDES',
        'PHASE_TRANSITION',
        {
          target: 'superficie_tanque',
          fromState: 'LIQUID',
          toState: 'SOLID',
          waterLevelPct: Math.round(this.waterLevel * 100),
          vaultUnlocked: this.vaultUnlocked,
        },
        Date.now() - this.chamberStartMs
      );
    } else if (!frozen && this.surfaceIceBridge) {
      this.matter.world.remove(this.surfaceIceBridge);
      this.surfaceIceBridge = null;
      labSound.playMelt();
      this.bridge.emitTelemetry(
        'CAMARA_3_ARQUIMEDES',
        'PHASE_TRANSITION',
        { target: 'superficie_tanque', fromState: 'SOLID', toState: 'LIQUID' },
        Date.now() - this.chamberStartMs
      );
    }
    this.pushHud(true);
  }

  private applyArchimedesBuoyancy(
    MatterLib: typeof MatterJS,
    sphere: MatterJS.BodyType,
    guideX: number,
    densityGcm3: number,
    dtSec: number
  ): void {
    const r = 24;
    const waterY = this.getWaterSurfaceY();

    // Keep sphere smoothly aligned inside its vertical glass guide chute
    const nextX = Phaser.Math.Linear(sphere.position.x, guideX, 0.3);
    if (Math.abs(sphere.position.x - guideX) > 0.5) {
      MatterLib.Body.setPosition(sphere, { x: nextX, y: sphere.position.y });
      MatterLib.Body.setVelocity(sphere, { x: 0, y: sphere.velocity.y });
    }

    // Compute submerged fraction [0..1]
    const bottomOfSphere = sphere.position.y + r;
    const topOfSphere = sphere.position.y - r;
    let submerged = 0;
    if (this.waterLevel > 0.02 && bottomOfSphere > waterY) {
      submerged = Phaser.Math.Clamp((bottomOfSphere - waterY) / (2 * r), 0, 1);
    }

    if (submerged > 0) {
      const netGravityFactor = computeArchimedesNetGravityFactor(densityGcm3, submerged);
      // Matter.js applies +0.2778 px/tick^2 gravity automatically.
      // Add buoyancy compensation so net vertical acceleration matches (1 - rho_w * sub / rho_body) * g!
      const upwardBuoyancyVy = (1 - netGravityFactor) * 0.2778 * (dtSec * 60);
      const dampedVy = (sphere.velocity.y - upwardBuoyancyVy) * 0.92;
      MatterLib.Body.setVelocity(sphere, { x: 0, y: Phaser.Math.Clamp(dampedVy, -4.8, 5.5) });

      // Keep floating Balsa sphere cleanly tucked right under upper sensor ceiling (y=328)
      if (densityGcm3 < ARCHIMEDES_PHYSICS.waterDensityGcm3 && topOfSphere < 312) {
        MatterLib.Body.setPosition(sphere, { x: guideX, y: 312 + r });
        MatterLib.Body.setVelocity(sphere, { x: 0, y: 0 });
      }
    }
  }

  private logConceptualError(errorCode: string, bannerText: string): void {
    const now = this.time.now;
    this.statusBanner = bannerText;
    this.statusTone = 'warning';
    if (now - this.lastErrorLogAt < 2500) return;
    this.lastErrorLogAt = now;
    this.errorsCount += 1;
    labSound.playErrorBuzz();
    this.lastTelemetryLabel = `Alerta conceptual: ${errorCode}`;
    this.bridge.emitTelemetry(
      'CAMARA_3_ARQUIMEDES',
      'CONCEPTUAL_ERROR',
      { errorCode, waterLevelPct: Math.round(this.waterLevel * 100), tankTempC: Math.round(this.tankTempC) },
      Date.now() - this.chamberStartMs
    );
    this.pushHud(true);
  }

  private completeLab(): void {
    this.chamberCompleted = true;
    const durationMs = Date.now() - this.chamberStartMs;
    this.bridge.markChamberCompleted('CAMARA_3_ARQUIMEDES');
    labSound.playChamberComplete();
    this.statusBanner = '¡Laboratorio Alquimia Elementa completado! Evidencias CNEB sincronizadas con el Panel Docente.';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Laboratorio completo · Evidencia CNEB final enviada';

    this.bridge.emitTelemetry(
      'CAMARA_3_ARQUIMEDES',
      'CHAMBER_COMPLETED',
      {
        attempts: Math.max(1, this.errorsCount + 1),
        errorsCount: this.errorsCount,
        transitionsCount: this.transitionsCount,
        waterLevelPct: Math.round(this.waterLevel * 100),
      },
      durationMs
    );

    this.bridge.emitTelemetry(
      'CAMARA_3_ARQUIMEDES',
      'LAB_COMPLETED',
      {
        completedChambersCount: this.bridge.completedChambers.size,
        totalDurationMs: Date.now() - this.bridge.labStartTimestamp,
      },
      Date.now() - this.bridge.labStartTimestamp
    );

    this.pushHud(true);
    this.time.delayedCall(900, () => {
      this.bridge.notifyLabCompleted();
    });
  }

  private updateParticles(dtSec: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
    }
  }

  private renderDynamicElements(timeMs: number): void {
    const g = this.dynamicGraphics;
    g.clear();

    // Draw liquid water inside tank
    const waterY = this.getWaterSurfaceY();
    if (this.waterLevel > 0.01) {
      const waterH = ARCHIMEDES_PHYSICS.tankBottomY - waterY;
      g.fillStyle(0x0284c7, 0.48);
      g.fillRect(317, waterY, 496, waterH);

      if (this.surfaceFrozen) {
        // Gleaming ice crust across the tank surface (rho_ice = 0.92 floats on water!)
        g.fillStyle(0x38bdf8, 0.88);
        g.fillRoundedRect(314, waterY - 2, 502, 20, 4);
        g.fillStyle(0xe0f2fe, 0.8);
        g.fillRect(322, waterY + 1, 486, 4);
      } else {
        g.lineStyle(3, 0x38bdf8, 0.9);
        g.beginPath();
        for (let wx = 319; wx <= 811; wx += 16) {
          const wy = waterY + Math.sin(wx * 0.05 + timeMs * 0.006) * 3;
          if (wx === 319) g.moveTo(wx, wy);
          else g.lineTo(wx, wy);
        }
        g.strokePath();
      }
    }

    // Steam reserve haze if water was evaporated
    if (this.steamReserve > 0.02) {
      g.fillStyle(0xe2e8f0, Math.min(0.32, this.steamReserve * 0.55));
      g.fillRoundedRect(330, 215, 470, 70, 18);
    }

    // Draw Upper Glacier Blocks & Iron Ice Shelf (shrinking visibly as they melt!)
    for (const src of [this.glacierLeft, this.glacierRight, this.ironIceShelf]) {
      if (src.meltProgress >= 1) continue;
      const scale = 1 - src.meltProgress * 0.78;
      const w = src.w * scale;
      const h = src.h * scale;
      g.fillStyle(0x38bdf8, 0.82);
      g.fillRoundedRect(src.x - w / 2, src.y - h / 2, w, h, 6);
      g.lineStyle(2, 0xe0f2fe, 0.9);
      g.strokeRoundedRect(src.x - w / 2, src.y - h / 2, w, h, 6);
    }

    // Upper Buoyancy Sensor pad (x=445, y=318)
    g.fillStyle(this.upperSensorActive ? 0x10b981 : 0x334155, 1);
    g.fillRoundedRect(418, 314, 54, 12, 4);
    g.lineStyle(2, this.upperSensorActive ? 0x6ee7b7 : 0xf59e0b, 1);
    g.strokeRoundedRect(418, 314, 54, 12, 4);

    // Bottom Pressure Sensor pad (x=685, y=582)
    g.fillStyle(this.bottomSensorActive ? 0x10b981 : 0x334155, 1);
    g.fillRoundedRect(658, 580, 54, 10, 3);
    g.lineStyle(2, this.bottomSensorActive ? 0x6ee7b7 : 0xf59e0b, 1);
    g.strokeRoundedRect(658, 580, 54, 10, 3);

    // Dual conduit indicator cables to Exit Vault
    g.lineStyle(3, this.upperSensorActive ? 0x10b981 : 0x334155, 0.9);
    g.beginPath();
    g.moveTo(445, 314);
    g.lineTo(445, 250);
    g.lineTo(1060, 250);
    g.strokePath();

    g.lineStyle(3, this.bottomSensorActive ? 0x10b981 : 0x334155, 0.9);
    g.beginPath();
    g.moveTo(685, 590);
    g.lineTo(685, 610);
    g.lineTo(848, 610);
    g.lineTo(848, 262);
    g.lineTo(1060, 262);
    g.strokePath();

    // Draw Balsa Wood Sphere (golden warm wood)
    const bx = this.balsaSphere.position.x;
    const by = this.balsaSphere.position.y;
    g.fillStyle(0xd97706, 1);
    g.fillCircle(bx, by, 24);
    g.fillStyle(0xfbbf24, 0.85);
    g.fillCircle(bx - 5, by - 5, 14);
    g.lineStyle(2.5, this.upperSensorActive ? 0x34d399 : 0xfef3c7, 1);
    g.strokeCircle(bx, by, 24);

    // Draw Forged Iron Sphere (heavy dark metallic)
    const ix = this.ironSphere.position.x;
    const iy = this.ironSphere.position.y;
    g.fillStyle(0x334155, 1);
    g.fillCircle(ix, iy, 24);
    g.fillStyle(0x64748b, 0.85);
    g.fillCircle(ix - 6, iy - 6, 12);
    g.lineStyle(2.5, this.bottomSensorActive ? 0x34d399 : 0x94a3b8, 1);
    g.strokeCircle(ix, iy, 24);

    // Exit Vault Airlock Door
    drawAirlockDoor(g, 1095, 244, this.vaultUnlocked, timeMs);

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      g.fillStyle(p.color, alpha);
      g.fillCircle(p.x, p.y, p.radius);
    }

    // Update dynamic text positions & statuses
    this.balsaText.setPosition(bx, by - 36);
    this.ironText.setPosition(ix, iy - 36);
    const activeCount = (this.upperSensorActive ? 1 : 0) + (this.bottomSensorActive ? 1 : 0);
    this.vaultText.setText(this.vaultUnlocked ? 'BÓVEDA DESBLOQUEADA →' : `BÓVEDA FINAL · ${activeCount}/2 SENSORES`);
    this.vaultText.setColor(this.vaultUnlocked ? '#34d399' : '#f87171');
    this.tankStatusText.setText(
      `NIVEL H₂O: ${Math.round(this.waterLevel * 100)}% · T = ${Math.round(this.tankTempC)} °C · ${
        this.surfaceFrozen ? 'SUPERFICIE CONGELADA' : 'ρ_agua = 1.00 g/cm³'
      }`
    );
  }

  private pushHud(force: boolean): void {
    if (!force && this.chamberCompleted) return;
    const snapshot: AlquimiaHudSnapshot = {
      chamberId: 'CAMARA_3_ARQUIMEDES',
      chamberOrder: 3,
      chamberTitle: 'Cámara 3 — Arquímedes, Densidad y Síntesis',
      physicsTopic: 'ρ_balsa (0.35) < ρ_agua (1.00) < ρ_hierro (7.87)',
      toolMode: this.toolMode,
      objectiveHint:
        'Clic izq./der.: +120 °C funde glaciares y soporte · -20 °C congela superficie del tanque lleno para cruzar · Q: alternar',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      labCompleted: this.bridge.completedChambers.size >= 3,
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      readouts: [
        { label: 'Nivel Tanque', value: `${Math.round(this.waterLevel * 100)}%`, accent: 'cyan' },
        { label: 'Balsa (0.35)', value: this.upperSensorActive ? 'FLOTA ✓' : 'ESPERANDO', accent: this.upperSensorActive ? 'emerald' : 'amber' },
        { label: 'Hierro (7.87)', value: this.bottomSensorActive ? 'FONDO ✓' : 'BLOQUEADO', accent: this.bottomSensorActive ? 'emerald' : 'slate' },
        { label: 'Superficie', value: this.surfaceFrozen ? 'HIELO ✓' : 'LÍQUIDO', accent: this.surfaceFrozen ? 'cyan' : 'slate' },
      ],
      chamber2: {
        massKg: 25,
        impulseN: 250,
        surface: 'MADERA',
        isLaunching: false,
        lastOutcome: 'IDLE',
        lastDeltaMeters: null,
        liveSpeedMs: 0,
        liveKineticEnergyJ: 0,
        liveFrictionN: 0,
        attempts: 0,
      },
      lastTelemetryLabel: this.lastTelemetryLabel,
    };
    this.bridge.callbacks.onHudUpdate(snapshot);
  }
}
