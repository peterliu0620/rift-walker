import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../constants';
import { AudioSystem } from '../core/audio';
import { loadSettings } from '../core/settings';
import { buildAllTextures } from '../art';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    document.getElementById('boot-veil')?.remove();
    this.cameras.main.setBackgroundColor('#070a0f');
    const label = this.add
      .text(GAME_W / 2, GAME_H / 2, '裂 隙 展 开 中 …', {
        fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
        fontSize: '14px',
        color: '#a98bff',
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
    this.tweens.add({ targets: label, alpha: 0.35, duration: 500, yoyo: true, repeat: 2 });

    const settings = loadSettings();
    const audio = new AudioSystem(settings);
    this.registry.set('settings', settings);
    this.registry.set('audio', audio);

    buildAllTextures(this);
    this.time.delayedCall(80, () => {
      this.cameras.main.fadeOut(180, 4, 5, 7);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('LobbyScene');
      });
    });
  }
}