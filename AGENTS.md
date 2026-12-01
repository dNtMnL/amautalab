# AGENTS.md — Guía Maestra del Proyecto AmautaLab

> **Contexto Crítico para Agentes de IA:** Este archivo es la fuente de verdad principal del proyecto **AmautaLab**. Lee siempre este documento y los archivos en `docs/` antes de implementar funcionalidades o redactar entregables académicos.

---

## 1. Identidad del Proyecto
- **Nombre Clave:** **AmautaLab** (*Plataforma Modular de Videojuegos Educativos 2D con Aprendizaje Integrado, Arquitectura Orientada a Servicios y Analítica Pedagógica*)
- **Repositorio Oficial (Público — Anexo 27):** `https://github.com/dNtMnL/amautalab`
- **Curso Universitario:** Diseño e Implementación de Arquitectura Empresarial
- **Organización Caso de Estudio:** Institución Educativa de Nivel Secundaria en el Perú (marcadores editables `[NOMBRE DE LA I.E.]`, `[UGEL / REGIÓN]`, `[AUTORES]`, `[UNIVERSIDAD]` para personalizar datos institucionales).
- **Proyecto Anterior Descartado:** *Guardianes del Conocimiento* quedó **100% descartado** porque consistía en preguntas de opción múltiple disfrazadas de RPG (*"brócoli cubierto de chocolate"*). **ESTÁ ESTRICTAMENTE PROHIBIDO** usar cuestionarios de opción múltiple, modales de preguntas tipo examen o mecánicas de trivia dentro de los videojuegos de **AmautaLab**.

---

## 2. Regla de Oro de Diseño: Aprendizaje Integrado (*Stealth Learning* & *Stealth Assessment*)
1. **Cero Cuestionarios:** La materia escolar **NUNCA** interrumpe el juego con preguntas de texto. El conocimiento científico, histórico o matemático **ES la mecánica física, logística o estratégica** con la que el jugador supera el mundo.
2. **Evaluación Invisible (*Stealth Assessment*):** El motor captura telemetría conductual en segundo plano (`intentos`, `parámetros físicos/matemáticos configurados`, `tiempo de resolución`, `patrones de error conceptual`, `eficiencia de recursos`) y los envía mediante servicios RESTful / WebSockets al **Panel Analítico Docente**.
3. **Alineación Curricular (CNEB - MINEDU):** Cada módulo mapea sus métricas a competencias reales del Currículo Nacional de Educación Básica del Perú (Ciencia y Tecnología, Ciencias Sociales, Matemática).

---

## 3. Los 3 Módulos Jugables del Hub (Orden Estricto de Construcción)

### Hito 1 (PRIORIDAD INMEDIATA): Ciencia y Tecnología — *«Alquimia Elementa»*
- **Género:** Plataformas 2D y Puzles de Físicas Reales (estilo *Portal 2D* / *Ori*) con **Phaser 3 + Matter.js**.
- **Mecánicas sin cuestionarios (1 Nivel Maestro con 3 Cámaras Encadenadas):**
  1. **Cámara 1 — Estados de la Materia (Termodinámica):** Herramienta térmica dual (**Rayo Criogénico `-20 °C`** y **Rayo Térmico `+120 °C`**). El jugador congela agua líquida en bloques sólidos de hielo para cruzar o deslizar cargas, y evapora agua para generar corrientes ascendentes de vapor que elevan plataformas o mueven turbinas.
  2. **Cámara 2 — Fuerza, Masa y Fricción (Dinámica Newtoniana):** Vagoneta/carga sobre rampa frente a un abismo y meta con sensor. El jugador ajusta la **masa (`kg`)** añadiendo/quitando pesas y alterna la **superficie de contacto** (*Hielo* = baja fricción $\mu \approx 0.05$, *Madera* = media $\mu \approx 0.35$, *Roca rugosa* = alta $\mu \approx 0.75$) observando vectores de velocidad e impulso reales en Matter.js hasta lograr el salto exacto sin caer al vacío ni chocar por exceso de inercia.
  3. **Cámara 3 — Integración Termo-Mecánica y Densidad:** Combina cambio de fase (derretir hielo para inundar una esclusa) con flotabilidad/densidad de cuerpos para activar simultáneamente las compuertas del laboratorio final.

### Hito 2: Historia del Perú — *«Crónicas del Tiempo: El Mensajero»*
- **Género:** Exploración 2D, Investigación, Gestión de Recursos y Sigilo (estilo *Valiant Hearts* / *Papers, Please*).
- **Mecánicas sin cuestionarios:**
  - **Ruta del Qhapaq Ñan (Chasqui / Quipucamayoc):** Recorrer tambos andinos gestionando resistencia, decodificando **Quipus interactivos** (cuerdas por color y nudos posicionales: centenas, decenas, unidades) para identificar qué región sufre escasez, realizando **trueque real andino** (equivalencias de maíz, charqui, lana, coca sin moneda) y detectando infiltrados/anacronismos en crónicas históricas.

### Hito 3: Matemática — *«La Fortaleza de las Proporciones»*
- **Género:** *Tower Defense* / Estrategia Táctica 2D en Tiempo Real.
- **Mecánicas sin cuestionarios:**
  - **Fracciones y Porcentajes Visuales:** Calibrar tanques de energía de torres mezclando proporciones exactas (ej. `3/4` de carga solar o `50%` cristal azul + `25%` cristal rojo) en tiempo real; sobrecargar o quedar corto anula el disparo.
  - **Ángulos y Coordenadas Cartesianas `(x, y)`:** Ajustar ángulo de elevación (`30°`, `45°`, `60°`) y coordenadas de impacto `(x, y)` en morteros parabólicos para superar muros y romper escudos de jefes.

---

## 4. Stack Tecnológico y Reglas Técnicas
- **Frontend:** React 18 + TypeScript + Vite 6 + Tailwind CSS + **Phaser 3 (`matter` physics)** + Socket.IO Client + Lucide React.
- **Backend (Arquitectura SOA + Tiempo Real):** Node.js (`>=22`) + Express 5 + Socket.IO + SQLite (`better-sqlite3` en modo WAL).
  - **Diseño SOA explícito (`server/services/`):** Servicios desacoplados bajo `/api/v1/` (`auth`, `classrooms`, `curriculum`, `telemetry`, `analytics`, `evaluations`) para cumplir al 100% el **Capítulo VII (7.5–7.9 SOA y Servicios RESTful)** y los **Anexos 23 y 24**.
- **Nota crítica en Windows (Node 24 + `better-sqlite3`):** `better-sqlite3@^13.0.3` ya incluye binarios N-API precompilados para Windows (`win32-x64`). Al instalar paquetes usa siempre `npm install --ignore-scripts` para evitar que `npm` invoque `node-gyp rebuild` innecesariamente en equipos sin Windows C++ SDK.
- **Proxy unificado en desarrollo:** `vite.config.ts` redirige `/api` y `/socket.io` desde el puerto `3000` hacia `http://localhost:3001` para que desarrollo y producción funcionen exactamente con el mismo origen relativo.

---

## 5. Reglas de Documentación Académica (APA 7 + TOGAF + Manuales)
Toda la documentación formal solicitada por la universidad debe redactarse siguiendo **estrictamente**:
1. **Estructura Oficial:** Ver `docs/ESTRUCTURA_OFICIAL_TESIS.md` (transcripción íntegra de los **10 Capítulos**, **Conclusiones**, **Recomendaciones**, **Referencias Bibliográficas** y los **29 Anexos**).
2. **Normativa APA 7.ª Edición y Tono Profesional:**
   - Redacción impersonal, académica, tercera persona formal, precisión terminológica en Ingeniería de Sistemas y Arquitectura Empresarial.
   - Citas narrativas y parentéticas reales y verificables (The Open Group para TOGAF Standard 10th/9.2 Edition, Erl para SOA, Fielding para REST, Shute para *Stealth Assessment*, Gee/Prensky para aprendizaje basado en videojuegos, Hernández-Sampieri para metodología cuantitativa preexperimental, MINEDU para CNEB).
   - Tablas y figuras numeradas con formato APA 7 (*Número en negrita*, *Título en cursiva*, *Nota* al pie).
3. **Marco Arquitectónico:** **TOGAF ADM completo** (Fase Preliminar + Fases A, B, C [Datos y Aplicaciones], D, E, F, G, H + Análisis de Brechas AS-IS vs. TO-BE).
4. **Entregables en Word (`.docx`) en `docs/entregables/`:**
   - `Informe_Final_Arquitectura_Empresarial_AmautaLab_APA7.docx` (Capítulos I al X + Anexos)
   - `Anexo_28_Manual_de_Usuario_AmautaLab.docx` (con capturas reales del sistema funcionando)
   - `Anexo_29_Manual_Tecnico_AmautaLab.docx` (arquitectura SOA, BD, API RESTful, instalación y despliegue)
