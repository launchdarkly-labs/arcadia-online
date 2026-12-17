import Phaser from 'phaser';
import { buildTextures } from '../art.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.load.image('hero-key', `${import.meta.env.BASE_URL}hero.webp`);
  }

  create(): void {
    this.registry.set('reduced', window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    buildTextures(this);
    this.scene.start('title');
  }
}
