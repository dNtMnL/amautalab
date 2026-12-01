import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Flame,
  Gauge,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type Phaser from 'phaser';
import { createAlquimiaGame } from '../game/alquimia/createAlquimiaGame';
import { AlquimiaGameBridge } from '../game/alquimia/gameBridge';
import { SURFACE_MATERIALS } from '../game/alquimia/physicsConstants';
import { labSound } from '../game/alquimia/soundEngine';
import { createClassroomSocket, sendStealthTelemetry } from '../services/api';
import type {
  AlquimiaHudSnapshot,
  ChamberId,
  StudentSession,
  SurfaceMaterialId,
} from '../types/domain';

interface AlquimiaWorkspaceProps {
  session: StudentSession;
  onOpenTeacherPanel: () => void;
  onBackToHub: () => void;
}

const CHAMBERS_NAV: { id: ChamberId; order: number; label: string; sub: string }[] = [
  { id: 'CAMARA_1_ESTADOS', order: 1, label: '1. Termodinámica', sub: 'Cambios de fase' },
  { id: 'CAMARA_2_DINAMICA', order: 2, label: '2. Dinámica', sub: 'Fuerza, masa y fricción' },
  { id: 'CAMARA_3_ARQUIMEDES', order: 3, label: '3. Arquímedes', sub: 'Densidad y flotabilidad' },
];

const INITIAL_HUD: AlquimiaHudSnapshot = {
  chamberId: 'CAMARA_1_ESTADOS',
  chamberOrder: 1,
  chamberTitle: 'Cámara 1 — Termodinámica y Cambios de Fase',
  physicsTopic: 'Solidificación (≤ 0 °C) · Vaporización (≥ 100 °C)',
  toolMode: 'CRYO',
  objectiveHint: 'WASD/Flechas: mover y saltar · Clic izq.: rayo activo · Clic der.: +120 °C · Q: alternar',
  statusBanner: 'Iniciando motor físico Phaser 3 + Matter.js...',
  statusTone: 'info',
  completedChambers: [],
  labCompleted: false,
  elapsedSec: 0,
  readouts: [],
  chamber2: {
    massKg: 25,
    impulseN: 250,
    surface: 'MADERA',
    isLaunching: false,
    lastOutcome: 'IDLE',
    lastDeltaMeters: null,
    liveSpeedMs: 0,
    liveKineticEnergyJ: 0,
    liveFrictionN: 0,
    attempts: 0,
  },
  lastTelemetryLabel: null,
};

export const AlquimiaWorkspace: React.FC<AlquimiaWorkspaceProps> = ({
  session,
  onOpenTeacherPanel,
  onBackToHub,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const bridgeRef = useRef<AlquimiaGameBridge | null>(null);

  const [hud, setHud] = useState<AlquimiaHudSnapshot>(INITIAL_HUD);
  const [soundMuted, setSoundMuted] = useState(false);
  const [freeExploreMode, setFreeExploreMode] = useState(false);
  const [telemetryPulseCount, setTelemetryPulseCount] = useState(0);
  const [completionSummary, setCompletionSummary] = useState<{
    completedChambers: ChamberId[];
    totalDurationMs: number;
  } | null>(null);

  useEffect(() => {
    const socket = createClassroomSocket();
    socket.emit('join-classroom', {
      classroomCode: session.classroomCode,
      alias: session.studentAlias,
      role: 'STUDENT',
    });

    const bridge = new AlquimiaGameBridge({
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onTelemetryEmit: (partial) => {
        setTelemetryPulseCount((c) => c + 1);
        void sendStealthTelemetry({
          classroomCode: session.classroomCode,
          studentAlias: session.studentAlias,
          moduleId: 'CIENCIAS',
          chamberId: partial.chamberId,
          eventType: partial.eventType,
          parameters: partial.parameters,
          durationMs: partial.durationMs,
        });
      },
      onLabCompleted: (summary) => {
        setCompletionSummary(summary);
      },
    });

    bridgeRef.current = bridge;

    if (containerRef.current) {
      gameRef.current = createAlquimiaGame(containerRef.current, bridge, 'CAMARA_1_ESTADOS');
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
    labSound.setMuted(next);
  };

  const canAccessChamber = (id: ChamberId, order: number): boolean => {
    if (freeExploreMode) return true;
    if (order === 1) return true;
    if (hud.chamberId === id) return true;
    if (order === 2) return hud.completedChambers.includes('CAMARA_1_ESTADOS');
    if (order === 3) return hud.completedChambers.includes('CAMARA_2_DINAMICA');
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
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {CHAMBERS_NAV.map((ch) => {
            const isActive = hud.chamberId === ch.id;
            const isDone = hud.completedChambers.includes(ch.id);
            const accessible = canAccessChamber(ch.id, ch.order);
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!accessible}
                onClick={() => bridgeRef.current?.goToChamber(ch.id)}
                className={`px-3 py-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                  isActive
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-sm shadow-cyan-500/20'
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
            title="Permite saltar libremente entre cámaras para demostración docente o evaluación"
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

        {/* Modulator Tool Controls + Utility Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => bridgeRef.current?.setToolMode('CRYO')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                hud.toolMode === 'CRYO'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              Criogénico -20 °C
            </button>
            <button
              type="button"
              onClick={() => bridgeRef.current?.setToolMode('THERMAL')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                hud.toolMode === 'THERMAL'
                  ? 'bg-orange-500 text-slate-950 shadow'
                  : 'text-orange-300 hover:bg-slate-800'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Calorífico +120 °C
            </button>
          </div>

          <button
            type="button"
            onClick={() => bridgeRef.current?.restartChamber()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            title="Reiniciar cámara actual (Tecla R)"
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
            {soundMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            SOA: {telemetryPulseCount} ev · {formatTime(hud.elapsedSec)}
          </span>
        </div>
      </div>

      {/* Status & Live Scientific Readout Bar */}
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
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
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

      {/* Phaser 3 + Matter.js Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#060b16] shadow-2xl shadow-cyan-950/40">
        <div ref={containerRef} className="w-full aspect-[1200/680] max-h-[58vh]" />

        {/* Celebratory Lab Completion Overlay (Zero Quiz — Stealth Evidence Summary) */}
        {completionSummary && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-6 z-20">
            <div className="max-w-lg w-full rounded-2xl bg-slate-900 border border-emerald-500/50 p-6 shadow-2xl shadow-emerald-950/50 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center mb-4">
                <Award className="w-8 h-8 text-emerald-300" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Módulo CYT-01 · Evidencia CNEB Sincronizada
              </span>
              <h3 className="text-2xl font-black text-white mt-1">
                ¡Laboratorio Alquimia Elementa Completado!
              </h3>
              <p className="text-sm text-slate-300 mt-2">
                Excelente trabajo, <strong className="text-cyan-300">{session.studentAlias}</strong>. Superaste las 3
                cámaras experimentales aplicando termodinámica, dinámica newtoniana y principio de Arquímedes sin un
                solo cuestionario.
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 text-left">
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Cámaras</div>
                  <div className="text-lg font-black text-emerald-300">
                    {completionSummary.completedChambers.length} / 3
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tiempo Total</div>
                  <div className="text-lg font-black text-cyan-300">
                    {formatTime(Math.round(completionSummary.totalDurationMs / 1000))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Telemetría</div>
                  <div className="text-lg font-black text-amber-300">{telemetryPulseCount} ev</div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenTeacherPanel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black transition"
                >
                  <BarChart3 className="w-4 h-4" />
                  Ver Analítica en Panel Docente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompletionSummary(null);
                    bridgeRef.current?.goToChamber('CAMARA_1_ESTADOS');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-bold transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rejugar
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

      {/* Chamber 2 Tactile Newtonian Calibration Console (renders cleanly in Chamber 2) */}
      {hud.chamberId === 'CAMARA_2_DINAMICA' && (
        <div className="rounded-2xl bg-slate-900/95 border border-cyan-500/30 p-4 grid grid-cols-1 lg:grid-cols-4 gap-4 items-center">
          {/* Mass Control */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              1. Masa de la Vagoneta (m) [Z/X]
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([10, 25, 40] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => bridgeRef.current?.setChamber2Mass(m)}
                  className={`py-2 rounded-lg text-xs font-black border transition ${
                    hud.chamber2.massKg === m
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {m} kg
                </button>
              ))}
            </div>
          </div>

          {/* Impulse Force Control */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              <span>2. Fuerza Pistón (F) [↑/↓]</span>
              <span className="text-amber-300 font-mono">{hud.chamber2.impulseN} N</span>
            </div>
            <input
              type="range"
              min={150}
              max={450}
              step={50}
              value={hud.chamber2.impulseN}
              onChange={(e) => bridgeRef.current?.setChamber2Impulse(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-0.5">
              <span>150 N</span>
              <span>a = {(hud.chamber2.impulseN / hud.chamber2.massKg).toFixed(1)} m/s²</span>
              <span>450 N</span>
            </div>
          </div>

          {/* Friction Surface Material Control */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              3. Pista de Frenado (μ) [1/2/3]
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['HIELO', 'MADERA', 'BASALTO'] as SurfaceMaterialId[]).map((matId) => {
                const mat = SURFACE_MATERIALS[matId];
                const selected = hud.chamber2.surface === matId;
                return (
                  <button
                    key={matId}
                    type="button"
                    onClick={() => bridgeRef.current?.setChamber2Surface(matId)}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-bold border transition ${
                      selected
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>{matId}</div>
                    <div className="text-[10px] opacity-80 font-mono">μ={mat.mu}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Launch Action */}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => bridgeRef.current?.launchChamber2Cart()}
              disabled={hud.chamber2.isLaunching}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-4 h-4 fill-current" />
              {hud.chamber2.isLaunching ? 'Simulando Trayectoria...' : 'Lanzar Pistón [E / Espacio]'}
            </button>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-1">
              <span className="inline-flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                Ensayos: {hud.chamber2.attempts}
              </span>
              <span>Ek: {hud.chamber2.liveKineticEnergyJ} J</span>
              <span>fᵣ: {hud.chamber2.liveFrictionN} N</span>
            </div>
          </div>
        </div>
      )}

      {/* Controls & Stealth Telemetry Footer Strip */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>{hud.objectiveHint}</span>
        <span className="font-mono text-cyan-300/90">
          {hud.lastTelemetryLabel ? `Último evento SOA → ${hud.lastTelemetryLabel}` : `Estudiante: ${session.studentAlias} · Aula ${session.classroomCode}`}
        </span>
      </div>
    </div>
  );
};
