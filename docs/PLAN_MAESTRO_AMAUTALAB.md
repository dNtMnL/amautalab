# Plan Maestro de Ingeniería, Videojuegos y Arquitectura Empresarial — AmautaLab

## 1. Visión Arquitectónica y Pedagógica

**AmautaLab** resuelve la desconexión estudiantil y la falta de trazabilidad diagnóstica en el proceso de enseñanza-aprendizaje de Educación Básica Regular (Secundaria) reemplazando los cuestionarios digitales pasivos por **simuladores interactivos 2D con Aprendizaje Integrado (*Stealth Learning*)** gobernados por una **Arquitectura Empresarial basada en TOGAF ADM** y una **Arquitectura Orientada a Servicios (SOA RESTful)**.

### Alineación con las Variables de Investigación (Capítulos I, III, V y IX)
- **Variable Independiente ($X$):** Implementación de la Arquitectura Empresarial apoyada en la plataforma de simulación interactiva **AmautaLab** (TOGAF + SOA).
- **Variable Dependiente ($Y$):** Gestión del proceso de enseñanza-aprendizaje por competencias en estudiantes de educación secundaria.
  - **Dimensión 1 — Desempeño por Competencias Aplicadas:** Nivel de logro alcanzado en resolución de retos experimentales sin memorización mecánica (escala vigesimal `0–20` / niveles CNEB `En inicio`, `En proceso`, `Logro esperado`, `Logro destacado`).
  - **Dimensión 2 — Eficiencia Diagnóstica Docente:** Tiempo requerido por el docente para identificar brechas conceptuales específicas por estudiante y por aula (minutos).
  - **Dimensión 3 — Participación Activa y Persistencia Estudiantil:** Tasa de finalización efectiva de laboratorios interactivos y autorregulación tras intentos fallidos (`%`).

---

## 2. Diseño Detallado de los 3 Módulos Jugables (Cero Opción Múltiple)

### Módulo 1 (Fase 1 — Vertical Slice Inicial): Ciencia y Tecnología — *«Alquimia Elementa»*
- **Motor:** Phaser 3 + Matter.js (físicas de cuerpos rígidos, colisiones, sensores, fuerzas continuas y fricción superficial).
- **Competencia CNEB:** *Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo.*
- **Controles Reales de Videojuego:** Movimiento lateral y salto (`WASD` / Flechas), apuntado con cursor para el ** Modulador Térmico** (Clic izquierdo = Rayo Criogénico `-20 °C`; Clic derecho / `Q` = Rayo Calorífico `+120 °C`), interacción con palancas/masas (`E`), reinicio rápido de cámara (`R`).
- **Estructura del Nivel Maestro (3 Cámaras Físicas Encadenadas):**
  1. **Cámara 1 — Termodinámica y Cambios de Fase:**
     - Poza de agua líquida profunda impide el paso; congelarla crea una superficie sólida con baja fricción por donde deslizar un cubo conductor hasta un interruptor de presión.
     - En el segundo tramo, evaporar un depósito de agua genera una columna ascendente de vapor que impulsa un elevador neumático hacia la esclusa superior.
     - *Telemetría capturada:* Cambios de estado ejecutados, tiempo hasta descubrir la transición sólido/líquido/gas, uso innecesario de energía térmica.
  2. **Cámara 2 — Dinámica: Fuerza, Masa y Coeficiente de Fricción:**
     - Una vagoneta experimental desciende por una rampa hacia una plataforma objetivo separada por un abismo; si va muy lento cae al abismo, si lleva exceso de energía cinética rebota contra el tope magnético.
     - El jugador manipula físicamente **pesas acoplables** (`10 kg`, `25 kg`, `40 kg`), el **impulso del pistón inicial (`N`)** y el **material de la pista de frenado** (*Hielo*, *Madera*, *Basalto rugoso*), viendo en tiempo real los vectores de velocidad y fricción.
     - *Telemetría capturada:* Número de lanzamientos, combinaciones `(masa, fuerza, fricción)` probadas, convergencia sistemática vs. ensayo errático.
  3. **Cámara 3 — Principio de Arquímedes (Densidad y Flotabilidad) + Síntesis:**
     - Dos esferas de distinto material (*Madera balsa* $\rho < \rho_{\text{agua}}$ y *Hierro* $\rho > \rho_{\text{agua}}$) y bloques de hielo bloquean un sistema hidráulico doble. Derretir el hielo inunda el tanque: la esfera menos densa flota activando el sensor superior y la más densa activa el sensor del fondo, abriendo la compuerta final.

### Módulo 2 (Fase 2): Ciencias Sociales / Historia — *«Crónicas del Tiempo: El Mensajero»*
- **Motor:** Phaser 3 (exploración 2D top-down/lateral por caminos andinos, inventario físico, decodificador táctil de Quipus y mesa de trueque).
- **Competencia CNEB:** *Construye interpretaciones históricas* y *Gestiona responsablemente los recursos económicos*.
- **Mecánicas Jugables:**
  1. ** Red Vial del Qhapaq Ñan:** El jugador controla a un *Chasqui / Quipucamayoc* desplazándose entre *Tambos* de Costa, Sierra y Altiplano, administrando energía física y clima.
  2. **Lectura Táctil de Quipus:** En lugar de preguntas escritas, recibe un **Quipu visual** con cuerdas de colores (rojo = soldados, amarillo = maíz, blanco = plata/lana) y nudos por nivel posicional (centenas, decenas, unidades) que debe interpretar para despachar exactamente los suministros requeridos.
  3. **Trueque Recíproco y Detección de Anacronismos:** Intercambiar excedentes entre pisos ecológicos respetando equivalencias reales e inspeccionar salvoconductos en un puesto de control para detectar infiltrados que mencionan objetos o sucesos fuera de su época histórica.

### Módulo 3 (Fase 3): Matemática — *«La Fortaleza de las Proporciones»*
- **Motor:** Phaser 3 (oleadas tácticas en tiempo real + balanzas/tanques proporcionales + balística parabólica).
- **Competencia CNEB:** *Resuelve problemas de cantidad* y *Resuelve problemas de forma, movimiento y localización*.
- **Mecánicas Jugables:**
  1. **Calibración de Reactores por Fracciones y Porcentajes:** Cada torre defensiva muestra un escudo enemigo con requerimiento proporcional visual (ej. llenar exactamente `3/4` de capacidad combinando válvulas de `1/2`, `1/4` y `1/8`, o mezclar `60%` criógeno + `40%` plasma).
  2. **Artillería Cartesiana y Ángulos:** Ajustar ángulo $\theta$ y velocidad inicial $v_0$ sobre una cuadrícula cartesiana `(x, y)` con trayectoria parcial para impactar generadores enemigos detrás de murallas.

---

## 3. Catálogo de Servicios SOA (Capítulo VII: 7.5–7.9 y Anexos 23–24)

| Código | Servicio SOA | Prefijo RESTful | Responsabilidad Empresarial |
| :--- | :--- | :--- | :--- |
| **SVC-01** | `IdentityAndAuthService` | `/api/v1/auth` | Autenticación de docentes/coordinadores (`scrypt` + token HMAC) y registro de sesión estudiantil por código de aula. |
| **SVC-02** | `ClassroomSessionService` | `/api/v1/classrooms` | Creación de aulas, generación de PIN, activación de módulos curriculares y control de estado de sesión en tiempo real. |
| **SVC-03** | `CurriculumCatalogService` | `/api/v1/curriculum` | Catálogo modular de áreas curriculares (Ciencias, Historia, Matemática), competencias CNEB y parámetros de simulación. |
| **SVC-04** | `StealthTelemetryService` | `/api/v1/telemetry` | Ingesta estandarizada de eventos de simulación física/histórica/matemática y cálculo automático de evidencias de competencia. |
| **SVC-05** | `PedagogicalAnalyticsService` | `/api/v1/analytics` | Indicadores agregados por aula/estudiante, detección de cuellos de botella conceptuales, comparativa Pretest–Postest y exportación CSV. |

---

## 4. Estándares de Formato APA 7.ª Edición para los Entregables `.docx`
- **Tipografía:** Times New Roman `12 pt` (o Calibri `11 pt` uniforme), interlineado `2.0` en cuerpo académico (`1.15–1.5` dentro de tablas extensas según APA 7), sangría de primera línea de `1.27 cm` (`0.5 in`), alineación izquierda sin justificar (o justificada si la plantilla universitaria lo exige; configurable).
- **Márgenes:** `2.54 cm` (`1 pulgada`) en los cuatro lados.
- **Niveles de Títulos APA 7:** Nivel 1 centrado en negrita; Nivel 2 alineado a la izquierda en negrita; Nivel 3 alineado a la izquierda en negrita cursiva; Nivel 4 con sangría en negrita y punto final.
- **Tablas y Figuras:** Sin bordes verticales en tablas APA 7 (solo líneas horizontales superiores del encabezado y cierre inferior), numeración correlativa (`Tabla 1`, `Figura 1`) con título en cursiva y *Nota* explicativa debajo.
