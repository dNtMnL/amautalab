import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARCHIMEDES_PHYSICS,
  computeArchimedesNetGravityFactor,
  predictChamber2Trajectory,
} from '../src/game/alquimia/physicsConstants.js';
import { buildClassroomAnalytics, scoreToCnebLevel } from '../server/services/scoring.js';
import type { ClassroomInfo, StealthTelemetryEvent } from '../src/types/domain.js';

test('Cámara 2 Dinámica: existen equilibrios físicos reales en las 3 superficies (Hielo, Madera, Basalto)', () => {
  const iceWin = predictChamber2Trajectory(40, 350, 'HIELO');
  assert.equal(iceWin.outcome, 'TARGET', `Esperado TARGET en HIELO, obtenido ${JSON.stringify(iceWin)}`);

  const woodWin = predictChamber2Trajectory(25, 350, 'MADERA');
  assert.equal(woodWin.outcome, 'TARGET', `Esperado TARGET en MADERA, obtenido ${JSON.stringify(woodWin)}`);

  const basaltWin = predictChamber2Trajectory(10, 200, 'BASALTO');
  assert.equal(basaltWin.outcome, 'TARGET', `Esperado TARGET en BASALTO, obtenido ${JSON.stringify(basaltWin)}`);
});

test('Cámara 2 Dinámica: detecta físicamente caída al abismo, frenado corto y exceso de energía cinética', () => {
  const chasm = predictChamber2Trajectory(40, 150, 'MADERA');
  assert.equal(chasm.outcome, 'CHASM');

  const short = predictChamber2Trajectory(40, 350, 'BASALTO');
  assert.equal(short.outcome, 'SHORT');

  const overrun = predictChamber2Trajectory(10, 450, 'HIELO');
  assert.equal(overrun.outcome, 'OVERRUN');
});

test('Cámara 3 Arquímedes: madera balsa flota (factor < 0) y hierro se hunde (factor > 0)', () => {
  const balsaFactor = computeArchimedesNetGravityFactor(ARCHIMEDES_PHYSICS.balsaDensityGcm3, 1.0);
  assert.ok(balsaFactor < 0, `La madera balsa debe experimentar empuje neto ascendente (< 0), fue ${balsaFactor}`);

  const ironFactor = computeArchimedesNetGravityFactor(ARCHIMEDES_PHYSICS.ironDensityGcm3, 1.0);
  assert.ok(ironFactor > 0, `El hierro debe hundirse con aceleración neta descendente (> 0), fue ${ironFactor}`);
});

test('Motor de evaluación invisible (Stealth Assessment): calcula nota vigesimal, nivel CNEB y cuellos de botella', () => {
  const classroom: ClassroomInfo = {
    classroomCode: 'AMA-TEST',
    gradeSection: '2.° Secundaria — Test',
    activeModule: 'CIENCIAS',
    sessionStatus: 'ACTIVE',
    teacherEmail: 'docente@amautalab.edu.pe',
    createdAt: new Date().toISOString(),
  };

  const events: StealthTelemetryEvent[] = [
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Camila',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_1_ESTADOS',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 1, errorsCount: 0 },
      durationMs: 35000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Camila',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_2_DINAMICA',
      eventType: 'ATTEMPT',
      parameters: { massKg: 25, impulseN: 250, surface: 'MADERA', outcome: 'SHORT', deltaMeters: -1.9 },
      durationMs: 12000,
      masteryDelta: 0.2,
    },
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Camila',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_2_DINAMICA',
      eventType: 'ATTEMPT',
      parameters: { massKg: 25, impulseN: 350, surface: 'MADERA', outcome: 'TARGET', deltaMeters: 0.1 },
      durationMs: 28000,
      masteryDelta: 1.5,
    },
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Camila',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_2_DINAMICA',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 2, errorsCount: 0 },
      durationMs: 30000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Camila',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_3_ARQUIMEDES',
      eventType: 'CHAMBER_COMPLETED',
      parameters: { attempts: 1, errorsCount: 0 },
      durationMs: 40000,
      masteryDelta: 6.6,
    },
    {
      classroomCode: 'AMA-TEST',
      studentAlias: 'Bruno',
      moduleId: 'CIENCIAS',
      chamberId: 'CAMARA_2_DINAMICA',
      eventType: 'CONCEPTUAL_ERROR',
      parameters: { errorCode: 'IMPULSO_INSUFICIENTE_ABISMO' },
      durationMs: 18000,
      masteryDelta: -0.35,
    },
  ];

  const report = buildClassroomAnalytics(
    classroom,
    [
      { studentAlias: 'Camila', lastSeenAt: new Date().toISOString() },
      { studentAlias: 'Bruno', lastSeenAt: new Date().toISOString() },
    ],
    events
  );

  assert.equal(report.kpis.activeStudents, 2);
  const camila = report.students.find((s) => s.studentAlias === 'Camila')!;
  assert.equal(camila.chambersCompleted, 3);
  assert.equal(camila.cnebLevel, 'LOGRO_DESTACADO');
  assert.equal(camila.chamberMetrics.CAMARA_2_DINAMICA.convergenceStatus, 'SISTEMATICA');
  assert.ok(camila.vigesimalScore >= 18);

  assert.equal(report.bottlenecks.length, 1);
  assert.equal(report.bottlenecks[0].id, 'IMPULSO_INSUFICIENTE_ABISMO');
  assert.equal(scoreToCnebLevel(15), 'LOGRO_ESPERADO');
  assert.equal(scoreToCnebLevel(12), 'EN_PROCESO');
  assert.equal(scoreToCnebLevel(8), 'EN_INICIO');
});
