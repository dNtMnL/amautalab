import type {
  FortalezaHudSnapshot,
  MatematicaChamberId,
  StealthTelemetryEvent,
} from '../../types/domain';

export interface FortalezaBridgeCallbacks {
  onHudUpdate: (snapshot: FortalezaHudSnapshot) => void;
  onTelemetryEmit: (
    event: Omit<
      StealthTelemetryEvent,
      'id' | 'createdAt' | 'classroomCode' | 'studentAlias' | 'moduleId' | 'masteryDelta'
    >
  ) => void;
  onFortressCompleted: (summary: { completedChambers: MatematicaChamberId[]; totalDurationMs: number }) => void;
}

export interface FortalezaSceneCommands {
  restartCurrent: () => void;
  goToChamber: (chamberId: MatematicaChamberId) => void;
}

export class FortalezaGameBridge {
  public readonly callbacks: FortalezaBridgeCallbacks;
  public completedChambers: Set<MatematicaChamberId> = new Set();
  public sessionStartTimestamp = Date.now();

  private commandHandler: Partial<FortalezaSceneCommands> = {};

  constructor(callbacks: FortalezaBridgeCallbacks) {
    this.callbacks = callbacks;
  }

  public registerSceneCommands(handler: Partial<FortalezaSceneCommands>): void {
    this.commandHandler = handler;
  }

  public emitTelemetry(
    chamberId: MatematicaChamberId,
    eventType: StealthTelemetryEvent['eventType'],
    parameters: Record<string, number | string | boolean>,
    durationMs: number
  ): void {
    this.callbacks.onTelemetryEmit({
      chamberId,
      eventType,
      parameters,
      durationMs,
    });
  }

  public markChamberCompleted(chamberId: MatematicaChamberId): void {
    this.completedChambers.add(chamberId);
  }

  public notifyFortressCompleted(): void {
    this.callbacks.onFortressCompleted({
      completedChambers: Array.from(this.completedChambers),
      totalDurationMs: Date.now() - this.sessionStartTimestamp,
    });
  }

  public restartCurrent(): void {
    this.commandHandler.restartCurrent?.();
  }

  public goToChamber(chamberId: MatematicaChamberId): void {
    this.commandHandler.goToChamber?.(chamberId);
  }
}
