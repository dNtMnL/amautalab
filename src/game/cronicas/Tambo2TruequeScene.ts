import Phaser from 'phaser';
import type { AndeanGoodId, CronicasHudSnapshot } from '../../types/domain';
import { drawAndeanBackdrop, drawIncaStonePanel } from './andeanVisuals';
import type { CronicasGameBridge } from './cronicasBridge';
import {
  ANDEAN_GOODS,
  BARTER_MISSION_GOAL,
  BARTER_TRADERS,
  evaluateBarterOffer,
  isBarterGoalSatisfied,
  type BarterTraderSpec,
} from './cronicasData';
import { andeanSound } from './cronicasSound';

const ALL_GOODS: AndeanGoodId[] = ['MAIZ', 'ALGODON', 'AJI', 'LANA', 'CHARQUI', 'CHUNO', 'COCA'];

export class Tambo2TruequeScene extends Phaser.Scene {
  private bridge!: CronicasGameBridge;

  private selectedTraderIndex = 0;
  private offered: Record<AndeanGoodId, number> = {
    MAIZ: 0,
    AJI: 0,
    ALGODON: 0,
    LANA: 0,
    CHARQUI: 0,
    CHUNO: 0,
    COCA: 0,
  };
  private requested: Record<AndeanGoodId, number> = {
    MAIZ: 0,
    AJI: 0,
    ALGODON: 0,
    LANA: 0,
    CHARQUI: 0,
    CHUNO: 0,
    COCA: 0,
  };

  private currentScaleTilt = 0;
  private targetScaleTilt = 0;

  private attempts = 0;
  private errorsCount = 0;
  private completed = false;
  private chamberStartMs = 0;
  private statusBanner =
    'Feria de Vilcashuamán (sin moneda): intercambia excedentes entre pisos ecológicos para reunir 3 Lana, 2 Charqui y 2 Coca.';
  private statusTone: CronicasHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private scaleGraphics!: Phaser.GameObjects.Graphics;
  private uiContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('TAMBO_2_TRUEQUE');
  }

  public init(data: { bridge: CronicasGameBridge }): void {
    this.bridge = data.bridge;
    this.selectedTraderIndex = 0;
    this.clearTrays();
    this.currentScaleTilt = 0;
    this.targetScaleTilt = 0;
    this.attempts = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.chamberStartMs = Date.now();
    this.statusBanner =
      'Trueque recíproco (Ayni): ofrece bienes escasos en el piso de cada puesto para conseguir 3 Lana, 2 Charqui y 2 Coca.';
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  public create(): void {
    drawAndeanBackdrop(this, {
      skyTop: 0x0c4a6e,
      skyBottom: 0x9a3412,
      mountainFar: 0x1e293b,
      mountainNear: 0x365314,
      headerCode: 'JORNADA 02 / 03',
      headerTitle: 'FERIA DE VILCASHUAMÁN · TRUEQUE RECÍPROCO ENTRE PISOS ECOLÓGICOS (SIN MONEDA)',
    });

    const panels = this.add.graphics().setDepth(5);
    drawIncaStonePanel(panels, 26, 186, 350, 472, 0x1c1917, 0x78716c);
    drawIncaStonePanel(panels, 392, 186, 416, 472, 0x1c1917, 0xd97706);
    drawIncaStonePanel(panels, 824, 186, 350, 472, 0x1c1917, 0x78716c);

    this.scaleGraphics = this.add.graphics().setDepth(20);
    this.uiContainer = this.add.container(0, 0).setDepth(25);

    this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId, skipRoute) => {
        if (skipRoute) this.scene.start(chamberId, { bridge: this.bridge });
        else this.scene.start('QHAPAQ_NAN_ROUTE', { bridge: this.bridge, targetChamberId: chamberId });
      },
    });

    this.bridge.emitTelemetry('TAMBO_2_TRUEQUE', 'SESSION_START', { stage: 'TAMBO' }, 0);
    this.rebuildUI();
    this.pushHud();
  }

  private restartSelf(): void {
    this.bridge.resetInventory();
    this.bridge.emitTelemetry(
      'TAMBO_2_TRUEQUE',
      'CHAMBER_RESET',
      { attempts: this.attempts },
      Date.now() - this.chamberStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private clearTrays(): void {
    for (const g of ALL_GOODS) {
      this.offered[g] = 0;
      this.requested[g] = 0;
    }
  }

  private getTrader(): BarterTraderSpec {
    return BARTER_TRADERS[this.selectedTraderIndex];
  }

  private adjustOffer(good: AndeanGoodId, delta: -1 | 1): void {
    if (this.completed) return;
    const maxAvail = this.bridge.inventory[good];
    const next = Phaser.Math.Clamp(this.offered[good] + delta, 0, maxAvail);
    if (next === this.offered[good]) return;
    this.offered[good] = next;
    andeanSound.playKnotClick();
    this.rebuildUI();
    this.pushHud();
  }

  private adjustRequest(good: AndeanGoodId, delta: -1 | 1): void {
    if (this.completed) return;
    const next = Phaser.Math.Clamp(this.requested[good] + delta, 0, 6);
    if (next === this.requested[good]) return;
    this.requested[good] = next;
    andeanSound.playKnotClick();
    this.rebuildUI();
    this.pushHud();
  }

  private executeBarter(): void {
    if (this.completed) return;
    const trader = this.getTrader();
    const evalRes = evaluateBarterOffer(trader, this.offered, this.requested);
    const durationMs = Date.now() - this.chamberStartMs;

    if (evalRes.code === 'SIN_OFERTA') {
      this.statusBanner = evalRes.feedback;
      this.statusTone = 'warning';
      this.pushHud();
      return;
    }

    this.attempts += 1;
    this.bridge.emitTelemetry(
      'TAMBO_2_TRUEQUE',
      'ATTEMPT',
      {
        trader: trader.id,
        offeredValue: evalRes.offeredValue,
        requestedValue: evalRes.requestedValue,
        balance: evalRes.balance,
        outcome: evalRes.accepted ? 'ACEPTADO' : 'RECHAZADO',
      },
      durationMs
    );

    if (!evalRes.accepted) {
      this.errorsCount += 1;
      andeanSound.playWarning();
      this.statusBanner = evalRes.feedback;
      this.statusTone = 'warning';
      this.lastTelemetryLabel = `Alerta: ${evalRes.code}`;
      this.bridge.emitTelemetry(
        'TAMBO_2_TRUEQUE',
        'CONCEPTUAL_ERROR',
        { errorCode: evalRes.code, trader: trader.id, balance: evalRes.balance },
        durationMs
      );
      this.rebuildUI();
      this.pushHud();
      return;
    }

    // Aplicar intercambio en la alforja del Chasqui
    for (const g of ALL_GOODS) {
      this.bridge.inventory[g] = Math.max(0, this.bridge.inventory[g] - this.offered[g] + this.requested[g]);
    }
    this.clearTrays();

    if (evalRes.code === 'TRUEQUE_DESVENTAJOSO') {
      this.errorsCount += 1;
      this.statusTone = 'warning';
      this.lastTelemetryLabel = 'Alerta: TRUEQUE_DESVENTAJOSO';
      this.bridge.emitTelemetry(
        'TAMBO_2_TRUEQUE',
        'CONCEPTUAL_ERROR',
        { errorCode: 'TRUEQUE_DESVENTAJOSO', trader: trader.id, balance: evalRes.balance },
        durationMs
      );
    } else {
      this.statusTone = 'success';
      this.lastTelemetryLabel = `Trueque justo con ${trader.name.split(' ')[0]}`;
    }

    andeanSound.playBarterAccept();
    this.statusBanner = evalRes.feedback;

    // Verificar si ya cumplimos la meta logística para cruzar la Puna Helada!
    if (isBarterGoalSatisfied(this.bridge.inventory)) {
      this.completed = true;
      this.bridge.markChamberCompleted('TAMBO_2_TRUEQUE');
      andeanSound.playPututo();
      this.statusBanner =
        '¡Provisiones completas (3 Lana, 2 Charqui, 2 Coca)! Partiendo por la Puna Helada hacia el Puente del Apurímac...';
      this.statusTone = 'success';
      this.lastTelemetryLabel = 'Jornada 2 (Trueque) completada · Evidencia CNEB';

      this.bridge.emitTelemetry(
        'TAMBO_2_TRUEQUE',
        'CHAMBER_COMPLETED',
        {
          attempts: this.attempts,
          errorsCount: this.errorsCount,
          finalLana: this.bridge.inventory.LANA,
          finalCharqui: this.bridge.inventory.CHARQUI,
          finalCoca: this.bridge.inventory.COCA,
        },
        durationMs
      );

      this.time.delayedCall(1850, () => {
        this.scene.start('QHAPAQ_NAN_ROUTE', {
          bridge: this.bridge,
          targetChamberId: 'TAMBO_3_ANACRONISMOS',
        });
      });
    }

    this.rebuildUI();
    this.pushHud();
  }

  private addBtn(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    bg: number,
    border: number,
    color: string,
    onClick: () => void,
    fontSize = '12px'
  ): void {
    const r = this.add.rectangle(x, y, w, h, bg, 0.96).setStrokeStyle(1.8, border, 1);
    r.setInteractive({ useHandCursor: true });
    const t = this.add
      .text(x, y, label, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
        align: 'center',
      })
      .setOrigin(0.5);
    r.on('pointerover', () => r.setFillStyle(bg, 1).setScale(1.02));
    r.on('pointerout', () => r.setFillStyle(bg, 0.96).setScale(1));
    r.on('pointerdown', onClick);
    this.uiContainer.add([r, t]);
  }

  private rebuildUI(): void {
    this.uiContainer.removeAll(true);
    const trader = this.getTrader();
    const preview = evaluateBarterOffer(trader, this.offered, this.requested);
    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    // Calcular inclinación objetivo de la balanza
    if (preview.code === 'SIN_OFERTA' || preview.code === 'TRUEQUE_MISMO_PISO') {
      this.targetScaleTilt = 0;
    } else {
      // Positivo = ofrecemos más (lado izquierdo baja -> ángulo negativo), Negativo = pedimos más (lado derecho baja)
      this.targetScaleTilt = Phaser.Math.Clamp(-preview.balance * 0.085, -0.34, 0.34);
    }

    // ─── FILA SUPERIOR: 3 PUESTOS DE PISOS ECOLÓGICOS ───
    BARTER_TRADERS.forEach((tr, idx) => {
      const cx = 210 + idx * 390;
      const selected = idx === this.selectedTraderIndex;
      const card = this.add
        .rectangle(cx, 114, 368, 108, selected ? 0x292524 : 0x1c1917, 0.96)
        .setStrokeStyle(selected ? 2.5 : 1.5, selected ? 0xfbbf24 : 0x57534e, 1);
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        if (this.selectedTraderIndex === idx) return;
        this.selectedTraderIndex = idx;
        this.clearTrays();
        andeanSound.playKnotClick();
        this.rebuildUI();
        this.pushHud();
      });

      const badge = this.add.circle(cx - 148, 104, 22, tr.cloakColor, 1).setStrokeStyle(2, tr.accentColor, 1);
      const initial = this.add
        .text(cx - 148, 104, tr.name.slice(0, 1), {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      const tName = this.add.text(cx - 114, 74, tr.name, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: selected ? '#fcd34d' : '#f5f5f4',
      });
      const tFloor = this.add.text(cx - 114, 94, `PISO ${tr.ecoFloor} · ${tr.altitudeLabel}`, {
        ...mono,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#38bdf8',
      });
      const tOffers = this.add.text(
        cx - 114,
        112,
        `Ofrece: ${tr.offersGoods.map((id) => ANDEAN_GOODS[id].shortName).join(', ')}`,
        { fontFamily: 'ui-sans-serif, system-ui, sans-serif', fontSize: '11px', color: '#d6d3d1' }
      );
      const tTip = this.add.text(cx - 114, 132, selected ? '● PUESTO SELECCIONADO' : 'Clic para negociar', {
        ...mono,
        fontSize: '10px',
        color: selected ? '#34d399' : '#78716c',
      });

      this.uiContainer.add([card, badge, initial, tName, tFloor, tOffers, tTip]);
    });

    // ─── PANEL IZQUIERDO: TU ALFORJA Y META LOGÍSTICA ───
    this.uiContainer.add(
      this.add.text(44, 202, 'TU ALFORJA · PLATILLO "OFREZCO"', {
        ...mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
    );

    // Mini chips de meta arriba
    BARTER_MISSION_GOAL.forEach((goal, idx) => {
      const have = this.bridge.inventory[goal.good];
      const ok = have >= goal.target;
      const gx = 98 + idx * 104;
      const pill = this.add
        .rectangle(gx, 240, 96, 30, ok ? 0x064e3b : 0x292524, 1)
        .setStrokeStyle(1.5, ok ? 0x34d399 : 0x78716c, 1);
      const txt = this.add
        .text(gx, 240, `${ANDEAN_GOODS[goal.good].shortName} ${have}/${goal.target}`, {
          ...mono,
          fontSize: '10px',
          fontStyle: 'bold',
          color: ok ? '#6ee7b7' : '#fde68a',
        })
        .setOrigin(0.5);
      this.uiContainer.add([pill, txt]);
    });

    ALL_GOODS.forEach((goodId, idx) => {
      const y = 286 + idx * 48;
      const spec = ANDEAN_GOODS[goodId];
      const stock = this.bridge.inventory[goodId];
      const offerQty = this.offered[goodId];
      const isRedundant = trader.abundantGoods.includes(goodId);

      const dot = this.add.circle(52, y, 7, spec.colorHex, 1);
      const nameTxt = this.add.text(68, y - 14, `${spec.shortName} (tienes: ${stock})`, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: stock > 0 ? '#f5f5f4' : '#57534e',
      });
      const subTxt = this.add.text(68, y + 2, isRedundant ? `Ya abunda en ${trader.ecoFloor}` : spec.originLabel, {
        ...mono,
        fontSize: '9px',
        color: isRedundant ? '#f87171' : '#a8a29e',
      });

      this.uiContainer.add([dot, nameTxt, subTxt]);

      this.addBtn(266, y, 28, 28, '−', 0x292524, 0x78716c, '#e7e5e4', () => this.adjustOffer(goodId, -1), '14px');
      this.uiContainer.add(
        this.add
          .text(302, y, `${offerQty}`, {
            ...mono,
            fontSize: '14px',
            fontStyle: 'bold',
            color: offerQty > 0 ? '#fcd34d' : '#78716c',
          })
          .setOrigin(0.5)
      );
      this.addBtn(338, y, 28, 28, '+', 0x0e7490, 0x38bdf8, '#ffffff', () => this.adjustOffer(goodId, 1), '14px');
    });

    // ─── PANEL CENTRAL: BALANZA DE RECIPROCIDAD (AYNI) ───
    this.uiContainer.add([
      this.add
        .text(600, 206, 'BALANZA DE RECIPROCIDAD (AYNI)', {
          ...mono,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fcd34d',
        })
        .setOrigin(0.5),
      this.add
        .text(600, 238, `«${trader.greeting}»`, {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'italic',
          color: '#e7e5e4',
          align: 'center',
          wordWrap: { width: 376 },
        })
        .setOrigin(0.5),
    ]);

    // Etiqueta viva de estado de la balanza (sin revelar moneda inexistente!)
    let scaleVerdict = 'Coloca bienes en ambos platillos para medir el Ayni';
    let scaleColor = '#a8a29e';
    if (preview.code === 'TRUEQUE_MISMO_PISO') {
      scaleVerdict = '✕ Producto repetido del mismo piso ecológico';
      scaleColor = '#f87171';
    } else if (preview.code === 'TRUEQUE_ABUSIVO') {
      scaleVerdict = '↙ Desequilibrio: pides más de lo que ofreces';
      scaleColor = '#fb923c';
    } else if (preview.code === 'TRUEQUE_DESVENTAJOSO') {
      scaleVerdict = '↘ Exceso: estás entregando demasiado excedente';
      scaleColor = '#facc15';
    } else if (preview.code === 'ACEPTADO') {
      scaleVerdict = '⚖ ¡Equilibrio recíproco (Ayni justo)!';
      scaleColor = '#34d399';
    }

    this.uiContainer.add(
      this.add
        .text(600, 488, scaleVerdict, {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: scaleColor,
          align: 'center',
          wordWrap: { width: 376 },
        })
        .setOrigin(0.5)
    );

    const offerSummary =
      ALL_GOODS.filter((g) => this.offered[g] > 0)
        .map((g) => `${this.offered[g]} ${ANDEAN_GOODS[g].shortName}`)
        .join(' + ') || 'Nada aún';
    const reqSummary =
      ALL_GOODS.filter((g) => this.requested[g] > 0)
        .map((g) => `${this.requested[g]} ${ANDEAN_GOODS[g].shortName}`)
        .join(' + ') || 'Nada aún';

    this.uiContainer.add(
      this.add
        .text(600, 526, `Ofreces: ${offerSummary}\nPides: ${reqSummary}`, {
          ...mono,
          fontSize: '11px',
          color: '#d6d3d1',
          align: 'center',
          lineSpacing: 4,
        })
        .setOrigin(0.5)
    );

    this.addBtn(510, 594, 152, 46, 'Limpiar', 0x292524, 0x78716c, '#d6d3d1', () => {
      this.clearTrays();
      andeanSound.playKnotClick();
      this.rebuildUI();
      this.pushHud();
    });

    this.addBtn(
      684,
      594,
      180,
      48,
      'SELLAR TRUEQUE ⚖',
      0x10b981,
      0x6ee7b7,
      '#052e16',
      () => this.executeBarter(),
      '13px'
    );

    // ─── PANEL DERECHO: BIENES QUE OFRECE EL PUESTO ───
    this.uiContainer.add([
      this.add.text(842, 202, `PUESTO DE ${trader.name.split(' ')[0].toUpperCase()} · "PIDO"`, {
        ...mono,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#38bdf8',
      }),
      this.add.text(842, 224, `Piso ${trader.ecoFloor} (${trader.altitudeLabel})`, {
        ...mono,
        fontSize: '10px',
        color: '#a8a29e',
      }),
    ]);

    trader.offersGoods.forEach((goodId, idx) => {
      const y = 290 + idx * 84;
      const spec = ANDEAN_GOODS[goodId];
      const reqQty = this.requested[goodId];

      const box = this.add.rectangle(999, y, 314, 68, 0x292524, 0.92).setStrokeStyle(1.5, spec.colorHex, 0.7);
      const dot = this.add.circle(862, y, 9, spec.colorHex, 1);
      const nm = this.add.text(882, y - 20, spec.name, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      });
      const desc = this.add.text(882, y - 2, spec.description, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '10px',
        color: '#a8a29e',
        wordWrap: { width: 170 },
      });

      this.uiContainer.add([box, dot, nm, desc]);

      this.addBtn(1068, y, 28, 30, '−', 0x1c1917, 0x78716c, '#e7e5e4', () => this.adjustRequest(goodId, -1), '14px');
      this.uiContainer.add(
        this.add
          .text(1100, y, `${reqQty}`, {
            ...mono,
            fontSize: '15px',
            fontStyle: 'bold',
            color: reqQty > 0 ? '#38bdf8' : '#78716c',
          })
          .setOrigin(0.5)
      );
      this.addBtn(1132, y, 28, 30, '+', 0xd97706, 0xfef3c7, '#ffffff', () => this.adjustRequest(goodId, 1), '14px');
    });

    // Nota pedagógica sobre complementariedad ecológica
    this.uiContainer.add(
      this.add.text(
        844,
        548,
        'Principio de John Murra:\nCada piso ecológico produce bienes únicos. Ofrece lo que NO crece en este piso para obtener una equivalencia favorable.',
        {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '11px',
          color: '#cbd5e1',
          wordWrap: { width: 312 },
          lineSpacing: 3,
        }
      )
    );
  }

  public update(_time: number, delta: number): void {
    const dtSec = Math.min(delta, 33) / 1000;
    this.currentScaleTilt = Phaser.Math.Linear(this.currentScaleTilt, this.targetScaleTilt, Math.min(1, dtSec * 8));
    this.drawScale();
  }

  private drawScale(): void {
    const g = this.scaleGraphics;
    g.clear();

    const cx = 600;
    const pivotY = 330;
    const armLen = 122;

    // Pedestal de madera tallada andina
    g.fillStyle(0x78350f, 1);
    g.fillRoundedRect(cx - 56, pivotY + 96, 112, 16, 5);
    g.fillRect(cx - 7, pivotY, 14, 98);
    g.fillStyle(0xf59e0b, 1);
    g.fillCircle(cx, pivotY, 9);

    // Brazo basculante
    const lx = cx - Math.cos(this.currentScaleTilt) * armLen;
    const ly = pivotY - Math.sin(this.currentScaleTilt) * armLen;
    const rx = cx + Math.cos(this.currentScaleTilt) * armLen;
    const ry = pivotY + Math.sin(this.currentScaleTilt) * armLen;

    g.lineStyle(6, 0xd97706, 1);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(rx, ry);
    g.strokePath();

    // Platillo Izquierdo (Ofrezco) y Derecho (Pido)
    for (const [px, py, isLeft] of [
      [lx, ly, true],
      [rx, ry, false],
    ] as [number, number, boolean][]) {
      const panY = py + 58;
      g.lineStyle(2, 0xa8a29e, 0.85);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px - 28, panY);
      g.moveTo(px, py);
      g.lineTo(px + 28, panY);
      g.strokePath();

      g.fillStyle(isLeft ? 0x0e7490 : 0xb45309, 0.95);
      g.fillEllipse(px, panY + 4, 72, 16);
      g.lineStyle(2, 0xfef3c7, 0.8);
      g.strokeEllipse(px, panY + 4, 72, 16);

      // Fardos pequeños encima del platillo según cantidad
      const map = isLeft ? this.offered : this.requested;
      let stackIdx = 0;
      for (const goodId of ALL_GOODS) {
        const count = map[goodId];
        for (let k = 0; k < Math.min(count, 4); k += 1) {
          const bx = px - 22 + (stackIdx % 4) * 14;
          const by = panY - 6 - Math.floor(stackIdx / 4) * 11;
          g.fillStyle(ANDEAN_GOODS[goodId].colorHex, 1);
          g.fillCircle(bx, by, 6);
          stackIdx += 1;
        }
      }
    }
  }

  private pushHud(): void {
    const goalsMet = BARTER_MISSION_GOAL.filter((g) => this.bridge.inventory[g.good] >= g.target).length;
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'TAMBO_2_TRUEQUE',
      chamberOrder: 2,
      stage: 'TAMBO',
      title: 'Jornada 2 — Feria de Vilcashuamán: Trueque Andino',
      topic: 'Complementariedad ecológica vertical (Murra) y reciprocidad (Ayni)',
      objectiveHint:
        'Elige un puesto de piso ecológico, agrega bienes en "Ofrezco" y "Pido" y sella un trueque recíproco (R reinicia alforja)',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      stamina: null,
      inventory: { ...this.bridge.inventory },
      readouts: [
        { label: 'Meta Logística', value: `${goalsMet} / 3`, accent: goalsMet === 3 ? 'emerald' : 'amber' },
        { label: 'Lana', value: `${this.bridge.inventory.LANA}/3`, accent: this.bridge.inventory.LANA >= 3 ? 'emerald' : 'cyan' },
        { label: 'Charqui', value: `${this.bridge.inventory.CHARQUI}/2`, accent: this.bridge.inventory.CHARQUI >= 2 ? 'emerald' : 'amber' },
        { label: 'Coca', value: `${this.bridge.inventory.COCA}/2`, accent: this.bridge.inventory.COCA >= 2 ? 'emerald' : 'emerald' },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
