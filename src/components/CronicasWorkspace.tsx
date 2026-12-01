import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  FastForward,
  Leaf,
  Package,
  RotateCcw,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type Phaser from 'phaser';
import { createCronicasGame } from '../game/cronicas/createCronicasGame';
import { CronicasGameBridge } from '../game/cronicas/cronicasBridge';
import { INITIAL_CHASQUI_INVENTORY } from '../game/cronicas/cronicasData';
import { andeanSound } from '../game/cronicas/cronicasSound';
import { createClassroomSocket, sendStealthTelemetry } from '../services/api';
import type { CronicasHudSnapshot, HistoriaChamberId, StudentSession } from '../types/domain';

interface CronicasWorkspaceProps {
  session: StudentSession;
  onOpenTeacherPanel: () => void;
  onBackToHub: () => void;
}

const JORNADAS_NAV: { id: HistoriaChamberId; order: number; label: string; sub: string }[] = [
  { id: 'TAMBO_1_QUIPU', order: 1, label: '1. Quipus', sub: 'Hatun Xauxa' },
  { id: 'TAMBO_2_TRUEQUE', order: 2, label: '2. Trueque', sub: 'Vilcashuamán' },
  { id: 'TAMBO_3_ANACRONISMOS', order: 3, label: '3. Anacronismos', sub: 'Puente Apurímac' },
];

const INITIAL_HUD: CronicasHudSnapshot = {
  chamberId: 'TAMBO_1_QUIPU',
  chamberOrder: 1,
  stage: 'RUTA',
  title: 'Tramo 1 — Ascenso desde Pachacámac hacia Hatun Xauxa',
  topic: '250 m → 3 390 m s. n. m.',
  objectiveHint: 'A/D o Flechas: correr · Espacio/W: saltar · Shift: trote · C: coca · F: charqui',
  statusBanner: 'Iniciando Crónicas del Tiempo: El Mensajero en Phaser 3...',
  statusTone: 'info',
  completedChambers: [],
  elapsedSec: 0,
  stamina: 100,
  inventory: { ...INITIAL_CHASQUI_INVENTORY },
  readouts: [],
  lastTelemetryLabel: null,
};

export const CronicasWorkspace: React.FC<CronicasWorkspaceProps> = ({
  session,
  onOpenTeacherPanel,
  onBackToHub,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const bridgeRef = useRef<CronicasGameBridge | null>(null);

  const [hud, setHud] = useState<CronicasHudSnapshot>(INITIAL_HUD);
  const [soundMuted, setSoundMuted] = useState(false);
  const [freeExploreMode, setFreeExploreMode] = useState(false);
  const [telemetryPulseCount, setTelemetryPulseCount] = useState(0);
  const [completionSummary, setCompletionSummary] = useState<{
    completedChambers: HistoriaChamberId[];
    totalDurationMs: number;
  } | null>(null);

  useEffect(() => {
    const socket = createClassroomSocket();
    socket.emit('join-classroom', {
      classroomCode: session.classroomCode,
      alias: session.studentAlias,
      role: 'STUDENT',
    });

    const bridge = new CronicasGameBridge({
      onHudUpdate: (snapshot) => setHud(snapshot),
      onTelemetryEmit: (partial) => {
        setTelemetryPulseCount((c) => c + 1);
        void sendStealthTelemetry({
          classroomCode: session.classroomCode,
          studentAlias: session.studentAlias,
          moduleId: 'HISTORIA',
          chamberId: partial.chamberId,
          eventType: partial.eventType,
          parameters: partial.parameters,
          durationMs: partial.durationMs,
        });
      },
      onJourneyCompleted: (summary) => setCompletionSummary(summary),
    });

    bridgeRef.current = bridge;

    if (containerRef.current) {
      gameRef.current = createCronicasGame(containerRef.current, bridge, 'TAMBO_1_QUIPU', true);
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
    andeanSound.setMuted(next);
  };

  const canAccessChamber = (id: HistoriaChamberId, order: number): boolean => {
    if (freeExploreMode) return true;
    if (order === 1) return true;
    if (hud.chamberId === id) return true;
    if (order === 2) return hud.completedChambers.includes('TAMBO_1_QUIPU');
    if (order === 3) return hud.completedChambers.includes('TAMBO_2_TRUEQUE');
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
      <div className="rounded-2xl bg-slate-900/90 border border-amber-500/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {JORNADAS_NAV.map((ch) => {
            const isActive = hud.chamberId === ch.id;
            const isDone = hud.completedChambers.includes(ch.id);
            const accessible = canAccessChamber(ch.id, ch.order);
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!accessible}
                onClick={() => bridgeRef.current?.goToChamber(ch.id, freeExploreMode)}
                className={`px-3 py-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-sm shadow-amber-500/20'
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
                    {ch.order}
                  </span>
                )}
                <div>
                  <div className="text-xs font-bold leading-tight">{ch.label}</div>
                  <div className="text-[10px] text-slate-400 leading-tight hidden sm:block">{ch.sub}</div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setFreeExploreMode((v) => !v)}
            title="Permite saltar libremente a cualquier Tambo o ruta para demostración docente"
            className={`ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
              freeExploreMode
                ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            {freeExploreMode ? 'Acceso Libre Activo' : 'Modo Demo'}
          </button>

          {hud.stage === 'RUTA' && freeExploreMode && (
            <button
              type="button"
              onClick={() => bridgeRef.current?.goToChamber(hud.chamberId, true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-bold transition"
            >
              <FastForward className="w-3.5 h-3.5" />
              Entrar al Tambo
            </button>
          )}
        </div>

        {/* Provision quick actions (when on route) + Utility controls */}
        <div className="flex flex-wrap items-center gap-2">
          {hud.stage === 'RUTA' && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 border border-slate-800 p-1">
              <button
                type="button"
                onClick={() => bridgeRef.current?.consumeProvision('COCA')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-[11px] font-bold transition"
                title="Chacchar hoja de coca (+42 aliento) [Tecla C]"
              >
                <Leaf className="w-3.5 h-3.5" />
                Coca ({hud.inventory.COCA}) [C]
              </button>
              <button
                type="button"
                onClick={() => bridgeRef.current?.consumeProvision('CHARQUI')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 text-[11px] font-bold transition"
                title="Comer charqui (+55 aliento) [Tecla F]"
              >
                <Package className="w-3.5 h-3.5" />
                Charqui ({hud.inventory.CHARQUI}) [F]
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => bridgeRef.current?.restartCurrent()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            title="Reiniciar etapa actual (Tecla R)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
            title={soundMuted ? 'Activar audio andino' : 'Silenciar audio'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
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
          <Compass className="w-4 h-4 text-amber-400 shrink-0" />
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
      <div className="relative rounded-2xl overflow-hidden border border-amber-500/30 bg-[#1c1917] shadow-2xl shadow-amber-950/30">
        <div ref={containerRef} className="w-full aspect-[1200/680] max-h-[60vh]" />

        {/* Celebratory Completion Overlay */}
        {completionSummary && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-6 z-20">
            <div className="max-w-lg w-full rounded-2xl bg-slate-900 border border-amber-500/50 p-6 shadow-2xl text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-4">
                <Award className="w-8 h-8 text-amber-300" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Módulo CCSS-02 · Evidencia CNEB Sincronizada
              </span>
              <h3 className="text-2xl font-black text-white mt-1">
                ¡Mensaje Entregado en el Cusco!
              </h3>
              <p className="text-sm text-slate-300 mt-2">
                Gran travesía, <strong className="text-amber-300">{session.studentAlias}</strong>. Completaste el
                Qhapaq Ñan decodificando quipus posicionales, negociando trueque recíproco entre pisos ecológicos y
                detectando anacronismos históricos sin un solo cuestionario.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 text-left">
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Jornadas</div>
                  <div className="text-lg font-black text-emerald-300">
                    {completionSummary.completedChambers.length} / 3
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tiempo Total</div>
                  <div className="text-lg font-black text-amber-300">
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
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black transition"
                >
                  <BarChart3 className="w-4 h-4" />
                  Ver Analítica en Panel Docente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompletionSummary(null);
                    bridgeRef.current?.resetInventory();
                    bridgeRef.current?.goToChamber('TAMBO_1_QUIPU', false);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-bold transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rejugar Travesía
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

      {/* Controls & Stealth Telemetry Footer */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          {hud.objectiveHint}
        </span>
        <span className="font-mono text-amber-300/90">
          {hud.lastTelemetryLabel
            ? `Último evento SOA → ${hud.lastTelemetryLabel}`
            : `Chasqui: ${session.studentAlias} · Aula ${session.classroomCode}`}
        </span>
      </div>
    </div>
  );
};
