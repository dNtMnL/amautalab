import React, { useEffect, useState } from 'react';
import { Atom, BarChart3, Castle, Compass, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import type { CourseAreaId, CourseModuleDescriptor } from './types/domain';

const FALLBACK_MODULES: CourseModuleDescriptor[] = [
  {
    id: 'CIENCIAS',
    code: 'CYT-01',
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
    areaTitle: 'Ciencias Sociales / Historia',
    gameTitle: 'Crónicas del Tiempo: El Mensajero',
    genre: 'Exploración 2D, Sigilo y Gestión de Recursos',
    cnebCompetency: 'Construye interpretaciones históricas y gestiona recursos económicos.',
    readiness: 'PLANNED_PHASE_2',
    mechanicsSummary: [
      'Rutas del Qhapaq Ñan administrando resistencia entre tambos andinos',
      'Decodificación táctil de Quipus por posición y color de cuerda',
      'Trueque recíproco e identificación de anacronismos históricos',
    ],
    telemetryIndicators: ['Precisión contable en quipus', 'Eficiencia logística regional'],
  },
  {
    id: 'MATEMATICA',
    code: 'MAT-03',
    areaTitle: 'Matemática',
    gameTitle: 'La Fortaleza de las Proporciones',
    genre: 'Tower Defense Táctico y Balística Cartesiana',
    cnebCompetency: 'Resuelve problemas de cantidad, forma, movimiento y localización.',
    readiness: 'PLANNED_PHASE_3',
    mechanicsSummary: [
      'Tanques visuales de fracciones (3/4, 5/8) y mezclas porcentuales exactas',
      'Ajuste de ángulos (45°, 60°) y coordenadas (x, y) en morteros parabólicos',
      'Defensa táctica en tiempo real sin formularios de examen',
    ],
    telemetryIndicators: ['Exactitud proporcional', 'Precisión angular y cartesiana'],
  },
];

const ICONS: Record<CourseAreaId, React.ReactNode> = {
  CIENCIAS: <Atom className="w-7 h-7 text-cyan-400" />,
  HISTORIA: <Compass className="w-7 h-7 text-amber-400" />,
  MATEMATICA: <Castle className="w-7 h-7 text-violet-400" />,
};

export default function App() {
  const [modules, setModules] = useState<CourseModuleDescriptor[]>(FALLBACK_MODULES);
  const [soaConnected, setSoaConnected] = useState(false);

  useEffect(() => {
    fetch('/api/v1/curriculum/modules')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((data) => {
        if (Array.isArray(data?.modules)) {
          setModules(data.modules);
        }
        setSoaConnected(true);
      })
      .catch(() => setSoaConnected(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight">AmautaLab</h1>
              <p className="text-xs text-slate-400">
                Plataforma Modular de Aprendizaje Integrado (Stealth Learning) · Aula AMA-101
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                soaConnected
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {soaConnected ? 'Núcleo SOA Conectado' : 'Modo Previsualización'}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold transition"
            >
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              Panel Analítico Docente
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            Selecciona un Área Curricular
          </span>
          <h2 className="text-3xl font-black mt-1">
            Aprende experimentando con sistemas reales, cero cuestionarios
          </h2>
          <p className="text-sm text-slate-400 mt-2 max-w-3xl">
            Cada curso es un videojuego 2D independiente donde las leyes físicas, los procesos históricos y las
            proporciones matemáticas son las herramientas directas para superar cada nivel.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {modules.map((mod) => {
            const isReady = mod.readiness === 'ACTIVE_VERTICAL_SLICE';
            return (
              <article
                key={mod.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition ${
                  isReady
                    ? 'bg-slate-900/90 border-cyan-500/50 shadow-xl shadow-cyan-950/40'
                    : 'bg-slate-900/50 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">{ICONS[mod.id]}</div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                        isReady
                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {isReady ? 'Hito 1 · En Construcción Activa' : 'Siguiente Fase Modular'}
                    </span>
                  </div>

                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{mod.areaTitle}</p>
                  <h3 className="text-xl font-black text-white mt-0.5">{mod.gameTitle}</h3>
                  <p className="text-xs text-cyan-300/90 font-medium mt-1">{mod.genre}</p>

                  <p className="text-xs text-slate-400 mt-3 leading-relaxed border-l-2 border-slate-700 pl-3">
                    {mod.cnebCompetency}
                  </p>

                  <ul className="mt-4 space-y-2">
                    {mod.mechanicsSummary.map((m) => (
                      <li key={m} className="text-xs text-slate-300 flex items-start gap-2">
                        <span className="text-cyan-400 font-bold">•</span>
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
                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      isReady ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isReady ? 'Módulo Prioritario' : 'Programado'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
