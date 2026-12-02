import Phaser from 'phaser';
import type { MatematicaChamberId } from '../../types/domain';
import type { FortalezaGameBridge } from './fortalezaBridge';
import { FORTALEZA_HEIGHT, FORTALEZA_WIDTH } from './fortalezaData';
import { FortressWave1FractionsScene } from './FortressWave1FractionsScene';
import { FortressWave2PercentagesScene } from './FortressWave2PercentagesScene';
import { FortressWave3BallisticsScene } from './FortressWave3BallisticsScene';

export function createFortalezaGame(
  parent: HTMLElement,
  bridge: FortalezaGameBridge,
  initialWave: MatematicaChamberId = 'OLEADA_1_FRACCIONES'
): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: FORTALEZA_WIDTH,
    height: FORTALEZA_HEIGHT,
    backgroundColor: '#070616',
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: FORTALEZA_WIDTH,
      height: FORTALEZA_HEIGHT,
    },
    scene: [],
  });

  game.scene.add('OLEADA_1_FRACCIONES', FortressWave1FractionsScene, false);
  game.scene.add('OLEADA_2_PORCENTAJES', FortressWave2PercentagesScene, false);
  game.scene.add('OLEADA_3_BALISTICA', FortressWave3BallisticsScene, false);
  game.scene.start(initialWave, { bridge });

  return game;
}
