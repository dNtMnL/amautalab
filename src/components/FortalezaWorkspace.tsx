import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Castle,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type Phaser from 'phaser';
import { createFortalezaGame } from '../game/fortaleza/createFortalezaGame';
import { FortalezaGameBridge } from '../game/fortaleza/fortalezaBridge';
import { fortalezaSound } from '../game/fortaleza/fortalezaSound';
import { createClassroomSocket, sendStealthTelemetry } from '../services/api';
import type { FortalezaHudSnapshot, MatematicaChamberId, StudentSession } from '../types/domain';

interface FortalezaWorkspaceProps {
  session: StudentSession;
  onOpenTeacherPanel: () => void;
  onBackToHub: () => void;
}

const WAVES_NAV: { id: MatematicaChamberId; order: number; label: string; sub: string }[] = [
  { id: 'OLEADA_1_FRACCIONES', order: 1, label: '1. Fracciones', sub: 'Válvulas 1/2 · 1/4 · 1/8' },
  { id: 'OLEADA_2_PORCENTAJES', order: 2, label: '2. Porcentajes', sub: 'Mezcla dual 100 %' },
  { id: 'OLEADA_3_BALISTICA', order: 3, label: '3. Balística (x, y)', sub: 'Ángulos y parábolas' },
];

const INITIAL_HUD: FortalezaHudSnapshot = {
  chamberId: 'OLEADA_1_FRACCIONES',
  chamberOrder: 1,
  title: 'Oleada 1 — Reactores de Fracciones Visuales',
  topic: 'Equivalencias y suma heterogénea (1/2, 1/4, 1/8)',
  objectiveHint: 'Teclas 1 (+1/2), 2 (+1/4), 3 (+1/8), 0 (vaciar) y Espacio para disparar',
  statusBanner: 'Iniciando La Fortaleza de las Proporciones en Phaser 3...',
  statusTone: 'info',
  completedChambers: [],
  fortressIntegrity: 100,
  elapsedSec: 0,
  readouts: [],
  lastTelemetryLabel: null,
};

export const FortalezaWorkspace: React.FC<FortalezaWorkspaceProps> = ({
  session,
  onOpenTeacherPanel,
  onBackToHub,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const bridgeRef = useRef<FortalezaGameBridge | null>(null);

  const [hud, setHud] = useState<FortalezaHudSnapshot>(INITIAL_HUD);
  const [soundMuted, setSoundMuted] = useState(false);
  const [freeExploreMode, setFreeExploreMode] = useState(false);
  const [telemetryPulseCount, setTelemetryPulseCount] = useState(0);
  const [completionSummary, setCompletionSummary] = useState<{
    completedChambers: MatematicaChamberId[];
    totalDurationMs: number;
  } | null>(null);

  useEffect(() => {
    const socket = createClassroomSocket();
    socket.emit('join-classroom', {
      classroomCode: session.classroomCode,
      alias: session.studentAlias,
      role: 'STUDENT',
    });

    const bridge = new FortalezaGameBridge({
      onHudUpdate: (snapshot) => setHud(snapshot),
      onTelemetryEmit: (partial) => {
        setTelemetryPulseCount((c) => c + 1);
        void sendStealthTelemetry({
          classroomCode: session.classroomCode,
          studentAlias: session.studentAlias,
          moduleId: 'MATEMATICA',
          chamberId: partial.chamberId,
          eventType: partial.eventType,
          parameters: partial.parameters,
          durationMs: partial.durationMs,
        });
      },
      onFortressCompleted: (summary) => setCompletionSummary(summary),
    });

    bridgeRef.current = bridge;

    if (containerRef.current) {
      gameRef.current = createFortalezaGame(containerRef.current, bridge, 'OLEADA_1_FRACCIONES');
    }

    return () => {
      socket.emit('leave-classroom', { classroomCode: session.classroomCode });
      socket.disconnect();
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
      bridgeRef.current = null;
    };
  }, [session.classroomCode, session.studentAlias]);

  const toggleSound = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    fortalezaSound.setMuted(next);
  };

  const canAccessWave = (id: MatematicaChamberId, order: number): boolean => {
    if (freeExploreMode) return true;
    if (order === 1) return true;
    if (hud.chamberId === id) return true;
    if (order === 2) return hud.completedChambers.includes('OLEADA_1_FRACCIONES');
    if (order === 3) return hud.completedChambers.includes('OLEADA_2_PORCENTAJES');
    return false;
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const accentBadgeClass = (accent: 'cyan' | 'amber' | 'emerald' | 'slate' | 'rose') => {
    switch (accent) {
      case 'cyan':
        return 'bg-cyan-500/15 text-cyan-200 border-cyan-500/40';
      case 'amber':
        return 'bg-amber-500/15 text-amber-200 border-amber-500/40';
      case 'emerald':
        return 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40';
      case 'rose':
        return 'bg-rose-500/15 text-rose-200 border-rose-500/40';
      default:
        return 'bg-slate-800 text-slate-200 border-slate-700';
    }
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 py-4 flex flex-col gap-3">
      {/* Top Compact HUD Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-violet-500/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {WAVES_NAV.map((w) => {
            const isActive = hud.chamberId === w.id;
            const isDone = hud.completedChambers.includes(w.id);
            const accessible = canAccessWave(w.id, w.order);
            return (
              <button
                key={w.id}
                type="button"
                disabled={!accessible}
                onClick={() => bridgeRef.current?.goToChamber(w.id)}
                className={`px-3 py-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                  isActive
                    ? 'bg-violet-500/25 border-violet-400 text-white shadow-sm shadow-violet-500/25'
                    : isDone
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/20'
                    : accessible
                    ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'bg-slate-950/60 border-slate-800/80 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-slate-800 text-[10px] font-bold flex items-center justify-center">
                    {w.order}
                  </span>
                )}
                <div>
                  <div className="text-xs font-bold leading-tight">{w.label}</div>
                  <div className="text-[10px] text-slate-400 leading-tight hidden sm:block">{w.sub}</div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setFreeExploreMode((v) => !v)}
            title="Permite saltar libremente entre oleadas para demostración docente"
            className={`ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
              freeExploreMode
                ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            {freeExploreMode ? 'Acceso Libre Activo' : 'Modo Demo'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => bridgeRef.current?.restartCurrent()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            title="Reiniciar oleada actual (Tecla R)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
            title={soundMuted ? 'Activar audio' : 'Silenciar audio'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-violet-400" />}
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            SOA: {telemetryPulseCount} ev · {formatTime(hud.elapsedSec)}
          </span>
        </div>
      </div>

      {/* Status & Live Readouts Bar */}
      <div
        className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
          hud.statusTone === 'success'
            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-100'
            : hud.statusTone === 'warning'
            ? 'bg-amber-950/50 border-amber-500/40 text-amber-100'
            : 'bg-slate-900/80 border-slate-800 text-slate-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Castle className="w-4 h-4 text-violet-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium leading-snug">{hud.statusBanner}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hud.readouts.map((r) => (
            <span
              key={r.label}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${accentBadgeClass(
                r.accent
              )}`}
            >
              <span className="opacity-75">{r.label}:</span>
              <span>{r.value}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Phaser 3 Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-violet-500/30 bg-[#070616] shadow-2xl shadow-violet-950/40">
        <div ref={containerRef} className="w-full aspect-[1200/680] max-h-[60vh]" />

        {/* Celebratory Completion Overlay */}
        {completionSummary && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-6 z-20">
            <div className="max-w-lg w-full rounded-2xl bg-slate-900 border border-violet-500/50 p-6 shadow-2xl text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/20 border border-violet-400/50 flex items-center justify-center mb-4">
                <Award className="w-8 h-8 text-violet-300" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-violet-400">
                Módulo MAT-03 · Evidencia CNEB Sincronizada
              </span>
              <h3 className="text-2xl font-black text-white mt-1">
                ¡Fortaleza de las Proporciones Defendida!
              </h3>
              <p className="text-sm text-slate-300 mt-2">
                Excelente precisión táctica, <strong className="text-violet-300">{session.studentAlias}</strong>.
                Superaste las 3 oleadas calibrando fracciones equivalentes, porcentajes complementarios y artillería
                parabólica en el plano cartesiano sin un solo cuestionario.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 text-left">
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Oleadas</div>
                  <div className="text-lg font-black text-emerald-300">
                    {completionSummary.completedChambers.length} / 3
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tiempo Total</div>
                  <div className="text-lg font-black text-violet-300">
                    {formatTime(Math.round(completionSummary.totalDurationMs / 1000))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Telemetría</div>
                  <div className="text-lg font-black text-cyan-300">{telemetryPulseCount} ev</div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenTeacherPanel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-black transition"
                >
                  <BarChart3 className="w-4 h-4" />
                  Ver Analítica en Panel Docente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompletionSummary(null);
                    bridgeRef.current?.goToChamber('OLEADA_1_FRACCIONES');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-bold transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rejugar Defensa
                </button>
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-sm font-semibold transition"
                >
                  Volver al Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          {hud.objectiveHint}
        </span>
        <span className="font-mono text-violet-300/90">
          {hud.lastTelemetryLabel
            ? `Último evento SOA → ${hud.lastTelemetryLabel}`
            : `Estratega: ${session.studentAlias} · Aula ${session.classroomCode}`}
        </span>
      </div>
    </div>
  );
};
