import Phaser from 'phaser';
import { cellCenter, roamTarget } from './iso.ts';
import { cssHex, pingColor, REGIONS, type RegionId } from './theme.ts';

export type PilotState = 'wander' | 'queue' | 'route' | 'enter';

export class Pilot {
  readonly root: Phaser.GameObjects.Container;
  readonly home: RegionId;
  readonly look: number;
  state: PilotState = 'wander';
  slot: number | null = null;
  c: number;
  r: number;
  destC: number;
  destR: number;
  ping = 22;
  cross = false;
  region: RegionId = 'us';
  onArrive: (() => void) | null = null;

  private readonly scene: Phaser.Scene;
  private readonly body: Phaser.GameObjects.Sprite;
  readonly badge: Phaser.GameObjects.Container;
  private readonly badgeBg: Phaser.GameObjects.Graphics;
  private readonly badgeText: Phaser.GameObjects.Text;
  private readonly trail: Phaser.GameObjects.Graphics;
  private readonly reduced: boolean;
  private history: Array<{ x: number; y: number }> = [];
  badgeLift = 0;
  badgeShift = 0;
  private frame = 0;
  private frameTime = 0;
  private bob: number;
  private wait = 0.4 + Math.random();
  private alive = true;

  constructor(scene: Phaser.Scene, look: number, home: RegionId, reduced: boolean) {
    this.scene = scene;
    this.look = look;
    this.home = home;
    this.reduced = reduced;
    this.bob = Math.random() * Math.PI * 2;
    const start = roamTarget();
    this.c = start.c;
    this.r = start.r;
    const next = roamTarget();
    this.destC = next.c;
    this.destR = next.r;

    const feet = cellCenter(this.c, this.r);
    this.root = scene.add.container(feet.x, feet.y);
    const shadow = scene.add.image(0, 6, 'shadow').setScale(0.72, 0.32);
    this.body = scene.add.sprite(0, 4, `pilot-${look}-0`).setOrigin(0.5, 1).setScale(0.4);
    const pip = scene.add.image(0, -34, 'mote').setScale(0.14).setTint(REGIONS[home].color);
    this.trail = scene.add.graphics();
    this.badgeBg = scene.add.graphics();
    this.badgeText = scene.add
      .text(0, 0, '', {
        fontFamily: '"Rajdhani", sans-serif',
        fontSize: '16px',
        fontStyle: '700',
        color: '#2ef2c8',
        resolution: 2,
      })
      .setOrigin(0.5);
    this.badge = scene.add.container(0, -90, [this.badgeBg, this.badgeText]);
    this.badge.setVisible(false);
    this.root.add([this.trail, shadow, this.body, pip, this.badge]);
  }

  snap(c: number, r: number): void {
    this.c = c;
    this.r = r;
    this.destC = c;
    this.destR = r;
    this.place();
  }

  goTo(c: number, r: number, state: Exclude<PilotState, 'enter'>): void {
    this.destC = c;
    this.destR = r;
    this.state = state;
    if (state !== 'route') this.hideBadge();
  }

  get showsBadge(): boolean {
    return this.badge.visible && (this.state === 'route' || this.state === 'enter');
  }

  placeBadge(lift: number, shiftX = 0): void {
    this.badgeLift = lift;
    this.badgeShift = shiftX;
    this.syncBadge();
  }

  showRoute(region: RegionId, ping: number, cross: boolean, c: number, r: number): void {
    this.region = region;
    this.ping = ping;
    this.cross = cross;
    this.history = [];
    this.goTo(c, r, 'route');
    const color = pingColor(ping);
    this.badgeText.setText(`${ping}ms`).setColor(cssHex(color));
    const width = this.badgeText.width + 16;
    this.badgeBg.clear();
    this.badgeBg.fillStyle(0x070814, 0.88);
    this.badgeBg.fillRoundedRect(-width / 2, -12, width, 22, 6);
    this.badgeBg.lineStyle(1.5, color, 1);
    this.badgeBg.strokeRoundedRect(-width / 2, -12, width, 22, 6);
    this.badge.setVisible(true);
    if (!this.reduced) {
      this.badge.setScale(0.6);
      this.scene.tweens.add({ targets: this.badge, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
  }

  beginEnter(done: () => void): void {
    this.state = 'enter';
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({
      targets: this.root,
      scale: 0.12,
      alpha: 0,
      duration: this.reduced ? 90 : 420,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        if (this.alive && this.root.active) done();
      },
    });
  }

  respawn(): void {
    const spot = roamTarget();
    this.state = 'wander';
    this.cross = false;
    this.slot = null;
    this.onArrive = null;
    this.hideBadge();
    this.history = [];
    this.trail.clear();
    this.c = spot.c;
    this.r = spot.r;
    const next = roamTarget();
    this.destC = next.c;
    this.destR = next.r;
    this.place();
    this.root.setScale(1);
    this.root.setAlpha(0);
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.add({
      targets: this.root,
      alpha: 1,
      duration: this.reduced ? 80 : 260,
    });
  }

  update(dt: number): void {
    if (!this.alive) return;
    if (this.state === 'enter') {
      this.syncBadge();
      return;
    }
    const dc = this.destC - this.c;
    const dr = this.destR - this.r;
    const dist = Math.hypot(dc, dr);
    const speed = this.state === 'route' ? 1.7 : this.state === 'queue' ? 1.15 : 0.62;
    let moving = false;
    if (dist > 0.05) {
      moving = true;
      const step = Math.min(dist, speed * dt);
      this.c += (dc / dist) * step;
      this.r += (dr / dist) * step;
      this.body.setFlipX(dc - dr < 0);
    } else if (this.state === 'wander') {
      this.wait -= dt;
      if (this.wait <= 0) {
        const next = roamTarget();
        this.destC = next.c;
        this.destR = next.r;
        this.wait = 0.35 + Math.random() * 1.5;
      }
    } else if (this.onArrive) {
      const arrive = this.onArrive;
      this.onArrive = null;
      arrive();
    }

    this.bob += dt * (moving ? 11 : 3);
    this.body.y = 4 + Math.sin(this.bob) * (moving ? 2.4 : 1.1);
    if (moving) {
      this.frameTime += dt;
      if (this.frameTime > 0.16) {
        this.frameTime = 0;
        this.frame ^= 1;
        this.body.setTexture(`pilot-${this.look}-${this.frame}`);
      }
    }
    this.place();
    this.syncBadge();
    this.drawTrail();
  }

  private syncBadge(): void {
    this.badge.setPosition(this.root.x + this.badgeShift, this.root.y - 96 + this.badgeLift);
    this.badge.setAlpha(this.root.alpha);
    this.badge.setScale(this.root.scaleX);
  }

  destroy(): void {
    this.alive = false;
    this.scene.tweens.killTweensOf(this.root);
    this.scene.tweens.killTweensOf(this.badge);
    this.root.destroy();
  }

  private hideBadge(): void {
    this.badge.setVisible(false);
    this.cross = false;
    this.trail.clear();
    this.history = [];
  }

  private place(): void {
    const feet = cellCenter(this.c, this.r);
    this.root.setPosition(feet.x, feet.y);
    this.root.setDepth(feet.y);
  }

  private drawTrail(): void {
    this.trail.clear();
    if (this.state !== 'route') return;
    const here = { x: this.root.x, y: this.root.y };
    const last = this.history[this.history.length - 1];
    if (!last || Math.hypot(here.x - last.x, here.y - last.y) > 8) {
      this.history.push(here);
      if (this.history.length > 14) this.history.shift();
    }
    const color = this.cross ? 0xff4b6a : 0x3ee0ff;
    for (let i = 0; i < this.history.length; i += 1) {
      const point = this.history[i];
      if (!point) continue;
      const t = i / this.history.length;
      this.trail.fillStyle(color, t * (this.cross ? 0.85 : 0.35));
      this.trail.fillCircle(point.x - here.x, point.y - here.y, this.cross ? 4 : 2.5);
    }
  }
}
