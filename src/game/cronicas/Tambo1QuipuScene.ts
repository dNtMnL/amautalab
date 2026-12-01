import Phaser from 'phaser';
import type { CronicasHudSnapshot } from '../../types/domain';
import { drawAndeanBackdrop, drawIncaStonePanel, drawQuipuPendantCord } from './andeanVisuals';
import type { CronicasGameBridge } from './cronicasBridge';
import {
  ANDEAN_GOODS,
  evaluateQuipuDispatch,
  evaluateScarcityChoice,
  QUIPU_DISPATCH_ROUNDS,
  QUIPU_SCARCITY_REGIONS,
  type RegionalScarcityOption,
} from './cronicasData';
import { andeanSound } from './cronicasSound';

export class Tambo1QuipuScene extends Phaser.Scene {
  private bridge!: CronicasGameBridge;

  // 0 = Ronda 1 (134 Maíz), 1 = Ronda 2 (205 Charqui con cero), 2 = Ronda 3 (Escasez regional)
  private roundIndex = 0;
  private loadedHundreds = 0;
  private loadedTens = 0;
  private loadedUnits = 0;
  private highlightZero = false;

  private attempts = 0;
  private errorsCount = 0;
  private completed = false;
  private chamberStartMs = 0;
  private statusBanner = 'Lee el quipu de arriba hacia abajo (Centenas · Decenas · Unidades) y carga los sacos exactos.';
  private statusTone: CronicasHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private dynamicGraphics!: Phaser.GameObjects.Graphics;
  private uiContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('TAMBO_1_QUIPU');
  }

  public init(data: { bridge: CronicasGameBridge }): void {
    this.bridge = data.bridge;
    this.roundIndex = 0;
    this.loadedHundreds = 0;
    this.loadedTens = 0;
    this.loadedUnits = 0;
    this.highlightZero = false;
    this.attempts = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.chamberStartMs = Date.now();
    this.statusBanner =
      'Tambo de Hatun Xauxa: lee el quipu colgante (Centenas · Decenas · Unidades) y despacha desde la qollqa.';
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  public create(): void {
    drawAndeanBackdrop(this, {
      skyTop: 0x1c1917,
      skyBottom: 0x451a03,
      mountainFar: 0x292524,
      mountainNear: 0x44403c,
      headerCode: 'JORNADA 01 / 03',
      headerTitle: 'TAMBO REAL DE HATUN XAUXA · LECTURA POSICIONAL DE QUIPUS Y QOLLQAS',
    });

    const bgPanel = this.add.graphics().setDepth(5);
    drawIncaStonePanel(bgPanel, 30, 60, 540, 594, 0x1c1917, 0xd97706);
    drawIncaStonePanel(bgPanel, 594, 60, 576, 594, 0x1c1917, 0x78716c);

    this.dynamicGraphics = this.add.graphics().setDepth(15);
    this.uiContainer = this.add.container(0, 0).setDepth(25);

    this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId, skipRoute) => {
        if (skipRoute) this.scene.start(chamberId, { bridge: this.bridge });
        else this.scene.start('QHAPAQ_NAN_ROUTE', { bridge: this.bridge, targetChamberId: chamberId });
      },
    });

    this.bridge.emitTelemetry('TAMBO_1_QUIPU', 'SESSION_START', { stage: 'TAMBO' }, 0);
    this.rebuildRoundUI();
    this.pushHud();
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'TAMBO_1_QUIPU',
      'CHAMBER_RESET',
      { roundIndex: this.roundIndex },
      Date.now() - this.chamberStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private getLoadedTotal(): number {
    return this.loadedHundreds * 100 + this.loadedTens * 10 + this.loadedUnits;
  }

  private adjustLoad(place: 'H' | 'T' | 'U', delta: -1 | 1): void {
    if (this.completed || this.roundIndex >= 2) return;
    if (place === 'H') this.loadedHundreds = Phaser.Math.Clamp(this.loadedHundreds + delta, 0, 9);
    if (place === 'T') this.loadedTens = Phaser.Math.Clamp(this.loadedTens + delta, 0, 9);
    if (place === 'U') this.loadedUnits = Phaser.Math.Clamp(this.loadedUnits + delta, 0, 9);
    andeanSound.playKnotClick();
    this.rebuildRoundUI();
    this.pushHud();
  }

  private handleDispatch(): void {
    if (this.completed || this.roundIndex >= 2) return;
    const round = QUIPU_DISPATCH_ROUNDS[this.roundIndex];
    const loaded = this.getLoadedTotal();
    const durationMs = Date.now() - this.chamberStartMs;
    this.attempts += 1;

    const evalRes = evaluateQuipuDispatch(round.targetValue, loaded);
    this.bridge.emitTelemetry(
      'TAMBO_1_QUIPU',
      'ATTEMPT',
      {
        round: round.id,
        good: round.good,
        required: round.targetValue,
        loaded,
        outcome: evalRes.isExact ? 'EXACTO' : evalRes.deltaUnits > 0 ? 'EXCESO' : 'DEFICIT',
        deltaUnits: evalRes.deltaUnits,
      },
      durationMs
    );

    if (evalRes.isExact) {
      andeanSound.playSuccessPentatonic();
      this.statusBanner = evalRes.feedback;
      this.statusTone = 'success';
      this.lastTelemetryLabel = `${round.id} exacto (${loaded} ${ANDEAN_GOODS[round.good].shortName})`;
      this.highlightZero = false;
      this.roundIndex += 1;
      this.loadedHundreds = 0;
      this.loadedTens = 0;
      this.loadedUnits = 0;
      this.rebuildRoundUI();
      this.pushHud();
      return;
    }

    this.errorsCount += 1;
    andeanSound.playWarning();
    this.highlightZero = evalRes.code === 'QUIPU_CERO_POSICIONAL';
    this.statusBanner = evalRes.feedback;
    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Alerta: ${evalRes.code}`;
    this.bridge.emitTelemetry(
      'TAMBO_1_QUIPU',
      'CONCEPTUAL_ERROR',
      { errorCode: evalRes.code, round: round.id, required: round.targetValue, loaded },
      durationMs
    );
    this.rebuildRoundUI();
    this.pushHud();
  }

  private handleScarcityPick(region: RegionalScarcityOption): void {
    if (this.completed || this.roundIndex !== 2) return;
    const durationMs = Date.now() - this.chamberStartMs;
    this.attempts += 1;

    const evalRes = evaluateScarcityChoice(region.id);
    this.bridge.emitTelemetry(
      'TAMBO_1_QUIPU',
      'ATTEMPT',
      {
        round: 'R3',
        chosenRegion: region.regionName,
        chosenReserve: region.reserveValue,
        outcome: evalRes.isCorrect ? 'CORRECTO' : 'INCORRECTO',
        deltaUnits: evalRes.deltaUnits,
      },
      durationMs
    );

    if (evalRes.isCorrect) {
      this.completed = true;
      this.bridge.markChamberCompleted('TAMBO_1_QUIPU');
      andeanSound.playPututo();
      this.statusBanner = `${evalRes.feedback} Partiendo por el Qhapaq Ñan hacia Vilcashuamán...`;
      this.statusTone = 'success';
      this.lastTelemetryLabel = 'Jornada 1 (Quipus) completada · Evidencia CNEB';

      this.bridge.emitTelemetry(
        'TAMBO_1_QUIPU',
        'CHAMBER_COMPLETED',
        { attempts: this.attempts, errorsCount: this.errorsCount },
        durationMs
      );
      this.rebuildRoundUI();
      this.pushHud();

      this.time.delayedCall(1750, () => {
        this.scene.start('QHAPAQ_NAN_ROUTE', {
          bridge: this.bridge,
          targetChamberId: 'TAMBO_2_TRUEQUE',
        });
      });
      return;
    }

    this.errorsCount += 1;
    andeanSound.playWarning();
    this.statusBanner = evalRes.feedback;
    this.statusTone = 'warning';
    this.lastTelemetryLabel = `Alerta: ${evalRes.errorCode}`;
    this.bridge.emitTelemetry(
      'TAMBO_1_QUIPU',
      'CONCEPTUAL_ERROR',
      {
        errorCode: evalRes.errorCode || 'QUIPU_CONTEO_SIN_POSICION',
        chosenRegion: region.regionName,
        chosenReserve: region.reserveValue,
      },
      durationMs
    );
    this.rebuildRoundUI();
    this.pushHud();
  }

  private addInteractiveButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    bgColor: number,
    borderColor: number,
    textColor: string,
    onClick: () => void,
    fontSize = '14px'
  ): void {
    const btnBg = this.add.rectangle(x, y, w, h, bgColor, 0.96).setStrokeStyle(2, borderColor, 1);
    btnBg.setInteractive({ useHandCursor: true });
    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color: textColor,
        align: 'center',
      })
      .setOrigin(0.5);

    btnBg.on('pointerover', () => btnBg.setFillStyle(bgColor, 1).setScale(1.02));
    btnBg.on('pointerout', () => btnBg.setFillStyle(bgColor, 0.96).setScale(1));
    btnBg.on('pointerdown', onClick);

    this.uiContainer.add([btnBg, txt]);
  }

  private rebuildRoundUI(): void {
    this.uiContainer.removeAll(true);
    this.dynamicGraphics.clear();

    const g = this.dynamicGraphics;
    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    // Título panel izquierdo (Quipu)
    this.uiContainer.add(
      this.add.text(52, 78, 'QUIPU DEL QUIPUCAMAYOC · LECTURA POSICIONAL', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
    );

    // Guías horizontales de franjas posicionales (Centenas, Decenas, Unidades)
    const cordTopY = 166;
    const bands = [
      { y: cordTopY + 54, name: 'PACHAK', sub: 'Centenas ×100', color: '#fbbf24' },
      { y: cordTopY + 150, name: 'CHUNKA', sub: 'Decenas ×10', color: '#38bdf8' },
      { y: cordTopY + 250, name: 'HUK', sub: 'Unidades ×1', color: '#34d399' },
    ];

    for (const b of bands) {
      g.lineStyle(1, 0x57534e, 0.45);
      g.beginPath();
      g.moveTo(48, b.y + 18);
      g.lineTo(552, b.y + 18);
      g.strokePath();

      this.uiContainer.add([
        this.add.text(46, b.y - 4, b.name, { ...mono, fontSize: '11px', fontStyle: 'bold', color: b.color }),
        this.add.text(46, b.y + 11, b.sub, { ...mono, fontSize: '9px', color: '#a8a29e' }),
      ]);
    }

    // Cuerda matriz horizontal superior (soporte de madera/algodón)
    g.lineStyle(8, 0xa8a29e, 1);
    g.beginPath();
    g.moveTo(155, cordTopY);
    g.lineTo(540, cordTopY);
    g.strokePath();
    g.lineStyle(2, 0xfef3c7, 0.65);
    g.beginPath();
    g.moveTo(155, cordTopY - 2);
    g.lineTo(540, cordTopY - 2);
    g.strokePath();

    // ─── RONDAS 1 Y 2: DESPACHO EXACTO DESDE QOLLQA ───
    if (this.roundIndex < 2) {
      const round = QUIPU_DISPATCH_ROUNDS[this.roundIndex];
      const good = ANDEAN_GOODS[round.good];

      // Cuerda única central bien visible
      drawQuipuPendantCord(g, 355, cordTopY, round.targetValue, good.colorHex, this.highlightZero);

      this.uiContainer.add(
        this.add
          .text(355, 512, `${good.quipuColorLabel.toUpperCase()}  →  ${good.name.toUpperCase()}`, {
            ...mono,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#fef3c7',
            backgroundColor: '#292524',
            padding: { x: 10, y: 5 },
          })
          .setOrigin(0.5)
      );

      this.uiContainer.add(
        this.add
          .text(
            300,
            566,
            'Clave del Quipucamayoc: cada nudo vale según su altura.\nUn espacio vacío en una franja indica CERO (0).',
            {
              fontFamily: 'ui-sans-serif, system-ui, sans-serif',
              fontSize: '12px',
              color: '#d6d3d1',
              align: 'center',
            }
          )
          .setOrigin(0.5)
      );

      // Panel derecho: Compuertas de la Qollqa
      this.uiContainer.add([
        this.add.text(620, 78, round.title.toUpperCase(), {
          ...mono,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fcd34d',
        }),
        this.add.text(620, 104, round.contextNote, {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '13px',
          color: '#e7e5e4',
          wordWrap: { width: 525 },
        }),
      ]);

      // Display de carga total en la caravana de llamas
      g.fillStyle(0x0c0a09, 0.9);
      g.fillRoundedRect(620, 152, 524, 96, 10);
      g.lineStyle(2, good.colorHex, 0.7);
      g.strokeRoundedRect(620, 152, 524, 96, 10);

      this.uiContainer.add([
        this.add.text(640, 166, `CARGADO EN CARAVANA (${good.shortName.toUpperCase()})`, {
          ...mono,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#a8a29e',
        }),
        this.add
          .text(882, 206, `${this.getLoadedTotal()}`, {
            ...mono,
            fontSize: '42px',
            fontStyle: 'bold',
            color: '#fef08a',
          })
          .setOrigin(0.5),
        this.add.text(
          640,
          216,
          `${this.loadedHundreds}×100  +  ${this.loadedTens}×10  +  ${this.loadedUnits}×1`,
          { ...mono, fontSize: '12px', color: '#cbd5e1' }
        ),
      ]);

      // 3 columnas de compuertas: Centenas, Decenas, Unidades
      const cols: { place: 'H' | 'T' | 'U'; x: number; label: string; sub: string; val: number; color: number }[] = [
        { place: 'H', x: 702, label: 'PACHAK', sub: 'Centenas (100)', val: this.loadedHundreds, color: 0xd97706 },
        { place: 'T', x: 882, label: 'CHUNKA', sub: 'Decenas (10)', val: this.loadedTens, color: 0x0284c7 },
        { place: 'U', x: 1062, label: 'HUK', sub: 'Unidades (1)', val: this.loadedUnits, color: 0x059669 },
      ];

      for (const col of cols) {
        g.fillStyle(0x292524, 0.95);
        g.fillRoundedRect(col.x - 76, 268, 152, 224, 10);
        g.lineStyle(1.5, col.color, 0.85);
        g.strokeRoundedRect(col.x - 76, 268, 152, 224, 10);

        // Sacos apilados visuales según `col.val`
        for (let s = 0; s < col.val; s += 1) {
          const sx = col.x - 42 + (s % 3) * 32;
          const sy = 408 - Math.floor(s / 3) * 18;
          g.fillStyle(good.colorHex, 0.85);
          g.fillRoundedRect(sx, sy, 22, 13, 4);
        }

        this.uiContainer.add([
          this.add.text(col.x, 286, col.label, { ...mono, fontSize: '12px', fontStyle: 'bold', color: '#fef3c7' }).setOrigin(0.5),
          this.add.text(col.x, 303, col.sub, { ...mono, fontSize: '10px', color: '#a8a29e' }).setOrigin(0.5),
          this.add
            .text(col.x, 342, `${col.val}`, { ...mono, fontSize: '32px', fontStyle: 'bold', color: '#ffffff' })
            .setOrigin(0.5),
        ]);

        this.addInteractiveButton(col.x - 36, 462, 58, 36, '−', 0x44403c, 0x78716c, '#f5f5f4', () =>
          this.adjustLoad(col.place, -1)
        );
        this.addInteractiveButton(col.x + 36, 462, 58, 36, '+', col.color, 0xfef3c7, '#ffffff', () =>
          this.adjustLoad(col.place, 1)
        );
      }

      // Botones inferiores de acción
      this.addInteractiveButton(702, 558, 156, 48, 'Vaciar Carga', 0x292524, 0x78716c, '#d6d3d1', () => {
        this.loadedHundreds = 0;
        this.loadedTens = 0;
        this.loadedUnits = 0;
        andeanSound.playKnotClick();
        this.rebuildRoundUI();
        this.pushHud();
      });

      this.addInteractiveButton(
        966,
        558,
        344,
        52,
        'DESPACHAR DESDE QOLLQA  →',
        0x10b981,
        0x6ee7b7,
        '#052e16',
        () => this.handleDispatch(),
        '15px'
      );
      return;
    }

    // ─── RONDA 3: DIAGNÓSTICO DE ESCASEZ REGIONAL (3 CUERDAS EN PARALELO) ───
    const cordXs = [235, 365, 495];
    QUIPU_SCARCITY_REGIONS.forEach((reg, idx) => {
      const cx = cordXs[idx];
      const cordColor = idx === 0 ? 0xfacc15 : idx === 1 ? 0xf97316 : 0x38bdf8;
      drawQuipuPendantCord(g, cx, cordTopY, reg.reserveValue, cordColor, true);

      this.uiContainer.add([
        this.add
          .text(cx, 134, reg.regionName.toUpperCase(), {
            ...mono,
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#fef3c7',
            align: 'center',
          })
          .setOrigin(0.5),
        this.add
          .text(cx, 502, `${reg.ecoLabel}`, {
            ...mono,
            fontSize: '9px',
            color: '#a8a29e',
            align: 'center',
          })
          .setOrigin(0.5),
      ]);
    });

    this.uiContainer.add(
      this.add
        .text(
          300,
          566,
          'Atención: NO cuentes solo la cantidad total de nudos.\nCompara su valor posicional (Centenas arriba vs. Decenas/Unidades abajo).',
          {
            fontFamily: 'ui-sans-serif, system-ui, sans-serif',
            fontSize: '12px',
            color: '#fde68a',
            align: 'center',
          }
        )
        .setOrigin(0.5)
    );

    // Panel derecho: Selección de región para auxilio estatal
    this.uiContainer.add([
      this.add.text(620, 78, 'PEDIDO 3/3 — REDISTRIBUCIÓN IMPERIAL DE EMERGENCIA', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fcd34d',
      }),
      this.add.text(
        620,
        106,
        'Tres regiones reportan sus reservas de maíz en el quipu de la izquierda.\nIdentifica qué región tiene la MENOR reserva real y envíale auxilio desde Hatun Xauxa.',
        {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '13px',
          color: '#e7e5e4',
          wordWrap: { width: 525 },
          lineSpacing: 4,
        }
      ),
    ]);

    QUIPU_SCARCITY_REGIONS.forEach((reg, idx) => {
      const y = 248 + idx * 114;
      const isWinnerDone = this.completed && reg.isScarce;
      this.addInteractiveButton(
        882,
        y,
        510,
        88,
        `${isWinnerDone ? '✓ AUXILIO ENVIADO A ' : 'ENVIAR AUXILIO DE MAÍZ A '}${reg.regionName.toUpperCase()}\n(${reg.ecoLabel})`,
        isWinnerDone ? 0x059669 : 0x292524,
        isWinnerDone ? 0x6ee7b7 : 0xd97706,
        isWinnerDone ? '#ecfdf5' : '#fef3c7',
        () => this.handleScarcityPick(reg),
        '15px'
      );
    });
  }

  private pushHud(): void {
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'TAMBO_1_QUIPU',
      chamberOrder: 1,
      stage: 'TAMBO',
      title: 'Jornada 1 — Tambo de Hatun Xauxa: Quipus de las Qollqas',
      topic: 'Sistema decimal posicional (Pachak ×100 · Chunka ×10 · Huk ×1)',
      objectiveHint:
        this.roundIndex < 2
          ? 'Ajusta Centenas, Decenas y Unidades con + / − y pulsa "Despachar desde Qollqa"'
          : 'Compara el valor posicional de las 3 cuerdas y elige la región con menor reserva real',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      stamina: null,
      inventory: { ...this.bridge.inventory },
      readouts: [
        { label: 'Pedido', value: `${Math.min(3, this.roundIndex + 1)} / 3`, accent: 'amber' },
        {
          label: 'Carga Qollqa',
          value: this.roundIndex < 2 ? `${this.getLoadedTotal()}` : 'Comparación',
          accent: 'cyan',
        },
        {
          label: 'Alertas',
          value: `${this.errorsCount}`,
          accent: this.errorsCount === 0 ? 'emerald' : 'rose',
        },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
