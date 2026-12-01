import { Router, type NextFunction, type Request, type Response } from 'express';
import { createAuthToken, db, verifyAuthToken, verifySecret, type AuthTokenPayload } from '../db/database.js';
import { emitToClassroom } from '../realtime/socketHub.js';

export interface AuthenticatedRequest extends Request {
  teacher?: AuthTokenPayload;
}

export function requireTeacherAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Se requiere autenticación docente (Bearer token).' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ ok: false, error: 'Token de sesión inválido o expirado.' });
    return;
  }
  req.teacher = payload;
  next();
}

export const authRouter = Router();

authRouter.post('/teacher/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ ok: false, error: 'Ingrese correo institucional y contraseña.' });
    return;
  }

  const row = db
    .prepare('SELECT email, full_name, password_hash, institution_name FROM teachers WHERE lower(email) = lower(?)')
    .get(email.trim()) as
    | { email: string; full_name: string; password_hash: string; institution_name: string }
    | undefined;

  if (!row || !verifySecret(password, row.password_hash)) {
    res.status(401).json({ ok: false, error: 'Credenciales docentes incorrectas.' });
    return;
  }

  const token = createAuthToken({
    email: row.email,
    fullName: row.full_name,
    role: 'TEACHER',
  });

  res.json({
    ok: true,
    service: 'IdentityAndAuthService',
    token,
    teacher: {
      email: row.email,
      fullName: row.full_name,
      institutionName: row.institution_name,
    },
  });
});

authRouter.get('/teacher/me', requireTeacherAuth, (req: AuthenticatedRequest, res) => {
  const teacher = db
    .prepare('SELECT email, full_name, institution_name FROM teachers WHERE email = ?')
    .get(req.teacher?.email) as { email: string; full_name: string; institution_name: string } | undefined;

  if (!teacher) {
    res.status(404).json({ ok: false, error: 'Docente no encontrado.' });
    return;
  }

  res.json({
    ok: true,
    service: 'IdentityAndAuthService',
    teacher: {
      email: teacher.email,
      fullName: teacher.full_name,
      institutionName: teacher.institution_name,
    },
  });
});

authRouter.post('/student/join', (req, res) => {
  const body = req.body as { classroomCode?: string; studentAlias?: string };
  const classroomCode = String(body.classroomCode ?? '').trim().toUpperCase();
  const studentAlias = String(body.studentAlias ?? '').trim().replace(/\s+/g, ' ');

  if (!classroomCode || studentAlias.length < 2 || studentAlias.length > 32) {
    res.status(400).json({
      ok: false,
      error: 'Proporcione un código de aula válido y un alias estudiantil de 2 a 32 caracteres.',
    });
    return;
  }

  const room = db
    .prepare(
      'SELECT classroom_code, grade_section, active_module, session_status FROM classrooms WHERE classroom_code = ?'
    )
    .get(classroomCode) as
    | { classroom_code: string; grade_section: string; active_module: string; session_status: string }
    | undefined;

  if (!room) {
    res.status(404).json({ ok: false, error: `No existe el aula con código ${classroomCode}.` });
    return;
  }

  if (room.session_status === 'CLOSED') {
    res.status(403).json({ ok: false, error: 'La sesión de esta aula se encuentra cerrada.' });
    return;
  }

  db.prepare(
    `INSERT INTO student_sessions (classroom_code, student_alias, joined_at, last_seen_at)
     VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT(classroom_code, student_alias)
     DO UPDATE SET last_seen_at = CURRENT_TIMESTAMP`
  ).run(classroomCode, studentAlias);

  emitToClassroom(classroomCode, 'classroom-presence', {
    classroomCode,
    alias: studentAlias,
    role: 'STUDENT',
    timestamp: Date.now(),
  });

  res.status(200).json({
    ok: true,
    service: 'IdentityAndAuthService',
    session: {
      classroomCode: room.classroom_code,
      studentAlias,
      gradeSection: room.grade_section,
      activeModule: room.active_module,
      sessionStatus: room.session_status,
      joinedAt: new Date().toISOString(),
    },
  });
});
