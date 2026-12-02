import { Router } from 'express';
import type { CourseModuleDescriptor } from '../../src/types/domain.js';
import { ALQUIMIA_CHAMBERS, CRONICAS_CHAMBERS, FORTALEZA_CHAMBERS } from './scoring.js';

export const CURRICULUM_MODULES: CourseModuleDescriptor[] = [
  {
    id: 'CIENCIAS',
    code: 'CYT-01',
    milestone: 1,
    areaTitle: 'Ciencia y Tecnología',
    gameTitle: 'Alquimia Elementa',
    genre: 'Plataformas 2D y Puzles de Físicas (Phaser 3 + Matter.js)',
    cnebCompetency:
      'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Modulador térmico (-20 °C / +120 °C) para congelar y evaporar agua en tiempo real',
      'Calibración física de masa (kg), impulso del pistón (N) y fricción superficial (Hielo, Madera, Basalto)',
      'Equilibrio de densidad relativa y empuje hidrostático (Principio de Arquímedes) sin cuestionarios',
    ],
    telemetryIndicators: [
      'Eficiencia en transiciones de estado de la materia (sólido, líquido, gas)',
      'Convergencia experimental sistemática en la relación fuerza-masa-fricción',
      'Tiempo de resolución autónoma y detección de errores conceptuales por cámara',
    ],
    chambers: ALQUIMIA_CHAMBERS,
  },
  {
    id: 'HISTORIA',
    code: 'CCSS-02',
    milestone: 2,
    areaTitle: 'Ciencias Sociales / Historia',
    gameTitle: 'Crónicas del Tiempo: El Mensajero',
    genre: 'Exploración 2D por el Qhapaq Ñan, Gestión de Recursos e Investigación (Phaser 3 Arcade)',
    cnebCompetency:
      'Construye interpretaciones históricas · Gestiona responsablemente el espacio y el ambiente · Gestiona responsablemente los recursos económicos.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Carrera de chasqui por el Qhapaq Ñan gestionando aliento, clima de la puna y provisiones entre tambos',
      'Lectura posicional de quipus (huk, chunka, pachak) para despachar exactamente desde las qollqas',
      'Trueque recíproco entre pisos ecológicos y detección de anacronismos como guardián del puente',
    ],
    telemetryIndicators: [
      'Precisión de lectura posicional en quipus andinos',
      'Eficiencia y reciprocidad del trueque entre pisos ecológicos',
      'Tasa de detección de anacronismos y calidad de la evidencia',
    ],
    chambers: CRONICAS_CHAMBERS,
  },
  {
    id: 'MATEMATICA',
    code: 'MAT-03',
    milestone: 3,
    areaTitle: 'Matemática',
    gameTitle: 'La Fortaleza de las Proporciones',
    genre: 'Tower Defense Táctico y Balística Cartesiana 2D (Phaser 3)',
    cnebCompetency:
      'Resuelve problemas de cantidad y problemas de forma, movimiento y localización.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Reactores visuales de fracciones (1/2, 1/4, 1/8) para igualar escudos enemigos sin sobrecarga',
      'Mezclador porcentual de dos cristales (complemento al 100 % y conversión fracción ↔ porcentaje)',
      'Artillería parabólica en plano cartesiano (x, y) ajustando ángulo θ y velocidad v₀ sobre murallas',
    ],
    telemetryIndicators: [
      'Exactitud en equivalencias de fracciones y porcentajes',
      'Error espacial y convergencia angular en trayectorias cartesianas',
      'Velocidad de calibración matemática bajo presión táctica',
    ],
    chambers: FORTALEZA_CHAMBERS,
  },
];

export const curriculumRouter = Router();

curriculumRouter.get('/modules', (_req, res) => {
  res.json({
    ok: true,
    service: 'CurriculumCatalogService',
    version: '1.0.0',
    modules: CURRICULUM_MODULES,
  });
});

curriculumRouter.get('/modules/:id', (req, res) => {
  const id = req.params.id.trim().toUpperCase();
  const found = CURRICULUM_MODULES.find((m) => m.id === id);
  if (!found) {
    res.status(404).json({ ok: false, error: `Módulo curricular ${id} no encontrado.` });
    return;
  }
  res.json({
    ok: true,
    service: 'CurriculumCatalogService',
    module: found,
  });
});
