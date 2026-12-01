import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { initializeDatabase } from './db/database.js';
import { curriculumRouter } from './services/curriculum.router.js';
import { telemetryRouter } from './services/telemetry.router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initializeDatabase();

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// SOA RESTful API v1 (Capítulo VII: 7.5 - 7.9)
app.get('/api/v1/health', (_req, res) => {
  res.json({
    ok: true,
    platform: 'AmautaLab SOA Core',
    architecture: 'TOGAF ADM + RESTful SOA',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/curriculum', curriculumRouter);
app.use('/api/v1/telemetry', telemetryRouter);

io.on('connection', (socket) => {
  socket.on('join-classroom', (payload: { classroomCode: string; alias: string; role: 'STUDENT' | 'TEACHER' }) => {
    if (payload?.classroomCode) {
      socket.join(payload.classroomCode);
      io.to(payload.classroomCode).emit('classroom-presence', {
        alias: payload.alias,
        role: payload.role,
        timestamp: Date.now(),
      });
    }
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

const PORT = Number(process.env.PORT) || 3001;
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[AmautaLab SOA] Servicios activos en http://0.0.0.0:${PORT}`);
});
