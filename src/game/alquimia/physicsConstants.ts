import type { SurfaceMaterialId } from '../../types/domain';

export const GAME_WIDTH = 1200;
export const GAME_HEIGHT = 680;
export const PIXELS_PER_METER = 100;

export const MATTER_GRAVITY_Y = 1.0;
export const MATTER_GRAVITY_TICK = 0.2778; // px / tick^2 at 60Hz with gravity.y = 1.0

export const PLAYER_PHYSICS = {
  width: 34,
  height: 54,
  moveSpeed: 4.9,
  groundAccel: 0.72,
  airAccel: 0.42,
  jumpVelocity: 11.4,
  coyoteTimeMs: 130,
  jumpBufferMs: 130,
  maxFallSpeed: 15,
};

export const THERMAL_PHYSICS = {
  cryoRatePerSec: 36, // °C/s cooling
  thermalRatePerSec: 48, // °C/s heating
  minTempC: -20,
  maxTempC: 120,
  freezeThresholdC: 0,
  boilThresholdC: 100,
  beamMaxRangePx: 440,
};

export const CHAMBER2_TRACK = {
  startX: 205,
  startY: 468,
  rampLipX: 450,
  rampLipY: 422,
  launchAngleDeg: 22,
  chasmStartX: 450,
  chasmEndX: 610,
  runwayY: 458,
  cartCenterOnRunwayY: 440,
  targetStartX: 895,
  targetEndX: 1005,
  targetCenterX: 950,
  bumperX: 1110,
  workEnergyScale: 2.6, // v0 = 2.60 * sqrt(F / m) px/tick
  rollingBaseMu: 0.12,
  brakingGravityScale: 0.42,
};

export const SURFACE_MATERIALS: Record<
  SurfaceMaterialId,
  {
    id: SurfaceMaterialId;
    label: string;
    mu: number;
    colorHex: number;
    accentHex: number;
    cssBadge: string;
    description: string;
  }
> = {
  HIELO: {
    id: 'HIELO',
    label: 'Hielo Criogénico',
    mu: 0.05,
    colorHex: 0x38bdf8,
    accentHex: 0xbae6fd,
    cssBadge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50',
    description: 'Baja fricción (μ = 0.05) — gran deslizamiento',
  },
  MADERA: {
    id: 'MADERA',
    label: 'Madera de Roble',
    mu: 0.35,
    colorHex: 0xb45309,
    accentHex: 0xfbbf24,
    cssBadge: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
    description: 'Fricción intermedia (μ = 0.35) — frenado equilibrado',
  },
  BASALTO: {
    id: 'BASALTO',
    label: 'Basalto Rugoso',
    mu: 0.75,
    colorHex: 0x475569,
    accentHex: 0x94a3b8,
    cssBadge: 'bg-slate-500/25 text-slate-200 border-slate-400/50',
    description: 'Alta fricción (μ = 0.75) — frenado intenso',
  },
};

export interface Chamber2Prediction {
  launchSpeedPxTick: number;
  launchSpeedMs: number;
  landingX: number;
  finalStopX: number;
  deltaMeters: number;
  outcome: 'CHASM' | 'SHORT' | 'TARGET' | 'OVERRUN';
}

/**
 * Pure analytical Newtonian model matching Chamber 2's Matter.js flight + Coulomb braking.
 * Used both for deterministic calibration tests and real-time vector/telemetry computation.
 */
export function predictChamber2Trajectory(
  massKg: 10 | 25 | 40,
  impulseN: number,
  surface: SurfaceMaterialId
): Chamber2Prediction {
  const v0 = CHAMBER2_TRACK.workEnergyScale * Math.sqrt(impulseN / massKg);
  const rad = (CHAMBER2_TRACK.launchAngleDeg * Math.PI) / 180;
  const vx = v0 * Math.cos(rad);
  const vy = v0 * Math.sin(rad);

  const dropY = CHAMBER2_TRACK.cartCenterOnRunwayY - CHAMBER2_TRACK.rampLipY; // +18 px
  const flightTicks = (vy + Math.sqrt(vy * vy + 2 * MATTER_GRAVITY_TICK * dropY)) / MATTER_GRAVITY_TICK;
  const landingX = CHAMBER2_TRACK.rampLipX + vx * flightTicks;

  const mu = SURFACE_MATERIALS[surface].mu;
  const aBrake = (mu + CHAMBER2_TRACK.rollingBaseMu) * CHAMBER2_TRACK.brakingGravityScale;
  const slideDistancePx = (vx * vx) / (2 * aBrake);
  const rawStopX = landingX + slideDistancePx;
  const clampedStopX = Math.min(CHAMBER2_TRACK.bumperX - 24, rawStopX);

  let outcome: Chamber2Prediction['outcome'];
  if (landingX < CHAMBER2_TRACK.chasmEndX) {
    outcome = 'CHASM';
  } else if (rawStopX >= CHAMBER2_TRACK.bumperX - 24) {
    outcome = 'OVERRUN';
  } else if (rawStopX >= CHAMBER2_TRACK.targetStartX && rawStopX <= CHAMBER2_TRACK.targetEndX) {
    outcome = 'TARGET';
  } else if (rawStopX < CHAMBER2_TRACK.targetStartX) {
    outcome = 'SHORT';
  } else {
    outcome = 'OVERRUN';
  }

  const deltaMeters = Number(
    (((outcome === 'CHASM' ? landingX : clampedStopX) - CHAMBER2_TRACK.targetCenterX) / PIXELS_PER_METER).toFixed(2)
  );

  return {
    launchSpeedPxTick: Number(v0.toFixed(3)),
    launchSpeedMs: Number(((v0 * 60) / PIXELS_PER_METER).toFixed(2)),
    landingX: Number(landingX.toFixed(1)),
    finalStopX: Number(clampedStopX.toFixed(1)),
    deltaMeters,
    outcome,
  };
}

export const ARCHIMEDES_PHYSICS = {
  waterDensityGcm3: 1.0,
  iceDensityGcm3: 0.92,
  balsaDensityGcm3: 0.35,
  ironDensityGcm3: 7.87,
  tankLeftX: 315,
  tankRightX: 815,
  tankTopY: 220,
  tankBottomY: 590,
  tankFullSurfaceY: 292,
};

/**
 * Computes net vertical buoyancy acceleration sign & magnitude ratio (Archimedes' Principle):
 * F_net = (rho_body - rho_water * submergedFraction) * V * g
 * Negative value => net upward buoyant acceleration (floats).
 * Positive value => net downward acceleration (sinks).
 */
export function computeArchimedesNetGravityFactor(bodyDensityGcm3: number, submergedFraction: number): number {
  const clamped = Math.max(0, Math.min(1, submergedFraction));
  const buoyantRatio = (ARCHIMEDES_PHYSICS.waterDensityGcm3 * clamped) / bodyDensityGcm3;
  return Number((1 - buoyantRatio).toFixed(3));
}
