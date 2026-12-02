export const FORTALEZA_WIDTH = 1200;
export const FORTALEZA_HEIGHT = 680;
export const BALLISTIC_GRAVITY = 10; // u/s^2 para cálculo cartesiano limpio

// ───────────────────── OLEADA 1: FRACCIONES VISUALES ─────────────────────
export interface FractionEnemySpec {
  id: string;
  name: string;
  displayFraction: string; // e.g. '3/4', '5/8', '2/4', '7/8'
  numerator: number;
  denominator: number;
  targetEighths: number; // valor exacto en octavos (0..8)
  speedPxPerSec: number;
  colorHex: number;
  hintNote: string;
}

export const FRACTION_ENEMIES: FractionEnemySpec[] = [
  {
    id: 'GOLEM_1',
    name: 'Gólem de Cuarzo',
    displayFraction: '3/4',
    numerator: 3,
    denominator: 4,
    targetEighths: 6,
    speedPxPerSec: 23,
    colorHex: 0xa855f7,
    hintNote: 'Combina válvulas hasta igualar 3/4 del tanque (por ejemplo, 1/2 + 1/4).',
  },
  {
    id: 'GOLEM_2',
    name: 'Centinela Octagonal',
    displayFraction: '5/8',
    numerator: 5,
    denominator: 8,
    targetEighths: 5,
    speedPxPerSec: 25,
    colorHex: 0x06b6d4,
    hintNote: 'Recuerda que 1/2 equivale a 4/8: ¿qué válvula falta para llegar a 5/8?',
  },
  {
    id: 'GOLEM_3',
    name: 'Espejo Equivalente',
    displayFraction: '2/4',
    numerator: 2,
    denominator: 4,
    targetEighths: 4,
    speedPxPerSec: 27,
    colorHex: 0x10b981,
    hintNote: '2/4 es equivalente a una fracción más simple: dispara con precisión.',
  },
  {
    id: 'GOLEM_4',
    name: 'Titán Prismático',
    displayFraction: '7/8',
    numerator: 7,
    denominator: 8,
    targetEighths: 7,
    speedPxPerSec: 22,
    colorHex: 0xf43f5e,
    hintNote: 'Suma las tres válvulas heterogéneas sin pasarte de 1 entero (8/8).',
  },
];

export function formatEighthsFraction(eighths: number): string {
  if (eighths <= 0) return '0';
  if (eighths === 8) return '1 (8/8)';
  if (eighths % 4 === 0) return `${eighths / 4}/2`;
  if (eighths % 2 === 0) return `${eighths / 2}/4`;
  return `${eighths}/8`;
}

export interface FractionShotResult {
  isExact: boolean;
  errorCode:
    | 'FRACCION_EQUIVALENCIA_ERRONEA'
    | 'FRACCION_CARGA_INSUFICIENTE'
    | 'FRACCION_CARGA_EXCEDIDA'
    | null;
  deltaEighths: number;
  feedback: string;
}

export function evaluateFractionShot(enemy: FractionEnemySpec, loadedEighths: number): FractionShotResult {
  const deltaEighths = loadedEighths - enemy.targetEighths;
  if (deltaEighths === 0) {
    return {
      isExact: true,
      errorCode: null,
      deltaEighths: 0,
      feedback: `¡Resonancia exacta (${formatEighthsFraction(loadedEighths)} = ${enemy.displayFraction})! Escudo de ${enemy.name} destruido.`,
    };
  }

  // Detecta confusión típica de numerador sin atender denominador (ej. cargar 3/8 contra 3/4, o 2/8 contra 2/4)
  if (enemy.denominator === 4 && loadedEighths === enemy.numerator) {
    return {
      isExact: false,
      errorCode: 'FRACCION_EQUIVALENCIA_ERRONEA',
      deltaEighths,
      feedback: `Cargaste ${loadedEighths}/8, pero el escudo pide ${enemy.displayFraction} (= ${enemy.targetEighths}/8). ¡Cada cuarto equivale a 2/8!`,
    };
  }

  if (deltaEighths < 0) {
    return {
      isExact: false,
      errorCode: 'FRACCION_CARGA_INSUFICIENTE',
      deltaEighths,
      feedback: `Carga insuficiente (${formatEighthsFraction(loadedEighths)} < ${enemy.displayFraction}). Añade ${formatEighthsFraction(Math.abs(deltaEighths))} más.`,
    };
  }

  return {
    isExact: false,
    errorCode: 'FRACCION_CARGA_EXCEDIDA',
    deltaEighths,
    feedback: `Carga excedida (${formatEighthsFraction(loadedEighths)} > ${enemy.displayFraction}). El escudo desvió el rayo; ajusta la mezcla exacta.`,
  };
}

// ───────────────────── OLEADA 2: MEZCLA PORCENTUAL DUAL ─────────────────────
export interface PercentageEnemySpec {
  id: string;
  name: string;
  shieldLabel: string;
  targetCyanPct: number;
  targetMagentaPct: number;
  usesFractionConversion: boolean;
  hidesMagentaComplement: boolean;
  speedPxPerSec: number;
  hintNote: string;
}

export const PERCENTAGE_ENEMIES: PercentageEnemySpec[] = [
  {
    id: 'AUTO_1',
    name: 'Autómata Simétrico',
    shieldLabel: '50% Cian + 50% Magenta',
    targetCyanPct: 50,
    targetMagentaPct: 50,
    usesFractionConversion: false,
    hidesMagentaComplement: false,
    speedPxPerSec: 21,
    hintNote: 'Equilibra ambos cristales en mitades exactas hasta completar el 100 %.',
  },
  {
    id: 'AUTO_2',
    name: 'Dron Bivalente',
    shieldLabel: '60% Cian + 40% Magenta',
    targetCyanPct: 60,
    targetMagentaPct: 40,
    usesFractionConversion: false,
    hidesMagentaComplement: false,
    speedPxPerSec: 22,
    hintNote: 'Combina válvulas de +25%, +10% y +5% para lograr 60% Cian y 40% Magenta.',
  },
  {
    id: 'AUTO_3',
    name: 'Acorazado Complementario',
    shieldLabel: '75% Cian + ?% Magenta',
    targetCyanPct: 75,
    targetMagentaPct: 25,
    usesFractionConversion: false,
    hidesMagentaComplement: true,
    speedPxPerSec: 22,
    hintNote: 'Calcula el complemento al 100 %: si Cian es 75%, ¿cuánto falta de Magenta?',
  },
  {
    id: 'AUTO_4',
    name: 'Coloso de Proporción',
    shieldLabel: '3/4 Cian + ?% Magenta',
    targetCyanPct: 75,
    targetMagentaPct: 25,
    usesFractionConversion: true,
    hidesMagentaComplement: true,
    speedPxPerSec: 19,
    hintNote: 'Convierte 3/4 a porcentaje para Cian y completa el 100 % con Plasma Magenta.',
  },
];

export interface PercentageShotResult {
  isExact: boolean;
  errorCode:
    | 'PORCENTAJE_COMPLEMENTO_100'
    | 'PORCENTAJE_INVERSION_MEZCLA'
    | 'CONVERSION_FRACCION_PORCENTAJE'
    | null;
  deltaPct: number;
  feedback: string;
}

export function evaluatePercentageShot(
  enemy: PercentageEnemySpec,
  cyanPct: number,
  magentaPct: number
): PercentageShotResult {
  const total = cyanPct + magentaPct;
  if (cyanPct === enemy.targetCyanPct && magentaPct === enemy.targetMagentaPct) {
    return {
      isExact: true,
      errorCode: null,
      deltaPct: 0,
      feedback: `¡Mezcla dual perfecta (${cyanPct}% Cian + ${magentaPct}% Magenta = 100%)! ${enemy.name} neutralizado.`,
    };
  }

  if (total !== 100) {
    return {
      isExact: false,
      errorCode: 'PORCENTAJE_COMPLEMENTO_100',
      deltaPct: total - 100,
      feedback: `Mezcla inestable: Cian (${cyanPct}%) + Magenta (${magentaPct}%) = ${total}%. Debe sumar exactamente 100%.`,
    };
  }

  if (cyanPct === enemy.targetMagentaPct && magentaPct === enemy.targetCyanPct) {
    return {
      isExact: false,
      errorCode: 'PORCENTAJE_INVERSION_MEZCLA',
      deltaPct: Math.abs(cyanPct - enemy.targetCyanPct),
      feedback: `Invertiste los cristales (${cyanPct}% Cian / ${magentaPct}% Magenta). Verifica qué porcentaje corresponde a cada color.`,
    };
  }

  if (enemy.usesFractionConversion) {
    return {
      isExact: false,
      errorCode: 'CONVERSION_FRACCION_PORCENTAJE',
      deltaPct: Math.abs(cyanPct - enemy.targetCyanPct),
      feedback: `Revisa la conversión de 3/4 a porcentaje: 1/4 = 25%, por tanto 3/4 = 75% Cian y 25% Magenta.`,
    };
  }

  return {
    isExact: false,
    errorCode: 'PORCENTAJE_COMPLEMENTO_100',
    deltaPct: Math.abs(cyanPct - enemy.targetCyanPct),
    feedback: `Proporción desajustada (${cyanPct}% / ${magentaPct}%). Ajusta Cian y Magenta exactamente al escudo.`,
  };
}

// ───────────────────── OLEADA 3: ARTILLERÍA CARTESIANA (x, y) ─────────────────────
export interface BallisticTargetSpec {
  id: string;
  name: string;
  targetX: number; // en unidades cartesianas (0..12)
  targetY: number; // en unidades cartesianas (0..7)
  hitRadius: number;
  wallX: number; // coordenada x de la muralla protectora
  wallWidth: number;
  wallHeight: number; // altura de la muralla en unidades cartesianas
  hintNote: string;
}

export const BALLISTIC_TARGETS: BallisticTargetSpec[] = [
  {
    id: 'GEN_1',
    name: 'Generador de Base',
    targetX: 8.0,
    targetY: 0.0,
    hitRadius: 0.72,
    wallX: 4.0,
    wallWidth: 0.45,
    wallHeight: 1.6,
    hintNote: 'Blanco en (8, 0) tras muro en x=4 (h=1.6). Prueba ángulos cercanos a 45° y ajusta v₀.',
  },
  {
    id: 'GEN_2',
    name: 'Torre de Asedio',
    targetX: 9.0,
    targetY: 2.0,
    hitRadius: 0.72,
    wallX: 5.0,
    wallWidth: 0.45,
    wallHeight: 3.0,
    hintNote: 'Blanco elevado en (9, 2) tras muro alto en x=5 (h=3.0). Eleva el ángulo θ (55°–60°).',
  },
  {
    id: 'GEN_3',
    name: 'Núcleo de Mando (Jefe)',
    targetX: 10.0,
    targetY: 1.0,
    hitRadius: 0.72,
    wallX: 6.0,
    wallWidth: 0.5,
    wallHeight: 3.5,
    hintNote: 'Último núcleo en (10, 1) tras la gran muralla en x=6 (h=3.5). Combina ángulo alto y velocidad precisa.',
  },
];

export interface BallisticPoint {
  t: number;
  x: number;
  y: number;
}

export interface BallisticSimulationResult {
  outcome: 'TARGET' | 'WALL' | 'SHORT' | 'LONG';
  errorCode: 'ANGULO_MURO_BLOQUEO' | 'BALISTICA_ALCANCE_CORTO' | 'BALISTICA_ALCANCE_LARGO' | null;
  points: BallisticPoint[];
  impactX: number;
  impactY: number;
  deltaUnits: number;
  maxHeight: number;
  feedback: string;
}

/**
 * Simula una trayectoria parabólica real en el plano cartesiano (x, y) con origen en (0, 0)
 * y gravedad g = 10 u/s², evaluando colisión con muralla e impacto en el blanco.
 */
export function simulateBallisticShot(
  angleDeg: number,
  v0: number,
  target: BallisticTargetSpec
): BallisticSimulationResult {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = v0 * Math.cos(rad);
  const vy = v0 * Math.sin(rad);

  const dt = 0.012;
  const points: BallisticPoint[] = [{ t: 0, x: 0, y: 0 }];
  let maxHeight = 0;
  let closestDist = Infinity;

  for (let step = 1; step <= 450; step += 1) {
    const t = step * dt;
    const x = vx * t;
    const y = vy * t - 0.5 * BALLISTIC_GRAVITY * t * t;
    if (y > maxHeight) maxHeight = y;

    // 1. Verificar impacto contra la muralla intermedia
    const wallLeft = target.wallX - target.wallWidth / 2;
    const wallRight = target.wallX + target.wallWidth / 2;
    if (x >= wallLeft && x <= wallRight && y >= 0 && y <= target.wallHeight) {
      points.push({ t, x, y });
      const dist = Math.hypot(x - target.targetX, y - target.targetY);
      return {
        outcome: 'WALL',
        errorCode: 'ANGULO_MURO_BLOQUEO',
        points,
        impactX: Number(x.toFixed(2)),
        impactY: Number(y.toFixed(2)),
        deltaUnits: Number(dist.toFixed(2)),
        maxHeight: Number(maxHeight.toFixed(2)),
        feedback: `Chocó contra la muralla en (${x.toFixed(1)}, ${y.toFixed(1)}). Aumenta el ángulo θ para ganar altura sobre h=${target.wallHeight}.`,
      };
    }

    // 2. Verificar impacto directo en el generador objetivo (radio de colisión)
    const distToTarget = Math.hypot(x - target.targetX, y - target.targetY);
    if (distToTarget < closestDist) closestDist = distToTarget;
    if (distToTarget <= target.hitRadius) {
      points.push({ t, x, y });
      return {
        outcome: 'TARGET',
        errorCode: null,
        points,
        impactX: Number(x.toFixed(2)),
        impactY: Number(Math.max(0, y).toFixed(2)),
        deltaUnits: Number(distToTarget.toFixed(2)),
        maxHeight: Number(maxHeight.toFixed(2)),
        feedback: `¡Impacto cartesiano exacto en (${target.targetX}, ${target.targetY}) con θ=${angleDeg}° y v₀=${v0.toFixed(1)}!`,
      };
    }

    // 3. Tocar el suelo (y <= 0) o salirse del mapa (x > 12.2)
    if (y <= 0 || x > 12.2) {
      const clampedY = Math.max(0, y);
      points.push({ t, x, y: clampedY });
      const isShort = x < target.targetX;
      return {
        outcome: isShort ? 'SHORT' : 'LONG',
        errorCode: isShort ? 'BALISTICA_ALCANCE_CORTO' : 'BALISTICA_ALCANCE_LARGO',
        points,
        impactX: Number(x.toFixed(2)),
        impactY: Number(clampedY.toFixed(2)),
        deltaUnits: Number(Math.min(closestDist, Math.hypot(x - target.targetX, clampedY - target.targetY)).toFixed(2)),
        maxHeight: Number(maxHeight.toFixed(2)),
        feedback: isShort
          ? `Cayó corto en (${x.toFixed(1)}, ${clampedY.toFixed(1)}) frente al blanco (${target.targetX}, ${target.targetY}). Aumenta v₀ o ajusta θ.`
          : `Pasó de largo hasta (${x.toFixed(1)}, ${clampedY.toFixed(1)}) frente al blanco (${target.targetX}, ${target.targetY}). Reduce v₀ o eleva θ.`,
      };
    }

    points.push({ t, x, y });
  }

  return {
    outcome: 'LONG',
    errorCode: 'BALISTICA_ALCANCE_LARGO',
    points,
    impactX: 12,
    impactY: 0,
    deltaUnits: 4,
    maxHeight: Number(maxHeight.toFixed(2)),
    feedback: 'Proyectil fuera de rango cartesiano.',
  };
}
