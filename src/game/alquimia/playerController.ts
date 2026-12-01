import Phaser from 'phaser';
import type { ThermalToolMode } from '../../types/domain';
import { PLAYER_PHYSICS } from './physicsConstants';
import { labSound } from './soundEngine';

export class LabScientistController {
  public readonly body: MatterJS.BodyType;
  public readonly graphics: Phaser.GameObjects.Graphics;

  private readonly scene: Phaser.Scene;
  private readonly keys: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  private groundContacts = 0;
  private lastGroundedAt = 0;
  private jumpQueuedAt = -9999;
  private facing = 1;
  private walkPhase = 0;
  private aimAngle = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;

    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;
    const mainBody = MatterLib.Bodies.rectangle(0, 0, PLAYER_PHYSICS.width, PLAYER_PHYSICS.height, {
      chamfer: { radius: 9 },
      label: 'player_body',
    });
    const footSensor = MatterLib.Bodies.rectangle(0, PLAYER_PHYSICS.height / 2 + 2, PLAYER_PHYSICS.width - 8, 8, {
      isSensor: true,
      label: 'player_foot_sensor',
    });

    this.body = MatterLib.Body.create({
      parts: [mainBody, footSensor],
      friction: 0.015,
      frictionStatic: 0,
      frictionAir: 0.015,
      restitution: 0.02,
      label: 'player',
    }) as unknown as MatterJS.BodyType;

    MatterLib.Body.setPosition(this.body, { x, y });
    MatterLib.Body.setInertia(this.body, Infinity);
    scene.matter.world.add(this.body);

    this.graphics = scene.add.graphics().setDepth(35);

    const kb = scene.input.keyboard!;
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
    };

    const onJumpPress = () => {
      this.jumpQueuedAt = scene.time.now;
    };
    this.keys.up.on('down', onJumpPress);
    this.keys.w.on('down', onJumpPress);
    this.keys.space.on('down', onJumpPress);

    scene.matter.world.on('collisionstart', (event: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
      for (const pair of event.pairs) {
        if (this.isFootContact(pair.bodyA, pair.bodyB)) {
          this.groundContacts += 1;
        }
      }
    });

    scene.matter.world.on('collisionend', (event: Phaser.Physics.Matter.Events.CollisionEndEvent) => {
      for (const pair of event.pairs) {
        if (this.isFootContact(pair.bodyA, pair.bodyB)) {
          this.groundContacts = Math.max(0, this.groundContacts - 1);
        }
      }
    });
  }

  private isFootContact(bodyA: MatterJS.BodyType, bodyB: MatterJS.BodyType): boolean {
    const aIsFoot = bodyA.label === 'player_foot_sensor';
    const bIsFoot = bodyB.label === 'player_foot_sensor';
    if (!aIsFoot && !bIsFoot) return false;
    const other = aIsFoot ? bodyB : bodyA;
    // Only solid non-sensor bodies (platforms, ice bridges, cubes, elevators) count as ground
    return !other.isSensor && other.label !== 'player_body' && other.label !== 'player';
  }

  public isGrounded(): boolean {
    return this.groundContacts > 0;
  }

  public getPosition(): { x: number; y: number } {
    return { x: this.body.position.x, y: this.body.position.y };
  }

  public getNozzleOrigin(): { x: number; y: number } {
    const { x, y } = this.body.position;
    return {
      x: x + Math.cos(this.aimAngle) * 24,
      y: y - 4 + Math.sin(this.aimAngle) * 24,
    };
  }

  public teleport(x: number, y: number): void {
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;
    MatterLib.Body.setPosition(this.body, { x, y });
    MatterLib.Body.setVelocity(this.body, { x: 0, y: 0 });
  }

  public update(
    deltaMs: number,
    toolMode: ThermalToolMode,
    options?: { allowMove?: boolean; allowJump?: boolean; updraftForce?: number }
  ): void {
    const allowMove = options?.allowMove ?? true;
    const allowJump = options?.allowJump ?? true;
    const now = this.scene.time.now;
    const MatterLib = (Phaser.Physics.Matter as unknown as { Matter: typeof MatterJS }).Matter;

    if (this.groundContacts > 0) {
      this.lastGroundedAt = now;
    }

    let targetVx = 0;
    if (allowMove) {
      const moveLeft = this.keys.left.isDown || this.keys.a.isDown;
      const moveRight = this.keys.right.isDown || this.keys.d.isDown;
      if (moveLeft && !moveRight) {
        targetVx = -PLAYER_PHYSICS.moveSpeed;
        this.facing = -1;
      } else if (moveRight && !moveLeft) {
        targetVx = PLAYER_PHYSICS.moveSpeed;
        this.facing = 1;
      }
    }

    const accel = this.groundContacts > 0 ? PLAYER_PHYSICS.groundAccel : PLAYER_PHYSICS.airAccel;
    const nextVx = Phaser.Math.Linear(this.body.velocity.x, targetVx, accel);
    let nextVy = Math.min(this.body.velocity.y, PLAYER_PHYSICS.maxFallSpeed);

    if (options?.updraftForce && options.updraftForce > 0) {
      nextVy = Math.max(-7.6, nextVy - options.updraftForce * (deltaMs / 16.67));
    }

    const canCoyoteJump = now - this.lastGroundedAt <= PLAYER_PHYSICS.coyoteTimeMs;
    const hasBufferedJump = now - this.jumpQueuedAt <= PLAYER_PHYSICS.jumpBufferMs;

    if (allowJump && canCoyoteJump && hasBufferedJump) {
      nextVy = -PLAYER_PHYSICS.jumpVelocity;
      this.jumpQueuedAt = -9999;
      this.lastGroundedAt = -9999;
      labSound.playJump();
    }

    MatterLib.Body.setVelocity(this.body, { x: nextVx, y: nextVy });

    if (Math.abs(nextVx) > 0.4 && this.groundContacts > 0) {
      this.walkPhase += (deltaMs / 1000) * 12;
    } else {
      this.walkPhase = 0;
    }

    const pointer = this.scene.input.activePointer;
    this.aimAngle = Math.atan2(pointer.worldY - (this.body.position.y - 4), pointer.worldX - this.body.position.x);
    if (Math.abs(pointer.worldX - this.body.position.x) > 16) {
      this.facing = pointer.worldX >= this.body.position.x ? 1 : -1;
    }

    this.drawCharacter(toolMode);
  }

  private drawCharacter(toolMode: ThermalToolMode): void {
    const g = this.graphics;
    const { x, y } = this.body.position;
    const bob = Math.sin(this.walkPhase) * 2.2;
    const legSwing = Math.sin(this.walkPhase) * 6;
    const glowColor = toolMode === 'CRYO' ? 0x22d3ee : 0xf97316;

    g.clear();

    // Soft ground shadow
    g.fillStyle(0x020617, 0.45);
    g.fillEllipse(x, y + 27, 28, 7);

    // Legs
    g.lineStyle(5, 0x1e293b, 1);
    g.beginPath();
    g.moveTo(x - 5, y + 10);
    g.lineTo(x - 6 - legSwing, y + 25);
    g.moveTo(x + 5, y + 10);
    g.lineTo(x + 6 + legSwing, y + 25);
    g.strokePath();

    // Thermal reactor backpack
    const packX = x - this.facing * 13;
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(packX - 5, y - 10 + bob, 10, 20, 3);
    g.fillStyle(glowColor, 0.95);
    g.fillRoundedRect(packX - 3, y - 6 + bob, 6, 12, 2);

    // White lab coat torso
    g.fillStyle(0xe2e8f0, 1);
    g.fillRoundedRect(x - 11, y - 10 + bob, 22, 23, 6);
    g.lineStyle(1.5, 0x94a3b8, 0.8);
    g.strokeRoundedRect(x - 11, y - 10 + bob, 22, 23, 6);

    // Inner dark collar & reactor chest badge
    g.fillStyle(0x0f172a, 1);
    g.fillRect(x - 3, y - 8 + bob, 6, 15);
    g.fillStyle(glowColor, 1);
    g.fillCircle(x, y - 2 + bob, 2.8);

    // Helmet / Head with glowing science visor
    g.fillStyle(0xf8fafc, 1);
    g.fillCircle(x, y - 20 + bob, 11);
    g.fillStyle(0x0f172a, 1);
    g.fillRoundedRect(x + (this.facing > 0 ? -1 : -9), y - 25 + bob, 10, 7, 3);
    g.fillStyle(glowColor, 0.95);
    g.fillRoundedRect(x + (this.facing > 0 ? 1 : -8), y - 24 + bob, 7, 5, 2);

    // Aimed Thermal Modulator Emitter
    const nx = x + Math.cos(this.aimAngle) * 21;
    const ny = y - 4 + bob + Math.sin(this.aimAngle) * 21;
    g.lineStyle(5, 0x475569, 1);
    g.beginPath();
    g.moveTo(x + this.facing * 4, y - 4 + bob);
    g.lineTo(nx, ny);
    g.strokePath();

    // Glowing emitter crystal tip
    g.fillStyle(glowColor, 1);
    g.fillCircle(nx, ny, 4.5);
    g.lineStyle(1.5, 0xffffff, 0.9);
    g.strokeCircle(nx, ny, 4.5);
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
