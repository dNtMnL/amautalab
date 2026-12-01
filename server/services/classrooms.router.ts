import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/database.js';
import { emitToClassroom } from '../realtime/socketHub.js';
import { requireTeacherAuth, type AuthenticatedRequest } from './auth.router.js';
import type { ClassroomSessionStatus, CourseAreaId } from '../../src/types/domain.js';

export const classroomsRouter = Router();

classroomsRouter.get('/', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.classroom_code AS classroomCode,
              c.grade_section AS gradeSection,
              c.active_module AS activeModule,
              c.session_status AS sessionStatus,
              c.teacher_email AS teacherEmail,
              c.created_at AS createdAt,
              (SELECT COUNT(*) FROM student_sessions s WHERE s.classroom_code = c.classroom_code) AS studentCount,
              (SELECT COUNT(*) FROM telemetry_events t WHERE t.classroom_code = c.classroom_code) AS eventCount
         FROM classrooms c
        ORDER BY c.created_at ASC`
    )
    .all();

  res.json({
    ok: true,
    service: 'ClassroomSessionService',
    classrooms: rows,
  });
});

classroomsRouter.get('/:code', (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const room = db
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
    .get(code);

  if (!room) {
    res.status(404).json({ ok: false, error: `Aula ${code} no encontrada.` });
    return;
  }

  const students = db
    .prepare(
      `SELECT student_alias AS studentAlias,
              joined_at AS joinedAt,
              last_seen_at AS lastSeenAt
         FROM student_sessions
        WHERE classroom_code = ?
        ORDER BY last_seen_at DESC`
    )
    .all(code);

  res.json({
    ok: true,
    service: 'ClassroomSessionService',
    classroom: room,
    students,
  });
});

classroomsRouter.post('/', requireTeacherAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body as {
    classroomCode?: string;
    gradeSection?: string;
    activeModule?: CourseAreaId;
  };
  const gradeSection = String(body.gradeSection ?? '').trim();
  if (gradeSection.length < 3) {
    res.status(400).json({ ok: false, error: 'Ingrese el grado y sección del aula (mínimo 3 caracteres).' });
    return;
  }

  const generatedSuffix = crypto.randomInt(200, 999);
  const classroomCode = (body.classroomCode ? body.classroomCode.trim().toUpperCase() : `AMA-${generatedSuffix}`).slice(
    0,
    12
  );
  const activeModule: CourseAreaId =
    body.activeModule === 'HISTORIA' || body.activeModule === 'MATEMATICA' ? body.activeModule : 'CIENCIAS';

  try {
    db.prepare(
      `INSERT INTO classrooms (classroom_code, grade_section, active_module, session_status, teacher_email)
       VALUES (?, ?, ?, 'ACTIVE', ?)`
    ).run(classroomCode, gradeSection, activeModule, req.teacher?.email ?? 'docente@amautalab.edu.pe');
  } catch {
    res.status(409).json({ ok: false, error: `El código de aula ${classroomCode} ya existe.` });
    return;
  }

  res.status(201).json({
    ok: true,
    service: 'ClassroomSessionService',
    classroom: {
      classroomCode,
      gradeSection,
      activeModule,
      sessionStatus: 'ACTIVE',
      teacherEmail: req.teacher?.email,
      createdAt: new Date().toISOString(),
    },
  });
});

classroomsRouter.patch('/:code', requireTeacherAuth, (req: AuthenticatedRequest, res) => {
  const code = String(req.params.code ?? '').trim().toUpperCase();
  const existing = db.prepare('SELECT classroom_code FROM classrooms WHERE classroom_code = ?').get(code);
  if (!existing) {
    res.status(404).json({ ok: false, error: `Aula ${code} no encontrada.` });
    return;
  }

  const body = req.body as {
    activeModule?: CourseAreaId;
    sessionStatus?: ClassroomSessionStatus;
    gradeSection?: string;
  };

  if (body.activeModule && ['CIENCIAS', 'HISTORIA', 'MATEMATICA'].includes(body.activeModule)) {
    db.prepare('UPDATE classrooms SET active_module = ? WHERE classroom_code = ?').run(body.activeModule, code);
  }
  if (body.sessionStatus && ['READY', 'ACTIVE', 'PAUSED', 'CLOSED'].includes(body.sessionStatus)) {
    db.prepare('UPDATE classrooms SET session_status = ? WHERE classroom_code = ?').run(body.sessionStatus, code);
  }
  if (body.gradeSection && body.gradeSection.trim().length >= 3) {
    db.prepare('UPDATE classrooms SET grade_section = ? WHERE classroom_code = ?').run(body.gradeSection.trim(), code);
  }

  const updated = db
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
    .get(code);

  emitToClassroom(code, 'classroom-updated', updated);

  res.json({
    ok: true,
    service: 'ClassroomSessionService',
    classroom: updated,
  });
});
