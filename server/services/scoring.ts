import type {
  ChamberAnalyticsRow,
  ChamberDescriptor,
  ChamberId,
  ChamberStudentMetric,
  ClassroomAnalyticsReport,
  ClassroomInfo,
  CnebLevel,
  ConceptualBottleneckInsight,
  PlayableModuleId,
  StealthTelemetryEvent,
  StudentAnalyticsRow,
} from '../../src/types/domain.js';

export const ALQUIMIA_CHAMBERS: ChamberDescriptor[] = [
  {
    id: 'CAMARA_1_ESTADOS',
    order: 1,
    title: 'Cámara 1 — Termodinámica y Cambios de Fase',
    shortTitle: '1. Termodinámica',
    physicsTopic: 'Solidificación (≤ 0 °C), fusión y vaporización (≥ 100 °C)',
    cnebPerformance: 'Explica los cambios de estado de la materia en función de la energía térmica y su efecto mecánico.',
    objectiveSummary:
      'Congela la poza para deslizar el cubo conductor al interruptor y evapora la caldera para activar el elevador de vapor.',
    expectedAttempts: 3,
  },
  {
    id: 'CAMARA_2_DINAMICA',
    order: 2,
    title: 'Cámara 2 — Dinámica: Fuerza, Masa y Fricción',
    shortTitle: '2. Dinámica',
    physicsTopic: 'Segunda Ley de Newton (a = F/m), impulso y rozamiento (fᵣ = μ·m·g)',
    cnebPerformance: 'Relaciona cualitativa y cuantitativamente la fuerza aplicada, la masa y la fricción con el movimiento.',
    objectiveSummary:
      'Calibra masa (kg), impulso del pistón (N) y superficie de frenado (Hielo, Madera, Basalto) para detener la vagoneta en la zona verde.',
    expectedAttempts: 3,
  },
  {
    id: 'CAMARA_3_ARQUIMEDES',
    order: 3,
    title: 'Cámara 3 — Arquímedes, Densidad y Síntesis',
    shortTitle: '3. Arquímedes',
    physicsTopic: 'Densidad relativa (ρ_balsa < ρ_agua < ρ_hierro), empuje hidrostático y puente de hielo',
    cnebPerformance: 'Sustenta el principio de flotabilidad a partir de la relación entre densidad del cuerpo y del fluido.',
    objectiveSummary:
      'Funde los bloques glaciares para inundar el tanque: la madera balsa flotará al sensor superior, el hierro hundirá al inferior; congela la superficie y cruza.',
    expectedAttempts: 3,
  },
];

export const CRONICAS_CHAMBERS: ChamberDescriptor[] = [
  {
    id: 'TAMBO_1_QUIPU',
    order: 1,
    title: 'Jornada 1 — Tambo Real de Hatun Xauxa: Quipus de las Qollqas',
    shortTitle: '1. Quipus',
    physicsTopic: 'Sistema decimal posicional del quipu (huk · chunka · pachak) y redistribución desde las qollqas',
    cnebPerformance:
      'Interpreta fuentes históricas (quipus) y explica la administración y redistribución de recursos en el Tawantinsuyu.',
    objectiveSummary:
      'Recorre el Qhapaq Ñan desde Pachacámac, lee los nudos de los quipus y despacha exactamente lo requerido; detecta la región con escasez.',
    expectedAttempts: 3,
  },
  {
    id: 'TAMBO_2_TRUEQUE',
    order: 2,
    title: 'Jornada 2 — Feria de Vilcashuamán: Trueque entre Pisos Ecológicos',
    shortTitle: '2. Trueque',
    physicsTopic: 'Complementariedad ecológica vertical (Murra) y reciprocidad andina sin moneda',
    cnebPerformance:
      'Gestiona responsablemente los recursos económicos reconociendo el intercambio recíproco entre pisos ecológicos.',
    objectiveSummary:
      'Intercambia excedentes con pastores de la puna, agricultores quechuas y comerciantes de la yunga para reunir abrigo y provisiones.',
    expectedAttempts: 4,
  },
  {
    id: 'TAMBO_3_ANACRONISMOS',
    order: 3,
    title: 'Jornada 3 — Chaka del Apurímac: Guardián del Puente',
    shortTitle: '3. Anacronismos',
    physicsTopic: 'Cronología: Tawantinsuyu (c. 1500, Huayna Cápac) frente a elementos posteriores a 1532',
    cnebPerformance:
      'Construye interpretaciones históricas ubicando hechos, objetos y testimonios en su contexto temporal (detección de anacronismos).',
    objectiveSummary:
      'Inspecciona objetos y testimonios de los viajeros, señala los anacronismos como evidencia y protege el camino al Cusco.',
    expectedAttempts: 9,
  },
];

export const FORTALEZA_CHAMBERS: ChamberDescriptor[] = [
  {
    id: 'OLEADA_1_FRACCIONES',
    order: 1,
    title: 'Oleada 1 — Reactores de Fracciones Visuales',
    shortTitle: '1. Fracciones',
    physicsTopic: 'Equivalencia y suma heterogénea de fracciones (1/2, 1/4, 1/8) en tanques de energía',
    cnebPerformance:
      'Expresa con diversas representaciones su comprensión de fracciones equivalentes y operaciones aditivas de cantidad.',
    objectiveSummary:
      'Calibra el reactor combinando válvulas de 1/2, 1/4 y 1/8 hasta igualar exactamente el escudo fraccionario de cada gólem.',
    expectedAttempts: 4,
  },
  {
    id: 'OLEADA_2_PORCENTAJES',
    order: 2,
    title: 'Oleada 2 — Mezclador Porcentual y Escudos Duales',
    shortTitle: '2. Porcentajes',
    physicsTopic: 'Porcentajes complementarios al 100 % y conversión fracción ↔ porcentaje',
    cnebPerformance:
      'Establece relaciones entre porcentajes, fracciones y proporciones para resolver problemas tácticos de cantidad.',
    objectiveSummary:
      'Mezcla Criógeno Cian y Plasma Magenta completando exactamente el 100 % requerido por cada autómata bi-núcleo.',
    expectedAttempts: 4,
  },
  {
    id: 'OLEADA_3_BALISTICA',
    order: 3,
    title: 'Oleada 3 — Artillería Cartesiana y Ángulos Parabólicos',
    shortTitle: '3. Balística (x, y)',
    physicsTopic: 'Coordenadas cartesianas (x, y), ángulos de elevación θ y trayectoria parabólica',
    cnebPerformance:
      'Modela ubicaciones y trayectorias en el plano cartesiano empleando ángulos y coordenadas para superar obstáculos.',
    objectiveSummary:
      'Ajusta ángulo θ y velocidad inicial v₀ en el plano cartesiano (x, y) para superar las murallas e impactar los 3 generadores enemigos.',
    expectedAttempts: 6,
  },
];

export interface ModuleAnalyticsConfig {
  moduleId: PlayableModuleId;
  moduleTitle: string;
  cnebCompetency: string;
  chambers: ChamberDescriptor[];
  convergenceChamberId: ChamberId;
  durationPenaltyMs: number;
}

export const MODULE_ANALYTICS_REGISTRY: Record<PlayableModuleId, ModuleAnalyticsConfig> = {
  CIENCIAS: {
    moduleId: 'CIENCIAS',
    moduleTitle: 'Ciencia y Tecnología — Alquimia Elementa',
    cnebCompetency:
      'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo.',
    chambers: ALQUIMIA_CHAMBERS,
    convergenceChamberId: 'CAMARA_2_DINAMICA',
    durationPenaltyMs: 180_000,
  },
  HISTORIA: {
    moduleId: 'HISTORIA',
    moduleTitle: 'Ciencias Sociales — Crónicas del Tiempo: El Mensajero',
    cnebCompetency:
      'Construye interpretaciones históricas · Gestiona responsablemente el espacio y el ambiente · Gestiona responsablemente los recursos económicos.',
    chambers: CRONICAS_CHAMBERS,
    convergenceChamberId: 'TAMBO_1_QUIPU',
    durationPenaltyMs: 420_000,
  },
  MATEMATICA: {
    moduleId: 'MATEMATICA',
    moduleTitle: 'Matemática — La Fortaleza de las Proporciones',
    cnebCompetency:
      'Resuelve problemas de cantidad · Resuelve problemas de forma, movimiento y localización.',
    chambers: FORTALEZA_CHAMBERS,
    convergenceChamberId: 'OLEADA_3_BALISTICA',
    durationPenaltyMs: 300_000,
  },
};

export function resolvePlayableModule(raw: unknown): PlayableModuleId {
  const normalized = String(raw ?? '').trim().toUpperCase();
  if (normalized === 'HISTORIA') return 'HISTORIA';
  if (normalized === 'MATEMATICA') return 'MATEMATICA';
  return 'CIENCIAS';
}

type CatalogEntry = { chamberId: ChamberId; label: string; pedagogicalAction: string; severity: 'ALTA' | 'MEDIA' | 'BAJA' };

export const CONCEPTUAL_ERROR_CATALOG: Record<string, CatalogEntry> = {
  // ───────────── Ciencia y Tecnología · Alquimia Elementa ─────────────
  CAIDA_EN_AGUA_LIQUIDA: {
    chamberId: 'CAMARA_1_ESTADOS',
    label: 'Intento de cruce o empuje sobre agua sin solidificar (T > 0 °C)',
    pedagogicalAction:
      'Reforzar la relación entre temperatura de solidificación (0 °C) y cambio de viscosidad/soporte mecánico en líquidos vs. sólidos.',
    severity: 'MEDIA',
  },
  CONGELACION_EN_CALDERA: {
    chamberId: 'CAMARA_1_ESTADOS',
    label: 'Uso del rayo criogénico en la caldera de vapor en lugar de energía térmica',
    pedagogicalAction:
      'Diferenciar la dirección de transferencia de calor: la expansión gaseosa (vapor) requiere aporte térmico ≥ 100 °C.',
    severity: 'ALTA',
  },
  FUSION_PREMATURA_PUENTE: {
    chamberId: 'CAMARA_1_ESTADOS',
    label: 'Fusión o evaporación prematura del puente de hielo mientras la carga cruzaba',
    pedagogicalAction: 'Trabajar la permanencia del estado físico en función del equilibrio térmico del sistema.',
    severity: 'BAJA',
  },
  IMPULSO_INSUFICIENTE_ABISMO: {
    chamberId: 'CAMARA_2_DINAMICA',
    label: 'Relación fuerza/masa insuficiente (F/m bajo) provocando caída al abismo',
    pedagogicalAction:
      'Ejercitar la Segunda Ley de Newton (a = F/m): mayor masa exige mayor fuerza de impulso para alcanzar velocidad de escape en la rampa.',
    severity: 'ALTA',
  },
  EXCESO_ENERGIA_CINETICA: {
    chamberId: 'CAMARA_2_DINAMICA',
    label: 'Exceso de energía cinética o fricción insuficiente (impacto contra tope final)',
    pedagogicalAction:
      'Analizar la disipación de energía cinética por trabajo de rozamiento (W_r = μ·m·g·d) al elegir Basalto o Madera frente a Hielo.',
    severity: 'ALTA',
  },
  FRICCION_EXCESIVA_FRENADO_CORTO: {
    chamberId: 'CAMARA_2_DINAMICA',
    label: 'Frenado prematuro antes de la zona objetivo por fricción elevada',
    pedagogicalAction:
      'Comparar coeficientes de fricción (μ_hielo < μ_madera < μ_basalto) y ajustar gradualmente una sola variable por ensayo.',
    severity: 'MEDIA',
  },
  CONGELACION_TANQUE_INCOMPLETO: {
    chamberId: 'CAMARA_3_ARQUIMEDES',
    label: 'Solidificación superficial antes de completar el volumen de inundación',
    pedagogicalAction:
      'Explicar que el empuje hidrostático requiere volumen desplazado suficiente antes de sellar térmicamente la superficie.',
    severity: 'MEDIA',
  },
  EVAPORACION_NIVEL_HIDRAULICO: {
    chamberId: 'CAMARA_3_ARQUIMEDES',
    label: 'Evaporación involuntaria del fluido reduciendo el nivel de flotabilidad',
    pedagogicalAction:
      'Relacionar la conservación de masa en cambios de fase: evaporar reduce el nivel líquido, enfriar el vapor lo condensa de vuelta.',
    severity: 'MEDIA',
  },
  CONGELACION_ESFERA_SIN_FUNDIR: {
    chamberId: 'CAMARA_3_ARQUIMEDES',
    label: 'Enfriamiento adicional del soporte de hielo que bloquea la esfera de hierro',
    pedagogicalAction:
      'Recordar que el hierro (ρ = 7.87 g/cm³) solo alcanzará el fondo si el soporte sólido de hielo se funde a líquido.',
    severity: 'ALTA',
  },

  // ───────────── Ciencias Sociales · Crónicas del Tiempo ─────────────
  AGOTAMIENTO_RUTA: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Agotamiento del chasqui por sobreesfuerzo sin gestionar descansos ni provisiones',
    pedagogicalAction:
      'Relacionar el sistema de relevos de chasquis y tambos del Qhapaq Ñan con la planificación de esfuerzo y recursos en el territorio.',
    severity: 'BAJA',
  },
  HELADA_SIN_ABRIGO: {
    chamberId: 'TAMBO_3_ANACRONISMOS',
    label: 'Cruce de la puna (helada) sin abrigo de lana de camélidos',
    pedagogicalAction:
      'Vincular las condiciones climáticas de la puna (> 4000 msnm) con el valor estratégico de la lana de alpaca y el charqui obtenidos por trueque.',
    severity: 'MEDIA',
  },
  QUIPU_INVERSION_POSICIONAL: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Lectura invertida del quipu (unidades leídas como centenas)',
    pedagogicalAction:
      'Reforzar que en el quipu los nudos más cercanos a la cuerda principal representan las centenas (pachak) y los del extremo inferior las unidades (huk).',
    severity: 'ALTA',
  },
  QUIPU_CERO_POSICIONAL: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Omisión del cero posicional (espacio vacío en la cuerda)',
    pedagogicalAction:
      'Analizar cómo el espacio sin nudos en un nivel representa el cero y conserva el valor posicional (p. ej., 208 ≠ 28).',
    severity: 'ALTA',
  },
  QUIPU_LECTURA_POSICIONAL: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Confusión entre niveles posicionales del quipu (decenas, centenas, unidades)',
    pedagogicalAction:
      'Practicar con quipus reales (Ascher y Ascher, 1981) la correspondencia entre altura del nudo y orden decimal (huk, chunka, pachak).',
    severity: 'MEDIA',
  },
  QUIPU_ERROR_CONTEO: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Conteo impreciso de nudos dentro de un mismo nivel',
    pedagogicalAction: 'Promover la verificación sistemática nudo por nudo antes de despachar desde las qollqas.',
    severity: 'BAJA',
  },
  QUIPU_CONTEO_SIN_POSICION: {
    chamberId: 'TAMBO_1_QUIPU',
    label: 'Creencia de que "más nudos = mayor cantidad" sin considerar la posición',
    pedagogicalAction:
      'Contrastar cuerdas con pocos nudos en centenas (p. ej., 312) frente a muchos nudos en decenas y unidades (p. ej., 96).',
    severity: 'ALTA',
  },
  TRUEQUE_MISMO_PISO: {
    chamberId: 'TAMBO_2_TRUEQUE',
    label: 'Oferta de productos que el mismo piso ecológico ya produce en abundancia',
    pedagogicalAction:
      'Explicar el "control vertical de pisos ecológicos" (Murra, 1975): se intercambia lo abundante en un piso por lo escaso en otro.',
    severity: 'MEDIA',
  },
  TRUEQUE_ABUSIVO: {
    chamberId: 'TAMBO_2_TRUEQUE',
    label: 'Propuesta de intercambio que rompe la reciprocidad (pedir más de lo que se ofrece)',
    pedagogicalAction:
      'Reflexionar sobre la reciprocidad andina (ayni) como norma social que regulaba el intercambio sin moneda.',
    severity: 'MEDIA',
  },
  TRUEQUE_DESVENTAJOSO: {
    chamberId: 'TAMBO_2_TRUEQUE',
    label: 'Entrega de excedentes muy superiores a lo recibido (gestión ineficiente de recursos)',
    pedagogicalAction:
      'Analizar el valor relativo de cada producto según el piso ecológico del intercambiante antes de ofrecer.',
    severity: 'BAJA',
  },
  ANACRONISMO_NO_DETECTADO: {
    chamberId: 'TAMBO_3_ANACRONISMOS',
    label: 'Anacronismo no detectado (elemento posterior a 1532 aceptado como incaico)',
    pedagogicalAction:
      'Elaborar una línea de tiempo comparando el Tawantinsuyu (c. 1500) con los elementos introducidos tras la conquista (caballo, hierro, moneda, escritura alfabética).',
    severity: 'ALTA',
  },
  FALSO_POSITIVO_TECNOLOGIA_ANDINA: {
    chamberId: 'TAMBO_3_ANACRONISMOS',
    label: 'Subestimación de la tecnología andina (bronce, plata, textilería) tomada como foránea',
    pedagogicalAction:
      'Reconocer los logros metalúrgicos y textiles andinos prehispánicos (bronce, plata, cumbi) para evitar visiones eurocéntricas.',
    severity: 'MEDIA',
  },
  EVIDENCIA_INCORRECTA: {
    chamberId: 'TAMBO_3_ANACRONISMOS',
    label: 'Detención correcta con evidencia histórica equivocada',
    pedagogicalAction: 'Exigir la justificación de cada inferencia histórica con la fuente o el objeto específico que la sustenta.',
    severity: 'BAJA',
  },

  // ───────────── Matemática · La Fortaleza de las Proporciones ─────────────
  FRACCION_SOBRECARGA: {
    chamberId: 'OLEADA_1_FRACCIONES',
    label: 'Sobrecarga del reactor fraccionario (> 1 entero / > 8/8)',
    pedagogicalAction:
      'Reforzar la noción de la unidad (1 = 2/2 = 4/4 = 8/8) y estimar el espacio restante del tanque antes de abrir otra válvula.',
    severity: 'MEDIA',
  },
  FRACCION_EQUIVALENCIA_ERRONEA: {
    chamberId: 'OLEADA_1_FRACCIONES',
    label: 'Error de equivalencia o confusión de denominadores al igualar la fracción del escudo',
    pedagogicalAction:
      'Trabajar equivalencias con barras fraccionarias (1/2 = 2/4 = 4/8; 3/4 = 6/8) antes de sumar fracciones heterogéneas.',
    severity: 'ALTA',
  },
  FRACCION_CARGA_INSUFICIENTE: {
    chamberId: 'OLEADA_1_FRACCIONES',
    label: 'Disparo con fracción inferior al requisito del escudo enemigo',
    pedagogicalAction:
      'Practicar la descomposición aditiva de fracciones propias (p. ej., 7/8 = 1/2 + 1/4 + 1/8) verificando la barra visual.',
    severity: 'BAJA',
  },
  FRACCION_CARGA_EXCEDIDA: {
    chamberId: 'OLEADA_1_FRACCIONES',
    label: 'Disparo con fracción superior al escudo sin igualar la proporción exacta',
    pedagogicalAction:
      'Contrastar fracciones mayores y menores con denominador común (8) para reconocer cuándo una mezcla se pasó del objetivo.',
    severity: 'MEDIA',
  },
  PORCENTAJE_COMPLEMENTO_100: {
    chamberId: 'OLEADA_2_PORCENTAJES',
    label: 'Mezcla porcentual que no completa exactamente el 100 %',
    pedagogicalAction:
      'Reforzar el cálculo del porcentaje complementario (100 % − p %) en mezclas de dos componentes.',
    severity: 'ALTA',
  },
  PORCENTAJE_INVERSION_MEZCLA: {
    chamberId: 'OLEADA_2_PORCENTAJES',
    label: 'Inversión de componentes en la proporción porcentual (Cian vs. Magenta)',
    pedagogicalAction:
      'Relacionar cada porcentaje con su magnitud y categoría específica para evitar confundir el orden de la razón.',
    severity: 'MEDIA',
  },
  CONVERSION_FRACCION_PORCENTAJE: {
    chamberId: 'OLEADA_2_PORCENTAJES',
    label: 'Error al convertir fracciones notables a porcentajes (p. ej., 3/4 = 75 %)',
    pedagogicalAction:
      'Consolidar la tabla visual de equivalencias clave: 1/4 = 25 %, 1/2 = 50 %, 3/4 = 75 %, 1/5 = 20 %.',
    severity: 'ALTA',
  },
  ANGULO_MURO_BLOQUEO: {
    chamberId: 'OLEADA_3_BALISTICA',
    label: 'Ángulo de elevación demasiado bajo: trayectoria bloqueada por muralla intermedia',
    pedagogicalAction:
      'Analizar cómo el ángulo θ controla la componente vertical (v₀·sen θ) y la altura máxima de la parábola sobre obstáculos.',
    severity: 'ALTA',
  },
  BALISTICA_ALCANCE_CORTO: {
    chamberId: 'OLEADA_3_BALISTICA',
    label: 'Impacto por debajo de la coordenada x objetivo (velocidad o ángulo insuficiente)',
    pedagogicalAction:
      'Relacionar la lectura de coordenadas (x, y) en el plano cartesiano con el incremento sistemático de velocidad inicial v₀.',
    severity: 'MEDIA',
  },
  BALISTICA_ALCANCE_LARGO: {
    chamberId: 'OLEADA_3_BALISTICA',
    label: 'Sobreimpulso más allá de la coordenada objetivo (x, y)',
    pedagogicalAction:
      'Ajustar finamente una sola variable (v₀ o θ) observando la distancia de error Δd en el plano cartesiano.',
    severity: 'MEDIA',
  },
};

export function scoreToCnebLevel(score: number): CnebLevel {
  if (score >= 18) return 'LOGRO_DESTACADO';
  if (score >= 14) return 'LOGRO_ESPERADO';
  if (score >= 11) return 'EN_PROCESO';
  return 'EN_INICIO';
}

export function cnebLevelLabel(level: CnebLevel): string {
  switch (level) {
    case 'LOGRO_DESTACADO':
      return 'Logro destacado (AD)';
    case 'LOGRO_ESPERADO':
      return 'Logro esperado (A)';
    case 'EN_PROCESO':
      return 'En proceso (B)';
    case 'EN_INICIO':
    default:
      return 'En inicio (C)';
  }
}

const SUCCESS_OUTCOMES = new Set(['TARGET', 'EXACTO', 'ACEPTADO', 'CORRECTO']);

export function computeMasteryDelta(
  eventType: StealthTelemetryEvent['eventType'],
  parameters: Record<string, number | string | boolean>
): number {
  switch (eventType) {
    case 'CHAMBER_COMPLETED': {
      const errors = Number(parameters.errorsCount ?? 0);
      const attempts = Number(parameters.attempts ?? 1);
      return Number(Math.max(3.2, 6.6 - errors * 0.45 - Math.max(0, attempts - 3) * 0.2).toFixed(2));
    }
    case 'LAB_COMPLETED':
      return 1.0;
    case 'PHASE_TRANSITION':
      return 0.25;
    case 'PARAMETER_CHANGE':
      return 0.15;
    case 'ATTEMPT':
      return SUCCESS_OUTCOMES.has(String(parameters.outcome)) ? 1.5 : 0.2;
    case 'CONCEPTUAL_ERROR':
      return -0.35;
    case 'CHAMBER_RESET':
      return -0.15;
    case 'SESSION_START':
    default:
      return 0;
  }
}

function readDelta(ev: StealthTelemetryEvent): number {
  const raw = ev.parameters.deltaMeters ?? ev.parameters.deltaUnits;
  return Math.abs(Number(raw ?? Number.NaN));
}

/** Convergencia experimental: ¿el estudiante reduce sistemáticamente el error entre ensayos? */
export function evaluateConvergence(
  chamberEvents: StealthTelemetryEvent[]
): 'SISTEMATICA' | 'EXPLORATORIA' | 'ERRATICA' | 'PENDIENTE' {
  const attempts = chamberEvents.filter((ev) => ev.eventType === 'ATTEMPT');
  if (attempts.length === 0) return 'PENDIENTE';
  const lastOutcome = String(attempts[attempts.length - 1]?.parameters.outcome ?? '');
  if (attempts.every((a) => SUCCESS_OUTCOMES.has(String(a.parameters.outcome)))) return 'SISTEMATICA';

  const deltas = attempts.map(readDelta).filter((v) => !Number.isNaN(v));

  if (deltas.length >= 2) {
    let improvements = 0;
    for (let i = 1; i < deltas.length; i += 1) {
      if (deltas[i] < deltas[i - 1] - 0.15) improvements += 1;
    }
    const improvementRatio = improvements / (deltas.length - 1);
    if (improvementRatio >= 0.5 || SUCCESS_OUTCOMES.has(lastOutcome)) {
      return attempts.length <= 5 ? 'SISTEMATICA' : 'EXPLORATORIA';
    }
    return 'ERRATICA';
  }

  return attempts.length <= 3 ? 'EXPLORATORIA' : 'ERRATICA';
}

function computeChamberScore(
  metric: Omit<ChamberStudentMetric, 'score'>,
  expectedAttempts: number,
  durationPenaltyMs: number
): number {
  if (!metric.completed) {
    const engagementBase = Math.min(8.5, 4 + metric.attempts * 1.1 + metric.phaseTransitions * 0.7);
    const penalty = Math.min(4, metric.conceptualErrors * 0.7);
    return Number(Math.max(4, Math.min(11.5, engagementBase - penalty)).toFixed(1));
  }

  let score = 20;
  score -= Math.min(5.5, metric.conceptualErrors * 1.0);
  if (metric.attempts > expectedAttempts) {
    score -= Math.min(2.5, (metric.attempts - expectedAttempts) * 0.45);
  }
  if (metric.durationMs > durationPenaltyMs) {
    score -= 1.0;
  }
  if (metric.convergenceStatus === 'SISTEMATICA') {
    score = Math.min(20, score + 0.5);
  }

  return Number(Math.max(11.5, Math.min(20, score)).toFixed(1));
}

export function buildClassroomAnalytics(
  classroom: ClassroomInfo,
  enrolledStudents: { studentAlias: string; lastSeenAt: string }[],
  events: StealthTelemetryEvent[],
  moduleId: PlayableModuleId = 'CIENCIAS'
): ClassroomAnalyticsReport {
  const config = MODULE_ANALYTICS_REGISTRY[moduleId];
  const chambers = config.chambers;
  const moduleEvents = events.filter((e) => e.moduleId === moduleId);

  // Solo se incluyen estudiantes con evidencia registrada en este módulo.
  const eventsByStudent = new Map<string, StealthTelemetryEvent[]>();
  for (const ev of moduleEvents) {
    const list = eventsByStudent.get(ev.studentAlias) ?? [];
    list.push(ev);
    eventsByStudent.set(ev.studentAlias, list);
  }

  const errorOccurrencesByCode = new Map<string, { count: number; students: Set<string>; chamberId: ChamberId }>();
  const studentsRows: StudentAnalyticsRow[] = [];

  for (const [studentAlias, studentEvents] of eventsByStudent.entries()) {
    const chamberMetrics: Record<string, ChamberStudentMetric> = {};
    const studentBottlenecks = new Set<string>();
    let totalDurationMs = 0;
    let totalConceptualErrors = 0;

    for (const chamber of chambers) {
      const chEvents = studentEvents.filter((e) => e.chamberId === chamber.id);
      const completionEvent = [...chEvents].reverse().find((e) => e.eventType === 'CHAMBER_COMPLETED');
      const attemptsCount = chEvents.filter((e) => e.eventType === 'ATTEMPT').length;
      const errorsEvents = chEvents.filter((e) => e.eventType === 'CONCEPTUAL_ERROR');
      const phaseTransitions = chEvents.filter((e) => e.eventType === 'PHASE_TRANSITION').length;
      const durationMs = completionEvent
        ? Number(completionEvent.durationMs || 0)
        : chEvents.reduce((acc, e) => Math.max(acc, Number(e.durationMs || 0)), 0);

      totalDurationMs += durationMs;
      totalConceptualErrors += errorsEvents.length;

      for (const errEv of errorsEvents) {
        const errorCode = String(errEv.parameters.errorCode || 'ERROR_CONCEPTUAL_GENERICO');
        const entry = errorOccurrencesByCode.get(errorCode) ?? {
          count: 0,
          students: new Set<string>(),
          chamberId: chamber.id,
        };
        entry.count += 1;
        entry.students.add(studentAlias);
        errorOccurrencesByCode.set(errorCode, entry);

        const catalogItem = CONCEPTUAL_ERROR_CATALOG[errorCode];
        studentBottlenecks.add(catalogItem ? catalogItem.label : errorCode);
      }

      const convergenceStatus: ChamberStudentMetric['convergenceStatus'] =
        chamber.id === config.convergenceChamberId
          ? evaluateConvergence(chEvents)
          : completionEvent
          ? errorsEvents.length <= 1
            ? 'SISTEMATICA'
            : 'EXPLORATORIA'
          : chEvents.length > 0
          ? 'EXPLORATORIA'
          : 'PENDIENTE';

      const baseMetric: Omit<ChamberStudentMetric, 'score'> = {
        chamberId: chamber.id,
        completed: Boolean(completionEvent),
        attempts: Math.max(attemptsCount, completionEvent ? Number(completionEvent.parameters.attempts ?? 1) : 0),
        conceptualErrors: errorsEvents.length,
        phaseTransitions,
        durationMs,
        convergenceStatus,
      };

      chamberMetrics[chamber.id] = {
        ...baseMetric,
        score:
          chEvents.length === 0
            ? 0
            : computeChamberScore(baseMetric, chamber.expectedAttempts ?? 3, config.durationPenaltyMs),
      };
    }

    const completedCount = chambers.filter((c) => chamberMetrics[c.id].completed).length;

    let vigesimalScore = 0;
    if (studentEvents.length > 0) {
      const sumScores = chambers.reduce((acc, c) => acc + chamberMetrics[c.id].score, 0);
      vigesimalScore = Number((sumScores / chambers.length).toFixed(1));
      if (completedCount === 0) {
        const startedChambers = chambers.filter((c) => chamberMetrics[c.id].score > 0);
        if (startedChambers.length > 0) {
          vigesimalScore = Number(
            Math.min(
              11.0,
              startedChambers.reduce((acc, c) => acc + chamberMetrics[c.id].score, 0) / startedChambers.length
            ).toFixed(1)
          );
        }
      }
    }

    const lastEvent = studentEvents[studentEvents.length - 1];
    const enrolledRecord = enrolledStudents.find((s) => s.studentAlias === studentAlias);

    studentsRows.push({
      studentAlias,
      chambersCompleted: completedCount,
      totalChambers: chambers.length,
      completionPct: Math.round((completedCount / chambers.length) * 100),
      vigesimalScore,
      cnebLevel: scoreToCnebLevel(vigesimalScore),
      totalEvents: studentEvents.length,
      conceptualErrors: totalConceptualErrors,
      totalDurationMs,
      lastActivityAt: lastEvent?.createdAt || enrolledRecord?.lastSeenAt || new Date().toISOString(),
      chamberMetrics,
      bottlenecks: Array.from(studentBottlenecks),
    });
  }

  studentsRows.sort((a, b) => b.vigesimalScore - a.vigesimalScore || b.chambersCompleted - a.chambersCompleted);

  const cnebDistribution: Record<CnebLevel, number> = {
    LOGRO_DESTACADO: 0,
    LOGRO_ESPERADO: 0,
    EN_PROCESO: 0,
    EN_INICIO: 0,
  };
  for (const s of studentsRows) {
    cnebDistribution[s.cnebLevel] += 1;
  }

  const chambersReport: ChamberAnalyticsRow[] = chambers.map((ch) => {
    const studentsWithActivity = studentsRows.filter((s) => {
      const m = s.chamberMetrics[ch.id];
      return m.completed || m.attempts > 0 || m.phaseTransitions > 0 || m.conceptualErrors > 0;
    });
    const completedStudents = studentsRows.filter((s) => s.chamberMetrics[ch.id].completed);
    const totalErrors = studentsRows.reduce((acc, s) => acc + s.chamberMetrics[ch.id].conceptualErrors, 0);
    const avgDurationMs =
      completedStudents.length > 0
        ? Math.round(
            completedStudents.reduce((acc, s) => acc + s.chamberMetrics[ch.id].durationMs, 0) / completedStudents.length
          )
        : 0;
    const avgAttempts =
      studentsWithActivity.length > 0
        ? Number(
            (
              studentsWithActivity.reduce((acc, s) => acc + Math.max(1, s.chamberMetrics[ch.id].attempts), 0) /
              studentsWithActivity.length
            ).toFixed(1)
          )
        : 0;

    let topCode: string | null = null;
    let topCount = 0;
    for (const [code, data] of errorOccurrencesByCode.entries()) {
      if (data.chamberId === ch.id && data.count > topCount) {
        topCount = data.count;
        topCode = code;
      }
    }

    return {
      chamberId: ch.id,
      order: ch.order,
      title: ch.title,
      physicsTopic: ch.physicsTopic,
      studentsAttempted: studentsWithActivity.length,
      studentsCompleted: completedStudents.length,
      completionRatePct: studentsRows.length > 0 ? Math.round((completedStudents.length / studentsRows.length) * 100) : 0,
      avgDurationMs,
      avgAttempts,
      totalErrors,
      topConceptualError: topCode ? CONCEPTUAL_ERROR_CATALOG[topCode]?.label ?? topCode : null,
    };
  });

  const bottlenecks: ConceptualBottleneckInsight[] = Array.from(errorOccurrencesByCode.entries())
    .map(([code, data]) => {
      const cat = CONCEPTUAL_ERROR_CATALOG[code];
      return {
        id: code,
        chamberId: data.chamberId,
        severity: cat?.severity ?? 'MEDIA',
        title: cat?.label ?? code,
        affectedStudents: data.students.size,
        occurrences: data.count,
        pedagogicalAction:
          cat?.pedagogicalAction ?? 'Realizar retroalimentación guiada sobre el principio involucrado en esta etapa.',
      };
    })
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 6);

  const activeStudents = studentsRows.length;
  const avgVigesimalScore =
    activeStudents > 0
      ? Number((studentsRows.reduce((acc, s) => acc + s.vigesimalScore, 0) / activeStudents).toFixed(1))
      : 0;
  const completionRatePct =
    activeStudents > 0 ? Math.round(studentsRows.reduce((acc, s) => acc + s.completionPct, 0) / activeStudents) : 0;
  const completedAny = studentsRows.filter((s) => s.totalDurationMs > 0);
  const avgLabDurationSec =
    completedAny.length > 0
      ? Math.round(completedAny.reduce((acc, s) => acc + s.totalDurationMs, 0) / completedAny.length / 1000)
      : 0;

  return {
    moduleId,
    moduleTitle: config.moduleTitle,
    cnebCompetency: config.cnebCompetency,
    convergenceChamberId: config.convergenceChamberId,
    classroom,
    kpis: {
      activeStudents,
      avgVigesimalScore,
      predominantCnebLevel: scoreToCnebLevel(avgVigesimalScore),
      completionRatePct,
      avgLabDurationSec,
      totalTelemetryEvents: moduleEvents.length,
      totalConceptualAlerts: moduleEvents.filter((e) => e.eventType === 'CONCEPTUAL_ERROR').length,
    },
    cnebDistribution,
    chambers: chambersReport,
    students: studentsRows,
    bottlenecks,
    recentEvents: [...moduleEvents].reverse().slice(0, 30),
    generatedAt: new Date().toISOString(),
  };
}
