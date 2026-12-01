import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { initializeDatabase } from './db/database.js';
import { bindSocketServer } from './realtime/socketHub.js';
import { analyticsRouter } from './services/analytics.router.js';
import { authRouter } from './services/auth.router.js';
import { classroomsRouter } from './services/classrooms.router.js';
import { curriculumRouter } from './services/curriculum.router.js';
import { telemetryRouter } from './services/telemetry.router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createAmautaServer() {
  initializeDatabase();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'DELETE'] },
  });
  bindSocketServer(io);

  // SOA RESTful API v1 (Capítulo VII: 7.5 - 7.9, Anexos 23-24)
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      platform: 'AmautaLab SOA Core',
      architecture: 'TOGAF ADM + RESTful SOA',
      services: [
        { code: 'SVC-01', name: 'IdentityAndAuthService', prefix: '/api/v1/auth' },
        { code: 'SVC-02', name: 'ClassroomSessionService', prefix: '/api/v1/classrooms' },
        { code: 'SVC-03', name: 'CurriculumCatalogService', prefix: '/api/v1/curriculum' },
        { code: 'SVC-04', name: 'StealthTelemetryService', prefix: '/api/v1/telemetry' },
        { code: 'SVC-05', name: 'PedagogicalAnalyticsService', prefix: '/api/v1/analytics' },
      ],
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/classrooms', classroomsRouter);
  app.use('/api/v1/curriculum', curriculumRouter);
  app.use('/api/v1/telemetry', telemetryRouter);
  app.use('/api/v1/analytics', analyticsRouter);

  io.on('connection', (socket) => {
    socket.on(
      'join-classroom',
      (payload: { classroomCode?: string; alias?: string; role?: 'STUDENT' | 'TEACHER' }) => {
        const code = payload?.classroomCode?.trim().toUpperCase();
        if (!code) return;
        socket.join(code);
        io.to(code).emit('classroom-presence', {
          classroomCode: code,
          alias: payload.alias || 'Participante',
          role: payload.role || 'STUDENT',
          timestamp: Date.now(),
        });
      }
    );

    socket.on('leave-classroom', (payload: { classroomCode?: string }) => {
      const code = payload?.classroomCode?.trim().toUpperCase();
      if (code) socket.leave(code);
    });
  });

  // Servir cliente compilado en producción
  const distPath = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return { app, httpServer, io };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isEntrypoint) {
  const { httpServer } = createAmautaServer();
  const PORT = Number(process.env.PORT) || 3001;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[AmautaLab SOA] 5 Servicios activos + Socket.IO en http://0.0.0.0:${PORT}`);
  });
}
