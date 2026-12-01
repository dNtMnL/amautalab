import { Router } from 'express';
import { db } from '../db/database.js';
import { emitToClassroom } from '../realtime/socketHub.js';
import { computeMasteryDelta } from './scoring.js';
import type { StealthTelemetryEvent, TelemetryEventType } from '../../src/types/domain.js';

const VALID_EVENT_TYPES: Set<TelemetryEventType> = new Set([
  'SESSION_START',
  'PHASE_TRANSITION',
  'PARAMETER_CHANGE',
  'ATTEMPT',
  'CONCEPTUAL_ERROR',
  'CHAMBER_COMPLETED',
  'CHAMBER_RESET',
  'LAB_COMPLETED',
]);

export const telemetryRouter = Router();

telemetryRouter.post('/events', (req, res) => {
  const body = req.body as Partial<StealthTelemetryEvent>;
  const classroomCode = String(body.classroomCode ?? '').trim().toUpperCase();
  const studentAlias = String(body.studentAlias ?? '').trim();
  const moduleId = body.moduleId;
  const chamberId = String(body.chamberId ?? '').trim();
  const eventType = body.eventType as TelemetryEventType | undefined;

  if (!classroomCode || !studentAlias || !moduleId || !chamberId || !eventType || !VALID_EVENT_TYPES.has(eventType)) {
    res.status(400).json({ ok: false, error: 'Campos obligatorios incompletos o tipo de evento inválido.' });
    return;
  }

  const parameters = body.parameters && typeof body.parameters === 'object' ? body.parameters : {};
  const durationMs = Math.max(0, Math.round(Number(body.durationMs ?? 0)));
  const masteryDelta =
    typeof body.masteryDelta === 'number' && Number.isFinite(body.masteryDelta)
      ? body.masteryDelta
      : computeMasteryDelta(eventType, parameters);

  // Ensure student session exists and update last_seen_at
  db.prepare(
    `INSERT INTO student_sessions (classroom_code, student_alias, joined_at, last_seen_at)
     VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT(classroom_code, student_alias)
     DO UPDATE SET last_seen_at = CURRENT_TIMESTAMP`
  ).run(classroomCode, studentAlias);

  const stmt = db.prepare(`
    INSERT INTO telemetry_events (
      classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    classroomCode,
    studentAlias,
    moduleId,
    chamberId,
    eventType,
    JSON.stringify(parameters),
    durationMs,
    masteryDelta
  );

  const persistedEvent: StealthTelemetryEvent = {
    id: Number(info.lastInsertRowid),
    classroomCode,
    studentAlias,
    moduleId,
    chamberId,
    eventType,
    parameters,
    durationMs,
    masteryDelta,
    createdAt: new Date().toISOString(),
  };

  // Real-time push to teachers monitoring this classroom
  emitToClassroom(classroomCode, 'telemetry-event', persistedEvent);

  res.status(201).json({
    ok: true,
    service: 'StealthTelemetryService',
    eventId: persistedEvent.id,
    event: persistedEvent,
  });
});

telemetryRouter.get('/events/:classroomCode', (req, res) => {
  const classroomCode = req.params.classroomCode.trim().toUpperCase();
  const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
  const studentAlias = typeof req.query.studentAlias === 'string' ? req.query.studentAlias.trim() : null;

  const rows = (
    studentAlias
      ? db
          .prepare(
            `SELECT id, classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta, created_at
               FROM telemetry_events
              WHERE classroom_code = ? AND student_alias = ?
              ORDER BY id DESC
              LIMIT ?`
          )
          .all(classroomCode, studentAlias, limit)
      : db
          .prepare(
            `SELECT id, classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta, created_at
               FROM telemetry_events
              WHERE classroom_code = ?
              ORDER BY id DESC
              LIMIT ?`
          )
          .all(classroomCode, limit)
  ) as {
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

  const events: StealthTelemetryEvent[] = rows.map((r) => ({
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

  res.json({
    ok: true,
    service: 'StealthTelemetryService',
    classroomCode,
    events,
  });
});

telemetryRouter.get('/summary/:classroomCode', (req, res) => {
  const classroomCode = req.params.classroomCode.trim().toUpperCase();
  const rows = db
    .prepare(
      `SELECT module_id AS moduleId,
              COUNT(*) AS totalEvents,
              COUNT(DISTINCT student_alias) AS activeStudents,
              ROUND(AVG(duration_ms), 1) AS avgDurationMs
         FROM telemetry_events
        WHERE classroom_code = ?
        GROUP BY module_id`
    )
    .all(classroomCode);

  res.json({
    ok: true,
    service: 'PedagogicalAnalyticsService',
    classroomCode,
    summary: rows,
  });
});
