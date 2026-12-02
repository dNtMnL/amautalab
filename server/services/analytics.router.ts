import { Router } from 'express';
import { db } from '../db/database.js';
import { emitToClassroom } from '../realtime/socketHub.js';
import {
  buildClassroomAnalytics,
  cnebLevelLabel,
  computeMasteryDelta,
  MODULE_ANALYTICS_REGISTRY,
  resolvePlayableModule,
} from './scoring.js';
import type {
  ClassroomInfo,
  PlayableModuleId,
  StealthTelemetryEvent,
  TelemetryEventType,
} from '../../src/types/domain.js';

export const analyticsRouter = Router();

type DemoEvent = Omit<StealthTelemetryEvent, 'id' | 'createdAt' | 'classroomCode' | 'moduleId' | 'masteryDelta'>;

function fetchClassroomReport(classroomCode: string, moduleId: PlayableModuleId) {
  const code = classroomCode.trim().toUpperCase();
  const classroom = db
    .prepare(
      `SELECT classroom_code AS classroomCode,
              grade_section AS gradeSection,
              active_module AS activeModule,
              session_status AS sessionStatus,
              teacher_email AS teacherEmail,
              created_at AS createdAt
         FROM classrooms
        WHERE classroom_code = ?`
    )
    .get(code) as ClassroomInfo | undefined;

  if (!classroom) return null;

  const enrolled = db
    .prepare(
      `SELECT student_alias AS studentAlias, last_seen_at AS lastSeenAt
         FROM student_sessions
        WHERE classroom_code = ?
        ORDER BY last_seen_at DESC`
    )
    .all(code) as { studentAlias: string; lastSeenAt: string }[];

  const rawEvents = db
    .prepare(
      `SELECT id, classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta, created_at
         FROM telemetry_events
        WHERE classroom_code = ? AND module_id = ?
        ORDER BY id ASC`
    )
    .all(code, moduleId) as {
    id: number;
    classroom_code: string;
    student_alias: string;
    module_id: StealthTelemetryEvent['moduleId'];
    chamber_id: string;
    event_type: TelemetryEventType;
    parameters_json: string;
    duration_ms: number;
    mastery_delta: number;
    created_at: string;
  }[];

  const events: StealthTelemetryEvent[] = rawEvents.map((r) => ({
    id: r.id,
    classroomCode: r.classroom_code,
    studentAlias: r.student_alias,
    moduleId: r.module_id,
    chamberId: r.chamber_id,
    eventType: r.event_type,
    parameters: JSON.parse(r.parameters_json || '{}'),
    durationMs: r.duration_ms,
    masteryDelta: r.mastery_delta,
    createdAt: r.created_at,
  }));

  return buildClassroomAnalytics(classroom, enrolled, events, moduleId);
}

analyticsRouter.get('/classroom/:classroomCode', (req, res) => {
  const moduleId = resolvePlayableModule(req.query.moduleId);
  const report = fetchClassroomReport(req.params.classroomCode, moduleId);
  if (!report) {
    res.status(404).json({ ok: false, error: `Aula ${req.params.classroomCode} no encontrada.` });
    return;
  }

  res.json({
    ok: true,
    service: 'PedagogicalAnalyticsService',
    report,
  });
});

analyticsRouter.get('/classroom/:classroomCode/export.csv', (req, res) => {
  const moduleId = resolvePlayableModule(req.query.moduleId);
  const report = fetchClassroomReport(req.params.classroomCode, moduleId);
  if (!report) {
    res.status(404).json({ ok: false, error: `Aula ${req.params.classroomCode} no encontrada.` });
    return;
  }

  const chambers = MODULE_ANALYTICS_REGISTRY[moduleId].chambers;
  const headers = [
    'Aula',
    'Modulo',
    'Estudiante',
    'Nota_Vigesimal_0_20',
    'Nivel_CNEB',
    'Etapas_Completadas',
    'Porcentaje_Avance',
    ...chambers.flatMap((c) => [
      `E${c.order}_Estado`,
      `E${c.order}_Intentos`,
      `E${c.order}_Tiempo_s`,
      `E${c.order}_Errores`,
      `E${c.order}_Convergencia`,
    ]),
    'Total_Eventos',
    'Cuellos_Botella',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.join(',')];
  for (const s of report.students) {
    lines.push(
      [
        report.classroom.classroomCode,
        moduleId,
        s.studentAlias,
        s.vigesimalScore,
        cnebLevelLabel(s.cnebLevel),
        s.chambersCompleted,
        `${s.completionPct}%`,
        ...chambers.flatMap((c) => {
          const m = s.chamberMetrics[c.id];
          return [
            m.completed ? 'COMPLETADA' : m.attempts > 0 || m.conceptualErrors > 0 ? 'EN_PROCESO' : 'PENDIENTE',
            m.attempts,
            Math.round(m.durationMs / 1000),
            m.conceptualErrors,
            m.convergenceStatus,
          ];
        }),
        s.totalEvents,
        s.bottlenecks.join(' | ') || 'Sin alertas',
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  const csvBody = `\uFEFF${lines.join('\r\n')}`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="AmautaLab_${report.classroom.classroomCode}_${moduleId}_Analitica_CNEB.csv"`
  );
  res.send(csvBody);
});

const CIENCIAS_DEMO: DemoEvent[] = [
  // Demo_Lucia — Logro destacado
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_1_ESTADOS', eventType: 'PHASE_TRANSITION', parameters: { target: 'poza_1', fromState: 'LIQUID', toState: 'SOLID', tempC: -15 }, durationMs: 12000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_1_ESTADOS', eventType: 'PHASE_TRANSITION', parameters: { target: 'caldera_2', fromState: 'LIQUID', toState: 'GAS', tempC: 112 }, durationMs: 31000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 1, errorsCount: 0, transitions: 2 }, durationMs: 42000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 25, impulseN: 300, surface: 'MADERA', outcome: 'SHORT', deltaMeters: -1.8 }, durationMs: 18000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 25, impulseN: 350, surface: 'MADERA', outcome: 'TARGET', deltaMeters: 0.15 }, durationMs: 36000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 2, errorsCount: 0 }, durationMs: 39000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_3_ARQUIMEDES', eventType: 'PHASE_TRANSITION', parameters: { target: 'glaciar_izq', fromState: 'SOLID', toState: 'LIQUID' }, durationMs: 19000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_3_ARQUIMEDES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 1, errorsCount: 0 }, durationMs: 51000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'CAMARA_3_ARQUIMEDES', eventType: 'LAB_COMPLETED', parameters: { totalDurationMs: 132000 }, durationMs: 132000 },
  // Demo_Mateo — Logro esperado
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CAIDA_EN_AGUA_LIQUIDA' }, durationMs: 9000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 2, errorsCount: 1 }, durationMs: 64000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 10, impulseN: 450, surface: 'HIELO', outcome: 'OVERRUN', deltaMeters: 4.5 }, durationMs: 15000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'EXCESO_ENERGIA_CINETICA' }, durationMs: 16000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 10, impulseN: 250, surface: 'BASALTO', outcome: 'SHORT', deltaMeters: -1.4 }, durationMs: 34000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 25, impulseN: 350, surface: 'MADERA', outcome: 'TARGET', deltaMeters: 0.2 }, durationMs: 56000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 1 }, durationMs: 59000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_3_ARQUIMEDES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CONGELACION_TANQUE_INCOMPLETO' }, durationMs: 33000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'CAMARA_3_ARQUIMEDES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 2, errorsCount: 1 }, durationMs: 78000 },
  // Demo_Valeria — En proceso
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CONGELACION_EN_CALDERA' }, durationMs: 28000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 2, errorsCount: 1 }, durationMs: 79000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 40, impulseN: 150, surface: 'BASALTO', outcome: 'CHASM', deltaMeters: -6.2 }, durationMs: 20000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'IMPULSO_INSUFICIENTE_ABISMO' }, durationMs: 21000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 10, impulseN: 450, surface: 'HIELO', outcome: 'OVERRUN', deltaMeters: 5.1 }, durationMs: 41000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'EXCESO_ENERGIA_CINETICA' }, durationMs: 42000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 40, impulseN: 350, surface: 'HIELO', outcome: 'TARGET', deltaMeters: 0.3 }, durationMs: 85000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 2 }, durationMs: 88000 },
  // Demo_Diego — En inicio
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CAIDA_EN_AGUA_LIQUIDA' }, durationMs: 14000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CONGELACION_EN_CALDERA' }, durationMs: 39000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_1_ESTADOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 2 }, durationMs: 95000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 40, impulseN: 150, surface: 'MADERA', outcome: 'CHASM', deltaMeters: -6.5 }, durationMs: 19000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'IMPULSO_INSUFICIENTE_ABISMO' }, durationMs: 20000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_2_DINAMICA', eventType: 'ATTEMPT', parameters: { massKg: 40, impulseN: 200, surface: 'BASALTO', outcome: 'CHASM', deltaMeters: -5.4 }, durationMs: 42000 },
  { studentAlias: 'Demo_Diego', chamberId: 'CAMARA_2_DINAMICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'IMPULSO_INSUFICIENTE_ABISMO' }, durationMs: 43000 },
];

const HISTORIA_DEMO: DemoEvent[] = [
  // Demo_Lucia — Logro destacado: lectura posicional limpia, trueque eficiente, guardia precisa
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 134, outcome: 'EXACTO', deltaUnits: 0 }, durationMs: 21000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R2', required: 255, loaded: 255, outcome: 'EXACTO', deltaUnits: 0 }, durationMs: 48000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R3', chosenRegion: 'Huánuco Pampa', outcome: 'CORRECTO', deltaUnits: 0 }, durationMs: 63000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_1_QUIPU', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 0 }, durationMs: 66000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'ATTEMPT', parameters: { trader: 'LLAMERO_PUNA', balance: 1, outcome: 'ACEPTADO' }, durationMs: 30000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'ATTEMPT', parameters: { trader: 'COMERCIANTE_YUNGA', balance: 0, outcome: 'ACEPTADO' }, durationMs: 52000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 2, errorsCount: 0 }, durationMs: 58000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 9, errorsCount: 0, correct: 9 }, durationMs: 190000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'LAB_COMPLETED', parameters: { totalDurationMs: 520000 }, durationMs: 520000 },
  // Demo_Mateo — Logro esperado: omite el cero una vez, un trueque desventajoso
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 134, outcome: 'EXACTO', deltaUnits: 0 }, durationMs: 26000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R2', required: 255, loaded: 75, outcome: 'DEFICIT', deltaUnits: -180 }, durationMs: 51000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'QUIPU_CERO_POSICIONAL' }, durationMs: 51000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R2', required: 255, loaded: 255, outcome: 'EXACTO', deltaUnits: 0 }, durationMs: 70000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R3', outcome: 'CORRECTO', deltaUnits: 0 }, durationMs: 85000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_1_QUIPU', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 4, errorsCount: 1 }, durationMs: 88000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'TRUEQUE_DESVENTAJOSO' }, durationMs: 41000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 1 }, durationMs: 77000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'EVIDENCIA_INCORRECTA' }, durationMs: 98000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 9, errorsCount: 1, correct: 8 }, durationMs: 230000 },
  // Demo_Valeria — En proceso: "más nudos = más cantidad", oferta del mismo piso
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 431, outcome: 'EXCESO', deltaUnits: 297 }, durationMs: 33000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'QUIPU_INVERSION_POSICIONAL' }, durationMs: 33000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 134, outcome: 'EXACTO', deltaUnits: 0 }, durationMs: 52000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R3', chosenRegion: 'Chincha', outcome: 'INCORRECTO', deltaUnits: 216 }, durationMs: 95000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'QUIPU_CONTEO_SIN_POSICION' }, durationMs: 95000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_1_QUIPU', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 5, errorsCount: 2 }, durationMs: 120000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'TRUEQUE_MISMO_PISO' }, durationMs: 22000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'TRUEQUE_ABUSIVO' }, durationMs: 47000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'TAMBO_2_TRUEQUE', eventType: 'ATTEMPT', parameters: { trader: 'LLAMERO_PUNA', balance: -2, outcome: 'RECHAZADO' }, durationMs: 47000 },
  // Demo_Diego — En inicio: anacronismos aceptados y bronce tomado como foráneo
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'AGOTAMIENTO_RUTA' }, durationMs: 9000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 143, outcome: 'EXCESO', deltaUnits: 9 }, durationMs: 40000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'QUIPU_LECTURA_POSICIONAL' }, durationMs: 40000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_1_QUIPU', eventType: 'ATTEMPT', parameters: { round: 'R1', required: 134, loaded: 314, outcome: 'EXCESO', deltaUnits: 180 }, durationMs: 61000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_1_QUIPU', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'QUIPU_LECTURA_POSICIONAL' }, durationMs: 61000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'ANACRONISMO_NO_DETECTADO' }, durationMs: 40000 },
  { studentAlias: 'Demo_Diego', chamberId: 'TAMBO_3_ANACRONISMOS', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'FALSO_POSITIVO_TECNOLOGIA_ANDINA' }, durationMs: 72000 },
];

const MATEMATICA_DEMO: DemoEvent[] = [
  // Demo_Lucia — Logro destacado: fracciones limpias, conversión 3/4 = 75%, balística precisa
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'ATTEMPT', parameters: { target: '3/4', loadedEighths: 6, outcome: 'EXACTO' }, durationMs: 14000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'ATTEMPT', parameters: { target: '7/8', loadedEighths: 7, outcome: 'EXACTO' }, durationMs: 36000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 4, errorsCount: 0 }, durationMs: 41000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'ATTEMPT', parameters: { cyanPct: 75, magentaPct: 25, outcome: 'EXACTO' }, durationMs: 45000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 4, errorsCount: 0 }, durationMs: 54000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 45, v0: 9.0, outcome: 'TARGET', deltaUnits: 0.1 }, durationMs: 22000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 60, v0: 11.0, outcome: 'TARGET', deltaUnits: 0.19 }, durationMs: 48000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_3_BALISTICA', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 3, errorsCount: 0 }, durationMs: 72000 },
  { studentAlias: 'Demo_Lucia', chamberId: 'OLEADA_3_BALISTICA', eventType: 'LAB_COMPLETED', parameters: { totalDurationMs: 167000 }, durationMs: 167000 },
  // Demo_Mateo — Logro esperado: un muro bloqueado y una conversión 3/4 -> %
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'FRACCION_SOBRECARGA' }, durationMs: 18000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 5, errorsCount: 1 }, durationMs: 62000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'CONVERSION_FRACCION_PORCENTAJE' }, durationMs: 50000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 5, errorsCount: 1 }, durationMs: 79000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 30, v0: 9.5, outcome: 'WALL', deltaUnits: 4.1 }, durationMs: 20000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_3_BALISTICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'ANGULO_MURO_BLOQUEO' }, durationMs: 20000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 45, v0: 9.0, outcome: 'TARGET', deltaUnits: 0.1 }, durationMs: 42000 },
  { studentAlias: 'Demo_Mateo', chamberId: 'OLEADA_3_BALISTICA', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 4, errorsCount: 1 }, durationMs: 95000 },
  // Demo_Valeria — En proceso: errores en equivalencias de fracciones y complemento a 100%
  { studentAlias: 'Demo_Valeria', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'FRACCION_EQUIVALENCIA_ERRONEA' }, durationMs: 24000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 6, errorsCount: 1 }, durationMs: 85000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'PORCENTAJE_COMPLEMENTO_100' }, durationMs: 32000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'PORCENTAJE_INVERSION_MEZCLA' }, durationMs: 60000 },
  { studentAlias: 'Demo_Valeria', chamberId: 'OLEADA_2_PORCENTAJES', eventType: 'CHAMBER_COMPLETED', parameters: { attempts: 6, errorsCount: 2 }, durationMs: 102000 },
  // Demo_Diego — En inicio: confusión de denominadores y balística con alcance corto
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'FRACCION_EQUIVALENCIA_ERRONEA' }, durationMs: 21000 },
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_1_FRACCIONES', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'FRACCION_SOBRECARGA' }, durationMs: 44000 },
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 35, v0: 7.0, outcome: 'SHORT', deltaUnits: 3.4 }, durationMs: 30000 },
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_3_BALISTICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'BALISTICA_ALCANCE_CORTO' }, durationMs: 30000 },
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_3_BALISTICA', eventType: 'ATTEMPT', parameters: { angleDeg: 30, v0: 8.5, outcome: 'WALL', deltaUnits: 4.0 }, durationMs: 55000 },
  { studentAlias: 'Demo_Diego', chamberId: 'OLEADA_3_BALISTICA', eventType: 'CONCEPTUAL_ERROR', parameters: { errorCode: 'ANGULO_MURO_BLOQUEO' }, durationMs: 55000 },
];

analyticsRouter.post('/classroom/:classroomCode/demo-seed', (req, res) => {
  const code = req.params.classroomCode.trim().toUpperCase();
  const moduleId = resolvePlayableModule(req.query.moduleId);
  const room = db.prepare('SELECT classroom_code FROM classrooms WHERE classroom_code = ?').get(code);
  if (!room) {
    res.status(404).json({ ok: false, error: `Aula ${code} no encontrada.` });
    return;
  }

  const demoEvents =
    moduleId === 'HISTORIA' ? HISTORIA_DEMO : moduleId === 'MATEMATICA' ? MATEMATICA_DEMO : CIENCIAS_DEMO;

  const tx = db.transaction(() => {
    db.prepare(
      `DELETE FROM telemetry_events WHERE classroom_code = ? AND module_id = ? AND student_alias LIKE 'Demo_%'`
    ).run(code, moduleId);

    const upsertSession = db.prepare(
      `INSERT INTO student_sessions (classroom_code, student_alias, joined_at, last_seen_at)
       VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(classroom_code, student_alias) DO UPDATE SET last_seen_at = CURRENT_TIMESTAMP`
    );
    const insertEvent = db.prepare(
      `INSERT INTO telemetry_events (
        classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const seen = new Set<string>();
    for (const ev of demoEvents) {
      if (!seen.has(ev.studentAlias)) {
        upsertSession.run(code, ev.studentAlias);
        seen.add(ev.studentAlias);
      }
      insertEvent.run(
        code,
        ev.studentAlias,
        moduleId,
        ev.chamberId,
        ev.eventType,
        JSON.stringify(ev.parameters),
        ev.durationMs,
        computeMasteryDelta(ev.eventType, ev.parameters)
      );
    }
  });

  tx();
  emitToClassroom(code, 'analytics-refresh', { classroomCode: code, moduleId, source: 'demo-seed' });

  res.status(201).json({
    ok: true,
    service: 'PedagogicalAnalyticsService',
    insertedEvents: demoEvents.length,
    report: fetchClassroomReport(code, moduleId),
  });
});

analyticsRouter.delete('/classroom/:classroomCode/demo-seed', (req, res) => {
  const code = req.params.classroomCode.trim().toUpperCase();
  const moduleId = resolvePlayableModule(req.query.moduleId);
  db.prepare(
    `DELETE FROM telemetry_events WHERE classroom_code = ? AND module_id = ? AND student_alias LIKE 'Demo_%'`
  ).run(code, moduleId);
  // Elimina sesiones demo que ya no conservan evidencia en ningún módulo.
  db.prepare(
    `DELETE FROM student_sessions
      WHERE classroom_code = ? AND student_alias LIKE 'Demo_%'
        AND NOT EXISTS (
          SELECT 1 FROM telemetry_events t
           WHERE t.classroom_code = student_sessions.classroom_code
             AND t.student_alias = student_sessions.student_alias
        )`
  ).run(code);
  emitToClassroom(code, 'analytics-refresh', { classroomCode: code, moduleId, source: 'demo-clear' });

  res.json({
    ok: true,
    service: 'PedagogicalAnalyticsService',
    report: fetchClassroomReport(code, moduleId),
  });
});
