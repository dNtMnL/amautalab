import Phaser from 'phaser';
import { FORTALEZA_HEIGHT, FORTALEZA_WIDTH } from './fortalezaData';

/** Fondo geométrico violeta-índigo de La Fortaleza de las Proporciones. */
export function drawFortressBackdrop(scene: Phaser.Scene, waveCode: string, subtitle: string): void {
  const g = scene.add.graphics().setDepth(0);

  g.fillStyle(0x070616, 1);
  g.fillRect(0, 0, FORTALEZA_WIDTH, FORTALEZA_HEIGHT);

  g.fillStyle(0x0f0c29, 0.85);
  g.fillRect(20, 42, FORTALEZA_WIDTH - 40, FORTALEZA_HEIGHT - 60);

  // Retícula geométrica sutil
  g.lineStyle(1, 0x312e81, 0.32);
  for (let x = 40; x < FORTALEZA_WIDTH; x += 48) {
    g.beginPath();
    g.moveTo(x, 42);
    g.lineTo(x, FORTALEZA_HEIGHT - 18);
    g.strokePath();
  }
  for (let y = 42; y < FORTALEZA_HEIGHT; y += 48) {
    g.beginPath();
    g.moveTo(20, y);
    g.lineTo(FORTALEZA_WIDTH - 20, y);
    g.strokePath();
  }

  // Barra de encabezado de la ciudadela
  g.fillStyle(0x13102e, 0.96);
  g.fillRect(0, 0, FORTALEZA_WIDTH, 42);
  g.lineStyle(2, 0x8b5cf6, 0.75);
  g.beginPath();
  g.moveTo(0, 42);
  g.lineTo(FORTALEZA_WIDTH, 42);
  g.strokePath();

  scene.add
    .text(28, 13, `${waveCode}   ·   ${subtitle}`, {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#c4b5fd',
    })
    .setDepth(5);
}

/** Dibuja un panel holográfico de control táctico. */
export function drawArcanePanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor = 0x7c3aed
): void {
  g.fillStyle(0x110e29, 0.94);
  g.fillRoundedRect(x, y, w, h, 12);
  g.lineStyle(2, borderColor, 0.85);
  g.strokeRoundedRect(x, y, w, h, 12);
}

/** Dibuja la muralla izquierda y torreón principal de la fortaleza (Oleadas 1 y 2). */
export function drawCitadelWallAndPath(g: Phaser.GameObjects.Graphics, integrityPct: number): void {
  // Sendero de avance enemigo (y: 196..344, x: 270..1176)
  g.fillStyle(0x1e1b4b, 0.72);
  g.fillRect(268, 224, 906, 118);
  g.lineStyle(2, 0x4c1d95, 0.9);
  g.strokeRect(268, 224, 906, 118);

  // Flechas de avance hacia la fortaleza
  g.lineStyle(2, 0x6d28d9, 0.4);
  for (let ax = 360; ax <= 1080; ax += 120) {
    g.beginPath();
    g.moveTo(ax + 12, 270);
    g.lineTo(ax - 4, 283);
    g.lineTo(ax + 12, 296);
    g.strokePath();
  }

  // Muralla de energía defensiva en x=255
  const wallColor = integrityPct > 50 ? 0x8b5cf6 : integrityPct > 25 ? 0xf59e0b : 0xf43f5e;
  g.fillStyle(0x1e1b4b, 1);
  g.fillRoundedRect(236, 128, 34, 274, 6);
  g.lineStyle(2.5, wallColor, 1);
  g.strokeRoundedRect(236, 128, 34, 274, 6);

  // Torreón emisor de energía en x=165, y=268
  g.fillStyle(0x312e81, 1);
  g.fillRoundedRect(132, 226, 72, 108, 10);
  g.lineStyle(2, 0xa78bfa, 0.95);
  g.strokeRoundedRect(132, 226, 72, 108, 10);
  g.fillStyle(0x06b6d4, 0.9);
  g.fillCircle(198, 280, 12);
  g.lineStyle(2, 0xe0f2fe, 0.95);
  g.strokeCircle(198, 280, 12);
}

/** Dibuja un Gólem Prismático con escudo circular segmentado en octavos o porcentajes. */
export function drawProportionalEnemy(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  colorHex: number,
  fillRatio: number,
  segments: number,
  secondaryColorHex?: number
): void {
  // Cuerpo acorazado hexagonal/prismático
  g.fillStyle(0x0f172a, 0.95);
  g.fillRoundedRect(x - 28, y - 28, 56, 56, 12);
  g.lineStyle(2.5, colorHex, 1);
  g.strokeRoundedRect(x - 28, y - 28, 56, 56, 12);

  // Núcleo interior
  g.fillStyle(colorHex, 0.85);
  g.fillCircle(x, y, 13);
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(x - 3, y - 3, 4);

  // Barra visual proporcional encima del escudo (dividida en segmentos claros!)
  const barW = 96;
  const barH = 14;
  const bx = x - barW / 2;
  const by = y - 54;

  g.fillStyle(0x020617, 0.95);
  g.fillRoundedRect(bx, by, barW, barH, 4);

  const primaryW = Math.round(barW * Math.max(0, Math.min(1, fillRatio)));
  if (primaryW > 0) {
    g.fillStyle(colorHex, 0.92);
    g.fillRoundedRect(bx + 1, by + 1, Math.max(2, primaryW - 2), barH - 2, 3);
  }
  if (secondaryColorHex !== undefined && primaryW < barW) {
    g.fillStyle(secondaryColorHex, 0.92);
    g.fillRoundedRect(bx + primaryW + 1, by + 1, Math.max(2, barW - primaryW - 2), barH - 2, 3);
  }

  // Divisiones de segmentos (ej. 4 o 8 para fracciones, 4 para 25% en porcentajes)
  g.lineStyle(1.2, 0x0f172a, 0.9);
  for (let i = 1; i < segments; i += 1) {
    const sx = bx + (barW * i) / segments;
    g.beginPath();
    g.moveTo(sx, by);
    g.lineTo(sx, by + barH);
    g.strokePath();
  }

  g.lineStyle(1.5, 0xe2e8f0, 0.75);
  g.strokeRoundedRect(bx, by, barW, barH, 4);
}
