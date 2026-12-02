# 🧪 AmautaLab — Ecosistema de Videojuegos Educativos con Aprendizaje Integrado

**AmautaLab** es una plataforma web modular desarrollada bajo los marcos **TOGAF ADM** y **Arquitectura Orientada a Servicios (SOA RESTful)** que reemplaza los cuestionarios escolares tradicionales por **simuladores 2D interactivos con Aprendizaje Integrado (*Stealth Learning*)** y **Evaluación Invisible (*Stealth Assessment*)** en tiempo real.

---

## 🎮 Áreas Curriculares y Simuladores Jugables (Cero Cuestionarios)

1. **Ciencia y Tecnología — *Alquimia Elementa* (Hito 1 · Jugable 100% · Phaser 3 + Matter.js)**
   - **Estados de la materia:** manipulación térmica en tiempo real (congelación y evaporación) para resolver esclusas físicas.
   - **Dinámica newtoniana:** calibración de masa (`kg`), fuerza (`N`) y coeficiente de fricción superficial (*hielo*, *madera*, *basalto*).
   - **Flotabilidad y densidad:** equilibrio hidrostático de cuerpos sumergidos (Principio de Arquímedes).
2. **Ciencias Sociales / Historia — *Crónicas del Tiempo: El Mensajero* (Hito 2 · Jugable 100% · Phaser 3)**
   - **Travesía por el Qhapaq Ñan:** carrera del chasqui gestionando aliento, refugios (*chasquiwasi*), provisiones (coca y charqui) y heladas de puna (> 4000 m).
   - **Tambo de Hatun Xauxa (Quipus):** decodificación posicional decimal (*pachak*, *chunka*, *huk* y cero posicional) para despachar desde las qollqas y detectar escasez regional.
   - **Feria de Vilcashuamán (Trueque):** balanza de reciprocidad (*ayni*) sin moneda entre pisos ecológicos (modelo de John Murra).
   - **Chaka del Apurímac (c. 1500):** puesto de control histórico para distinguir tecnología andina prehispánica de anacronismos posteriores a 1532.
3. **Matemática — *La Fortaleza de las Proporciones* (Hito 3 · Jugable 100% · Phaser 3)**
   - **Reactores de Fracciones Visuales:** combinación táctica de válvulas (`1/2`, `1/4`, `1/8`) sin sobrecarga para igualar escudos fraccionarios enemigos.
   - **Mezclador Porcentual Dual:** calibración de Criógeno Cian y Plasma Magenta completando el `100 %` y convirtiendo fracciones a porcentajes (`3/4 ↔ 75 %`).
   - **Artillería Cartesiana y Ángulos:** mortero parabólico en plano cartesiano `(x, y)` ajustando ángulo `θ` y velocidad `v₀` sobre murallas protectoras.

---

## 🏗️ Arquitectura Tecnológica y Catálogo SOA (`/api/v1`)

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, Phaser 3 (`matter` physics), Socket.IO Client.
- **Backend SOA:** Node.js (`>=22`), Express 5, Socket.IO, SQLite (`better-sqlite3` en modo WAL).
  - `GET /api/v1/health` — Estado operativo de los 5 servicios SOA.
  - **SVC-01** `/api/v1/auth` — Autenticación docente (`scrypt` + token HMAC) e ingreso estudiantil por aula.
  - **SVC-02** `/api/v1/classrooms` — Gestión de aulas, PIN y estado de sesión en tiempo real.
  - **SVC-03** `/api/v1/curriculum` — Catálogo curricular CNEB, módulos y cámaras físicas.
  - **SVC-04** `/api/v1/telemetry` — Ingesta en vivo de evidencias de desempeño (*Stealth Assessment*) + broadcast Socket.IO.
  - **SVC-05** `/api/v1/analytics` — Panel Analítico Docente, detección de cuellos de botella y exportación CSV (SPSS).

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
