export type CourseAreaId = 'CIENCIAS' | 'HISTORIA' | 'MATEMATICA';

export type ModuleReadiness = 'ACTIVE_VERTICAL_SLICE' | 'PLANNED_PHASE_2' | 'PLANNED_PHASE_3';

export interface CourseModuleDescriptor {
  id: CourseAreaId;
  code: string;
  areaTitle: string;
  gameTitle: string;
  genre: string;
  cnebCompetency: string;
  readiness: ModuleReadiness;
  mechanicsSummary: string[];
  telemetryIndicators: string[];
}

export interface StealthTelemetryEvent {
  classroomCode: string;
  studentAlias: string;
  moduleId: CourseAreaId;
  chamberId: string;
  eventType: 'ATTEMPT' | 'PARAMETER_CHANGE' | 'CHAMBER_COMPLETED' | 'CONCEPTUAL_ERROR';
  parameters: Record<string, number | string | boolean>;
  durationMs: number;
  masteryDelta: number;
}
