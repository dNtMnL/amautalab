import type {
  AlquimiaHudSnapshot,
  ChamberId,
  StealthTelemetryEvent,
  SurfaceMaterialId,
  ThermalToolMode,
} from '../../types/domain';

export interface AlquimiaBridgeCallbacks {
  onHudUpdate: (snapshot: AlquimiaHudSnapshot) => void;
  onTelemetryEmit: (
    event: Omit<StealthTelemetryEvent, 'id' | 'createdAt' | 'classroomCode' | 'studentAlias' | 'moduleId' | 'masteryDelta'>
  ) => void;
  onLabCompleted: (summary: { completedChambers: ChamberId[]; totalDurationMs: number }) => void;
}

export interface AlquimiaSceneCommand {
  setToolMode: (mode: ThermalToolMode) => void;
  restartChamber: () => void;
  goToChamber: (chamberId: ChamberId) => void;
  setChamber2Mass: (massKg: 10 | 25 | 40) => void;
  setChamber2Impulse: (impulseN: number) => void;
  setChamber2Surface: (surface: SurfaceMaterialId) => void;
  launchChamber2Cart: () => void;
}

export class AlquimiaGameBridge {
  public readonly callbacks: AlquimiaBridgeCallbacks;
  public completedChambers: Set<ChamberId> = new Set();
  public labStartTimestamp = Date.now();
  public activeToolMode: ThermalToolMode = 'CRYO';

  private commandHandler: Partial<AlquimiaSceneCommand> = {};

  constructor(callbacks: AlquimiaBridgeCallbacks) {
    this.callbacks = callbacks;
  }

  public registerSceneCommands(handler: Partial<AlquimiaSceneCommand>): void {
    this.commandHandler = handler;
  }

  public emitTelemetry(
    chamberId: ChamberId,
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

  public markChamberCompleted(chamberId: ChamberId): void {
    this.completedChambers.add(chamberId);
  }

  public notifyLabCompleted(): void {
    this.callbacks.onLabCompleted({
      completedChambers: Array.from(this.completedChambers),
      totalDurationMs: Date.now() - this.labStartTimestamp,
    });
  }

  public setToolMode(mode: ThermalToolMode): void {
    this.activeToolMode = mode;
    this.commandHandler.setToolMode?.(mode);
  }

  public restartChamber(): void {
    this.commandHandler.restartChamber?.();
  }

  public goToChamber(chamberId: ChamberId): void {
    this.commandHandler.goToChamber?.(chamberId);
  }

  public setChamber2Mass(massKg: 10 | 25 | 40): void {
    this.commandHandler.setChamber2Mass?.(massKg);
  }

  public setChamber2Impulse(impulseN: number): void {
    this.commandHandler.setChamber2Impulse?.(impulseN);
  }

  public setChamber2Surface(surface: SurfaceMaterialId): void {
    this.commandHandler.setChamber2Surface?.(surface);
  }

  public launchChamber2Cart(): void {
    this.commandHandler.launchChamber2Cart?.();
  }
}
