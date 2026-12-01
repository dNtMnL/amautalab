import type {
  AndeanGoodId,
  CronicasHudSnapshot,
  HistoriaChamberId,
  StealthTelemetryEvent,
} from '../../types/domain';
import { INITIAL_CHASQUI_INVENTORY } from './cronicasData';

export interface CronicasBridgeCallbacks {
  onHudUpdate: (snapshot: CronicasHudSnapshot) => void;
  onTelemetryEmit: (
    event: Omit<
      StealthTelemetryEvent,
      'id' | 'createdAt' | 'classroomCode' | 'studentAlias' | 'moduleId' | 'masteryDelta'
    >
  ) => void;
  onJourneyCompleted: (summary: { completedChambers: HistoriaChamberId[]; totalDurationMs: number }) => void;
}

export interface CronicasSceneCommands {
  restartCurrent: () => void;
  goToChamber: (chamberId: HistoriaChamberId, skipRoute?: boolean) => void;
  consumeProvision?: (good: 'COCA' | 'CHARQUI') => void;
}

export class CronicasGameBridge {
  public readonly callbacks: CronicasBridgeCallbacks;
  public completedChambers: Set<HistoriaChamberId> = new Set();
  public inventory: Record<AndeanGoodId, number> = { ...INITIAL_CHASQUI_INVENTORY };
  public journeyStartTimestamp = Date.now();

  private commandHandler: Partial<CronicasSceneCommands> = {};

  constructor(callbacks: CronicasBridgeCallbacks) {
    this.callbacks = callbacks;
  }

  public registerSceneCommands(handler: Partial<CronicasSceneCommands>): void {
    this.commandHandler = handler;
  }

  public resetInventory(): void {
    this.inventory = { ...INITIAL_CHASQUI_INVENTORY };
  }

  public emitTelemetry(
    chamberId: HistoriaChamberId,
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

  public markChamberCompleted(chamberId: HistoriaChamberId): void {
    this.completedChambers.add(chamberId);
  }

  public notifyJourneyCompleted(): void {
    this.callbacks.onJourneyCompleted({
      completedChambers: Array.from(this.completedChambers),
      totalDurationMs: Date.now() - this.journeyStartTimestamp,
    });
  }

  public restartCurrent(): void {
    this.commandHandler.restartCurrent?.();
  }

  public goToChamber(chamberId: HistoriaChamberId, skipRoute = false): void {
    this.commandHandler.goToChamber?.(chamberId, skipRoute);
  }

  public consumeProvision(good: 'COCA' | 'CHARQUI'): void {
    this.commandHandler.consumeProvision?.(good);
  }
}
