import Phaser from 'phaser';
import { CRONICAS_HEIGHT, CRONICAS_WIDTH, encodeQuipuDigits, type TravelerClue } from './cronicasData';

/** Dibuja un fondo andino con cielo degradado, cordillera nevada y marco de piedra inca. */
export function drawAndeanBackdrop(
  scene: Phaser.Scene,
  opts: {
    skyTop: number;
    skyBottom: number;
    mountainFar: number;
    mountainNear: number;
    headerCode: string;
    headerTitle: string;
  }
): void {
  const g = scene.add.graphics().setDepth(0);

  // Bandas suaves de degradado de cielo
  const bands = 14;
  const bandH = Math.ceil(CRONICAS_HEIGHT / bands);
  const topColor = Phaser.Display.Color.IntegerToColor(opts.skyTop);
  const botColor = Phaser.Display.Color.IntegerToColor(opts.skyBottom);

  for (let i = 0; i < bands; i += 1) {
    const t = i / (bands - 1);
    const col = Phaser.Display.Color.Interpolate.ColorWithColor(topColor, botColor, 100, Math.round(t * 100));
    g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 1);
    g.fillRect(0, i * bandH, CRONICAS_WIDTH, bandH + 1);
  }

  // Sol / Inti discreto sobre la cordillera
  g.fillStyle(0xfef08a, 0.16);
  g.fillCircle(990, 128, 72);
  g.fillStyle(0xfde047, 0.35);
  g.fillCircle(990, 128, 38);

  // Cordillera lejana con picos nevados
  g.fillStyle(opts.mountainFar, 0.85);
  g.beginPath();
  g.moveTo(0, 460);
  const farPeaks = [
    [0, 320],
    [130, 210],
    [270, 290],
    [420, 175],
    [590, 285],
    [740, 165],
    [910, 275],
    [1080, 195],
    [1200, 270],
  ];
  for (const [px, py] of farPeaks) g.lineTo(px, py);
  g.lineTo(CRONICAS_WIDTH, 460);
  g.closePath();
  g.fillPath();

  // Nieves perpetuas en cumbres altas
  g.fillStyle(0xf8fafc, 0.55);
  for (const [px, py] of [
    [420, 175],
    [740, 165],
    [1080, 195],
  ]) {
    g.fillTriangle(px, py, px - 36, py + 44, px + 36, py + 44);
  }

  // Cordillera cercana y andenes
  g.fillStyle(opts.mountainNear, 0.92);
  g.beginPath();
  g.moveTo(0, 540);
  const nearPeaks = [
    [0, 370],
    [190, 295],
    [390, 360],
    [610, 270],
    [830, 355],
    [1030, 295],
    [1200, 350],
  ];
  for (const [px, py] of nearPeaks) g.lineTo(px, py);
  g.lineTo(CRONICAS_WIDTH, 540);
  g.closePath();
  g.fillPath();

  // Franja superior tipo dintel de piedra inca con greca tocapu sutil
  g.fillStyle(0x1c1917, 0.92);
  g.fillRect(0, 0, CRONICAS_WIDTH, 42);
  g.lineStyle(2, 0xd97706, 0.75);
  g.beginPath();
  g.moveTo(0, 42);
  g.lineTo(CRONICAS_WIDTH, 42);
  g.strokePath();

  scene.add
    .text(28, 13, `${opts.headerCode}   ·   ${opts.headerTitle}`, {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fcd34d',
    })
    .setDepth(5);
}

/** Dibuja un panel interior cálido de tambo con borde de piedra tallada. */
export function drawIncaStonePanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fillHex = 0x1c1917,
  borderHex = 0x78716c
): void {
  g.fillStyle(fillHex, 0.94);
  g.fillRoundedRect(x, y, w, h, 12);
  g.lineStyle(2, borderHex, 0.9);
  g.strokeRoundedRect(x, y, w, h, 12);
  g.lineStyle(1, 0xf59e0b, 0.25);
  g.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 9);
}

/**
 * Dibuja una cuerda colgante de Quipu con nudos posicionales reales:
 * - Franja superior: Centenas (Pachak ×100) — nudos simples apretados.
 * - Franja media: Decenas (Chunka ×10) — nudos simples.
 * - Franja inferior: Unidades (Huk ×1) — nudo largo trenzado (o en ocho para 1).
 * - Espacio vacío: Cero posicional (0).
 */
export function drawQuipuPendantCord(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  value: number,
  cordColor: number,
  highlightZero = false
): void {
  const digits = encodeQuipuDigits(value);
  const cordLen = 305;

  // Cuerda colgante principal
  g.lineStyle(6, 0x0c0a09, 0.5);
  g.beginPath();
  g.moveTo(x + 2, topY);
  g.lineTo(x + 2, topY + cordLen);
  g.strokePath();

  g.lineStyle(4.5, cordColor, 0.98);
  g.beginPath();
  g.moveTo(x, topY);
  g.lineTo(x, topY + cordLen);
  g.strokePath();

  // Anclaje en la cuerda matriz
  g.fillStyle(cordColor, 1);
  g.fillCircle(x, topY, 6.5);
  g.lineStyle(1.5, 0xfef3c7, 0.8);
  g.strokeCircle(x, topY, 6.5);

  // Franja 1: CENTENAS (y = topY + 34..108)
  drawKnotCluster(g, x, topY + 42, digits.hundreds, cordColor, false, highlightZero);

  // Franja 2: DECENAS (y = topY + 132..206)
  drawKnotCluster(g, x, topY + 138, digits.tens, cordColor, false, highlightZero);

  // Franja 3: UNIDADES (y = topY + 228..292)
  drawKnotCluster(g, x, topY + 234, digits.units, cordColor, true, highlightZero);
}

function drawKnotCluster(
  g: Phaser.GameObjects.Graphics,
  x: number,
  startY: number,
  count: number,
  cordColor: number,
  isUnitLevel: boolean,
  highlightZero: boolean
): void {
  if (count === 0) {
    // Espacio vacío explícito = cero posicional
    if (highlightZero) {
      g.lineStyle(1.5, 0x38bdf8, 0.85);
      g.strokeRoundedRect(x - 18, startY + 8, 36, 30, 6);
    }
    return;
  }

  if (isUnitLevel && count >= 2) {
    // Nudo largo inca con `count` vueltas bien distinguibles para que el alumno pueda contarlas
    const spacing = 7.5;
    const totalH = (count - 1) * spacing + 10;
    g.fillStyle(0x0c0a09, 0.6);
    g.fillRoundedRect(x - 10, startY + 2, 20, totalH, 6);
    for (let i = 0; i < count; i += 1) {
      const ky = startY + 7 + i * spacing;
      g.fillStyle(cordColor, 1);
      g.fillRoundedRect(x - 9.5, ky - 3, 19, 6, 3);
      g.lineStyle(1.2, 0x1c1917, 0.9);
      g.strokeRoundedRect(x - 9.5, ky - 3, 19, 6, 3);
    }
    return;
  }

  // Nudos simples apilados (o nudo en 8 si es unidad = 1)
  const spacing = count > 6 ? 8.5 : 10.5;
  for (let i = 0; i < count; i += 1) {
    const ky = startY + 6 + i * spacing;
    g.fillStyle(0x0c0a09, 0.55);
    g.fillEllipse(x + 1, ky + 1, 17, 9);
    g.fillStyle(cordColor, 1);
    g.fillEllipse(x, ky, 16, 8.5);
    g.lineStyle(1.4, 0x1c1917, 0.95);
    g.strokeEllipse(x, ky, 16, 8.5);
    // Brillo del trenzado
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(x - 3, ky - 1.5, 1.8);
  }
}

/** Dibuja un icono vectorial nítido para cada pista/objeto del puesto de control del puente. */
export function drawClueIcon(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  iconKey: TravelerClue['iconKey']
): void {
  switch (iconKey) {
    case 'TUMI_BRONCE':
      g.fillStyle(0xd97706, 1);
      g.fillRect(x - 4, y - 16, 8, 18);
      g.fillStyle(0xf59e0b, 1);
      g.fillCircle(x, y - 16, 6);
      g.fillStyle(0xb45309, 1);
      g.fillRoundedRect(x - 16, y + 2, 32, 13, 6);
      break;
    case 'QUIPU':
      g.lineStyle(3, 0xfef3c7, 1);
      g.beginPath();
      g.moveTo(x - 16, y - 12);
      g.lineTo(x + 16, y - 12);
      g.strokePath();
      for (const dx of [-10, 0, 10]) {
        g.lineStyle(2.5, dx === 0 ? 0xf59e0b : 0x38bdf8, 1);
        g.beginPath();
        g.moveTo(x + dx, y - 12);
        g.lineTo(x + dx, y + 14);
        g.strokePath();
        g.fillStyle(0xfef3c7, 1);
        g.fillCircle(x + dx, y + (dx === 0 ? 4 : -2), 3);
      }
      break;
    case 'MONEDAS':
      g.fillStyle(0xcbd5e1, 1);
      g.fillCircle(x - 7, y + 4, 10);
      g.fillStyle(0xf8fafc, 1);
      g.fillCircle(x + 6, y - 3, 10);
      g.lineStyle(1.8, 0x475569, 1);
      g.strokeCircle(x + 6, y - 3, 10);
      g.fillStyle(0xef4444, 0.9);
      g.fillRect(x + 3, y - 6, 6, 6);
      break;
    case 'HERRADURA':
      g.lineStyle(6, 0x94a3b8, 1);
      g.beginPath();
      g.arc(x, y, 13, Math.PI * 0.85, Math.PI * 2.15, false);
      g.strokePath();
      g.fillStyle(0x1e293b, 1);
      for (const [dx, dy] of [
        [-10, 6],
        [-11, -3],
        [0, -12],
        [11, -3],
        [10, 6],
      ]) {
        g.fillCircle(x + dx, y + dy, 2);
      }
      break;
    case 'LIBRO_PAPEL':
      g.fillStyle(0xfef3c7, 1);
      g.fillRoundedRect(x - 15, y - 13, 30, 26, 3);
      g.lineStyle(2, 0x78350f, 1);
      g.strokeRoundedRect(x - 15, y - 13, 30, 26, 3);
      g.lineStyle(1.5, 0x1e293b, 0.85);
      for (const ly of [-6, 0, 6]) {
        g.beginPath();
        g.moveTo(x - 10, y + ly);
        g.lineTo(x + 10, y + ly);
        g.strokePath();
      }
      break;
    case 'TELAR_CUMBI':
      g.fillStyle(0x7c3aed, 1);
      g.fillRoundedRect(x - 15, y - 13, 30, 26, 3);
      g.fillStyle(0xfacc15, 1);
      g.fillRect(x - 15, y - 4, 30, 8);
      g.fillStyle(0xef4444, 1);
      g.fillTriangle(x - 8, y, x, y - 6, x + 8, y);
      g.fillTriangle(x - 8, y, x, y + 6, x + 8, y);
      break;
    case 'TUPU_PLATA':
      g.lineStyle(3, 0xe2e8f0, 1);
      g.beginPath();
      g.moveTo(x, y - 4);
      g.lineTo(x, y + 17);
      g.strokePath();
      g.fillStyle(0xf8fafc, 1);
      g.fillCircle(x, y - 7, 10);
      g.lineStyle(1.5, 0x64748b, 1);
      g.strokeCircle(x, y - 7, 10);
      break;
    case 'SPONDYLUS':
      g.fillStyle(0xe11d48, 1);
      g.fillCircle(x, y + 2, 13);
      g.fillStyle(0xfda4af, 0.8);
      g.fillCircle(x - 3, y - 1, 6);
      break;
    case 'BALANZA':
      g.lineStyle(2.5, 0xd97706, 1);
      g.beginPath();
      g.moveTo(x, y - 14);
      g.lineTo(x, y + 12);
      g.moveTo(x - 15, y - 7);
      g.lineTo(x + 15, y - 7);
      g.strokePath();
      g.fillStyle(0xf59e0b, 1);
      g.fillEllipse(x - 14, y + 4, 11, 5);
      g.fillEllipse(x + 14, y + 4, 11, 5);
      break;
    case 'ARIBALO':
      g.fillStyle(0xb45309, 1);
      g.fillCircle(x, y + 4, 12);
      g.fillRect(x - 5, y - 14, 10, 10);
      g.fillStyle(0xfde047, 0.85);
      g.fillRect(x - 9, y + 2, 18, 4);
      break;
    case 'PUTUTO':
      g.fillStyle(0xfef3c7, 1);
      g.fillEllipse(x, y, 24, 16);
      g.lineStyle(2, 0xd97706, 1);
      g.strokeEllipse(x, y, 24, 16);
      break;
    case 'CHARQUI_SACO':
      g.fillStyle(0x92400e, 1);
      g.fillRoundedRect(x - 13, y - 11, 26, 24, 7);
      g.fillStyle(0xf59e0b, 0.8);
      g.fillRect(x - 9, y - 13, 18, 5);
      break;
    case 'CRONICA':
    default:
      g.fillStyle(0x38bdf8, 0.25);
      g.fillRoundedRect(x - 16, y - 12, 32, 22, 6);
      g.lineStyle(2, 0x38bdf8, 0.95);
      g.strokeRoundedRect(x - 16, y - 12, 32, 22, 6);
      g.fillStyle(0xe0f2fe, 1);
      g.fillCircle(x - 6, y - 1, 2.5);
      g.fillCircle(x, y - 1, 2.5);
      g.fillCircle(x + 6, y - 1, 2.5);
      break;
  }
}
