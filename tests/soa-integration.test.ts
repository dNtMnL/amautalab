import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { io as ioClient } from 'socket.io-client';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amautalab-soa-test-'));
process.env.AMAUTALAB_DB_PATH = path.join(tmpDir, 'test.db');

const { createAmautaServer } = await import('../server/index.js');

test('Integración SOA completa (SVC-01 a SVC-05 + Socket.IO en tiempo real + CSV)', async () => {
  const { httpServer, io } = createAmautaServer();

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });

  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check (5 SOA services cataloged)
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { ok: boolean; services: { code: string }[] };
    assert.equal(health.ok, true);
    assert.equal(health.services.length, 5);

    // 2. SVC-03 Curriculum Catalog
    const modRes = await fetch(`${baseUrl}/api/v1/curriculum/modules`);
    assert.equal(modRes.status, 200);
    const modData = (await modRes.json()) as { modules: { id: string; chambers?: unknown[] }[] };
    const ciencias = modData.modules.find((m) => m.id === 'CIENCIAS');
    assert.ok(ciencias);
    assert.equal(ciencias.chambers?.length, 3);

    // 3. SVC-01 Teacher Auth (scrypt + HMAC token)
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/teacher/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'docente@amautalab.edu.pe', password: 'amauta2026' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = (await loginRes.json()) as { token: string; teacher: { email: string } };
    assert.ok(loginData.token.includes('.'));

    const meRes = await fetch(`${baseUrl}/api/v1/auth/teacher/me`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(meRes.status, 200);

    // 4. SVC-02 Create new classroom
    const createRoomRes = await fetch(`${baseUrl}/api/v1/classrooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({ classroomCode: 'AMA-999', gradeSection: '2.° Secundaria — Lab QA' }),
    });
    assert.equal(createRoomRes.status, 201);

    // 5. SVC-01 Student joins classroom
    const joinRes = await fetch(`${baseUrl}/api/v1/auth/student/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classroomCode: 'AMA-999', studentAlias: 'Sofia_QA' }),
    });
    assert.equal(joinRes.status, 200);

    // 6. Connect Teacher Socket.IO listener to verify real-time push from SVC-04
    const teacherSocket = ioClient(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((resolve) => {
      teacherSocket.on('connect', () => {
        teacherSocket.emit('join-classroom', { classroomCode: 'AMA-999', alias: 'Docente', role: 'TEACHER' });
        setTimeout(resolve, 60);
      });
    });

    const receivedRealtimeEvent = new Promise<{ eventType: string; studentAlias: string }>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timeout esperando evento Socket.IO')), 3000);
      teacherSocket.on('telemetry-event', (ev: { eventType: string; studentAlias: string }) => {
        clearTimeout(timer);
        resolve(ev);
      });
    });

    // 7. SVC-04 Ingest Stealth Telemetry
    const telemetryRes = await fetch(`${baseUrl}/api/v1/telemetry/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classroomCode: 'AMA-999',
        studentAlias: 'Sofia_QA',
        moduleId: 'CIENCIAS',
        chamberId: 'CAMARA_1_ESTADOS',
        eventType: 'CHAMBER_COMPLETED',
        parameters: { attempts: 1, errorsCount: 0, transitions: 2 },
        durationMs: 38000,
      }),
    });
    assert.equal(telemetryRes.status, 201);

    const livePayload = await receivedRealtimeEvent;
    assert.equal(livePayload.studentAlias, 'Sofia_QA');
    assert.equal(livePayload.eventType, 'CHAMBER_COMPLETED');
    teacherSocket.disconnect();

    // 8. SVC-05 Analytics Report & CSV Export
    const analyticsRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-999`);
    assert.equal(analyticsRes.status, 200);
    const analyticsData = (await analyticsRes.json()) as {
      report: { kpis: { activeStudents: number; totalTelemetryEvents: number }; students: { studentAlias: string }[] };
    };
    assert.equal(analyticsData.report.kpis.activeStudents, 1);
    assert.equal(analyticsData.report.kpis.totalTelemetryEvents, 1);
    assert.equal(analyticsData.report.students[0].studentAlias, 'Sofia_QA');

    const csvRes = await fetch(`${baseUrl}/api/v1/analytics/classroom/AMA-999/export.csv`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Nota_Vigesimal_0_20'));
    assert.ok(csvText.includes('Sofia_QA'));
  } finally {
    io.close();
    httpServer.close();
  }
});
