import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import {
  BALLISTIC_TARGETS,
  evaluateFractionShot,
  evaluatePercentageShot,
  formatEighthsFraction,
  FRACTION_ENEMIES,
  PERCENTAGE_ENEMIES,
  simulateBallisticShot,
} from '../src/game/fortaleza/fortalezaData.js';
import { buildClassroomAnalytics } from '../server/services/scoring.js';
import type { ClassroomInfo, StealthTelemetryEvent } from '../src/types/domain.js';

test('Oleada 1 Fracciones: equivalencias, formateo y diagnóstico de errores conceptuales', () => {
  assert.equal(formatEighthsFraction(4), '1/2');
  assert.equal(formatEighthsFraction(6), '3/4');
  assert.equal(formatEighthsFraction(5), '5/8');

  const golem34 = FRACTION_ENEMIES[0]; // 3/4 = 6/8
  assert.equal(evaluateFractionShot(golem34, 6).isExact, true);
  // Confundir 3/8 con 3/4 -> FRACCION_EQUIVALENCIA_ERRONEA
  assert.equal(evaluateFractionShot(golem34, 3).errorCode, 'FRACCION_EQUIVALENCIA_ERRONEA');
  assert.equal(evaluateFractionShot(golem34, 4).errorCode, 'FRACCION_CARGA_INSUFICIENTE');
  assert.equal(evaluateFractionShot(golem34, 7).errorCode, 'FRACCION_CARGA_EXCEDIDA');

  // Equivalencia pura 2/4 = 4/8 (= 1/2)
  assert.equal(evaluateFractionShot(FRACTION_ENEMIES[2], 4).isExact, true);
});

test('Oleada 2 Porcentajes: complemento al 100%, inversión de mezcla y conversión fracción-porcentaje', () => {
  const auto6040 = PERCENTAGE_ENEMIES[1]; // 60% Cian + 40% Magenta
  assert.equal(evaluatePercentageShot(auto6040, 60, 40).isExact, true);
  assert.equal(evaluatePercentageShot(auto6040, 60, 30).errorCode, 'PORCENTAJE_COMPLEMENTO_100');
  assert.equal(evaluatePercentageShot(auto6040, 40, 60).errorCode, 'PORCENTAJE_INVERSION_MEZCLA');

  const auto34 = PERCENTAGE_ENEMIES[3]; // 3/4 Cian (=75%) + 25% Magenta
  assert.equal(evaluatePercentageShot(auto34, 75, 25).isExact, true);
  assert.equal(evaluatePercentageShot(auto34, 70, 30).errorCode, 'CONVERSION_FRACCION_PORCENTAJE');
});

test('Oleada 3 Balística Cartesiana: trayectorias exactas superan murallas e impactan los 3 blancos (x, y)', () => {
  const [gen1, gen2, gen3] = BALLISTIC_TARGETS;

  // Blanco 1 (8, 0) tras muro x=4, h=1.6
  const hit1 = simulateBallisticShot(45, 9.0, gen1);
  assert.equal(hit1.outcome, 'TARGET', `Esperado TARGET en GEN_1, obtenido ${JSON.stringify({ o: hit1.outcome, x: hit1.impactX, y: hit1.impactY })}`);

  // Bloqueo en muralla con ángulo bajo (30°, 9.5)
  const wallHit = simulateBallisticShot(30, 9.5, gen1);
  assert.equal(wallHit.outcome, 'WALL');
  assert.equal(wallHit.errorCode, 'ANGULO_MURO_BLOQUEO');

  // Corto (supera muro en x=4 pero cae en x≈6.26 antes del blanco x=8) y largo
  assert.equal(simulateBallisticShot(60, 8.5, gen1).outcome, 'SHORT');
  assert.equal(simulateBallisticShot(45, 13.0, gen1).outcome, 'LONG');

  // Blanco 2 (9, 2) tras muro x=5, h=3.0
  const hit2 = simulateBallisticShot(60, 11.0, gen2);
  assert.equal(hit2.outcome, 'TARGET', `Esperado TARGET en GEN_2, obtenido ${JSON.stringify({ o: hit2.outcome, x: hit2.impactX, y: hit2.impactY })}`);

  // Blanco 3 Jefe (10, 1) tras muro x=6, h=3.5
  const hit3 = simulateBallisticShot(60, 11.0, gen3);
  assert.equal(hit3.outcome, 'TARGET', `Esperado TARGET en GEN_3, obtenido ${JSON.stringify({ o: hit3.outcome, x: hit3.impactX, y: hit3.impactY })}`);
});

test('Analítica SOA multimódulo (MATEMATICA): scoring CNEB, convergencia balística, demo-seed y CSV', async () => {
  const classroom: ClassroomInfo = {
    classroomCode: 'AMA-MAT',
    gradeSection: '2.° Secundaria — Matemática',
    activeModule: 'MATEMATICA',
    sessionStatus: 'ACTIVE',
    teacherEmail: 'docente@amautalab.edu.pe',
    createdAt: new Date().toISOString(),
  };

  const events: StealthTelemetryEvent[] = [
    {
      classroomCode: 'AMA-MAT',
      studentAlias: 'Gauss_2A',
      moduleId: 'MATEMATICA',
      chamberId: 'OLEADA_1_FRACCIONES',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 4, errorsCount: 0 },
      durationMs: 42000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-MAT',
      studentAlias: 'Gauss_2A',
      moduleId: 'MATEMATICA',
      chamberId: 'OLEADA_2_PORCENTAJES',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 4, errorsCount: 0 },
      durationMs: 49000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-MAT',
      studentAlias: 'Gauss_2A',
      moduleId: 'MATEMATICA',
      chamberId: 'OLEADA_3_BALISTICA',
      eventType: 'ATTEMPT',
      parameters: { angleDeg: 45, v0: 7.5, outcome: 'SHORT', deltaUnits: 2.3 },
      durationMs: 18000,
      masteryDelta: 0.2,
    },
    {
      classroomCode: 'AMA-MAT',
      studentAlias: 'Gauss_2A',
      moduleId: 'MATEMATICA',
      chamberId: 'OLEADA_3_BALISTICA',
      eventType: 'ATTEMPT',
      parameters: { angleDeg: 45, v0: 9.0, outcome: 'TARGET', deltaUnits: 0.1 },
      durationMs: 36000,
      masteryDelta: 1.5,
    },
    {
      classroomCode: 'AMA-MAT',
      studentAlias: 'Gauss_2A',
      moduleId: 'MATEMATICA',
      chamberId: 'OLEADA_3_BALISTICA',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 4, errorsCount: 0 },
      durationMs: 65000,
      masteryDelta: 6.6,
    },
  ];

  const report = buildClassroomAnalytics(
    classroom,
    [{ studentAlias: 'Gauss_2A', lastSeenAt: new Date().toISOString() }],
    events,
    'MATEMATICA'
  );

  assert.equal(report.moduleId, 'MATEMATICA');
  assert.equal(report.students[0].cnebLevel, 'LOGRO_DESTACADO');
  assert.equal(report.students[0].chamberMetrics.OLEADA_3_BALISTICA.convergenceStatus, 'SISTEMATICA');

  // Prueba HTTP del demo-seed + CSV de MATEMATICA
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amautalab-mat-test-'));
  process.env.AMAUTALAB_DB_PATH = path.join(tmpDir, 'mat.db');
  const { createAmautaServer } = await import('../server/index.js');
  const { httpServer, io } = createAmautaServer();
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const seedRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-101/demo-seed?moduleId=MATEMATICA`, {
      method: 'POST',
    });
    assert.equal(seedRes.status, 201);
    const seeded = (await seedRes.json()) as {
      report: { moduleId: string; students: unknown[]; bottlenecks: unknown[] };
    };
    assert.equal(seeded.report.moduleId, 'MATEMATICA');
    assert.equal(seeded.report.students.length, 4);
    assert.ok(seeded.report.bottlenecks.length >= 4);

    const csvRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-101/export.csv?moduleId=MATEMATICA`);
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    assert.ok(csv.includes('MATEMATICA'));
    assert.ok(csv.includes('Demo_Lucia'));
  } finally {
    io.close();
    httpServer.close();
  }
});
