import Phaser from 'phaser';
import { GAME_H, GAME_W } from './game/constants';
import { BootScene } from './game/scenes/BootScene';
import { LobbyScene } from './game/scenes/LobbyScene';
import { GameScene } from './game/scenes/GameScene';
import { UIScene } from './game/scenes/UIScene';
import { PauseScene } from './game/scenes/PauseScene';
import { ResultsScene } from './game/scenes/ResultsScene';
import { TalentScene } from './game/scenes/TalentScene';
import { ChallengeScene } from './game/scenes/ChallengeScene';
import { AtlasScene } from './game/scenes/AtlasScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#070d0a',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W,
    height: GAME_H,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  input: {
    activePointers: 3,
  },
  scene: [BootScene, LobbyScene, GameScene, UIScene, PauseScene, ResultsScene, TalentScene, ChallengeScene, AtlasScene],
});

(window as unknown as { __game: Phaser.Game }).__game = game;
window.addEventListener('resize', () => game.scale.refresh());