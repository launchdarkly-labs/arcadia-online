import Phaser from 'phaser';
import { cellCenter, type PodSpot } from './iso.ts';
import { DISPLAY, REGIONS, UI, type RegionId } from './theme.ts';

export class ServerPod {
  readonly root: Phaser.GameObjects.Container;
  readonly id: RegionId;
  readonly spot: PodSpot;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly beam: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly color: number;
  private alert = false;
  private selected = false;

  constructor(scene: Phaser.Scene, spot: PodSpot, onSelect: (id: RegionId) => void) {
    this.spot = spot;
    this.id = spot.id;
    this.color = REGIONS[spot.id].color;
    const at = cellCenter(spot.c, spot.r);
    this.root = scene.add.container(at.x, at.y);
    this.root.setDepth(at.y - 8);

    this.beam = scene.add
      .image(0, -6, 'beam')
      .setOrigin(0.5, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(this.color)
      .setAlpha(0.28)
      .setDisplaySize(70, 132);
    this.glow = scene.add
      .image(0, 0, 'mote')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(this.color)
      .setScale(1.7)
      .setAlpha(0.42);
    const plate = scene.add.graphics();
    this.drawPlate(plate);
    this.ring = scene.add.graphics();
    this.drawRing(1);

    const name = scene.add
      .text(0, -118, REGIONS[spot.id].name, {
        fontFamily: DISPLAY,
        fontSize: '15px',
        fontStyle: '700',
        color: '#f4f7ff',
        resolution: 2,
      })
      .setOrigin(0.5);
    const city = scene.add
      .text(0, -100, REGIONS[spot.id].city, {
        fontFamily: UI,
        fontSize: '14px',
        fontStyle: '600',
        color: '#93a0c4',
        resolution: 2,
      })
      .setOrigin(0.5);

    const zone = scene.add.zone(0, -70, 140, 200);
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => onSelect(this.id));
    zone.on('pointerover', () => this.glow.setAlpha(0.75));
    zone.on('pointerout', () => this.glow.setAlpha(this.alert || this.selected ? 0.7 : 0.42));

    this.root.add([this.beam, this.glow, plate, this.ring, name, city, zone]);

    scene.tweens.add({
      targets: this.glow,
      alpha: 0.68,
      duration: 1300 + Math.random() * 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
  }

  setSelected(on: boolean): void {
    this.selected = on;
    this.drawRing(on ? 1.08 : 1);
    if (on) this.glow.setAlpha(0.7);
  }

  setAlert(on: boolean): void {
    this.alert = on;
    this.beam.setTint(on ? 0xff4b6a : this.color);
    this.glow.setTint(on ? 0xff4b6a : this.color);
    this.beam.setAlpha(on ? 0.5 : 0.28);
  }

  burst(): void {
    this.ring.setScale(1);
    this.ring.setAlpha(1);
    this.root.scene.tweens.add({
      targets: this.ring,
      scale: 1.85,
      alpha: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.ring.setScale(1);
        this.ring.setAlpha(1);
        this.drawRing(this.selected ? 1.08 : 1);
      },
    });
  }

  private drawPlate(g: Phaser.GameObjects.Graphics): void {
    const hw = 46;
    const hh = 22;
    g.fillStyle(0x070a16, 0.95);
    g.beginPath();
    g.moveTo(0, -hh - 8);
    g.lineTo(hw, -8);
    g.lineTo(0, hh - 8);
    g.lineTo(-hw, -8);
    g.closePath();
    g.fillPath();
    g.fillStyle(this.color, 0.9);
    g.beginPath();
    g.moveTo(0, -hh + 2);
    g.lineTo(hw - 10, -2);
    g.lineTo(0, hh - 10);
    g.lineTo(-(hw - 10), -2);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0xf4f7ff, 0.35);
    g.strokePath();
  }

  private drawRing(scale: number): void {
    this.ring.clear();
    this.ring.lineStyle(2, this.alert ? 0xff4b6a : this.color, 0.9);
    this.ring.strokeEllipse(0, -4, 78 * scale, 30 * scale);
  }
}
