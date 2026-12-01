import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import {
  BARTER_TRADERS,
  BRIDGE_TRAVELERS,
  countQuipuKnots,
  decodeQuipuDigits,
  encodeQuipuDigits,
  evaluateBarterOffer,
  evaluateQuipuDispatch,
  evaluateScarcityChoice,
  evaluateTravelerInspection,
  INITIAL_CHASQUI_INVENTORY,
  isBarterGoalSatisfied,
} from '../src/game/cronicas/cronicasData.js';
import { buildClassroomAnalytics } from '../server/services/scoring.js';
import type { ClassroomInfo, StealthTelemetryEvent } from '../src/types/domain.js';

test('Tambo 1 Quipus: codificación decimal posicional y diagnóstico exacto de errores conceptuales', () => {
  assert.deepEqual(encodeQuipuDigits(205), { hundreds: 2, tens: 0, units: 5 });
  assert.equal(decodeQuipuDigits({ hundreds: 1, tens: 3, units: 4 }), 134);
  assert.equal(countQuipuKnots(302), 5);
  assert.equal(countQuipuKnots(86), 14);

  // Acierto exacto
  assert.equal(evaluateQuipuDispatch(134, 134).isExact, true);
  // Inversión posicional (134 leído al revés -> 431)
  assert.equal(evaluateQuipuDispatch(134, 431).code, 'QUIPU_INVERSION_POSICIONAL');
  // Omisión del cero posicional (205 leído como 25)
  assert.equal(evaluateQuipuDispatch(205, 25).code, 'QUIPU_CERO_POSICIONAL');
  // Error de conteo simple
  assert.equal(evaluateQuipuDispatch(134, 135).code, 'QUIPU_ERROR_CONTEO');

  // Escasez regional: Huánuco Pampa (86, 14 nudos) es la escasa frente a Chincha (302, 5 nudos)
  assert.equal(evaluateScarcityChoice('HUANUCO_PAMPA').isCorrect, true);
  assert.equal(evaluateScarcityChoice('CHINCHA').errorCode, 'QUIPU_CONTEO_SIN_POSICION');
});

test('Tambo 2 Trueque (Murra): reciprocidad sin moneda, errores por piso ecológico y meta alcanzable', () => {
  const puna = BARTER_TRADERS.find((t) => t.id === 'LLAMERO_PUNA')!;
  const yunga = BARTER_TRADERS.find((t) => t.id === 'COMERCIANTE_YUNGA')!;

  // Rechaza ofrecer lana a la pastora de puna (mismo piso)
  assert.equal(evaluateBarterOffer(puna, { LANA: 1 }, { CHARQUI: 1 }).code, 'TRUEQUE_MISMO_PISO');

  // Rechaza trueque abusivo (1 algodón = 2 pts por 2 lana = 4 pts)
  assert.equal(evaluateBarterOffer(puna, { ALGODON: 1 }, { LANA: 2 }).code, 'TRUEQUE_ABUSIVO');

  // Advierte trueque desventajoso (3 maíz = 9 pts por 1 lana = 2 pts, balance +7)
  const bad = evaluateBarterOffer(puna, { MAIZ: 3 }, { LANA: 1 });
  assert.equal(bad.accepted, true);
  assert.equal(bad.code, 'TRUEQUE_DESVENTAJOSO');

  // Ruta ganadora real partiendo del inventario inicial
  const inv = { ...INITIAL_CHASQUI_INVENTORY };
  assert.equal(isBarterGoalSatisfied(inv), false);

  // 1) Con Puna: 3 Maíz (9) por 3 Lana + 1 Charqui (8) -> balance +1, ACEPTADO
  const t1 = evaluateBarterOffer(puna, { MAIZ: 3 }, { LANA: 3, CHARQUI: 1 });
  assert.equal(t1.code, 'ACEPTADO');
  inv.MAIZ -= 3;
  inv.LANA += 3;
  inv.CHARQUI += 1;

  // 2) Con Yunga: 1 Algodón (2) por 1 Coca (2) -> balance 0, ACEPTADO
  const t2 = evaluateBarterOffer(yunga, { ALGODON: 1 }, { COCA: 1 });
  assert.equal(t2.code, 'ACEPTADO');
  inv.ALGODON -= 1;
  inv.COCA += 1;

  assert.equal(isBarterGoalSatisfied(inv), true);
});

test('Tambo 3 Anacronismos (c. 1500): detección con evidencia y falsos positivos sobre tecnología andina', () => {
  const chasqui = BRIDGE_TRAVELERS.find((t) => t.id === 'VIAJERO_1_CHASQUI')!;
  const monedas = BRIDGE_TRAVELERS.find((t) => t.id === 'VIAJERO_2_MERCADER_MONEDAS')!;
  const escribano = BRIDGE_TRAVELERS.find((t) => t.id === 'VIAJERO_6_ESCRIBANO')!;

  // Viajero auténtico autorizado
  assert.equal(evaluateTravelerInspection(chasqui, 'ALLOW', null).isCorrect, true);
  // Falso positivo al rechazar el Tumi de bronce
  assert.equal(evaluateTravelerInspection(chasqui, 'DETAIN', 'c1_tumi').errorCode, 'FALSO_POSITIVO_TECNOLOGIA_ANDINA');

  // Infiltrado dejado pasar -> anacronismo no detectado
  assert.equal(evaluateTravelerInspection(monedas, 'ALLOW', null).errorCode, 'ANACRONISMO_NO_DETECTADO');
  // Infiltrado detenido con evidencia equivocada (aríbalo en vez de libro en papel)
  assert.equal(evaluateTravelerInspection(escribano, 'DETAIN', 'c6_aribalo').errorCode, 'EVIDENCIA_INCORRECTA');
  // Infiltrado detenido con evidencia correcta (libro impreso en papel)
  assert.equal(evaluateTravelerInspection(escribano, 'DETAIN', 'c6_libro').isCorrect, true);
});

test('Analítica SOA multimódulo (HISTORIA): calcula CNEB, cuellos de botella y expone API/CSV', async () => {
  const classroom: ClassroomInfo = {
    classroomCode: 'AMA-HIS',
    gradeSection: '2.° Secundaria — Historia',
    activeModule: 'HISTORIA',
    sessionStatus: 'ACTIVE',
    teacherEmail: 'docente@amautalab.edu.pe',
    createdAt: new Date().toISOString(),
  };

  const events: StealthTelemetryEvent[] = [
    {
      classroomCode: 'AMA-HIS',
      studentAlias: 'Inti_2A',
      moduleId: 'HISTORIA',
      chamberId: 'TAMBO_1_QUIPU',
      eventType: 'ATTEMPT',
      parameters: { round: 'R1', outcome: 'EXACTO', deltaUnits: 0 },
      durationMs: 25000,
      masteryDelta: 1.5,
    },
    {
      classroomCode: 'AMA-HIS',
      studentAlias: 'Inti_2A',
      moduleId: 'HISTORIA',
      chamberId: 'TAMBO_1_QUIPU',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 3, errorsCount: 0 },
      durationMs: 62000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-HIS',
      studentAlias: 'Inti_2A',
      moduleId: 'HISTORIA',
      chamberId: 'TAMBO_2_TRUEQUE',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 2, errorsCount: 0 },
      durationMs: 55000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-HIS',
      studentAlias: 'Inti_2A',
      moduleId: 'HISTORIA',
      chamberId: 'TAMBO_3_ANACRONISMOS',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 6, errorsCount: 0 },
      durationMs: 110000,
      masteryDelta: 6.6,
    },
  ];

  const report = buildClassroomAnalytics(
    classroom,
    [{ studentAlias: 'Inti_2A', lastSeenAt: new Date().toISOString() }],
    events,
    'HISTORIA'
  );

  assert.equal(report.moduleId, 'HISTORIA');
  assert.equal(report.students.length, 1);
  assert.equal(report.students[0].cnebLevel, 'LOGRO_DESTACADO');
  assert.equal(report.chambers.length, 3);

  // Prueba HTTP del demo-seed + CSV de HISTORIA en servidor aislado
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amautalab-hist-test-'));
  process.env.AMAUTALAB_DB_PATH = path.join(tmpDir, 'hist.db');
  const { createAmautaServer } = await import('../server/index.js');
  const { httpServer, io } = createAmautaServer();
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const seedRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-101/demo-seed?moduleId=HISTORIA`, {
      method: 'POST',
    });
    assert.equal(seedRes.status, 201);
    const seeded = (await seedRes.json()) as { report: { moduleId: string; students: unknown[]; bottlenecks: unknown[] } };
    assert.equal(seeded.report.moduleId, 'HISTORIA');
    assert.equal(seeded.report.students.length, 4);
    assert.ok(seeded.report.bottlenecks.length >= 3);

    const csvRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-101/export.csv?moduleId=HISTORIA`);
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    assert.ok(csv.includes('HISTORIA'));
    assert.ok(csv.includes('Demo_Lucia'));
  } finally {
    io.close();
    httpServer.close();
  }
});
