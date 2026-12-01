import Phaser from 'phaser';
import type { AlquimiaHudSnapshot, ThermalToolMode } from '../../types/domain';
import type { AlquimiaGameBridge } from './gameBridge';
import {
  drawAirlockDoor,
  drawLaboratoryBackdrop,
  drawSteelPlatform,
  drawThermalBeam,
} from './labVisuals';
import { GAME_HEIGHT, GAME_WIDTH, THERMAL_PHYSICS } from './physicsConstants';
import { LabScientistController } from './playerController';
import { labSound } from './soundEngine';

type MatterPhase = 'SOLID' | 'LIQUID' | 'GAS';

interface ThermalBasin {
  id: 'poza_1' | 'caldera_2';
  x: number;
  y: number;
  w: number;
  h: number;
  tempC: number;
  phase: MatterPhase;
  solidBody: MatterJS.BodyType | null;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: number;
}

export class Chamber1ThermodynamicsScene extends Phaser.Scene {
  private bridge!: AlquimiaGameBridge;
  private player!: LabScientistController;
  private cubeBody!: MatterJS.BodyType;
  private elevatorBody!: MatterJS.BodyType;

  private worldGraphics!: Phaser.GameObjects.Graphics;
  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;

  private basin1Label!: Phaser.GameObjects.Text;
  private basin2Label!: Phaser.GameObjects.Text;
  private switchLabel!: Phaser.GameObjects.Text;
  private doorLabel!: Phaser.GameObjects.Text;

  private basin1!: ThermalBasin;
  private basin2!: ThermalBasin;

  private elevatorY = 492;
  private switchActivated = false;
  private basin1WasFrozen = false;
  private chamberCompleted = false;
  private chamberStartMs = 0;
  private lastHudPush = 0;
  private lastErrorLogAt = 0;
  private transitionsCount = 0;
  private errorsCount = 0;
  private lastTelemetryLabel: string | null = null;
  private statusBanner = 'Congela la poza (-20 °C) para deslizar el cubo conductor al interruptor.';
  private statusTone: AlquimiaHudSnapshot['statusTone'] = 'info';

  private toolMode: ThermalToolMode = 'CRYO';
  private particles: FloatingParticle[] = [];

  private keyQ!: Phaser.Input.Keyboard.Key;
  private key1!: Phaser.Input.Keyboard.Key;
  private key2!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('CAMARA_1_ESTADOS');
  }

  public init(data: { bridge: AlquimiaGameBridge }): void {
    this.bridge = data.bridge;
    this.toolMode = this.bridge.activeToolMode;
    this.elevatorY = 492;
    this.switchActivated = false;
    this.basin1WasFrozen = false;
    this.chamberCompleted = false;
    this.chamberStartMs = Date.now();
    this.lastHudPush = 0;
    this.lastErrorLogAt = 0;
    this.transitionsCount = 0;
    this.errorsCount = 0;
    this.particles = [];
    this.statusBanner = 'Congela la poza (-20 °C) para cruzar con el cubo conductor hacia el interruptor.';
    this.statusTone = 'info';
  }

  public create(): void {
    this.input.mouse?.disableContextMenu();
    drawLaboratoryBackdrop(this, 'CÁMARA 01 / 03', 'TERMODINÁMICA Y CAMBIOS DE ESTADO');

    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    // Boundary walls
    const addStatic = (x: number, y: number, w: number, h: number, label: string, friction = 0.08) =>
      this.matter.add.rectangle(x, y, w, h, { isStatic: true, label, friction, frictionStatic: friction });

    addStatic(GAME_WIDTH / 2, 18, GAME_WIDTH, 36, 'ceiling');
    addStatic(GAME_WIDTH / 2, GAME_HEIGHT - 12, GAME_WIDTH, 24, 'floor_outer');
    addStatic(14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_left');
    addStatic(GAME_WIDTH - 14, GAME_HEIGHT / 2, 28, GAME_HEIGHT, 'wall_right');

    // Laboratory platforms
    addStatic(135, 530, 220, 60, 'deck_left', 0.12); // top y=500, x=25..245
    addStatic(670, 530, 190, 60, 'deck_center', 0.12); // top y=500, x=575..765
    addStatic(1080, 270, 190, 40, 'deck_upper_exit', 0.12); // top y=250, x=985..1175

    // Tank walls below decks
    addStatic(410, 636, 330, 28, 'basin1_bottom');
    addStatic(875, 636, 220, 28, 'basin2_bottom');
    addStatic(998, 455, 26, 360, 'shaft_right_wall', 0.02);

    // Thermal basins
    this.basin1 = {
      id: 'poza_1',
      x: 410,
      y: 562,
      w: 330,
      h: 120,
      tempC: 22,
      phase: 'LIQUID',
      solidBody: null,
    };

    this.basin2 = {
      id: 'caldera_2',
      x: 875,
      y: 586,
      w: 220,
      h: 72,
      tempC: 24,
      phase: 'LIQUID',
      solidBody: null,
    };

    // Pneumatic Elevator platform above Basin 2
    this.elevatorBody = this.matter.add.rectangle(875, this.elevatorY, 136, 22, {
      isStatic: true,
      label: 'steam_elevator',
      friction: 0.2,
    });

    // Conductive alloy cube on left deck
    this.cubeBody = this.matter.add.rectangle(195, 468, 42, 42, {
      chamfer: { radius: 6 },
      density: 0.0014,
      friction: 0.02,
      frictionStatic: 0.01,
      frictionAir: 0.008,
      restitution: 0.05,
      label: 'conductive_cube',
    });
    MatterLib.Body.setInertia(this.cubeBody, Infinity);

    this.player = new LabScientistController(this, 96, 455);

    this.worldGraphics = this.add.graphics().setDepth(10);
    this.dynamicGraphics = this.add.graphics().setDepth(24);
    this.fxGraphics = this.add.graphics().setDepth(45);

    this.drawStaticStructure();

    // Diegetic in-world labels
    const badgeStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e0f2fe',
      backgroundColor: '#0f172ad9',
      padding: { x: 8, y: 4 },
    };

    this.basin1Label = this.add.text(410, 586, 'POZA H₂O · 22 °C · LÍQUIDO', badgeStyle).setOrigin(0.5).setDepth(30);
    this.basin2Label = this.add.text(875, 596, 'CALDERA H₂O · 24 °C · LÍQUIDO', badgeStyle).setOrigin(0.5).setDepth(30);
    this.switchLabel = this.add
      .text(655, 466, 'SENSOR DE PRESIÓN A', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.doorLabel = this.add
      .text(1118, 140, 'ESCLUSA BLOQUEADA', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f87171',
      })
      .setOrigin(0.5)
      .setDepth(30);

    // Subtle diegetic hints near elements
    this.add
      .text(195, 412, 'CUBO CONDUCTOR', {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(15);

    // Keys
    const kb = this.input.keyboard!;
    this.keyQ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.key1 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
    this.key2 = kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
    this.keyR = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);

    this.keyQ.on('down', () => {
      this.toolMode = this.toolMode === 'CRYO' ? 'THERMAL' : 'CRYO';
      this.bridge.activeToolMode = this.toolMode;
      this.pushHud(true);
    });
    this.key1.on('down', () => {
      this.toolMode = 'CRYO';
      this.bridge.activeToolMode = 'CRYO';
      this.pushHud(true);
    });
    this.key2.on('down', () => {
      this.toolMode = 'THERMAL';
      this.bridge.activeToolMode = 'THERMAL';
      this.pushHud(true);
    });
    this.keyR.on('down', () => this.restartSelf());

    // Register React HUD commands
    this.bridge.registerSceneCommands({
      setToolMode: (mode) => {
        this.toolMode = mode;
        this.pushHud(true);
      },
      restartChamber: () => this.restartSelf(),
      goToChamber: (chamberId) => this.scene.start(chamberId, { bridge: this.bridge }),
    });

    this.bridge.emitTelemetry('CAMARA_1_ESTADOS', 'SESSION_START', { chamberOrder: 1 }, 0);
    this.pushHud(true);
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'CAMARA_1_ESTADOS',
      'CHAMBER_RESET',
      { elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000) },
      Date.now() - this.chamberStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private drawStaticStructure(): void {
    const g = this.worldGraphics;
    g.clear();

    // Decks
    drawSteelPlatform(g, 135, 530, 220, 60, 0x38bdf8);
    drawSteelPlatform(g, 670, 530, 190, 60, 0x38bdf8);
    drawSteelPlatform(g, 1080, 270, 190, 40, 0x10b981);

    // Shaft wall
    drawSteelPlatform(g, 998, 455, 26, 360, 0x64748b);

    // Basin casings
    g.fillStyle(0x0f172a, 0.9);
    g.fillRect(245, 502, 330, 132);
    g.fillRect(765, 548, 220, 86);
    g.lineStyle(2, 0x334155, 1);
    g.strokeRect(245, 502, 330, 132);
    g.strokeRect(765, 548, 220, 86);

    // Vertical guide rails for steam elevator
    g.lineStyle(4, 0x334155, 0.9);
    g.beginPath();
    g.moveTo(815, 240);
    g.lineTo(815, 548);
    g.moveTo(935, 240);
    g.lineTo(935, 548);
    g.strokePath();

    // Height ruler marks on elevator shaft
    g.lineStyle(1, 0x475569, 0.7);
    for (let ry = 260; ry <= 520; ry += 26) {
      g.beginPath();
      g.moveTo(806, ry);
      g.lineTo(814, ry);
      g.moveTo(936, ry);
      g.lineTo(944, ry);
      g.strokePath();
    }
  }

  public update(time: number, delta: number): void {
    const dt = Math.min(delta, 33);
    const dtSec = dt / 1000;
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    // Determine updraft force if player is inside steam column above Basin 2
    const pPos = this.player.getPosition();
    const inSteamColumn =
      this.basin2.phase === 'GAS' && pPos.x > 790 && pPos.x < 960 && pPos.y > 235 && pPos.y < 548;

    this.player.update(dt, this.toolMode, {
      allowMove: !this.chamberCompleted,
      allowJump: !this.chamberCompleted,
      updraftForce: inSteamColumn ? 0.55 : 0,
    });

    // Responsive pushing of the conductive cube when player walks into it or presses E nearby
    if (!this.switchActivated) {
      const dxCube = this.cubeBody.position.x - pPos.x;
      const dyCube = Math.abs(this.cubeBody.position.y - pPos.y);
      if (Math.abs(dxCube) < 46 && dyCube < 34) {
        const pushDir = Math.sign(dxCube) || 1;
        const playerMovingToward = Math.sign(this.player.body.velocity.x) === pushDir && Math.abs(this.player.body.velocity.x) > 0.5;
        if (playerMovingToward || this.keyE.isDown) {
          const boost = this.basin1.phase === 'SOLID' ? 5.2 : 3.2;
          MatterLib.Body.setVelocity(this.cubeBody, {
            x: Phaser.Math.Linear(this.cubeBody.velocity.x, pushDir * boost, 0.22),
            y: this.cubeBody.velocity.y,
          });
        }
      }
    }

    // Handle thermal modulator firing
    this.fxGraphics.clear();
    const pointer = this.input.activePointer;
    const firingRight = pointer.rightButtonDown();
    const firingLeft = pointer.leftButtonDown();
    if (!this.chamberCompleted && (firingLeft || firingRight)) {
      const beamMode: ThermalToolMode = firingRight ? 'THERMAL' : this.toolMode;
      this.handleThermalBeam(pointer.worldX, pointer.worldY, beamMode, dtSec, time);
    }

    // Check water hazards (Basin 1 & Basin 2)
    this.checkWaterHazards(MatterLib);

    // Check Pressure Switch A activation
    if (!this.switchActivated) {
      const cx = this.cubeBody.position.x;
      const cy = this.cubeBody.position.y;
      if (Math.abs(cx - 655) < 42 && cy > 450 && cy < 508) {
        this.switchActivated = true;
        MatterLib.Body.setPosition(this.cubeBody, { x: 655, y: 477 });
        MatterLib.Body.setVelocity(this.cubeBody, { x: 0, y: 0 });
        MatterLib.Body.setStatic(this.cubeBody, true);
        labSound.playSwitchActivate();
        this.statusBanner =
          this.basin2.phase === 'GAS'
            ? '¡Interruptor A activo y vapor listo! Sube por el elevador hacia la esclusa verde.'
            : '¡Interruptor A activado! Ahora calienta la caldera (+120 °C) para generar vapor ascendente.';
        this.statusTone = 'success';
        this.lastTelemetryLabel = 'Interruptor de presión A energizado';
        this.bridge.emitTelemetry(
          'CAMARA_1_ESTADOS',
          'PARAMETER_CHANGE',
          { milestone: 'INTERRUPTOR_A_ACTIVO', cubeGlidedOnIce: this.basin1.phase === 'SOLID' },
          Date.now() - this.chamberStartMs
        );
        this.pushHud(true);
      }
    }

    // Move pneumatic elevator smoothly based on Basin 2 phase
    const targetElevatorY = this.basin2.phase === 'GAS' ? 256 : 492;
    const prevElevY = this.elevatorY;
    if (Math.abs(this.elevatorY - targetElevatorY) > 0.6) {
      const speed = this.basin2.phase === 'GAS' ? 145 : 110;
      const step = Math.sign(targetElevatorY - this.elevatorY) * Math.min(Math.abs(targetElevatorY - this.elevatorY), speed * dtSec);
      this.elevatorY += step;
      MatterLib.Body.setPosition(this.elevatorBody, { x: 875, y: this.elevatorY });

      // Carry player smoothly if standing on the elevator
      const deltaY = this.elevatorY - prevElevY;
      if (
        Math.abs(pPos.x - 875) < 76 &&
        Math.abs(pPos.y + 27 - prevElevY) < 24 &&
        deltaY < 0
      ) {
        MatterLib.Body.setPosition(this.player.body, {
          x: pPos.x,
          y: pPos.y + deltaY,
        });
      }
    }

    // Spawn ambient steam particles when Basin 2 is boiling
    if (this.basin2.phase === 'GAS' && Math.random() < 0.72) {
      this.particles.push({
        x: 795 + Math.random() * 160,
        y: 552,
        vx: (Math.random() - 0.5) * 18,
        vy: -135 - Math.random() * 85,
        life: 0,
        maxLife: 1.55 + Math.random() * 0.45,
        radius: 6 + Math.random() * 8,
        color: 0xe2e8f0,
      });
    }
    if (this.basin1.phase === 'GAS' && Math.random() < 0.45) {
      this.particles.push({
        x: 265 + Math.random() * 290,
        y: 545,
        vx: (Math.random() - 0.5) * 20,
        vy: -90 - Math.random() * 40,
        life: 0,
        maxLife: 1.1,
        radius: 5 + Math.random() * 6,
        color: 0xcbd5e1,
      });
    }

    // Check Airlock Exit Portal completion
    if (!this.chamberCompleted && this.switchActivated) {
      if (Math.hypot(pPos.x - 1118, pPos.y - 210) < 48) {
        this.completeChamber();
      }
    }

    // Update & render dynamic laboratory elements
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
    const clampedDist = Math.min(dist, THERMAL_PHYSICS.beamMaxRangePx);
    const endX = origin.x + (dx / (dist || 1)) * clampedDist;
    const endY = origin.y + (dy / (dist || 1)) * clampedDist;

    drawThermalBeam(this.fxGraphics, origin.x, origin.y, endX, endY, mode, timeMs);
    labSound.playBeamTick(mode);

    // Spark particles at impact point
    if (Math.random() < 0.65) {
      this.particles.push({
        x: endX,
        y: endY,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 90 - 20,
        life: 0,
        maxLife: 0.32,
        radius: 2.5 + Math.random() * 2.5,
        color: mode === 'CRYO' ? 0x67e8f9 : 0xfb923c,
      });
    }

    // Check hits against Basin 1 and Basin 2
    for (const basin of [this.basin1, this.basin2]) {
      const hitX = endX >= basin.x - basin.w / 2 - 18 && endX <= basin.x + basin.w / 2 + 18;
      const hitY = endY >= basin.y - basin.h / 2 - 26 && endY <= basin.y + basin.h / 2 + 16;
      if (hitX && hitY) {
        this.applyThermalTransfer(basin, mode, dtSec);
      }
    }
  }

  private applyThermalTransfer(basin: ThermalBasin, mode: ThermalToolMode, dtSec: number): void {
    const deltaTemp = mode === 'CRYO' ? -THERMAL_PHYSICS.cryoRatePerSec * dtSec : THERMAL_PHYSICS.thermalRatePerSec * dtSec;
    basin.tempC = Phaser.Math.Clamp(basin.tempC + deltaTemp, THERMAL_PHYSICS.minTempC, THERMAL_PHYSICS.maxTempC);

    const prevPhase = basin.phase;
    let nextPhase: MatterPhase = 'LIQUID';
    if (basin.tempC <= THERMAL_PHYSICS.freezeThresholdC) {
      nextPhase = 'SOLID';
    } else if (basin.tempC >= THERMAL_PHYSICS.boilThresholdC) {
      nextPhase = 'GAS';
    }

    if (nextPhase !== prevPhase) {
      basin.phase = nextPhase;
      this.transitionsCount += 1;
      this.syncBasinCollider(basin);

      if (nextPhase === 'SOLID') labSound.playFreeze();
      else if (nextPhase === 'GAS') labSound.playSteam();
      else labSound.playMelt();

      this.lastTelemetryLabel = `${basin.id}: ${prevPhase} → ${nextPhase} (${Math.round(basin.tempC)} °C)`;
      this.bridge.emitTelemetry(
        'CAMARA_1_ESTADOS',
        'PHASE_TRANSITION',
        {
          target: basin.id,
          fromState: prevPhase,
          toState: nextPhase,
          tempC: Math.round(basin.tempC),
        },
        Date.now() - this.chamberStartMs
      );

      // Pedagogical status + stealth conceptual error detection
      if (basin.id === 'poza_1' && nextPhase === 'SOLID') {
        this.basin1WasFrozen = true;
        this.statusBanner = '¡Puente de hielo solidificado (≤ 0 °C)! Empuja el cubo conductor sobre el hielo hasta el sensor A.';
        this.statusTone = 'success';
      } else if (basin.id === 'poza_1' && nextPhase === 'GAS' && !this.switchActivated) {
        this.logConceptualError('FUSION_PREMATURA_PUENTE', 'Vaporizaste la poza principal: necesitas un puente sólido (≤ 0 °C) para el cubo.');
      } else if (basin.id === 'caldera_2' && nextPhase === 'GAS') {
        this.statusBanner = this.switchActivated
          ? '¡Vapor generado (≥ 100 °C)! Sube por el elevador neumático hasta la esclusa verde.'
          : '¡Elevador de vapor activo (≥ 100 °C)! Recuerda también activar el Sensor de Presión A con el cubo.';
        this.statusTone = 'success';
      } else if (basin.id === 'caldera_2' && nextPhase === 'SOLID') {
        this.logConceptualError(
          'CONGELACION_EN_CALDERA',
          'Congelaste la caldera: el hielo bloquea la expansión. Aplica Rayo Calorífico (+120 °C) para producir vapor.'
        );
      }
      this.pushHud(true);
    }
  }

  private syncBasinCollider(basin: ThermalBasin): void {
    if (basin.phase === 'SOLID' && !basin.solidBody) {
      const topY = basin.id === 'poza_1' ? 512 : 558;
      basin.solidBody = this.matter.add.rectangle(basin.x, topY, basin.w + 4, 24, {
        isStatic: true,
        friction: 0.008,
        frictionStatic: 0.008,
        label: `${basin.id}_ice_bridge`,
      });
    } else if (basin.phase !== 'SOLID' && basin.solidBody) {
      this.matter.world.remove(basin.solidBody);
      basin.solidBody = null;
    }
  }

  private checkWaterHazards(MatterLib: typeof MatterJS): void {
    const pPos = this.player.getPosition();

    // Player falls into Basin 1 while liquid/gas
    if (this.basin1.phase !== 'SOLID' && pPos.x > 250 && pPos.x < 570 && pPos.y > 532) {
      this.player.teleport(105, 455);
      this.logConceptualError(
        'CAIDA_EN_AGUA_LIQUIDA',
        'El agua líquida no soporta el peso. Solidifícala con el Rayo Criogénico (-20 °C) primero.'
      );
    }

    // Player falls into Basin 2 water while liquid
    if (this.basin2.phase === 'LIQUID' && pPos.x > 770 && pPos.x < 980 && pPos.y > 565) {
      this.player.teleport(640, 455);
      this.logConceptualError(
        'CAIDA_EN_AGUA_LIQUIDA',
        'Usa el Rayo Calorífico (+120 °C) sobre la caldera para elevar la plataforma con vapor.'
      );
    }

    // Cube falls into Basin 1 while not solid
    if (!this.switchActivated && this.basin1.phase !== 'SOLID') {
      const cx = this.cubeBody.position.x;
      const cy = this.cubeBody.position.y;
      if (cx > 252 && cx < 570 && cy > 530) {
        MatterLib.Body.setPosition(this.cubeBody, { x: 195, y: 465 });
        MatterLib.Body.setVelocity(this.cubeBody, { x: 0, y: 0 });
        this.logConceptualError(
          this.basin1WasFrozen ? 'FUSION_PREMATURA_PUENTE' : 'CAIDA_EN_AGUA_LIQUIDA',
          'El cubo cayó al agua. Mantén la poza congelada (≤ 0 °C) hasta que alcance el interruptor.'
        );
      }
    }
  }

  private logConceptualError(errorCode: string, bannerText: string): void {
    const now = this.time.now;
    this.statusBanner = bannerText;
    this.statusTone = 'warning';
    if (now - this.lastErrorLogAt < 2400) return;
    this.lastErrorLogAt = now;
    this.errorsCount += 1;
    labSound.playErrorBuzz();
    this.lastTelemetryLabel = `Alerta conceptual: ${errorCode}`;
    this.bridge.emitTelemetry(
      'CAMARA_1_ESTADOS',
      'CONCEPTUAL_ERROR',
      { errorCode, basin1TempC: Math.round(this.basin1.tempC), basin2TempC: Math.round(this.basin2.tempC) },
      Date.now() - this.chamberStartMs
    );
    this.pushHud(true);
  }

  private completeChamber(): void {
    this.chamberCompleted = true;
    const durationMs = Date.now() - this.chamberStartMs;
    this.bridge.markChamberCompleted('CAMARA_1_ESTADOS');
    labSound.playChamberComplete();
    this.statusBanner = '¡Cámara 1 superada! Accediendo a Cámara 2: Dinámica Newtoniana...';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Cámara 1 completada · Evidencia CNEB registrada';

    this.bridge.emitTelemetry(
      'CAMARA_1_ESTADOS',
      'CHAMBER_COMPLETED',
      {
        attempts: Math.max(1, this.errorsCount + 1),
        errorsCount: this.errorsCount,
        transitionsCount: this.transitionsCount,
      },
      durationMs
    );
    this.pushHud(true);

    this.time.delayedCall(1250, () => {
      this.scene.start('CAMARA_2_DINAMICA', { bridge: this.bridge });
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

    // Render Basin 1 & Basin 2 fluid / ice / steam
    this.renderBasin(g, this.basin1, 502, 126, timeMs);
    this.renderBasin(g, this.basin2, 548, 80, timeMs);

    // Energy conduit wire from Switch A -> Exit Door
    const wireColor = this.switchActivated ? 0x10b981 : 0x334155;
    g.lineStyle(3.5, wireColor, this.switchActivated ? 0.95 : 0.7);
    g.beginPath();
    g.moveTo(655, 504);
    g.lineTo(655, 520);
    g.lineTo(750, 520);
    g.lineTo(750, 210);
    g.lineTo(1080, 210);
    g.strokePath();

    // Pressure Switch A pad
    const swColor = this.switchActivated ? 0x10b981 : 0xf59e0b;
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(618, 492, 74, 10, 3);
    g.fillStyle(swColor, 0.95);
    g.fillRoundedRect(624, this.switchActivated ? 495 : 490, 62, 6, 2);

    // Pneumatic Elevator Platform
    drawSteelPlatform(g, 875, this.elevatorY, 136, 22, this.basin2.phase === 'GAS' ? 0xf97316 : 0x64748b);
    // Piston strut beneath elevator
    g.fillStyle(0x475569, 0.85);
    g.fillRect(867, this.elevatorY + 11, 16, Math.max(0, 550 - (this.elevatorY + 11)));

    // Conductive Cube
    const cx = this.cubeBody.position.x;
    const cy = this.cubeBody.position.y;
    g.fillStyle(0x0f172a, 1);
    g.fillRoundedRect(cx - 21, cy - 21, 42, 42, 6);
    g.lineStyle(2.5, this.switchActivated ? 0x34d399 : 0x38bdf8, 1);
    g.strokeRoundedRect(cx - 21, cy - 21, 42, 42, 6);
    g.fillStyle(this.switchActivated ? 0x10b981 : 0x06b6d4, 0.75);
    g.fillRoundedRect(cx - 10, cy - 10, 20, 20, 4);

    // Exit Airlock Door
    drawAirlockDoor(g, 1118, 204, this.switchActivated, timeMs);

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.75;
      g.fillStyle(p.color, alpha);
      g.fillCircle(p.x, p.y, p.radius * (1 - (p.life / p.maxLife) * 0.35));
    }

    // Update live diegetic labels
    const phaseEs = (ph: MatterPhase) => (ph === 'SOLID' ? 'SÓLIDO (HIELO)' : ph === 'GAS' ? 'GAS (VAPOR)' : 'LÍQUIDO');
    this.basin1Label.setText(`POZA H₂O · ${Math.round(this.basin1.tempC)} °C · ${phaseEs(this.basin1.phase)}`);
    this.basin1Label.setColor(
      this.basin1.phase === 'SOLID' ? '#67e8f9' : this.basin1.phase === 'GAS' ? '#fdba74' : '#93c5fd'
    );

    this.basin2Label.setText(`CALDERA H₂O · ${Math.round(this.basin2.tempC)} °C · ${phaseEs(this.basin2.phase)}`);
    this.basin2Label.setColor(
      this.basin2.phase === 'GAS' ? '#fb923c' : this.basin2.phase === 'SOLID' ? '#67e8f9' : '#93c5fd'
    );

    this.switchLabel.setText(this.switchActivated ? 'SENSOR A · ENERGIZADO ✓' : 'SENSOR DE PRESIÓN A');
    this.switchLabel.setColor(this.switchActivated ? '#34d399' : '#fbbf24');

    this.doorLabel.setText(this.switchActivated ? 'ESCLUSA ABIERTA →' : 'ESCLUSA BLOQUEADA');
    this.doorLabel.setColor(this.switchActivated ? '#34d399' : '#f87171');
  }

  private renderBasin(
    g: Phaser.GameObjects.Graphics,
    basin: ThermalBasin,
    topY: number,
    height: number,
    timeMs: number
  ): void {
    const left = basin.x - basin.w / 2;

    if (basin.phase === 'SOLID') {
      // Gleaming crystalline ice slab flush at topY
      g.fillStyle(0x0284c7, 0.45);
      g.fillRect(left + 2, topY + 24, basin.w - 4, height - 24);
      g.fillStyle(0x38bdf8, 0.82);
      g.fillRoundedRect(left + 1, topY, basin.w - 2, 26, 4);
      g.fillStyle(0xe0f2fe, 0.7);
      g.fillRect(left + 8, topY + 3, basin.w - 16, 4);

      // Diagonal frost glints
      g.lineStyle(1.5, 0xbae6fd, 0.75);
      for (let ix = left + 24; ix < left + basin.w - 20; ix += 46) {
        g.beginPath();
        g.moveTo(ix, topY + 22);
        g.lineTo(ix + 14, topY + 6);
        g.strokePath();
      }
    } else if (basin.phase === 'LIQUID') {
      // Animated translucent water waves
      g.fillStyle(0x0284c7, 0.58);
      g.fillRect(left + 2, topY + 8, basin.w - 4, height - 8);
      g.lineStyle(3, 0x38bdf8, 0.9);
      g.beginPath();
      for (let wx = left + 4; wx <= left + basin.w - 4; wx += 14) {
        const wy = topY + 8 + Math.sin(wx * 0.06 + timeMs * 0.006) * 3.5;
        if (wx === left + 4) g.moveTo(wx, wy);
        else g.lineTo(wx, wy);
      }
      g.strokePath();

      // Boiling warning shimmer near 100°C
      if (basin.tempC > 70) {
        g.fillStyle(0xfb923c, 0.25);
        g.fillRect(left + 4, topY + 12, basin.w - 8, height - 16);
      }
    } else {
      // GAS / Boiling reservoir with glowing heater base and steam updraft glow
      g.fillStyle(0xf97316, 0.25);
      g.fillRect(left + 2, topY + height - 22, basin.w - 4, 22);
      g.fillStyle(0xe2e8f0, 0.14);
      g.fillRect(left + 14, 250, basin.w - 28, topY + height - 250);

      // Upward pneumatic chevrons in steam column
      if (basin.id === 'caldera_2') {
        const shift = (timeMs * 0.07) % 44;
        g.lineStyle(2, 0xfed7aa, 0.45);
        for (let cy = 530 - shift; cy > 270; cy -= 44) {
          g.beginPath();
          g.moveTo(basin.x - 24, cy + 8);
          g.lineTo(basin.x, cy - 6);
          g.lineTo(basin.x + 24, cy + 8);
          g.strokePath();
        }
      }
    }
  }

  private pushHud(force: boolean): void {
    if (!force && this.chamberCompleted) return;
    const snapshot: AlquimiaHudSnapshot = {
      chamberId: 'CAMARA_1_ESTADOS',
      chamberOrder: 1,
      chamberTitle: 'Cámara 1 — Termodinámica y Cambios de Fase',
      physicsTopic: 'Solidificación (≤ 0 °C) · Vaporización (≥ 100 °C)',
      toolMode: this.toolMode,
      objectiveHint:
        'Clic izq.: Rayo activo (-20 °C / +120 °C) · Clic der.: Calor (+120 °C) · Q: alternar · WASD/Flechas: mover y saltar',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      labCompleted: this.bridge.completedChambers.size >= 3,
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      readouts: [
        {
          label: 'Poza 1',
          value: `${Math.round(this.basin1.tempC)} °C`,
          accent: this.basin1.phase === 'SOLID' ? 'cyan' : this.basin1.phase === 'GAS' ? 'amber' : 'slate',
        },
        {
          label: 'Caldera 2',
          value: `${Math.round(this.basin2.tempC)} °C`,
          accent: this.basin2.phase === 'GAS' ? 'amber' : this.basin2.phase === 'SOLID' ? 'cyan' : 'slate',
        },
        {
          label: 'Interruptor A',
          value: this.switchActivated ? 'ACTIVO' : 'INACTIVO',
          accent: this.switchActivated ? 'emerald' : 'slate',
        },
      ],
      chamber2: {
        massKg: 25,
        impulseN: 300,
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
