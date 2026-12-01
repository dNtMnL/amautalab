import Phaser from 'phaser';
import type { HistoriaChamberId } from '../../types/domain';
import type { CronicasGameBridge } from './cronicasBridge';
import { CRONICAS_HEIGHT, CRONICAS_WIDTH } from './cronicasData';
import { QhapaqNanRouteScene } from './QhapaqNanRouteScene';
import { Tambo1QuipuScene } from './Tambo1QuipuScene';
import { Tambo2TruequeScene } from './Tambo2TruequeScene';
import { Tambo3AnacronismosScene } from './Tambo3AnacronismosScene';

export function createCronicasGame(
  parent: HTMLElement,
  bridge: CronicasGameBridge,
  initialChamber: HistoriaChamberId = 'TAMBO_1_QUIPU',
  startOnRoute = true
): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: CRONICAS_WIDTH,
    height: CRONICAS_HEIGHT,
    backgroundColor: '#1c1917',
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: CRONICAS_WIDTH,
      height: CRONICAS_HEIGHT,
    },
    scene: [],
  });

  game.scene.add('QHAPAQ_NAN_ROUTE', QhapaqNanRouteScene, false);
  game.scene.add('TAMBO_1_QUIPU', Tambo1QuipuScene, false);
  game.scene.add('TAMBO_2_TRUEQUE', Tambo2TruequeScene, false);
  game.scene.add('TAMBO_3_ANACRONISMOS', Tambo3AnacronismosScene, false);

  if (startOnRoute) {
    game.scene.start('QHAPAQ_NAN_ROUTE', { bridge, targetChamberId: initialChamber });
  } else {
    game.scene.start(initialChamber, { bridge });
  }

  return game;
}
