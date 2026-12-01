# 🧪 AmautaLab — Ecosistema de Videojuegos Educativos con Aprendizaje Integrado

**AmautaLab** es una plataforma web modular desarrollada bajo los marcos **TOGAF ADM** y **Arquitectura Orientada a Servicios (SOA RESTful)** que reemplaza los cuestionarios escolares tradicionales por **simuladores 2D interactivos con Aprendizaje Integrado (*Stealth Learning*)** y **Evaluación Invisible (*Stealth Assessment*)** en tiempo real.

---

## 🎮 Áreas Curriculares y Simuladores Jugables (Cero Cuestionarios)

1. **Ciencia y Tecnología — *Alquimia Elementa* (Phaser 3 + Matter.js)**
   - **Estados de la materia:** manipulación térmica en tiempo real (congelación y evaporación) para resolver esclusas físicas.
   - **Dinámica newtoniana:** calibración de masa (`kg`), fuerza (`N`) y coeficiente de fricción superficial (*hielo*, *madera*, *roca*).
   - **Flotabilidad y densidad:** equilibrio hidrostático de cuerpos sumergidos.
2. **Ciencias Sociales / Historia — *Crónicas del Tiempo: El Mensajero***
   - Gestión logística por el **Qhapaq Ñan**, lectura posicional de **Quipus**, **trueque andino** sin moneda y detección de anacronismos históricos.
3. **Matemática — *La Fortaleza de las Proporciones***
   - Defensa táctica calibrando tanques de energía mediante **fracciones y porcentajes visuales**, y artillería parabólica con **ángulos y coordenadas `(x, y)`**.

---

## 🏗️ Arquitectura Tecnológica y Catálogo SOA (`/api/v1`)

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, Phaser 3 (`matter` physics), Socket.IO Client.
- **Backend SOA:** Node.js (`>=22`), Express 5, Socket.IO, SQLite (`better-sqlite3` en modo WAL).
  - `GET /api/v1/health` — Estado operativo de servicios SOA.
  - `GET /api/v1/curriculum/modules` — Catálogo curricular CNEB y parámetros de simulación.
  - `POST /api/v1/telemetry/events` — Ingesta de evidencias de desempeño (*Stealth Assessment*).
  - `GET /api/v1/telemetry/summary/:classroomCode` — Analítica pedagógica agregada para el docente.

---

## 🚀 Ejecución Local

```bash
# 1. Instalar dependencias (usa el binario N-API precompilado de SQLite)
npm install --ignore-scripts

# 2. Iniciar servicios SOA (puerto 3001) y cliente Vite (puerto 3000)
npm run dev
```

## 📚 Documentación Académica (APA 7 + TOGAF)
- Estructura oficial de 10 capítulos y 29 anexos: [`docs/ESTRUCTURA_OFICIAL_TESIS.md`](docs/ESTRUCTURA_OFICIAL_TESIS.md)
- Plan maestro de arquitectura y mecánicas: [`docs/PLAN_MAESTRO_AMAUTALAB.md`](docs/PLAN_MAESTRO_AMAUTALAB.md)
- Entregables Word (`.docx`) y manuales: [`docs/entregables/`](docs/entregables/README.md)
