import { Router } from 'express';
import { db } from '../db/database.js';
import type { StealthTelemetryEvent } from '../../src/types/domain.js';

export const telemetryRouter = Router();

telemetryRouter.post('/events', (req, res) => {
  const body = req.body as Partial<StealthTelemetryEvent>;
  if (!body.classroomCode || !body.studentAlias || !body.moduleId || !body.chamberId || !body.eventType) {
    res.status(400).json({ ok: false, error: 'Campos obligatorios incompletos en evento de telemetría.' });
    return;
  }

  const stmt = db.prepare(`
    INSERT INTO telemetry_events (
      classroom_code, student_alias, module_id, chamber_id, event_type, parameters_json, duration_ms, mastery_delta
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    body.classroomCode,
    body.studentAlias,
    body.moduleId,
    body.chamberId,
    body.eventType,
    JSON.stringify(body.parameters ?? {}),
    Number(body.durationMs ?? 0),
    Number(body.masteryDelta ?? 0)
  );

  res.status(201).json({
    ok: true,
    service: 'StealthTelemetryService',
    eventId: info.lastInsertRowid,
  });
});

telemetryRouter.get('/summary/:classroomCode', (req, res) => {
  const { classroomCode } = req.params;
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
