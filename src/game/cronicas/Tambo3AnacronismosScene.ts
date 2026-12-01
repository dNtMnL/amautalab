import Phaser from 'phaser';
import type { CronicasHudSnapshot } from '../../types/domain';
import { drawAndeanBackdrop, drawClueIcon, drawIncaStonePanel } from './andeanVisuals';
import type { CronicasGameBridge } from './cronicasBridge';
import {
  BRIDGE_TRAVELERS,
  evaluateTravelerInspection,
  type BridgeTravelerSpec,
} from './cronicasData';
import { andeanSound } from './cronicasSound';

export class Tambo3AnacronismosScene extends Phaser.Scene {
  private bridge!: CronicasGameBridge;

  private travelerIndex = 0;
  private markedClueId: string | null = null;
  private awaitingNext = false;
  private lastVerdictOk: boolean | null = null;
  private lastVerdictText = '';

  private correctCount = 0;
  private errorsCount = 0;
  private completed = false;
  private chamberStartMs = 0;
  private statusBanner =
    'Año c. 1500 d. C. (Huayna Cápac). Inspecciona el equipaje y testimonio de cada viajero antes del puente del Apurímac.';
  private statusTone: CronicasHudSnapshot['statusTone'] = 'info';
  private lastTelemetryLabel: string | null = null;

  private artGraphics!: Phaser.GameObjects.Graphics;
  private uiContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('TAMBO_3_ANACRONISMOS');
  }

  public init(data: { bridge: CronicasGameBridge }): void {
    this.bridge = data.bridge;
    this.travelerIndex = 0;
    this.markedClueId = null;
    this.awaitingNext = false;
    this.lastVerdictOk = null;
    this.lastVerdictText = '';
    this.correctCount = 0;
    this.errorsCount = 0;
    this.completed = false;
    this.chamberStartMs = Date.now();
    this.statusBanner =
      'Puesto de Control (c. 1500 · Huayna Cápac): autoriza a viajeros auténticos o marca el anacronismo y detén al infiltrado.';
    this.statusTone = 'info';
    this.lastTelemetryLabel = null;
  }

  public create(): void {
    drawAndeanBackdrop(this, {
      skyTop: 0x0f172a,
      skyBottom: 0x7c2d12,
      mountainFar: 0x1e293b,
      mountainNear: 0x292524,
      headerCode: 'JORNADA 03 / 03',
      headerTitle: 'CHAKA DEL APURÍMAC (c. 1500 d. C.) · GUARDIÁN DEL PUENTE Y DETECCIÓN DE ANACRONISMOS',
    });

    const bg = this.add.graphics().setDepth(5);
    drawIncaStonePanel(bg, 28, 60, 404, 594, 0x1c1917, 0xd97706);
    drawIncaStonePanel(bg, 452, 60, 720, 594, 0x1c1917, 0x78716c);

    this.artGraphics = this.add.graphics().setDepth(15);
    this.uiContainer = this.add.container(0, 0).setDepth(25);

    this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.restartSelf());

    this.bridge.registerSceneCommands({
      restartCurrent: () => this.restartSelf(),
      goToChamber: (chamberId, skipRoute) => {
        if (skipRoute) this.scene.start(chamberId, { bridge: this.bridge });
        else this.scene.start('QHAPAQ_NAN_ROUTE', { bridge: this.bridge, targetChamberId: chamberId });
      },
    });

    this.bridge.emitTelemetry('TAMBO_3_ANACRONISMOS', 'SESSION_START', { stage: 'TAMBO' }, 0);
    this.rebuildUI();
    this.pushHud();
  }

  private restartSelf(): void {
    this.bridge.emitTelemetry(
      'TAMBO_3_ANACRONISMOS',
      'CHAMBER_RESET',
      { travelerIndex: this.travelerIndex },
      Date.now() - this.chamberStartMs
    );
    this.scene.restart({ bridge: this.bridge });
  }

  private getCurrentTraveler(): BridgeTravelerSpec {
    return BRIDGE_TRAVELERS[Math.min(this.travelerIndex, BRIDGE_TRAVELERS.length - 1)];
  }

  private toggleClueMark(clueId: string): void {
    if (this.awaitingNext || this.completed) return;
    this.markedClueId = this.markedClueId === clueId ? null : clueId;
    andeanSound.playKnotClick();
    this.rebuildUI();
  }

  private decide(decision: 'ALLOW' | 'DETAIN'): void {
    if (this.awaitingNext || this.completed) return;
    if (decision === 'DETAIN' && !this.markedClueId) {
      this.statusBanner =
        'Para detener a un infiltrado, primero haz clic sobre el objeto o testimonio anacrónico que sirve de evidencia.';
      this.statusTone = 'warning';
      andeanSound.playWarning();
      this.pushHud();
      return;
    }

    const traveler = this.getCurrentTraveler();
    const verdict = evaluateTravelerInspection(traveler, decision, this.markedClueId);
    const durationMs = Date.now() - this.chamberStartMs;

    andeanSound.playStamp();
    this.awaitingNext = true;
    this.lastVerdictOk = verdict.isCorrect;
    this.lastVerdictText = verdict.feedback;

    this.bridge.emitTelemetry(
      'TAMBO_3_ANACRONISMOS',
      'ATTEMPT',
      {
        travelerId: traveler.id,
        decision,
        markedClueId: this.markedClueId ?? 'NONE',
        outcome: verdict.isCorrect ? 'CORRECTO' : 'ERROR',
      },
      durationMs
    );

    if (verdict.isCorrect) {
      this.correctCount += 1;
      andeanSound.playBarterAccept();
      this.statusBanner = verdict.feedback;
      this.statusTone = 'success';
      this.lastTelemetryLabel = `Inspección correcta (${this.travelerIndex + 1}/${BRIDGE_TRAVELERS.length})`;
    } else {
      this.errorsCount += 1;
      andeanSound.playWarning();
      this.statusBanner = verdict.feedback;
      this.statusTone = 'warning';
      this.lastTelemetryLabel = `Alerta: ${verdict.errorCode}`;
      this.bridge.emitTelemetry(
        'TAMBO_3_ANACRONISMOS',
        'CONCEPTUAL_ERROR',
        {
          errorCode: verdict.errorCode || 'ANACRONISMO_NO_DETECTADO',
          travelerId: traveler.id,
          decision,
          markedClueId: this.markedClueId ?? 'NONE',
        },
        durationMs
      );
    }

    this.rebuildUI();
    this.pushHud();
  }

  private advanceToNext(): void {
    if (this.completed) return;
    if (this.travelerIndex + 1 >= BRIDGE_TRAVELERS.length) {
      this.completeJourney();
      return;
    }
    this.travelerIndex += 1;
    this.markedClueId = null;
    this.awaitingNext = false;
    this.lastVerdictOk = null;
    this.lastVerdictText = '';
    this.statusBanner = `Siguiente viajero (${this.travelerIndex + 1}/${BRIDGE_TRAVELERS.length}): inspecciona sus objetos y testimonio en contexto c. 1500.`;
    this.statusTone = 'info';
    this.rebuildUI();
    this.pushHud();
  }

  private completeJourney(): void {
    this.completed = true;
    const durationMs = Date.now() - this.chamberStartMs;
    this.bridge.markChamberCompleted('TAMBO_3_ANACRONISMOS');
    andeanSound.playSuccessPentatonic();
    setTimeout(() => andeanSound.playPututo(), 420);

    this.statusBanner =
      '¡Puente del Apurímac protegido y mensaje entregado en el Cusco! Evidencia histórica CNEB sincronizada.';
    this.statusTone = 'success';
    this.lastTelemetryLabel = 'Crónicas del Tiempo completado · Evidencia CNEB final';

    this.bridge.emitTelemetry(
      'TAMBO_3_ANACRONISMOS',
      'CHAMBER_COMPLETED',
      {
        attempts: BRIDGE_TRAVELERS.length,
        correct: this.correctCount,
        errorsCount: this.errorsCount,
      },
      durationMs
    );

    this.bridge.emitTelemetry(
      'TAMBO_3_ANACRONISMOS',
      'LAB_COMPLETED',
      {
        completedChambersCount: this.bridge.completedChambers.size,
        totalDurationMs: Date.now() - this.bridge.journeyStartTimestamp,
      },
      Date.now() - this.bridge.journeyStartTimestamp
    );

    this.rebuildUI();
    this.pushHud();

    this.time.delayedCall(950, () => {
      this.bridge.notifyJourneyCompleted();
    });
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
    fontSize = '14px'
  ): void {
    const r = this.add.rectangle(x, y, w, h, bg, 0.96).setStrokeStyle(2, border, 1);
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
    this.artGraphics.clear();

    const g = this.artGraphics;
    const traveler = this.getCurrentTraveler();
    const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };

    // ─── PANEL IZQUIERDO: RETRATO DEL VIAJERO Y MARCO CRONOLÓGICO ───
    g.fillStyle(0x451a03, 0.7);
    g.fillRoundedRect(46, 78, 368, 46, 8);
    g.lineStyle(1.5, 0xf59e0b, 0.85);
    g.strokeRoundedRect(46, 78, 368, 46, 8);

    this.uiContainer.add(
      this.add
        .text(230, 101, 'CONTEXTO: c. 1500 d. C. · SAPA INCA HUAYNA CÁPAC\n(32 años antes de la llegada española en 1532)', {
          ...mono,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fde68a',
          align: 'center',
        })
        .setOrigin(0.5)
    );

    // Marco de retrato con puente colgante del Apurímac al fondo
    g.fillStyle(0x0c0a09, 0.9);
    g.fillRoundedRect(64, 146, 332, 246, 12);
    g.lineStyle(2, 0x57534e, 1);
    g.strokeRoundedRect(64, 146, 332, 246, 12);

    // Cuerdas catenarias del puente colgante al fondo
    g.lineStyle(2, 0xa8a29e, 0.45);
    g.beginPath();
    g.moveTo(70, 260);
    g.lineTo(230, 305);
    g.lineTo(390, 260);
    g.strokePath();

    // Personaje ilustrado proceduralmente
    const px = 230;
    const py = 296;
    g.fillStyle(traveler.cloakColor, 1);
    g.fillRoundedRect(px - 52, py - 24, 104, 106, 22);
    g.fillStyle(traveler.hatColor, 0.9);
    g.fillRect(px - 52, py + 12, 104, 12);
    // Cabeza
    g.fillStyle(0xc2834b, 1);
    g.fillCircle(px, py - 56, 34);
    // Ojos
    g.fillStyle(0x1c1917, 1);
    g.fillCircle(px - 11, py - 60, 3.5);
    g.fillCircle(px + 11, py - 60, 3.5);
    // Llauto / tocado andino
    g.fillStyle(traveler.hatColor, 1);
    g.fillRoundedRect(px - 36, py - 88, 72, 14, 5);

    this.uiContainer.add([
      this.add
        .text(230, 418, traveler.name, {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5),
      this.add
        .text(230, 444, `${traveler.claimedRole}  ·  ${traveler.origin}`, {
          ...mono,
          fontSize: '11px',
          color: '#fcd34d',
        })
        .setOrigin(0.5),
      this.add
        .text(230, 488, `VIAJERO ${this.travelerIndex + 1} DE ${BRIDGE_TRAVELERS.length}`, {
          ...mono,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#38bdf8',
          backgroundColor: '#0f172a',
          padding: { x: 14, y: 6 },
        })
        .setOrigin(0.5),
      this.add
        .text(
          230,
          566,
          'Regla del Guardián:\n• Si todo pertenece a c. 1500 → Autoriza el paso.\n• Si detectas un objeto o dato posterior a 1532 → Márcalo como evidencia y detén al infiltrado.',
          {
            fontFamily: 'ui-sans-serif, system-ui, sans-serif',
            fontSize: '12px',
            color: '#d6d3d1',
            align: 'center',
            wordWrap: { width: 356 },
            lineSpacing: 4,
          }
        )
        .setOrigin(0.5),
    ]);

    // ─── PANEL DERECHO: MESA DE INSPECCIÓN DE EVIDENCIAS ───
    this.uiContainer.add(
      this.add.text(478, 78, 'MESA DE INSPECCIÓN · HAZ CLIC EN UN ELEMENTO PARA MARCAR EVIDENCIA', {
        ...mono,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fcd34d',
      })
    );

    traveler.clues.forEach((clue, idx) => {
      const y = 166 + idx * 114;
      const isMarked = this.markedClueId === clue.id;
      const revealBorder = this.awaitingNext
        ? clue.isAnachronism
          ? 0xf43f5e
          : 0x10b981
        : isMarked
        ? 0xf43f5e
        : 0x57534e;

      const card = this.add
        .rectangle(812, y, 668, 96, isMarked ? 0x4c0519 : 0x292524, 0.95)
        .setStrokeStyle(isMarked || this.awaitingNext ? 2.5 : 1.5, revealBorder, 1);

      if (!this.awaitingNext) {
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => this.toggleClueMark(clue.id));
      }

      // Contenedor del icono vectorial
      g.fillStyle(0x1c1917, 1);
      g.fillRoundedRect(496, y - 32, 64, 64, 10);
      drawClueIcon(g, 528, y, clue.iconKey);

      const kindTag = this.add.text(578, y - 34, clue.kind === 'OBJETO' ? 'OBJETO EN EQUIPAJE' : 'TESTIMONIO ORAL', {
        ...mono,
        fontSize: '10px',
        fontStyle: 'bold',
        color: clue.kind === 'OBJETO' ? '#38bdf8' : '#fcd34d',
      });

      const titleTxt = this.add.text(578, y - 16, clue.label, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      });

      const detailTxt = this.add.text(578, y + 8, clue.detail, {
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: '12px',
        color: '#d6d3d1',
        wordWrap: { width: 420 },
      });

      let badgeLabel = isMarked ? '⚑ MARCADO\nEVIDENCIA' : 'Clic para\nmarcar';
      let badgeColor = isMarked ? '#fda4af' : '#78716c';
      if (this.awaitingNext) {
        badgeLabel = clue.isAnachronism ? '✕ ANACRONISMO\n(POST-1532)' : '✓ AUTÉNTICO\n(c. 1500)';
        badgeColor = clue.isAnachronism ? '#fb7185' : '#6ee7b7';
      }

      const rightTag = this.add
        .text(1080, y, badgeLabel, {
          ...mono,
          fontSize: '11px',
          fontStyle: 'bold',
          color: badgeColor,
          align: 'center',
        })
        .setOrigin(0.5);

      this.uiContainer.add([card, kindTag, titleTxt, detailTxt, rightTag]);
    });

    // ─── ZONA INFERIOR: DECISIÓN O SELLO DE RESOLUCIÓN ───
    if (!this.awaitingNext) {
      this.addBtn(
        642,
        566,
        312,
        58,
        '✓ AUTORIZAR PASO AL CUSCO',
        0x059669,
        0x6ee7b7,
        '#ecfdf5',
        () => this.decide('ALLOW'),
        '15px'
      );

      this.addBtn(
        984,
        566,
        324,
        58,
        this.markedClueId ? '✕ DETENER CON EVIDENCIA MARCADA' : '✕ DETENER (MARCA EVIDENCIA ARRIBA)',
        this.markedClueId ? 0xe11d48 : 0x44403c,
        this.markedClueId ? 0xfda4af : 0x78716c,
        '#ffffff',
        () => this.decide('DETAIN'),
        '13px'
      );
    } else {
      g.fillStyle(this.lastVerdictOk ? 0x064e3b : 0x450a0a, 0.92);
      g.fillRoundedRect(478, 488, 668, 74, 10);
      g.lineStyle(2, this.lastVerdictOk ? 0x34d399 : 0xf87171, 1);
      g.strokeRoundedRect(478, 488, 668, 74, 10);

      this.uiContainer.add(
        this.add
          .text(812, 525, this.lastVerdictText, {
            fontFamily: 'ui-sans-serif, system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: 'bold',
            color: this.lastVerdictOk ? '#d1fae5' : '#fecaca',
            align: 'center',
            wordWrap: { width: 636 },
          })
          .setOrigin(0.5)
      );

      if (!this.completed) {
        const isLast = this.travelerIndex + 1 >= BRIDGE_TRAVELERS.length;
        this.addBtn(
          812,
          602,
          360,
          48,
          isLast ? 'COMPLETAR GUARDIA Y ENTREGAR MENSAJE →' : 'SIGUIENTE VIAJERO →',
          0xd97706,
          0xfef3c7,
          '#1c1917',
          () => this.advanceToNext(),
          '14px'
        );
      }
    }
  }

  private pushHud(): void {
    this.bridge.callbacks.onHudUpdate({
      chamberId: 'TAMBO_3_ANACRONISMOS',
      chamberOrder: 3,
      stage: 'TAMBO',
      title: 'Jornada 3 — Chaka del Apurímac: Guardián del Puente',
      topic: 'Cronología Tawantinsuyu (c. 1500) vs. elementos posteriores a 1532',
      objectiveHint:
        'Haz clic sobre un objeto o frase sospechosa para marcarlo como evidencia, o autoriza el paso si es auténtico (c. 1500)',
      statusBanner: this.statusBanner,
      statusTone: this.statusTone,
      completedChambers: Array.from(this.bridge.completedChambers),
      elapsedSec: Math.round((Date.now() - this.chamberStartMs) / 1000),
      stamina: null,
      inventory: { ...this.bridge.inventory },
      readouts: [
        { label: 'Viajero', value: `${this.travelerIndex + 1} / ${BRIDGE_TRAVELERS.length}`, accent: 'amber' },
        { label: 'Aciertos', value: `${this.correctCount}`, accent: 'emerald' },
        { label: 'Alertas', value: `${this.errorsCount}`, accent: this.errorsCount === 0 ? 'emerald' : 'rose' },
      ],
      lastTelemetryLabel: this.lastTelemetryLabel,
    });
  }
}
