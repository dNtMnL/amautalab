import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, '..', '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbFile = process.env.AMAUTALAB_DB_PATH
  ? path.resolve(process.env.AMAUTALAB_DB_PATH)
  : path.join(dataDir, 'amautalab.db');

export const db = new Database(dbFile);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const TOKEN_SECRET = process.env.AMAUTALAB_TOKEN_SECRET || 'amautalab-soa-hmac-secret-2026';

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifySecret(plain: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export interface AuthTokenPayload {
  email: string;
  fullName: string;
  role: 'TEACHER';
  exp: number;
}

export function createAuthToken(payload: Omit<AuthTokenPayload, 'exp'>, ttlHours = 12): string {
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!parsed.email || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      institution_name TEXT DEFAULT '[NOMBRE DE LA I.E.]',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS classrooms (
      classroom_code TEXT PRIMARY KEY,
      grade_section TEXT NOT NULL,
      active_module TEXT DEFAULT 'CIENCIAS',
      session_status TEXT DEFAULT 'ACTIVE',
      teacher_email TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS student_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      classroom_code TEXT NOT NULL,
      student_alias TEXT NOT NULL,
      joined_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(classroom_code, student_alias)
    );

    CREATE TABLE IF NOT EXISTS telemetry_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      classroom_code TEXT NOT NULL,
      student_alias TEXT NOT NULL,
      module_id TEXT NOT NULL,
      chamber_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      parameters_json TEXT NOT NULL,
      duration_ms INTEGER DEFAULT 0,
      mastery_delta REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_telemetry_classroom ON telemetry_events(classroom_code, module_id);
    CREATE INDEX IF NOT EXISTS idx_telemetry_student ON telemetry_events(classroom_code, student_alias);
    CREATE INDEX IF NOT EXISTS idx_sessions_classroom ON student_sessions(classroom_code);
  `);

  const teacherCount = db.prepare('SELECT COUNT(*) AS total FROM teachers').get() as { total: number };
  if (teacherCount.total === 0) {
    db.prepare(
      'INSERT INTO teachers (email, full_name, password_hash, institution_name) VALUES (?, ?, ?, ?)'
    ).run('docente@amautalab.edu.pe', 'Docente Coordinador', hashSecret('amauta2026'), '[NOMBRE DE LA I.E.]');
  }

  const roomCount = db.prepare('SELECT COUNT(*) AS total FROM classrooms').get() as { total: number };
  if (roomCount.total === 0) {
    db.prepare(
      'INSERT INTO classrooms (classroom_code, grade_section, active_module, session_status, teacher_email) VALUES (?, ?, ?, ?, ?)'
    ).run('AMA-101', '2.° Secundaria — Sección A', 'CIENCIAS', 'ACTIVE', 'docente@amautalab.edu.pe');
  }
}
