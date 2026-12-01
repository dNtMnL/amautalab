import type { AndeanGoodId, EcoFloorId, HistoriaChamberId } from '../../types/domain';

export const CRONICAS_WIDTH = 1200;
export const CRONICAS_HEIGHT = 680;

export interface AndeanGoodSpec {
  id: AndeanGoodId;
  name: string;
  shortName: string;
  originFloor: EcoFloorId;
  originLabel: string;
  colorHex: number;
  accentHex: number;
  quipuColorLabel: string;
  description: string;
}

export const ANDEAN_GOODS: Record<AndeanGoodId, AndeanGoodSpec> = {
  MAIZ: {
    id: 'MAIZ',
    name: 'Maíz del Valle',
    shortName: 'Maíz',
    originFloor: 'QUECHUA',
    originLabel: 'Valle Quechua (2300–3500 m)',
    colorHex: 0xfacc15,
    accentHex: 0xfef08a,
    quipuColorLabel: 'Cuerda Dorada',
    description: 'Grano base de la alimentación y la chicha ceremonial en los valles templados.',
  },
  AJI: {
    id: 'AJI',
    name: 'Ají Costeño / Yunga',
    shortName: 'Ají',
    originFloor: 'YUNGA',
    originLabel: 'Costa / Yunga (500–2000 m)',
    colorHex: 0xef4444,
    accentHex: 0xfca5a5,
    quipuColorLabel: 'Cuerda Roja',
    description: 'Condimento muy apreciado en la sierra y puna donde no prospera por el frío.',
  },
  ALGODON: {
    id: 'ALGODON',
    name: 'Algodón Costeño',
    shortName: 'Algodón',
    originFloor: 'COSTA',
    originLabel: 'Costa Chala (0–500 m)',
    colorHex: 0xf8fafc,
    accentHex: 0xcbd5e1,
    quipuColorLabel: 'Cuerda Blanca',
    description: 'Fibra textil de valles cálidos usada en vestimenta liviana y cuerdas de quipu.',
  },
  LANA: {
    id: 'LANA',
    name: 'Lana de Alpaca',
    shortName: 'Lana',
    originFloor: 'PUNA',
    originLabel: 'Puna (> 4000 m)',
    colorHex: 0xe2e8f0,
    accentHex: 0x93c5fd,
    quipuColorLabel: 'Cuerda Blanca-Celeste',
    description: 'Fibra térmica de camélidos andinos indispensable para resistir heladas en la puna.',
  },
  CHARQUI: {
    id: 'CHARQUI',
    name: 'Charqui de Llama',
    shortName: 'Charqui',
    originFloor: 'PUNA',
    originLabel: 'Puna (> 4000 m)',
    colorHex: 0xb45309,
    accentHex: 0xfdba74,
    quipuColorLabel: 'Cuerda Ocre',
    description: 'Carne deshidratada al sol y helada; conserva energía durante meses en las qollqas.',
  },
  CHUNO: {
    id: 'CHUNO',
    name: 'Chuño Deshidratado',
    shortName: 'Chuño',
    originFloor: 'PUNA',
    originLabel: 'Puna (> 4000 m)',
    colorHex: 0x94a3b8,
    accentHex: 0xe2e8f0,
    quipuColorLabel: 'Cuerda Gris',
    description: 'Papa liofilizada ancestralmente por heladas nocturnas, reserva clave contra sequías.',
  },
  COCA: {
    id: 'COCA',
    name: 'Hoja de Coca',
    shortName: 'Coca',
    originFloor: 'YUNGA',
    originLabel: 'Yunga Fluvial (1000–2000 m)',
    colorHex: 0x22c55e,
    accentHex: 0x86efac,
    quipuColorLabel: 'Cuerda Verde',
    description: 'Hoja sagrada que mitiga la fatiga de altura (soroche) y sella pactos de reciprocidad.',
  },
};

export const INITIAL_CHASQUI_INVENTORY: Record<AndeanGoodId, number> = {
  MAIZ: 4,
  ALGODON: 3,
  AJI: 2,
  LANA: 0,
  CHARQUI: 1,
  CHUNO: 0,
  COCA: 1,
};

export const BARTER_MISSION_GOAL: { good: AndeanGoodId; target: number; reason: string }[] = [
  { good: 'LANA', target: 3, reason: 'Abrigo térmico contra la helada de la puna' },
  { good: 'CHARQUI', target: 2, reason: 'Energía proteica para la ruta hacia Apurímac' },
  { good: 'COCA', target: 2, reason: 'Alivio de altura (soroche) y ofrenda ritual' },
];

// ───────────────────── TRAMOS DEL QHAPAQ ÑAN ─────────────────────
export interface RouteSegmentSpec {
  id: 'TRAMO_1' | 'TRAMO_2' | 'TRAMO_3';
  nextChamberId: HistoriaChamberId;
  title: string;
  originName: string;
  destinationName: string;
  altitudeLabel: string;
  ecoFloor: EcoFloorId;
  skyTop: number;
  skyBottom: number;
  mountainFar: number;
  mountainNear: number;
  roadColor: number;
  hasFrostGusts: boolean;
  windStrength: number;
  staminaDrainPerSec: number;
  obstacles: { x: number; kind: 'ROCK' | 'STREAM' | 'STEPS' }[];
  shelters: { x: number; label: string }[];
  briefing: string;
}

export const ROUTE_SEGMENTS: Record<HistoriaChamberId, RouteSegmentSpec> = {
  TAMBO_1_QUIPU: {
    id: 'TRAMO_1',
    nextChamberId: 'TAMBO_1_QUIPU',
    title: 'Tramo 1 — Ascenso desde Pachacámac hacia Hatun Xauxa',
    originName: 'Pachacámac (Costa)',
    destinationName: 'Tambo de Hatun Xauxa',
    altitudeLabel: '250 m → 3 390 m s. n. m.',
    ecoFloor: 'COSTA',
    skyTop: 0x0c4a6e,
    skyBottom: 0xd97706,
    mountainFar: 0x78350f,
    mountainNear: 0x92400e,
    roadColor: 0xb45309,
    hasFrostGusts: false,
    windStrength: 0,
    staminaDrainPerSec: 7.5,
    obstacles: [
      { x: 340, kind: 'ROCK' },
      { x: 640, kind: 'STREAM' },
      { x: 890, kind: 'ROCK' },
    ],
    shelters: [{ x: 520, label: 'Chasquiwasi Huarochirí' }],
    briefing:
      'Corre por el Qhapaq Ñan hacia Hatun Xauxa. Salta obstáculos con [Espacio], descansa en el Chasquiwasi y gestiona tu aliento.',
  },
  TAMBO_2_TRUEQUE: {
    id: 'TRAMO_2',
    nextChamberId: 'TAMBO_2_TRUEQUE',
    title: 'Tramo 2 — Cordillera Quechua hacia Vilcashuamán',
    originName: 'Hatun Xauxa',
    destinationName: 'Feria de Vilcashuamán',
    altitudeLabel: '3 390 m → 3 470 m s. n. m.',
    ecoFloor: 'QUECHUA',
    skyTop: 0x0f172a,
    skyBottom: 0x0369a1,
    mountainFar: 0x1e3a5f,
    mountainNear: 0x365314,
    roadColor: 0x78716c,
    hasFrostGusts: false,
    windStrength: 28,
    staminaDrainPerSec: 9.2,
    obstacles: [
      { x: 300, kind: 'STEPS' },
      { x: 560, kind: 'ROCK' },
      { x: 810, kind: 'STREAM' },
      { x: 960, kind: 'ROCK' },
    ],
    shelters: [{ x: 675, label: 'Chasquiwasi Huanta' }],
    briefing:
      'El viento serrano frena tu paso y exige más aliento. Usa [Shift] para trotar rápido y [C]/[F] para coca o charqui si lo necesitas.',
  },
  TAMBO_3_ANACRONISMOS: {
    id: 'TRAMO_3',
    nextChamberId: 'TAMBO_3_ANACRONISMOS',
    title: 'Tramo 3 — Puna Helada rumbo a la Chaka del Apurímac',
    originName: 'Vilcashuamán',
    destinationName: 'Puente del Apurímac',
    altitudeLabel: '4 250 m s. n. m. · Helada (-8 °C)',
    ecoFloor: 'PUNA',
    skyTop: 0x020617,
    skyBottom: 0x1e3a8a,
    mountainFar: 0x334155,
    mountainNear: 0x475569,
    roadColor: 0x64748b,
    hasFrostGusts: true,
    windStrength: 42,
    staminaDrainPerSec: 11.5,
    obstacles: [
      { x: 320, kind: 'ROCK' },
      { x: 580, kind: 'STEPS' },
      { x: 850, kind: 'ROCK' },
    ],
    shelters: [
      { x: 455, label: 'Refugio de Piedra' },
      { x: 745, label: 'Chasquiwasi Puna' },
    ],
    briefing:
      'Atraviesas la puna helada (> 4000 m). Tu Lana de Alpaca te protege de las ráfagas gélidas; guarece en refugios si arreciara la helada.',
  },
};

// ───────────────────── TAMBO 1: QUIPUS POSICIONALES ─────────────────────
export interface QuipuDigits {
  hundreds: number;
  tens: number;
  units: number;
}

export function encodeQuipuDigits(value: number): QuipuDigits {
  const clamped = Math.max(0, Math.min(999, Math.floor(value)));
  return {
    hundreds: Math.floor(clamped / 100),
    tens: Math.floor((clamped % 100) / 10),
    units: clamped % 10,
  };
}

export function decodeQuipuDigits(digits: QuipuDigits): number {
  return digits.hundreds * 100 + digits.tens * 10 + digits.units;
}

export function countQuipuKnots(value: number): number {
  const d = encodeQuipuDigits(value);
  return d.hundreds + d.tens + d.units;
}

export type QuipuDiagnosticCode =
  | 'EXACTO'
  | 'QUIPU_INVERSION_POSICIONAL'
  | 'QUIPU_CERO_POSICIONAL'
  | 'QUIPU_LECTURA_POSICIONAL'
  | 'QUIPU_ERROR_CONTEO';

export interface QuipuEvaluationResult {
  isExact: boolean;
  code: QuipuDiagnosticCode;
  deltaUnits: number;
  feedback: string;
}

/**
 * Evalúa la carga despachada desde las qollqas frente al valor real del quipu,
 * diagnosticando automáticamente el error conceptual sin cuestionarios.
 */
export function evaluateQuipuDispatch(expected: number, loaded: number): QuipuEvaluationResult {
  const deltaUnits = loaded - expected;
  if (loaded === expected) {
    return {
      isExact: true,
      code: 'EXACTO',
      deltaUnits: 0,
      feedback: `¡Despacho exacto (${loaded})! El quipu queda sellado y conforme en la qollqa.`,
    };
  }

  const exp = encodeQuipuDigits(expected);
  const got = encodeQuipuDigits(loaded);

  // Caso 1: Lectura invertida (ej. 134 leído como 431, o 205 leído como 502)
  const reversed = exp.units * 100 + exp.tens * 10 + exp.hundreds;
  if (loaded === reversed && exp.hundreds !== exp.units) {
    return {
      isExact: false,
      code: 'QUIPU_INVERSION_POSICIONAL',
      deltaUnits,
      feedback: `Leíste la cuerda al revés (${loaded}). Recuerda: arriba van las Centenas (×100) y abajo las Unidades (×1).`,
    };
  }

  // Caso 2: Omisión del cero posicional (ej. 205 leído como 25)
  if (exp.tens === 0 && exp.hundreds > 0 && loaded === exp.hundreds * 10 + exp.units) {
    return {
      isExact: false,
      code: 'QUIPU_CERO_POSICIONAL',
      deltaUnits,
      feedback: `Omitiste el espacio vacío del centro (0 decenas). ${exp.hundreds} nudos arriba valen ${exp.hundreds * 100}, no ${exp.hundreds * 10}.`,
    };
  }

  // Caso 3: Permutación o confusión de órdenes decimales (mismos dígitos en otro orden, o diferencia en centenas/decenas)
  const sortedExp = [exp.hundreds, exp.tens, exp.units].sort().join(',');
  const sortedGot = [got.hundreds, got.tens, got.units].sort().join(',');
  if (sortedExp === sortedGot || (exp.hundreds !== got.hundreds && Math.abs(deltaUnits) >= 50)) {
    return {
      isExact: false,
      code: 'QUIPU_LECTURA_POSICIONAL',
      deltaUnits,
      feedback: `Revisa la altura de cada grupo de nudos: franja superior = Centenas (100), media = Decenas (10), inferior = Unidades (1).`,
    };
  }

  // Caso 4: Conteo impreciso dentro de la misma franja
  return {
    isExact: false,
    code: 'QUIPU_ERROR_CONTEO',
    deltaUnits,
    feedback:
      deltaUnits > 0
        ? `Cargaste ${deltaUnits} de más (${loaded}). Vuelve a contar con calma los nudos de cada franja.`
        : `Faltan ${Math.abs(deltaUnits)} unidades (${loaded}). Cuenta cada nudo en centenas, decenas y unidades.`,
  };
}

export interface QuipuDispatchRound {
  id: 'R1' | 'R2';
  title: string;
  good: AndeanGoodId;
  targetValue: number;
  contextNote: string;
}

export const QUIPU_DISPATCH_ROUNDS: QuipuDispatchRound[] = [
  {
    id: 'R1',
    title: 'Pedido 1/3 — Raciones de Maíz para la Mita Vial',
    good: 'MAIZ',
    targetValue: 134,
    contextNote: 'Lee la cuerda dorada de arriba hacia abajo (Centenas · Decenas · Unidades) y carga la caravana.',
  },
  {
    id: 'R2',
    title: 'Pedido 2/3 — Reserva de Charqui con Cero Posicional',
    good: 'CHARQUI',
    targetValue: 205,
    contextNote: 'Observa el espacio vacío en la franja media de la cuerda ocre: representa cero decenas.',
  },
];

export interface RegionalScarcityOption {
  id: 'CHINCHA' | 'HUANUCO_PAMPA' | 'COLLASUYO';
  regionName: string;
  ecoLabel: string;
  reserveValue: number; // 302 (5 nudos), 86 (14 nudos -> ESCASA), 214 (7 nudos)
  good: AndeanGoodId;
  isScarce: boolean;
}

export const QUIPU_SCARCITY_REGIONS: RegionalScarcityOption[] = [
  {
    id: 'CHINCHA',
    regionName: 'Chincha',
    ecoLabel: 'Chinchaysuyo · Costa',
    reserveValue: 302, // Solo 5 nudos en total, ¡pero vale 302!
    good: 'MAIZ',
    isScarce: false,
  },
  {
    id: 'HUANUCO_PAMPA',
    regionName: 'Huánuco Pampa',
    ecoLabel: 'Sierra Norte',
    reserveValue: 86, // 14 nudos en total (8 decenas + 6 unidades), ¡pero es la MENOR reserva!
    good: 'MAIZ',
    isScarce: true,
  },
  {
    id: 'COLLASUYO',
    regionName: 'Collasuyo',
    ecoLabel: 'Altiplano Sur',
    reserveValue: 214, // 7 nudos en total
    good: 'MAIZ',
    isScarce: false,
  },
];

export function evaluateScarcityChoice(regionId: RegionalScarcityOption['id']): {
  isCorrect: boolean;
  errorCode: 'QUIPU_CONTEO_SIN_POSICION' | 'QUIPU_LECTURA_POSICIONAL' | null;
  deltaUnits: number;
  feedback: string;
} {
  const chosen = QUIPU_SCARCITY_REGIONS.find((r) => r.id === regionId)!;
  const scarce = QUIPU_SCARCITY_REGIONS.find((r) => r.isScarce)!;
  if (chosen.isScarce) {
    return {
      isCorrect: true,
      errorCode: null,
      deltaUnits: 0,
      feedback: `¡Exacto! ${scarce.regionName} solo tiene ${scarce.reserveValue} sacos (0 centenas), aunque tenga 14 nudos. Auxilio despachado.`,
    };
  }
  const errorCode = chosen.id === 'CHINCHA' ? 'QUIPU_CONTEO_SIN_POSICION' : 'QUIPU_LECTURA_POSICIONAL';
  return {
    isCorrect: false,
    errorCode,
    deltaUnits: chosen.reserveValue - scarce.reserveValue,
    feedback: `${chosen.regionName} tiene ${chosen.reserveValue} sacos (${encodeQuipuDigits(chosen.reserveValue).hundreds} centenas). ¡Pocos nudos arriba valen más que muchos nudos abajo!`,
  };
}

// ───────────────────── TAMBO 2: TRUEQUE RECÍPROCO (MURRA) ─────────────────────
export interface BarterTraderSpec {
  id: 'LLAMERO_PUNA' | 'AGRICULTOR_QUECHUA' | 'COMERCIANTE_YUNGA';
  name: string;
  role: string;
  ecoFloor: EcoFloorId;
  altitudeLabel: string;
  offersGoods: AndeanGoodId[];
  abundantGoods: AndeanGoodId[]; // Rechaza recibir lo que ya produce
  /** Valor relativo percibido por este intercambiante por unidad de cada bien. */
  valuation: Record<AndeanGoodId, number>;
  greeting: string;
  cloakColor: number;
  accentColor: number;
}

export const BARTER_TRADERS: BarterTraderSpec[] = [
  {
    id: 'LLAMERO_PUNA',
    name: 'Kusi — Pastora de la Puna',
    role: 'Criadora de alpacas y llamas',
    ecoFloor: 'PUNA',
    altitudeLabel: '4 200 m s. n. m.',
    offersGoods: ['LANA', 'CHARQUI', 'CHUNO'],
    abundantGoods: ['LANA', 'CHARQUI', 'CHUNO'],
    valuation: {
      MAIZ: 3,
      AJI: 3,
      ALGODON: 2,
      COCA: 4,
      LANA: 2,
      CHARQUI: 2,
      CHUNO: 2,
    },
    greeting: 'En la puna nos sobra lana, charqui y chuño, pero el hielo no deja crecer maíz ni ají.',
    cloakColor: 0x1d4ed8,
    accentColor: 0x93c5fd,
  },
  {
    id: 'AGRICULTOR_QUECHUA',
    name: 'Amaru — Agricultor del Valle',
    role: 'Cultivador de andenes quechuas',
    ecoFloor: 'QUECHUA',
    altitudeLabel: '3 100 m s. n. m.',
    offersGoods: ['MAIZ', 'CHARQUI'],
    abundantGoods: ['MAIZ'],
    valuation: {
      MAIZ: 2,
      AJI: 3,
      ALGODON: 3,
      COCA: 3,
      LANA: 3,
      CHARQUI: 3,
      CHUNO: 2,
    },
    greeting: 'Nuestros andenes dan maíz dorado en abundancia; buscamos algodón costeño, ají o productos de puna.',
    cloakColor: 0xb45309,
    accentColor: 0xfde047,
  },
  {
    id: 'COMERCIANTE_YUNGA',
    name: 'Suyay — Mercader de la Yunga',
    role: 'Recolectora de valles cálidos',
    ecoFloor: 'YUNGA',
    altitudeLabel: '1 450 m s. n. m.',
    offersGoods: ['COCA', 'AJI'],
    abundantGoods: ['COCA', 'AJI'],
    valuation: {
      MAIZ: 2,
      AJI: 2,
      ALGODON: 2,
      COCA: 2,
      LANA: 3,
      CHARQUI: 4,
      CHUNO: 3,
    },
    greeting: 'Traigo hoja de coca y ají de la yunga cálida; necesito charqui, chuño o lana de las alturas.',
    cloakColor: 0x15803d,
    accentColor: 0x86efac,
  },
];

export type BarterOutcomeCode =
  | 'ACEPTADO'
  | 'TRUEQUE_MISMO_PISO'
  | 'TRUEQUE_ABUSIVO'
  | 'TRUEQUE_DESVENTAJOSO'
  | 'SIN_OFERTA';

export interface BarterEvaluation {
  accepted: boolean;
  code: BarterOutcomeCode;
  offeredValue: number;
  requestedValue: number;
  balance: number; // offeredValue - requestedValue
  feedback: string;
}

/**
 * Evalúa un trueque recíproco (sin moneda) entre pisos ecológicos según el modelo de John Murra.
 */
export function evaluateBarterOffer(
  trader: BarterTraderSpec,
  offered: Partial<Record<AndeanGoodId, number>>,
  requested: Partial<Record<AndeanGoodId, number>>
): BarterEvaluation {
  const offeredEntries = (Object.entries(offered) as [AndeanGoodId, number][]).filter(([, qty]) => qty > 0);
  const requestedEntries = (Object.entries(requested) as [AndeanGoodId, number][]).filter(([, qty]) => qty > 0);

  if (offeredEntries.length === 0 || requestedEntries.length === 0) {
    return {
      accepted: false,
      code: 'SIN_OFERTA',
      offeredValue: 0,
      requestedValue: 0,
      balance: 0,
      feedback: 'Coloca al menos un bien en "Ofrezco" y elige qué deseas recibir en "Pido".',
    };
  }

  // Verificar si ofrece un bien que ya abunda en el piso ecológico del intercambiante
  const redundant = offeredEntries.find(([good]) => trader.abundantGoods.includes(good));
  if (redundant) {
    return {
      accepted: false,
      code: 'TRUEQUE_MISMO_PISO',
      offeredValue: 0,
      requestedValue: 0,
      balance: 0,
      feedback: `${trader.name.split(' ')[0]} rechaza ${ANDEAN_GOODS[redundant[0]].shortName}: su piso ecológico (${trader.ecoFloor}) ya lo produce en abundancia.`,
    };
  }

  const offeredValue = offeredEntries.reduce((sum, [g, q]) => sum + trader.valuation[g] * q, 0);
  const requestedValue = requestedEntries.reduce((sum, [g, q]) => sum + trader.valuation[g] * q, 0);
  const balance = offeredValue - requestedValue;

  if (balance < 0) {
    return {
      accepted: false,
      code: 'TRUEQUE_ABUSIVO',
      offeredValue,
      requestedValue,
      balance,
      feedback: `La balanza de reciprocidad (Ayni) se inclina en contra: lo que pides vale más para ${trader.name.split(' ')[0]} que lo que ofreces.`,
    };
  }

  if (balance >= 4) {
    return {
      accepted: true,
      code: 'TRUEQUE_DESVENTAJOSO',
      offeredValue,
      requestedValue,
      balance,
      feedback: `Trueque aceptado, pero entregaste excedentes muy por encima de lo recibido. Aprovecha mejor el valor de cada piso ecológico.`,
    };
  }

  return {
    accepted: true,
    code: 'ACEPTADO',
    offeredValue,
    requestedValue,
    balance,
    feedback: `¡Ayni cumplido! Intercambio justo entre pisos ecológicos (${offeredValue} vs. ${requestedValue} pts de equivalencia).`,
  };
}

export function isBarterGoalSatisfied(inventory: Record<AndeanGoodId, number>): boolean {
  return BARTER_MISSION_GOAL.every((g) => inventory[g.good] >= g.target);
}

// ───────────────────── TAMBO 3: ANACRONISMOS (c. 1500 · HUAYNA CÁPAC) ─────────────────────
export interface TravelerClue {
  id: string;
  kind: 'OBJETO' | 'TESTIMONIO';
  label: string;
  detail: string;
  iconKey:
    | 'TUMI_BRONCE'
    | 'QUIPU'
    | 'TELAR_CUMBI'
    | 'TUPU_PLATA'
    | 'SPONDYLUS'
    | 'BALANZA'
    | 'MONEDAS'
    | 'HERRADURA'
    | 'LIBRO_PAPEL'
    | 'ARIBALO'
    | 'PUTUTO'
    | 'CHARQUI_SACO'
    | 'CRONICA';
  isAnachronism: boolean;
  isAndeanTechTrap?: boolean; // Tecnología andina real que el estudiante podría confundir con europea
  historicalNote: string;
}

export interface BridgeTravelerSpec {
  id: string;
  name: string;
  claimedRole: string;
  origin: string;
  cloakColor: number;
  hatColor: number;
  hasAnachronism: boolean;
  clues: TravelerClue[];
}

export const BRIDGE_TRAVELERS: BridgeTravelerSpec[] = [
  {
    id: 'VIAJERO_1_CHASQUI',
    name: 'Wayra de Cajamarca',
    claimedRole: 'Chasqui imperial',
    origin: 'Tambo de Cajamarca',
    cloakColor: 0x0e7490,
    hatColor: 0xfacc15,
    hasAnachronism: false,
    clues: [
      {
        id: 'c1_tumi',
        kind: 'OBJETO',
        label: 'Tumi ceremonial de bronce',
        detail: 'Aleación de cobre y estaño fundida en hornos huayra de la sierra.',
        iconKey: 'TUMI_BRONCE',
        isAnachronism: false,
        isAndeanTechTrap: true,
        historicalNote: 'Los incas dominaban la metalurgia del bronce (cobre + estaño) mucho antes de 1532.',
      },
      {
        id: 'c1_quipu',
        kind: 'OBJETO',
        label: 'Quipu de algodón anudado',
        detail: 'Registro decimal de tributos y tropas del norte.',
        iconKey: 'QUIPU',
        isAnachronism: false,
        historicalNote: 'El quipu era el sistema oficial de registro contable del Tawantinsuyu.',
      },
      {
        id: 'c1_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Llevo cuentas de las qollqas de Cajamarca para el Sapa Inca Huayna Cápac.»',
        iconKey: 'CRONICA',
        isAnachronism: false,
        historicalNote: 'Coherente con el reinado de Huayna Cápac (c. 1493–1527).',
      },
    ],
  },
  {
    id: 'VIAJERO_2_MERCADER_MONEDAS',
    name: 'Supuesto Mercader de Trujillo',
    claimedRole: 'Comerciante costero',
    origin: 'Valles del Norte',
    cloakColor: 0x9a3412,
    hatColor: 0xfdba74,
    hasAnachronism: true,
    clues: [
      {
        id: 'c2_charqui',
        kind: 'OBJETO',
        label: 'Fardo de charqui seco',
        detail: 'Carne salada y seca al sol envuelta en tela de algodón.',
        iconKey: 'CHARQUI_SACO',
        isAnachronism: false,
        historicalNote: 'El charqui era alimento común en todo el Tawantinsuyu.',
      },
      {
        id: 'c2_monedas',
        kind: 'OBJETO',
        label: 'Bolsa de monedas de plata acuñadas',
        detail: 'Discos metálicos con escudo coronado para "pagar el peaje del puente".',
        iconKey: 'MONEDAS',
        isAnachronism: true,
        historicalNote: '¡Anacronismo! La economía inca funcionaba por reciprocidad y redistribución, sin moneda acuñada.',
      },
      {
        id: 'c2_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Vengo por el camino costero rumbo a los mercados del sur.»',
        iconKey: 'CRONICA',
        isAnachronism: false,
        historicalNote: 'El camino costero existía; la evidencia anacrónica está en las monedas.',
      },
    ],
  },
  {
    id: 'VIAJERO_3_ACLLA',
    name: 'Qori — Tejedora Aclla',
    claimedRole: 'Maestra de tejidos cumbi',
    origin: 'Acllahuasi del Collao',
    cloakColor: 0x6d28d9,
    hatColor: 0xe9d5ff,
    hasAnachronism: false,
    clues: [
      {
        id: 'c3_cumbi',
        kind: 'OBJETO',
        label: 'Tejido fino cumbi de vicuña',
        detail: 'Textil ceremonial de alta densidad teñido con cochinilla y añil.',
        iconKey: 'TELAR_CUMBI',
        isAnachronism: false,
        isAndeanTechTrap: true,
        historicalNote: 'El cumbi era la máxima expresión textil andina, confeccionada por las acllas y cumbicamayocs.',
      },
      {
        id: 'c3_tupu',
        kind: 'OBJETO',
        label: 'Prendedor tupu de plata martillada',
        detail: 'Alfiler tradicional que sujeta la lliclla (manta andina).',
        iconKey: 'TUPU_PLATA',
        isAnachronism: false,
        isAndeanTechTrap: true,
        historicalNote: 'La orfebrería en plata y oro era una tecnología andina prehispánica altamente desarrollada.',
      },
      {
        id: 'c3_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Entrego estos mantos al Cusco para las celebraciones del Inti Raymi.»',
        iconKey: 'CRONICA',
        isAnachronism: false,
        historicalNote: 'El Inti Raymi era la principal festividad solar del solsticio de junio en el Cusco.',
      },
    ],
  },
  {
    id: 'VIAJERO_4_HERRADURA',
    name: 'Supuesto Enviado de Quito',
    claimedRole: 'Mensajero del norte',
    origin: 'Quito',
    cloakColor: 0x3f6212,
    hatColor: 0xd9f99d,
    hasAnachronism: true,
    clues: [
      {
        id: 'c4_pututo',
        kind: 'OBJETO',
        label: 'Pututo de caracola marina',
        detail: 'Instrumento de viento usado por los chasquis para anunciar su llegada.',
        iconKey: 'PUTUTO',
        isAnachronism: false,
        historicalNote: 'El pututo (Strombus) era auténtico y se usaba en anuncios y ceremonias.',
      },
      {
        id: 'c4_herradura',
        kind: 'OBJETO',
        label: 'Herradura de hierro forjado',
        detail: 'Arco de hierro con clavos diseñado para cascos de caballo.',
        iconKey: 'HERRADURA',
        isAnachronism: true,
        historicalNote: '¡Anacronismo! Ni el caballo ni la siderurgia del hierro existían en los Andes antes de 1532.',
      },
      {
        id: 'c4_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Cabalgué a todo galope desde Quito para cruzar este puente.»',
        iconKey: 'CRONICA',
        isAnachronism: true,
        historicalNote: '¡Anacronismo! En el Tawantinsuyu los mensajes se llevaban a pie mediante relevos de chasquis.',
      },
    ],
  },
  {
    id: 'VIAJERO_5_CURACA',
    name: 'Curaca de Chincha',
    claimedRole: 'Señor costero aliado',
    origin: 'Señorío de Chincha',
    cloakColor: 0x0f766e,
    hatColor: 0x5eead4,
    hasAnachronism: false,
    clues: [
      {
        id: 'c5_mullu',
        kind: 'OBJETO',
        label: 'Conchas Spondylus (Mullu)',
        detail: 'Bivalvos rojizos traídos en balsas de vela desde aguas ecuatoriales.',
        iconKey: 'SPONDYLUS',
        isAnachronism: false,
        historicalNote: 'Los mercaderes de Chincha navegaban hasta costas ecuatoriales por mullu ceremonial.',
      },
      {
        id: 'c5_balanza',
        kind: 'OBJETO',
        label: 'Balanza de brazos de madera y hueso',
        detail: 'Instrumento andino de precisión para pesar minerales y coca.',
        iconKey: 'BALANZA',
        isAnachronism: false,
        isAndeanTechTrap: true,
        historicalNote: 'Las culturas costeñas e incas utilizaban balanzas de brazos colgantes antes de la conquista.',
      },
      {
        id: 'c5_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Llevamos mullu sagrado al templo del Coricancha para pedir buenas lluvias.»',
        iconKey: 'CRONICA',
        isAnachronism: false,
        historicalNote: 'El mullu estaba directamente asociado al agua y la fertilidad agrícola.',
      },
    ],
  },
  {
    id: 'VIAJERO_6_ESCRIBANO',
    name: 'Supuesto Contador del Valle',
    claimedRole: 'Registrador de tributos',
    origin: 'Valle del Mantaro',
    cloakColor: 0x475569,
    hatColor: 0xcbd5e1,
    hasAnachronism: true,
    clues: [
      {
        id: 'c6_aribalo',
        kind: 'OBJETO',
        label: 'Aríbalo de cerámica policroma',
        detail: 'Vasija inca de base cónica diseñada para transportar chicha de maíz.',
        iconKey: 'ARIBALO',
        isAnachronism: false,
        historicalNote: 'El urpu o aríbalo es la forma cerámica más característica del Estado Inca.',
      },
      {
        id: 'c6_libro',
        kind: 'OBJETO',
        label: 'Libro en papel con escritura alfabética',
        detail: 'Cuaderno encuadernado con folios escritos a tinta y pluma.',
        iconKey: 'LIBRO_PAPEL',
        isAnachronism: true,
        historicalNote: '¡Anacronismo! El papel, la tinta europea y la escritura alfabética llegaron tras 1532; el Estado usaba quipus.',
      },
      {
        id: 'c6_voz',
        kind: 'TESTIMONIO',
        label: 'Testimonio oral',
        detail: '«Traigo el censo escrito en papel y firmado con pluma para el archivo real.»',
        iconKey: 'CRONICA',
        isAnachronism: true,
        historicalNote: '¡Anacronismo! Los censos del Tawantinsuyu se llevaban en quipus por los quipucamayocs.',
      },
    ],
  },
];

export interface InspectionVerdict {
  isCorrect: boolean;
  errorCode: 'ANACRONISMO_NO_DETECTADO' | 'FALSO_POSITIVO_TECNOLOGIA_ANDINA' | 'EVIDENCIA_INCORRECTA' | null;
  feedback: string;
}

/**
 * Evalúa la decisión del guardián del puente del Apurímac (c. 1500 d. C.).
 */
export function evaluateTravelerInspection(
  traveler: BridgeTravelerSpec,
  decision: 'ALLOW' | 'DETAIN',
  markedClueId: string | null
): InspectionVerdict {
  if (decision === 'ALLOW') {
    if (!traveler.hasAnachronism) {
      return {
        isCorrect: true,
        errorCode: null,
        feedback: `Paso autorizado correctamente: ${traveler.name} es coherente con el Tawantinsuyu (c. 1500).`,
      };
    }
    const realAnachronism = traveler.clues.find((c) => c.isAnachronism);
    return {
      isCorrect: false,
      errorCode: 'ANACRONISMO_NO_DETECTADO',
      feedback: `¡Anacronismo no detectado! ${realAnachronism?.historicalNote ?? 'Este viajero llevaba un elemento posterior a 1532.'}`,
    };
  }

  // decision === 'DETAIN'
  const marked = traveler.clues.find((c) => c.id === markedClueId) ?? null;

  if (!traveler.hasAnachronism) {
    const trap = marked?.isAndeanTechTrap
      ? marked
      : traveler.clues.find((c) => c.isAndeanTechTrap);
    return {
      isCorrect: false,
      errorCode: 'FALSO_POSITIVO_TECNOLOGIA_ANDINA',
      feedback: `Falso positivo: ${traveler.name} era auténtico. ${trap?.historicalNote ?? 'Ese elemento ya pertenecía a la cultura andina prehispánica.'}`,
    };
  }

  if (!marked || !marked.isAnachronism) {
    const realAnachronism = traveler.clues.find((c) => c.isAnachronism);
    return {
      isCorrect: false,
      errorCode: 'EVIDENCIA_INCORRECTA',
      feedback: `El infiltrado sí era sospechoso, pero señalaste un elemento auténtico. La evidencia real era: "${realAnachronism?.label}".`,
    };
  }

  return {
    isCorrect: true,
    errorCode: null,
    feedback: `¡Infiltrado detenido con evidencia exacta! ${marked.historicalNote}`,
  };
}
