import Phaser from 'phaser';
import type { ThermalToolMode } from '../../types/domain';
import { GAME_HEIGHT, GAME_WIDTH } from './physicsConstants';

export function drawLaboratoryBackdrop(scene: Phaser.Scene, chamberCode: string, subtitle: string): void {
  const g = scene.add.graphics().setDepth(0);

  // Deep scientific slate gradient via banded rects
  g.fillStyle(0x060b16, 1);
  g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  g.fillStyle(0x0b1324, 0.85);
  g.fillRect(24, 24, GAME_WIDTH - 48, GAME_HEIGHT - 48);

  // Subtle architectural blueprint grid
  g.lineStyle(1, 0x1e293b, 0.45);
  for (let x = 40; x < GAME_WIDTH; x += 40) {
    g.beginPath();
    g.moveTo(x, 24);
    g.lineTo(x, GAME_HEIGHT - 24);
    g.strokePath();
  }
  for (let y = 40; y < GAME_HEIGHT; y += 40) {
    g.beginPath();
    g.moveTo(24, y);
    g.lineTo(GAME_WIDTH - 24, y);
    g.strokePath();
  }

  // Laboratory structural ceiling beams & glowing accent strip
  g.fillStyle(0x0f172a, 1);
  g.fillRect(0, 0, GAME_WIDTH, 34);
  g.fillRect(0, GAME_HEIGHT - 24, GAME_WIDTH, 24);
  g.fillRect(0, 0, 26, GAME_HEIGHT);
  g.fillRect(GAME_WIDTH - 26, 0, 26, GAME_HEIGHT);

  g.lineStyle(2, 0x1e3a5f, 0.85);
  g.strokeRect(26, 34, GAME_WIDTH - 52, GAME_HEIGHT - 58);

  // Chamber code watermark
  scene.add
    .text(44, 46, `${chamberCode}  ·  ${subtitle}`, {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#64748b',
    })
    .setDepth(2);
}

export function drawSteelPlatform(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor = 0x38bdf8
): void {
  const left = x - w / 2;
  const top = y - h / 2;
  g.fillStyle(0x1e293b, 1);
  g.fillRoundedRect(left, top, w, h, 4);
  g.fillStyle(0x334155, 1);
  g.fillRect(left + 2, top + 2, w - 4, 6);
  g.lineStyle(1.5, 0x475569, 0.9);
  g.strokeRoundedRect(left, top, w, h, 4);

  // Subtle top neon trim
  g.fillStyle(accentColor, 0.55);
  g.fillRect(left + 6, top, w - 12, 2.5);

  // Rivets
  g.fillStyle(0x64748b, 0.8);
  for (let rx = left + 16; rx < left + w - 12; rx += 44) {
    g.fillCircle(rx, top + h / 2 + 2, 2);
  }
}

export function drawAirlockDoor(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  isOpen: boolean,
  timeMs: number
): void {
  const w = 54;
  const h = 92;
  const left = x - w / 2;
  const top = y - h / 2;

  // Frame
  g.fillStyle(0x0f172a, 1);
  g.fillRoundedRect(left - 6, top - 6, w + 12, h + 10, 8);
  g.lineStyle(2.5, isOpen ? 0x10b981 : 0x475569, 1);
  g.strokeRoundedRect(left - 6, top - 6, w + 12, h + 10, 8);

  if (isOpen) {
    const pulse = 0.25 + 0.15 * Math.sin(timeMs * 0.008);
    g.fillStyle(0x10b981, pulse);
    g.fillRoundedRect(left, top, w, h, 5);

    // Animated exit chevrons
    const shift = (timeMs * 0.03) % 16;
    g.lineStyle(2.5, 0x6ee7b7, 0.95);
    for (let i = 0; i < 3; i += 1) {
      const cx = left + 12 + ((i * 14 + shift) % 34);
      g.beginPath();
      g.moveTo(cx - 5, y - 10);
      g.lineTo(cx + 3, y);
      g.lineTo(cx - 5, y + 10);
      g.strokePath();
    }
  } else {
    // Locked bulkhead shutter
    g.fillStyle(0x1e293b, 1);
    g.fillRect(left, top, w, h);
    g.lineStyle(2, 0xef4444, 0.65);
    g.beginPath();
    g.moveTo(left + 4, y);
    g.lineTo(left + w - 4, y);
    g.strokePath();
    g.fillStyle(0xef4444, 0.9);
    g.fillCircle(x, y, 5);
  }
}

export function drawThermalBeam(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  mode: ThermalToolMode,
  timeMs: number
): void {
  const outerColor = mode === 'CRYO' ? 0x06b6d4 : 0xf97316;
  const innerColor = mode === 'CRYO' ? 0xe0f2fe : 0xfef08a;

  // Outer volumetric glow
  g.lineStyle(12, outerColor, 0.22);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();

  // Oscillating energy waveform
  const steps = 10;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  g.lineStyle(4, outerColor, 0.85);
  g.beginPath();
  g.moveTo(x1, y1);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const wave = Math.sin(t * 14 - timeMs * 0.03) * 5;
    g.lineTo(x1 + dx * t + nx * wave, y1 + dy * t + ny * wave);
  }
  g.lineTo(x2, y2);
  g.strokePath();

  // Crisp bright core
  g.lineStyle(2, innerColor, 0.95);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();

  // Impact flare ring
  const flareR = 11 + Math.sin(timeMs * 0.04) * 3;
  g.fillStyle(outerColor, 0.35);
  g.fillCircle(x2, y2, flareR);
  g.fillStyle(innerColor, 0.9);
  g.fillCircle(x2, y2, 4.5);
}

export function drawVectorArrow(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: number,
  lineWidth = 3.5
): void {
  const mag = Math.hypot(dx, dy);
  if (mag < 4) return;
  const ex = x + dx;
  const ey = y + dy;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(12, Math.max(7, mag * 0.25));

  g.lineStyle(lineWidth, color, 0.95);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(ex, ey);
  g.strokePath();

  g.fillStyle(color, 0.98);
  g.fillTriangle(
    ex,
    ey,
    ex - head * Math.cos(angle - 0.45),
    ey - head * Math.sin(angle - 0.45),
    ex - head * Math.cos(angle + 0.45),
    ey - head * Math.sin(angle + 0.45)
  );
}
