export type CourseAreaId = 'CIENCIAS' | 'HISTORIA' | 'MATEMATICA';

export type ModuleReadiness = 'ACTIVE_VERTICAL_SLICE' | 'PLANNED_PHASE_2' | 'PLANNED_PHASE_3';

export type AlquimiaChamberId = 'CAMARA_1_ESTADOS' | 'CAMARA_2_DINAMICA' | 'CAMARA_3_ARQUIMEDES';

export type HistoriaChamberId = 'TAMBO_1_QUIPU' | 'TAMBO_2_TRUEQUE' | 'TAMBO_3_ANACRONISMOS';

export type MatematicaChamberId = 'OLEADA_1_FRACCIONES' | 'OLEADA_2_PORCENTAJES' | 'OLEADA_3_BALISTICA';

export type ChamberId = AlquimiaChamberId | HistoriaChamberId | MatematicaChamberId;

export type PlayableModuleId = Extract<CourseAreaId, 'CIENCIAS' | 'HISTORIA' | 'MATEMATICA'>;

export type AndeanGoodId = 'MAIZ' | 'AJI' | 'ALGODON' | 'LANA' | 'CHARQUI' | 'CHUNO' | 'COCA';

export type EcoFloorId = 'COSTA' | 'QUECHUA' | 'PUNA' | 'YUNGA';

export type CnebLevel = 'EN_INICIO' | 'EN_PROCESO' | 'LOGRO_ESPERADO' | 'LOGRO_DESTACADO';

export type ClassroomSessionStatus = 'READY' | 'ACTIVE' | 'PAUSED' | 'CLOSED';

export type TelemetryEventType =
  | 'SESSION_START'
  | 'PHASE_TRANSITION'
  | 'PARAMETER_CHANGE'
  | 'ATTEMPT'
  | 'CONCEPTUAL_ERROR'
  | 'CHAMBER_COMPLETED'
  | 'CHAMBER_RESET'
  | 'LAB_COMPLETED';

export type ThermalToolMode = 'CRYO' | 'THERMAL';

export type SurfaceMaterialId = 'HIELO' | 'MADERA' | 'BASALTO';

export interface ChamberDescriptor {
  id: ChamberId;
  order: number;
  title: string;
  shortTitle: string;
  physicsTopic: string;
  cnebPerformance: string;
  objectiveSummary: string;
  /** Número de intentos considerados normales antes de penalizar ensayo errático. */
  expectedAttempts?: number;
}

export interface CourseModuleDescriptor {
  id: CourseAreaId;
  code: string;
  milestone?: number;
  areaTitle: string;
  gameTitle: string;
  genre: string;
  cnebCompetency: string;
  readiness: ModuleReadiness;
  mechanicsSummary: string[];
  telemetryIndicators: string[];
  chambers?: ChamberDescriptor[];
}

export interface StealthTelemetryEvent {
  id?: number;
  classroomCode: string;
  studentAlias: string;
  moduleId: CourseAreaId;
  chamberId: ChamberId | string;
  eventType: TelemetryEventType;
  parameters: Record<string, number | string | boolean>;
  durationMs: number;
  masteryDelta: number;
  createdAt?: string;
}

export interface TeacherProfile {
  email: string;
  fullName: string;
  institutionName: string;
}

export interface StudentSession {
  classroomCode: string;
  studentAlias: string;
  gradeSection: string;
  activeModule: CourseAreaId;
  sessionStatus: ClassroomSessionStatus;
  joinedAt: string;
}

export interface ClassroomInfo {
  classroomCode: string;
  gradeSection: string;
  activeModule: CourseAreaId;
  sessionStatus: ClassroomSessionStatus;
  teacherEmail: string;
  createdAt: string;
  studentCount?: number;
  eventCount?: number;
}

export interface ChamberStudentMetric {
  chamberId: ChamberId;
  completed: boolean;
  attempts: number;
  conceptualErrors: number;
  phaseTransitions: number;
  durationMs: number;
  score: number;
  convergenceStatus: 'SISTEMATICA' | 'EXPLORATORIA' | 'ERRATICA' | 'PENDIENTE';
}

export interface StudentAnalyticsRow {
  studentAlias: string;
  chambersCompleted: number;
  totalChambers: number;
  completionPct: number;
  vigesimalScore: number;
  cnebLevel: CnebLevel;
  totalEvents: number;
  conceptualErrors: number;
  totalDurationMs: number;
  lastActivityAt: string;
  chamberMetrics: Record<string, ChamberStudentMetric>;
  bottlenecks: string[];
}

export interface ChamberAnalyticsRow {
  chamberId: ChamberId;
  order: number;
  title: string;
  physicsTopic: string;
  studentsAttempted: number;
  studentsCompleted: number;
  completionRatePct: number;
  avgDurationMs: number;
  avgAttempts: number;
  totalErrors: number;
  topConceptualError: string | null;
}

export interface ConceptualBottleneckInsight {
  id: string;
  chamberId: ChamberId;
  severity: 'ALTA' | 'MEDIA' | 'BAJA';
  title: string;
  affectedStudents: number;
  occurrences: number;
  pedagogicalAction: string;
}

export interface ClassroomAnalyticsReport {
  moduleId: PlayableModuleId;
  moduleTitle: string;
  cnebCompetency: string;
  convergenceChamberId: ChamberId;
  classroom: ClassroomInfo;
  kpis: {
    activeStudents: number;
    avgVigesimalScore: number;
    predominantCnebLevel: CnebLevel;
    completionRatePct: number;
    avgLabDurationSec: number;
    totalTelemetryEvents: number;
    totalConceptualAlerts: number;
  };
  cnebDistribution: Record<CnebLevel, number>;
  chambers: ChamberAnalyticsRow[];
  students: StudentAnalyticsRow[];
  bottlenecks: ConceptualBottleneckInsight[];
  recentEvents: StealthTelemetryEvent[];
  generatedAt: string;
}

export interface Chamber2Config {
  massKg: 10 | 25 | 40;
  impulseN: number;
  surface: SurfaceMaterialId;
  isLaunching: boolean;
  lastOutcome: 'IDLE' | 'CHASM' | 'SHORT' | 'TARGET' | 'OVERRUN';
  lastDeltaMeters: number | null;
  liveSpeedMs: number;
  liveKineticEnergyJ: number;
  liveFrictionN: number;
  attempts: number;
}

export interface AlquimiaHudSnapshot {
  chamberId: ChamberId;
  chamberOrder: number;
  chamberTitle: string;
  physicsTopic: string;
  toolMode: ThermalToolMode;
  objectiveHint: string;
  statusBanner: string;
  statusTone: 'info' | 'success' | 'warning';
  completedChambers: ChamberId[];
  labCompleted: boolean;
  elapsedSec: number;
  readouts: { label: string; value: string; accent: 'cyan' | 'amber' | 'emerald' | 'slate' | 'rose' }[];
  chamber2: Chamber2Config;
  lastTelemetryLabel: string | null;
}

export interface CronicasHudSnapshot {
  chamberId: HistoriaChamberId;
  chamberOrder: number;
  stage: 'RUTA' | 'TAMBO';
  title: string;
  topic: string;
  objectiveHint: string;
  statusBanner: string;
  statusTone: 'info' | 'success' | 'warning';
  completedChambers: HistoriaChamberId[];
  elapsedSec: number;
  stamina: number | null;
  inventory: Record<AndeanGoodId, number>;
  readouts: { label: string; value: string; accent: 'cyan' | 'amber' | 'emerald' | 'slate' | 'rose' }[];
  lastTelemetryLabel: string | null;
}

export interface FortalezaHudSnapshot {
  chamberId: MatematicaChamberId;
  chamberOrder: number;
  title: string;
  topic: string;
  objectiveHint: string;
  statusBanner: string;
  statusTone: 'info' | 'success' | 'warning';
  completedChambers: MatematicaChamberId[];
  fortressIntegrity: number;
  elapsedSec: number;
  readouts: { label: string; value: string; accent: 'cyan' | 'amber' | 'emerald' | 'slate' | 'rose' }[];
  lastTelemetryLabel: string | null;
}
