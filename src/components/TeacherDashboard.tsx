import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Atom,
  BarChart3,
  Castle,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  Download,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import {
  clearDemoCohort,
  createClassroom,
  createClassroomSocket,
  fetchClassroomAnalytics,
  fetchClassrooms,
  getAnalyticsCsvUrl,
  loginTeacher,
  seedDemoCohort,
  updateClassroom,
} from '../services/api';
import type {
  ClassroomAnalyticsReport,
  ClassroomInfo,
  ClassroomSessionStatus,
  CnebLevel,
  PlayableModuleId,
  StealthTelemetryEvent,
  TeacherProfile,
} from '../types/domain';

interface TeacherDashboardProps {
  defaultClassroomCode: string;
  initialModuleId?: PlayableModuleId;
}

const CNEB_META: Record<CnebLevel, { label: string; short: string; color: string; bar: string }> = {
  LOGRO_DESTACADO: {
    label: 'Logro destacado (AD · 18–20)',
    short: 'AD · Destacado',
    color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    bar: 'bg-emerald-400',
  },
  LOGRO_ESPERADO: {
    label: 'Logro esperado (A · 14–17)',
    short: 'A · Esperado',
    color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    bar: 'bg-cyan-400',
  },
  EN_PROCESO: {
    label: 'En proceso (B · 11–13)',
    short: 'B · En proceso',
    color: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    bar: 'bg-amber-400',
  },
  EN_INICIO: {
    label: 'En inicio (C · 0–10)',
    short: 'C · En inicio',
    color: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    bar: 'bg-rose-400',
  },
};

const EVENT_LABELS: Record<StealthTelemetryEvent['eventType'], string> = {
  SESSION_START: 'Inicio Etapa',
  PHASE_TRANSITION: 'Transición / Hito',
  PARAMETER_CHANGE: 'Decisión / Parámetro',
  ATTEMPT: 'Ensayo Evaluado',
  CONCEPTUAL_ERROR: 'Alerta Conceptual',
  CHAMBER_COMPLETED: 'Etapa Superada',
  CHAMBER_RESET: 'Reinicio Etapa',
  LAB_COMPLETED: 'Módulo Completo',
};

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  defaultClassroomCode,
  initialModuleId = 'CIENCIAS',
}) => {
  const [classrooms, setClassrooms] = useState<ClassroomInfo[]>([]);
  const [selectedCode, setSelectedCode] = useState(defaultClassroomCode || 'AMA-101');
  const [selectedModule, setSelectedModule] = useState<PlayableModuleId>(initialModuleId);
  const [report, setReport] = useState<ClassroomAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [livePulseAt, setLivePulseAt] = useState<string | null>(null);

  // SVC-01 Teacher Auth state
  const [teacherToken, setTeacherToken] = useState<string | null>(() =>
    localStorage.getItem('amautalab_teacher_token')
  );
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(() => {
    const raw = localStorage.getItem('amautalab_teacher_profile');
    try {
      return raw ? (JSON.parse(raw) as TeacherProfile) : null;
    } catch {
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState('docente@amautalab.edu.pe');
  const [loginPassword, setLoginPassword] = useState('amauta2026');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAuthDrawer, setShowAuthDrawer] = useState(false);

  const [newGradeSection, setNewGradeSection] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);

  useEffect(() => {
    setSelectedModule(initialModuleId);
  }, [initialModuleId]);

  const loadData = useCallback(async (code: string, mod: PlayableModuleId) => {
    try {
      setError(null);
      const [rooms, analytics] = await Promise.all([fetchClassrooms(), fetchClassroomAnalytics(code, mod)]);
      setClassrooms(rooms);
      setReport(analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la analítica SOA.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadData(selectedCode, selectedModule);
  }, [selectedCode, selectedModule, loadData]);

  // Real-time Socket.IO subscription for live classroom telemetry
  useEffect(() => {
    const socket = createClassroomSocket();

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('join-classroom', {
        classroomCode: selectedCode,
        alias: teacherProfile?.fullName || 'Docente Monitor',
        role: 'TEACHER',
      });
    });

    socket.on('disconnect', () => setSocketConnected(false));

    const refreshLive = () => {
      setLivePulseAt(new Date().toLocaleTimeString('es-PE'));
      void loadData(selectedCode, selectedModule);
    };

    socket.on('telemetry-event', refreshLive);
    socket.on('classroom-presence', refreshLive);
    socket.on('analytics-refresh', refreshLive);
    socket.on('classroom-updated', refreshLive);

    return () => {
      socket.emit('leave-classroom', { classroomCode: selectedCode });
      socket.disconnect();
    };
  }, [selectedCode, selectedModule, teacherProfile?.fullName, loadData]);

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const result = await loginTeacher(loginEmail, loginPassword);
      setTeacherToken(result.token);
      setTeacherProfile(result.teacher);
      localStorage.setItem('amautalab_teacher_token', result.token);
      localStorage.setItem('amautalab_teacher_profile', JSON.stringify(result.teacher));
      setShowAuthDrawer(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error de autenticación.');
    }
  };

  const handleLogout = () => {
    setTeacherToken(null);
    setTeacherProfile(null);
    localStorage.removeItem('amautalab_teacher_token');
    localStorage.removeItem('amautalab_teacher_profile');
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherToken || newGradeSection.trim().length < 3) return;
    setCreatingRoom(true);
    try {
      const created = await createClassroom(teacherToken, {
        gradeSection: newGradeSection.trim(),
        activeModule: selectedModule,
      });
      setNewGradeSection('');
      setSelectedCode(created.classroomCode);
      await loadData(created.classroomCode, selectedModule);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el aula.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleToggleSessionStatus = async (status: ClassroomSessionStatus) => {
    if (!teacherToken) {
      setShowAuthDrawer(true);
      return;
    }
    try {
      await updateClassroom(teacherToken, selectedCode, { sessionStatus: status });
      await loadData(selectedCode, selectedModule);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado del aula.');
    }
  };

  const handleSeedDemo = async () => {
    setLoading(true);
    try {
      const updated = await seedDemoCohort(selectedCode, selectedModule);
      setReport(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar cohorte demo.');
    } finally {
      setLoading(false);
    }
  };

  const handleClearDemo = async () => {
    setLoading(true);
    try {
      const updated = await clearDemoCohort(selectedCode, selectedModule);
      setReport(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al limpiar datos demo.');
    } finally {
      setLoading(false);
    }
  };

  const hasDemoStudents = Boolean(report?.students.some((s) => s.studentAlias.startsWith('Demo_')));
  const isHistoria = selectedModule === 'HISTORIA';
  const isMatematica = selectedModule === 'MATEMATICA';
  const stageSingular = isHistoria ? 'Jornada' : isMatematica ? 'Oleada' : 'Cámara';
  const stageShortPrefix = isHistoria ? 'J' : isMatematica ? 'O' : 'C';

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Header & Module / Classroom Controls */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                SVC-05 · PedagogicalAnalyticsService (Stealth Assessment)
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  socketConnected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                <Wifi className="w-3 h-3" />
                {socketConnected ? 'Tiempo Real Activo' : 'Reconectando...'}
              </span>
              {livePulseAt && (
                <span className="text-[10px] font-mono text-slate-400">Último paquete: {livePulseAt}</span>
              )}
            </div>
            <h2 className="text-2xl font-black text-white mt-1 flex items-center gap-2">
              <BarChart3
                className={`w-6 h-6 ${isHistoria ? 'text-amber-400' : isMatematica ? 'text-violet-400' : 'text-cyan-400'}`}
              />
              Panel Analítico Docente —{' '}
              {isHistoria
                ? 'Historia (Crónicas del Tiempo)'
                : isMatematica
                ? 'Matemática (La Fortaleza de las Proporciones)'
                : 'Ciencia y Tecnología (Alquimia Elementa)'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {report?.cnebCompetency ||
                'Diagnóstico automático por competencias CNEB a partir de telemetría conductual en vivo (cero cuestionarios).'}
            </p>
          </div>

          {/* Module Switcher Tabs */}
          <div className="inline-flex flex-wrap rounded-xl bg-slate-950 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setSelectedModule('CIENCIAS')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-black transition ${
                selectedModule === 'CIENCIAS'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-cyan-300'
              }`}
            >
              <Atom className="w-4 h-4" />
              Hito 1 · Ciencias
            </button>
            <button
              type="button"
              onClick={() => setSelectedModule('HISTORIA')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-black transition ${
                selectedModule === 'HISTORIA'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-amber-300'
              }`}
            >
              <Compass className="w-4 h-4" />
              Hito 2 · Historia
            </button>
            <button
              type="button"
              onClick={() => setSelectedModule('MATEMATICA')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-black transition ${
                selectedModule === 'MATEMATICA'
                  ? 'bg-violet-500 text-white shadow'
                  : 'text-slate-400 hover:text-violet-300'
              }`}
            >
              <Castle className="w-4 h-4" />
              Hito 3 · Matemática
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {classrooms.length === 0 ? (
                <option value="AMA-101">AMA-101 — 2.° Secundaria A</option>
              ) : (
                classrooms.map((room) => (
                  <option key={room.classroomCode} value={room.classroomCode}>
                    {room.classroomCode} · {room.gradeSection}
                  </option>
                ))
              )}
            </select>

            <a
              href={getAnalyticsCsvUrl(selectedCode, selectedModule)}
              download
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black transition"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV ({selectedModule})
            </a>

            <button
              type="button"
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition"
            >
              <Database className="w-3.5 h-3.5 text-amber-400" />
              {hasDemoStudents ? 'Regenerar Cohorte Demo' : 'Cargar Cohorte Demo (4)'}
            </button>

            {hasDemoStudents && (
              <button
                type="button"
                onClick={handleClearDemo}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-500/40 text-xs font-bold text-rose-200 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpiar Demo
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData(selectedCode, selectedModule)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
              title="Actualizar métricas"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {teacherProfile ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold"
                title="Clic para cerrar sesión docente"
              >
                <ShieldCheck className="w-4 h-4" />
                {teacherProfile.fullName}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/50 text-indigo-200 text-xs font-bold transition"
              >
                <Lock className="w-3.5 h-3.5" />
                Acceso Docente (SVC-01)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Teacher Auth / Classroom Provisioning Bar */}
      {(showAuthDrawer || teacherProfile) && (
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
          {!teacherProfile ? (
            <form onSubmit={handleTeacherLogin} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  Correo Institucional Docente (SVC-01 scrypt + HMAC)
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                  required
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Contraseña</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                  required
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black transition"
              >
                Autenticar Docente
              </button>
              {authError && <p className="w-full text-xs text-rose-400 font-semibold">{authError}</p>}
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-300">Estado del Aula {selectedCode}:</span>
                {(['ACTIVE', 'PAUSED', 'READY'] as ClassroomSessionStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void handleToggleSessionStatus(st)}
                    className={`px-2.5 py-1 rounded-lg font-bold border text-[11px] transition ${
                      report?.classroom.sessionStatus === st
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <form onSubmit={handleCreateClassroom} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Nueva aula ej. 3.° Secundaria — B"
                  value={newGradeSection}
                  onChange={(e) => setNewGradeSection(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white w-56"
                />
                <button
                  type="submit"
                  disabled={creatingRoom || newGradeSection.trim().length < 3}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-black transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Crear Aula
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {report && (
        <>
          {/* 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>Desempeño CNEB Promedio</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">{report.kpis.avgVigesimalScore.toFixed(1)}</span>
                <span className="text-xs text-slate-400 font-mono">/ 20.0</span>
              </div>
              <div className="mt-2">
                <span
                  className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    CNEB_META[report.kpis.predominantCnebLevel].color
                  }`}
                >
                  {CNEB_META[report.kpis.predominantCnebLevel].short}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>Finalización Efectiva</span>
                <Users className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-cyan-300">{report.kpis.completionRatePct}%</span>
                <span className="text-xs text-slate-400">{report.kpis.activeStudents} estudiantes</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 mt-3 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${isHistoria ? 'bg-amber-400' : 'bg-cyan-400'}`}
                  style={{ width: `${report.kpis.completionRatePct}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>Tiempo Medio de Resolución</span>
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-amber-300">{report.kpis.avgLabDurationSec}s</span>
                <span className="text-xs text-slate-400">diagnóstico instantáneo</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">Cálculo SOA automático por etapa</p>
            </div>

            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>Telemetría Stealth Capturada</span>
                <Activity className="w-4 h-4 text-violet-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">{report.kpis.totalTelemetryEvents}</span>
                <span className="text-xs text-rose-300 font-semibold">
                  {report.kpis.totalConceptualAlerts} alertas conceptuales
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">Persistido en SQLite WAL · API v1</p>
            </div>
          </div>

          {/* Middle Analytical Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 flex flex-col gap-5">
              {/* CNEB Distribution */}
              <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
                <h3 className="text-sm font-black text-white mb-4">
                  Distribución por Niveles de Logro CNEB (Escala MINEDU)
                </h3>
                <div className="space-y-3">
                  {(['LOGRO_DESTACADO', 'LOGRO_ESPERADO', 'EN_PROCESO', 'EN_INICIO'] as CnebLevel[]).map((level) => {
                    const count = report.cnebDistribution[level];
                    const pct =
                      report.kpis.activeStudents > 0 ? Math.round((count / report.kpis.activeStudents) * 100) : 0;
                    return (
                      <div key={level}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300 font-medium">{CNEB_META[level].label}</span>
                          <span className="font-mono text-slate-200 font-bold">
                            {count} est. ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${CNEB_META[level].bar} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Dynamic Stage / Chamber Performance */}
              <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
                <h3 className="text-sm font-black text-white mb-4">
                  {isHistoria
                    ? 'Desempeño Histórico por Jornada / Tambo'
                    : isMatematica
                    ? 'Desempeño Matemático por Oleada Táctica'
                    : 'Desempeño Experimental por Cámara Física'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {report.chambers.map((ch) => (
                    <div key={ch.chamberId} className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            isHistoria ? 'text-amber-400' : isMatematica ? 'text-violet-400' : 'text-cyan-400'
                          }`}
                        >
                          {stageSingular} {ch.order}
                        </span>
                        <span className="text-xs font-black text-emerald-300">{ch.completionRatePct}%</span>
                      </div>
                      <h4 className="text-xs font-bold text-white leading-snug">
                        {ch.title.replace(/^(Cámara|Jornada|Oleada) \d — /, '')}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-1">{ch.physicsTopic}</p>

                      <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1 text-[11px] font-mono text-slate-300">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Completaron:</span>
                          <span>
                            {ch.studentsCompleted}/{report.kpis.activeStudents}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Tiempo prom.:</span>
                          <span>{Math.round(ch.avgDurationMs / 1000)}s</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Alertas:</span>
                          <span className={ch.totalErrors > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                            {ch.totalErrors}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Right 5 cols: Detected Conceptual Bottlenecks */}
            <section className="lg:col-span-5 rounded-2xl bg-slate-900/90 border border-slate-800 p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Cuellos de Botella Conceptuales Detectados
                </h3>
                <span className="text-[10px] font-mono text-slate-400">{report.bottlenecks.length} activos</span>
              </div>

              {report.bottlenecks.length === 0 ? (
                <div className="flex-1 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 p-6 flex flex-col items-center justify-center text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400/70 mb-2" />
                  <p className="text-xs font-bold text-slate-300">Sin cuellos de botella conceptuales aún</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Juega el módulo seleccionado o haz clic en "Cargar Cohorte Demo (4)" para visualizar diagnósticos.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-[420px] pr-1">
                  {report.bottlenecks.map((b) => (
                    <div key={b.id} className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            b.severity === 'ALTA'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                              : b.severity === 'MEDIA'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                          }`}
                        >
                          PRIORIDAD {b.severity}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {b.affectedStudents} est. · {b.occurrences}x
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-100">{b.title}</h4>
                      <p className="text-[11px] text-cyan-300/90 mt-1.5 leading-relaxed">
                        <strong>Intervención sugerida:</strong> {b.pedagogicalAction}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Dynamic Student Competency Matrix */}
          <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-black text-white">
                Matriz Individual de Evaluación Invisible ({report.students.length} estudiantes)
              </h3>
              <span className="text-[11px] text-slate-400">
                Actualización automática vía Socket.IO al registrar evidencias en {selectedModule}
              </span>
            </div>

            {report.students.length === 0 ? (
              <div className="rounded-xl bg-slate-950/70 border border-dashed border-slate-800 p-8 text-center">
                <p className="text-sm font-bold text-slate-300">
                  Ningún estudiante ha registrado actividad en {selectedModule} ({selectedCode})
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Inicia el videojuego del módulo o haz clic en "Cargar Cohorte Demo (4)" arriba.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-4">Estudiante</th>
                      <th className="py-2.5 px-3">Nota (0–20)</th>
                      <th className="py-2.5 px-3">Nivel CNEB</th>
                      {report.chambers.map((ch) => (
                        <th key={ch.chamberId} className="py-2.5 px-3">
                          {stageShortPrefix}
                          {ch.order}
                          {ch.chamberId === report.convergenceChamberId ? ' (Converg.)' : ''}
                        </th>
                      ))}
                      <th className="py-2.5 px-3">Alertas</th>
                      <th className="py-2.5 pl-3 text-right">Tiempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-xs">
                    {report.students.map((st) => (
                      <tr key={st.studentAlias} className="hover:bg-slate-800/35">
                        <td className="py-3 pr-4 font-bold text-white">
                          <div>{st.studentAlias}</div>
                          {st.bottlenecks.length > 0 && (
                            <div className="text-[10px] font-normal text-amber-300/80 truncate max-w-[230px]">
                              {st.bottlenecks[0]}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono font-black text-sm text-cyan-300">
                          {st.vigesimalScore.toFixed(1)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              CNEB_META[st.cnebLevel].color
                            }`}
                          >
                            {CNEB_META[st.cnebLevel].short}
                          </span>
                        </td>
                        {report.chambers.map((ch) => {
                          const m = st.chamberMetrics[ch.chamberId];
                          const showConv = ch.chamberId === report.convergenceChamberId;
                          return (
                            <td key={ch.chamberId} className="py-3 px-3 font-mono text-[11px]">
                              {showConv ? (
                                <>
                                  <span className={m?.completed ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                                    {m?.completed ? `✓ ${m.attempts} ens.` : `${m?.attempts ?? 0} ens.`}
                                  </span>
                                  <span className="ml-1.5 text-[10px] text-slate-400">
                                    ({m?.convergenceStatus ?? 'PENDIENTE'})
                                  </span>
                                </>
                              ) : (
                                <span className={m?.completed ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                                  {m?.completed
                                    ? `✓ ${Math.round(m.durationMs / 1000)}s`
                                    : (m?.attempts ?? 0) > 0 || (m?.conceptualErrors ?? 0) > 0
                                    ? 'En curso'
                                    : 'Pendiente'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-3 px-3 font-mono">
                          <span className={st.conceptualErrors > 0 ? 'text-amber-300 font-bold' : 'text-emerald-400'}>
                            {st.conceptualErrors}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-slate-300">
                          {Math.round(st.totalDurationMs / 1000)}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Live SOA Telemetry Event Feed */}
          <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
            <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              Flujo Cronológico de Eventos SOA ({selectedModule} · /api/v1/telemetry/events)
            </h3>
            {report.recentEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                Esperando primeros eventos del módulo {selectedModule} en el aula {selectedCode}...
              </p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 font-mono text-[11px]">
                {report.recentEvents.map((ev) => (
                  <div
                    key={ev.id ?? `${ev.studentAlias}-${ev.createdAt}-${ev.eventType}`}
                    className="rounded-lg bg-slate-950/90 border border-slate-800/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={isHistoria ? 'text-amber-300 font-bold' : 'text-cyan-300 font-bold'}>
                        {ev.studentAlias}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          ev.eventType === 'CONCEPTUAL_ERROR'
                            ? 'bg-rose-500/20 text-rose-300'
                            : ev.eventType === 'CHAMBER_COMPLETED' || ev.eventType === 'LAB_COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {EVENT_LABELS[ev.eventType] ?? ev.eventType}
                      </span>
                      <span className="text-slate-400">{ev.chamberId}</span>
                      <span className="text-slate-500 truncate max-w-md">{JSON.stringify(ev.parameters)}</span>
                    </div>
                    <span className="text-slate-500">{Math.round(ev.durationMs / 1000)}s</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
