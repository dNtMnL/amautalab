import Phaser from 'phaser';
import type { ChamberId } from '../../types/domain';
import { Chamber1ThermodynamicsScene } from './Chamber1ThermodynamicsScene';
import { Chamber2DynamicsScene } from './Chamber2DynamicsScene';
import { Chamber3ArchimedesScene } from './Chamber3ArchimedesScene';
import type { AlquimiaGameBridge } from './gameBridge';
import { GAME_HEIGHT, GAME_WIDTH, MATTER_GRAVITY_Y } from './physicsConstants';

export function createAlquimiaGame(
  parent: HTMLElement,
  bridge: AlquimiaGameBridge,
  initialChamber: ChamberId = 'CAMARA_1_ESTADOS'
): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#060b16',
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    physics: {
      default: 'matter',
      matter: {
        gravity: { x: 0, y: MATTER_GRAVITY_Y },
        enableSleeping: false,
        debug: false,
      },
    },
    scene: [],
  });

  game.scene.add('CAMARA_1_ESTADOS', Chamber1ThermodynamicsScene, false);
  game.scene.add('CAMARA_2_DINAMICA', Chamber2DynamicsScene, false);
  game.scene.add('CAMARA_3_ARQUIMEDES', Chamber3ArchimedesScene, false);
  game.scene.start(initialChamber, { bridge });

  return game;
}
