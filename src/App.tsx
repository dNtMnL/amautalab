import React, { useEffect, useState } from 'react';
import {
  Atom,
  BarChart3,
  Castle,
  CheckCircle2,
  Clock,
  Compass,
  Gamepad2,
  LayoutGrid,
  Play,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import { AlquimiaWorkspace } from './components/AlquimiaWorkspace';
import { CronicasWorkspace } from './components/CronicasWorkspace';
import { FortalezaWorkspace } from './components/FortalezaWorkspace';
import { TeacherDashboard } from './components/TeacherDashboard';
import { fetchCurriculumModules, joinClassroomAsStudent } from './services/api';
import type { CourseAreaId, CourseModuleDescriptor, PlayableModuleId, StudentSession } from './types/domain';

type AppView = 'HUB' | 'GAME_CIENCIAS' | 'GAME_HISTORIA' | 'GAME_MATEMATICA' | 'TEACHER_PANEL';

const FALLBACK_MODULES: CourseModuleDescriptor[] = [
  {
    id: 'CIENCIAS',
    code: 'CYT-01',
    milestone: 1,
    areaTitle: 'Ciencia y Tecnología',
    gameTitle: 'Alquimia Elementa',
    genre: 'Plataformas 2D y Puzles de Físicas (Phaser 3 + Matter.js)',
    cnebCompetency: 'Explica el mundo físico basándose en conocimientos sobre materia y energía.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Rayo criogénico (-20 °C) y calorífico (+120 °C) para congelar o evaporar agua en vivo',
      'Calibración física de masa (kg), impulso (N) y fricción en rampas y abismos',
      'Flotabilidad y densidad hidrostática para activar compuertas sin preguntas de opción múltiple',
    ],
    telemetryIndicators: [
      'Transiciones térmicas efectivas',
      'Convergencia experimental fuerza-masa-fricción',
    ],
  },
  {
    id: 'HISTORIA',
    code: 'CCSS-02',
    milestone: 2,
    areaTitle: 'Ciencias Sociales / Historia',
    gameTitle: 'Crónicas del Tiempo: El Mensajero',
    genre: 'Exploración 2D por el Qhapaq Ñan, Gestión de Recursos e Investigación',
    cnebCompetency: 'Construye interpretaciones históricas y gestiona responsablemente los recursos económicos.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Carrera de chasqui por el Qhapaq Ñan gestionando aliento, clima de puna y provisiones',
      'Decodificación posicional de Quipus (centenas, decenas, unidades) desde las qollqas',
      'Trueque recíproco entre pisos ecológicos y detección de anacronismos en el puente',
    ],
    telemetryIndicators: ['Precisión contable en quipus', 'Reciprocidad ecológica y cronología'],
  },
  {
    id: 'MATEMATICA',
    code: 'MAT-03',
    milestone: 3,
    areaTitle: 'Matemática',
    gameTitle: 'La Fortaleza de las Proporciones',
    genre: 'Tower Defense Táctico y Balística Cartesiana 2D (Phaser 3)',
    cnebCompetency: 'Resuelve problemas de cantidad, forma, movimiento y localización.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Reactores visuales de fracciones (1/2, 1/4, 1/8) para igualar escudos enemigos',
      'Mezclador porcentual dual (complemento al 100 % y conversión 3/4 ↔ 75 %)',
      'Artillería parabólica en plano cartesiano (x, y) ajustando ángulo θ y velocidad v₀',
    ],
    telemetryIndicators: ['Exactitud proporcional', 'Convergencia angular y cartesiana'],
  },
];

const ICONS: Record<CourseAreaId, React.ReactNode> = {
  CIENCIAS: <Atom className="w-7 h-7 text-cyan-400" />,
  HISTORIA: <Compass className="w-7 h-7 text-amber-400" />,
  MATEMATICA: <Castle className="w-7 h-7 text-violet-400" />,
};

function moduleToView(mod: PlayableModuleId): AppView {
  if (mod === 'HISTORIA') return 'GAME_HISTORIA';
  if (mod === 'MATEMATICA') return 'GAME_MATEMATICA';
  return 'GAME_CIENCIAS';
}

export default function App() {
  const [modules, setModules] = useState<CourseModuleDescriptor[]>(FALLBACK_MODULES);
  const [soaConnected, setSoaConnected] = useState(false);
  const [view, setView] = useState<AppView>('HUB');
  const [teacherPanelModule, setTeacherPanelModule] = useState<PlayableModuleId>('CIENCIAS');

  const [classroomInput, setClassroomInput] = useState('AMA-101');
  const [aliasInput, setAliasInput] = useState(() => localStorage.getItem('amautalab_student_alias') || 'Estudiante_2A');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [studentSession, setStudentSession] = useState<StudentSession | null>(() => {
    const saved = localStorage.getItem('amautalab_student_session');
    try {
      return saved ? (JSON.parse(saved) as StudentSession) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    fetchCurriculumModules()
      .then((mods) => {
        if (Array.isArray(mods) && mods.length > 0) setModules(mods);
        setSoaConnected(true);
      })
      .catch(() => setSoaConnected(false));
  }, []);

  const ensureSessionAndOpen = async (targetModule: PlayableModuleId, e?: React.FormEvent) => {
    e?.preventDefault();
    setJoinError(null);
    const code = classroomInput.trim().toUpperCase() || 'AMA-101';
    const alias = aliasInput.trim() || 'Estudiante_2A';

    setJoining(true);
    try {
      const session = await joinClassroomAsStudent(code, alias);
      setStudentSession(session);
      localStorage.setItem('amautalab_student_alias', session.studentAlias);
      localStorage.setItem('amautalab_student_session', JSON.stringify(session));
      setTeacherPanelModule(targetModule);
      setView(moduleToView(targetModule));
    } catch (err) {
      if (!soaConnected) {
        const fallback: StudentSession = {
          classroomCode: code,
          studentAlias: alias,
          gradeSection: '2.° Secundaria — Sección A',
          activeModule: targetModule,
          sessionStatus: 'ACTIVE',
          joinedAt: new Date().toISOString(),
        };
        setStudentSession(fallback);
        setTeacherPanelModule(targetModule);
        setView(moduleToView(targetModule));
      } else {
        setJoinError(err instanceof Error ? err.message : 'No se pudo conectar al aula.');
      }
    } finally {
      setJoining(false);
    }
  };

  const openModuleFromNav = (target: PlayableModuleId) => {
    if (studentSession) {
      setTeacherPanelModule(target);
      setView(moduleToView(target));
    } else {
      void ensureSessionAndOpen(target);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 sm:px-6 py-3 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setView('HUB')} className="flex items-center gap-3 text-left group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight leading-tight">AmautaLab</h1>
              <p className="text-[11px] text-slate-400">
                Stealth Learning · TOGAF + SOA · Aula {studentSession?.classroomCode || classroomInput}
              </p>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('HUB')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                view === 'HUB'
                  ? 'bg-slate-800 border-cyan-500/50 text-white'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
              Hub Curricular
            </button>

            <button
              type="button"
              onClick={() => openModuleFromNav('CIENCIAS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                view === 'GAME_CIENCIAS'
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Alquimia Elementa
            </button>

            <button
              type="button"
              onClick={() => openModuleFromNav('HISTORIA')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                view === 'GAME_HISTORIA'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Crónicas del Tiempo
            </button>

            <button
              type="button"
              onClick={() => openModuleFromNav('MATEMATICA')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                view === 'GAME_MATEMATICA'
                  ? 'bg-violet-500 text-white border-violet-400'
                  : 'bg-violet-500/15 border-violet-500/40 text-violet-200 hover:bg-violet-500/25'
              }`}
            >
              <Castle className="w-3.5 h-3.5" />
              La Fortaleza
            </button>

            <button
              type="button"
              onClick={() => setView('TEACHER_PANEL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                view === 'TEACHER_PANEL'
                  ? 'bg-indigo-500 text-white border-indigo-400'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-cyan-300" />
              Panel Analítico Docente
            </button>

            <span
              className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                soaConnected
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {soaConnected ? 'SOA Activo' : 'Sin conexión SOA'}
            </span>
          </nav>
        </div>
      </header>

      {view === 'GAME_CIENCIAS' && studentSession ? (
        <main className="flex-1">
          <AlquimiaWorkspace
            session={studentSession}
            onOpenTeacherPanel={() => {
              setTeacherPanelModule('CIENCIAS');
              setView('TEACHER_PANEL');
            }}
            onBackToHub={() => setView('HUB')}
          />
        </main>
      ) : view === 'GAME_HISTORIA' && studentSession ? (
        <main className="flex-1">
          <CronicasWorkspace
            session={studentSession}
            onOpenTeacherPanel={() => {
              setTeacherPanelModule('HISTORIA');
              setView('TEACHER_PANEL');
            }}
            onBackToHub={() => setView('HUB')}
          />
        </main>
      ) : view === 'GAME_MATEMATICA' && studentSession ? (
        <main className="flex-1">
          <FortalezaWorkspace
            session={studentSession}
            onOpenTeacherPanel={() => {
              setTeacherPanelModule('MATEMATICA');
              setView('TEACHER_PANEL');
            }}
            onBackToHub={() => setView('HUB')}
          />
        </main>
      ) : view === 'TEACHER_PANEL' ? (
        <main className="flex-1">
          <TeacherDashboard
            defaultClassroomCode={studentSession?.classroomCode || classroomInput}
            initialModuleId={teacherPanelModule}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
          {/* Student Session Bar */}
          <form
            onSubmit={(e) => void ensureSessionAndOpen('MATEMATICA', e)}
            className="mb-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-violet-950/40 border border-violet-500/35 p-5 flex flex-wrap items-end justify-between gap-4 shadow-xl shadow-slate-950/50"
          >
            <div className="max-w-xl">
              <span className="text-[11px] font-bold uppercase tracking-widest text-violet-400">
                3 Módulos Jugables 100% · Identificación de Sesión Estudiantil (SVC-01)
              </span>
              <h2 className="text-2xl sm:text-3xl font-black mt-1 leading-tight">
                Aprende experimentando con mundos reales, cero cuestionarios
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
                Conéctate a tu aula para transmitir telemetría invisible (<em>Stealth Assessment</em>) en tiempo real al
                Panel Analítico Docente en Ciencias, Historia y Matemática.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Código de Aula</label>
                <input
                  type="text"
                  value={classroomInput}
                  onChange={(e) => setClassroomInput(e.target.value.toUpperCase())}
                  className="w-28 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono font-bold text-cyan-300 uppercase focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Alias del Estudiante
                </label>
                <div className="relative">
                  <UserCircle2 className="w-4 h-4 text-slate-500 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="Ej. Camila_2A"
                    className="w-44 rounded-xl bg-slate-950 border border-slate-700 pl-8 pr-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-violet-400"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={joining}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-black transition shadow-lg shadow-violet-500/25"
              >
                <Play className="w-4 h-4 fill-current" />
                {joining ? 'Conectando...' : 'Jugar La Fortaleza'}
              </button>
            </div>
            {joinError && <p className="w-full text-xs text-rose-400 font-semibold">{joinError}</p>}
          </form>

          {/* 3 Modular Course Cards — All 3 Active & 100% Playable! */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {modules.map((mod) => {
              const isHistoria = mod.id === 'HISTORIA';
              const isMatematica = mod.id === 'MATEMATICA';
              const cardAccent = isHistoria
                ? 'border-amber-500/60 shadow-amber-950/35'
                : isMatematica
                ? 'border-violet-500/60 shadow-violet-950/35'
                : 'border-cyan-500/60 shadow-cyan-950/40';
              const badgeAccent = isHistoria
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : isMatematica
                ? 'bg-violet-500/15 text-violet-300 border-violet-500/40'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
              const btnAccent = isHistoria
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : isMatematica
                ? 'bg-violet-500 hover:bg-violet-400 text-white'
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950';
              const bulletAccent = isHistoria
                ? 'text-amber-400'
                : isMatematica
                ? 'text-violet-400'
                : 'text-cyan-400';
              const ctaText = isHistoria
                ? 'Iniciar Travesía'
                : isMatematica
                ? 'Defender Fortaleza'
                : 'Iniciar Laboratorio';

              return (
                <article
                  key={mod.id}
                  className={`rounded-2xl border p-6 flex flex-col justify-between transition bg-slate-900/95 shadow-xl ${cardAccent}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">{ICONS[mod.id]}</div>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${badgeAccent}`}>
                        Hito {mod.milestone ?? (isHistoria ? 2 : isMatematica ? 3 : 1)} · Jugable 100%
                      </span>
                    </div>

                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{mod.areaTitle}</p>
                    <h3 className="text-xl font-black text-white mt-0.5">{mod.gameTitle}</h3>
                    <p className={`text-xs font-medium mt-1 ${bulletAccent}`}>{mod.genre}</p>

                    <p className="text-xs text-slate-400 mt-3 leading-relaxed border-l-2 border-slate-700 pl-3">
                      {mod.cnebCompetency}
                    </p>

                    <ul className="mt-4 space-y-2">
                      {mod.mechanicsSummary.map((m) => (
                        <li key={m} className="text-xs text-slate-300 flex items-start gap-2">
                          <span className={`${bulletAccent} font-bold`}>•</span>
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      Telemetría CNEB activa
                    </span>
                    <button
                      type="button"
                      onClick={() => void ensureSessionAndOpen(mod.id as PlayableModuleId)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition ${btnAccent}`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {ctaText}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}
