import { Router } from 'express';
import type { CourseModuleDescriptor } from '../../src/types/domain.js';

export const CURRICULUM_MODULES: CourseModuleDescriptor[] = [
  {
    id: 'CIENCIAS',
    code: 'CYT-01',
    areaTitle: 'Ciencia y Tecnología',
    gameTitle: 'Alquimia Elementa',
    genre: 'Plataformas 2D y Puzles de Físicas (Matter.js)',
    cnebCompetency:
      'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía.',
    readiness: 'ACTIVE_VERTICAL_SLICE',
    mechanicsSummary: [
      'Modulador térmico (-20 °C / +120 °C) para congelar y evaporar fluidos en tiempo real',
      'Calibración de masa (kg), fuerza de impulso (N) y fricción superficial en vagonetas',
      'Equilibrio de densidad y flotabilidad hidrostática sin cuestionarios de texto',
    ],
    telemetryIndicators: [
      'Eficiencia en transiciones de estado de la materia',
      'Convergencia experimental en relación fuerza-masa-fricción',
      'Tiempo de resolución autónoma por cámara de laboratorio',
    ],
  },
  {
    id: 'HISTORIA',
    code: 'CCSS-02',
    areaTitle: 'Ciencias Sociales / Historia',
    gameTitle: 'Crónicas del Tiempo: El Mensajero',
    genre: 'Exploración 2D, Gestión de Recursos e Investigación',
    cnebCompetency:
      'Construye interpretaciones históricas y gestiona responsablemente los recursos económicos.',
    readiness: 'PLANNED_PHASE_2',
    mechanicsSummary: [
      'Recorrido estratégico por tambos del Qhapaq Ñan gestionando resistencia y clima',
      'Decodificación posicional de Quipus (centenas, decenas, unidades y color de cuerda)',
      'Trueque recíproco andino sin moneda y detección de anacronismos históricos',
    ],
    telemetryIndicators: [
      'Precisión de lectura contable en quipus andinos',
      'Índice de equilibrio logístico entre pisos ecológicos',
      'Tasa de detección de inconsistencias cronológicas',
    ],
  },
  {
    id: 'MATEMATICA',
    code: 'MAT-03',
    areaTitle: 'Matemática',
    gameTitle: 'La Fortaleza de las Proporciones',
    genre: 'Tower Defense Táctico y Balística Cartesiana 2D',
    cnebCompetency:
      'Resuelve problemas de cantidad y problemas de forma, movimiento y localización.',
    readiness: 'PLANNED_PHASE_3',
    mechanicsSummary: [
      'Mezcla visual de fracciones y porcentajes exactos en reactores defensivos',
      'Ajuste de ángulos de elevación y coordenadas cartesianas (x, y) en tiempo real',
      'Gestión proporcional de escudos y velocidades por oleada',
    ],
    telemetryIndicators: [
      'Exactitud en equivalencias de fracciones y porcentajes',
      'Error angular y espacial en trayectorias parabólicas',
      'Velocidad de cálculo aplicado bajo presión táctica',
    ],
  },
];

export const curriculumRouter = Router();

curriculumRouter.get('/modules', (_req, res) => {
  res.json({
    service: 'CurriculumCatalogService',
    version: '1.0.0',
    modules: CURRICULUM_MODULES,
  });
});
