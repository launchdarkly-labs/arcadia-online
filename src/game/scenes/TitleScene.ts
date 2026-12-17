import Phaser from 'phaser';
import { setBridge } from '../bridge.ts';
import { Briefing } from '../briefing.ts';
import { DISPLAY, INK, UI } from '../theme.ts';
import { ServerPanel } from '../widgets.ts';

const HERO_W = 560;
const HERO_H = 720;

export class TitleScene extends Phaser.Scene {
  private panel?: ServerPanel;
  private backdrop?: Phaser.GameObjects.Graphics;
  private hero?: Phaser.GameObjects.Image;
  private chip?: Phaser.GameObjects.Container;
  private button?: Phaser.GameObjects.Container;
  private tag?: Phaser.GameObjects.Text;
  private briefing?: Briefing;
  private entering = false;

  constructor() {
    super('title');
  }

  create(): void {
    // Phaser reuses this scene instance on every scene.start('title'), so class fields keep
    // their old values. Without this reset, `entering` stays true after the first trip to
    // the lobby and enter() returns early forever (click and Enter both dead).
    this.entering = false;
    document.getElementById('boot')?.classList.add('hide');
    this.cameras.main.setBackgroundColor('#07061a');
    this.backdrop = this.add.graphics().setDepth(0);
    this.hero = this.add.image(0, 0, 'hero-key').setOrigin(0, 0).setDepth(1);
    this.chip = this.conceptChip().setDepth(6);
    this.panel = new ServerPanel(this, { poster: true });
    this.panel.root.setDepth(5);
    this.panel.setQueue(16, 7);
    this.panel.setPingTarget(22);
    this.button = this.enterButton().setDepth(7);
    this.tag = this.add
      .text(0, 0, 'Watch a matchmaking change move through the lobby.', {
        fontFamily: UI,
        fontSize: '16px',
        fontStyle: '600',
        color: '#d5def4',
        resolution: 2,
      })
      .setOrigin(0.5)
      .setDepth(7);

    const seen = this.registry.get('briefingSeen') === true;
    this.briefing = new Briefing(this, seen || this.registry.get('reduced') === true, () => {
      this.registry.set('briefingClosed', true);
    });
    this.briefing.root.setDepth(8);
    if (this.registry.get('briefingClosed') === true) this.briefing.dismiss();
    this.registry.set('briefingSeen', true);

    if (this.registry.get('reduced') !== true) {
      const dust = this.add.particles(0, 0, 'mote', {
        x: { min: 0, max: Math.max(1280, this.scale.width) },
        y: { min: 20, max: Math.max(720, this.scale.height) },
        lifespan: 4200,
        frequency: 240,
        quantity: 1,
        speedY: { min: -12, max: -3 },
        scale: { start: 0.2, end: 0 },
        alpha: { start: 0.35, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        tint: [0xff4ad8, 0x3ee0ff],
      });
      dust.setDepth(2);
    }

    const onResize = () => this.layout();
    this.scale.on('resize', onResize);
    const keyboard = this.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Enter' || event.code === 'Space') this.enter();
    };
    keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', onResize);
      keyboard?.off('keydown', onKey);
      setBridge(undefined);
    });

    setBridge({
      enter: () => this.enter(),
      toggle: () => undefined,
      find: () => this.enter(),
      select: () => undefined,
      mode: () => 'title',
    });
    this.layout();
    this.cameras.main.fadeIn(280, 7, 6, 26);
  }

  update(_time: number, delta: number): void {
    this.panel?.update(delta / 1000);
    this.briefing?.update();
  }

  private enter(): void {
    if (this.entering) return;
    this.entering = true;
    this.cameras.main.fadeOut(280, 7, 6, 26);
    this.time.delayedCall(280, () => {
      this.scene.start('lobby');
    });
  }

  private layout(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const narrow = w < 900;
    this.backdrop?.clear();
    this.backdrop?.fillStyle(0x07061a, 1);
    this.backdrop?.fillRect(0, 0, w, h);
    if (!this.hero || !this.panel || !this.button || !this.tag || !this.chip || !this.briefing) return;

    if (!narrow) {
      const panelScale = Math.min(0.9, (h - 40) / 590, (w * 0.44) / 500);
      const panelW = 500 * panelScale;
      const panelH = 590 * panelScale;
      this.panel.root.setScale(panelScale);
      this.panel.root.setPosition(w - panelW - 28, Math.max(16, (h - panelH) / 2 - 6));

      const bottomReserve = 108;
      const availW = w - panelW - 64;
      const availH = h - bottomReserve - 16;
      const scale = Math.min(availW / HERO_W, availH / HERO_H);
      const dw = HERO_W * scale;
      const dh = HERO_H * scale;
      this.hero.setDisplaySize(dw, dh);
      this.hero.setPosition(18, 12);
      this.chip.setPosition(18 + dw - 118, 22).setVisible(true);
      this.button.setPosition(18 + dw / 2, h - 78).setScale(Math.min(1, dw / 280)).setVisible(true);
      this.tag.setPosition(18 + dw / 2, h - 40).setVisible(h > 640);
      this.placeBriefingWide(18, 12, dw, dh, this.panel.root.x, h - 78 - 26 * this.button.scaleY);
    } else {
      const bottomReserve = 118;
      const heroMaxH = Math.max(180, h * 0.36);
      const scale = Math.min((w - 16) / HERO_W, heroMaxH / HERO_H);
      const dw = HERO_W * scale;
      const dh = HERO_H * scale;
      this.hero.setDisplaySize(dw, dh);
      this.hero.setPosition((w - dw) / 2, 8);
      this.chip.setVisible(false);
      const panelTop = 8 + dh + 8;
      const panelScale = Math.min((w - 16) / 500, Math.max(180, h - panelTop - bottomReserve) / 590);
      const panelW = 500 * panelScale;
      const panelH = 590 * panelScale;
      this.panel.root.setScale(panelScale);
      this.panel.root.setPosition((w - panelW) / 2, h - panelH - bottomReserve);
      this.button.setPosition(w / 2, h - 86).setScale(Math.min(1, (w - 32) / 280)).setVisible(true);
      this.tag.setVisible(false);
      this.placeBriefingNarrow(w, (w - dw) / 2, 8, dw, dh, panelTop, h - 86 - 26 * this.button.scaleY);
    }
  }

  /** Wide: sit in the gap between hero and server panel, or over the hero's legs if there is no gap. */
  private placeBriefingWide(heroX: number, heroY: number, dw: number, dh: number, panelX: number, buttonTop: number): void {
    const b = this.briefing;
    if (!b) return;
    const h = this.scale.height;
    const gapL = heroX + dw + 18;
    const gapW = panelX - 14 - gapL;
    if (gapW >= 240) {
      const width = Math.min(380, gapW);
      const size = b.fit(width, h - 32);
      const bh = b.measureHeight(width, size);
      const shoulder = heroY + dh * 0.36;
      const top = Phaser.Math.Clamp(shoulder - 48, 16, Math.max(16, h - 16 - bh));
      b.place(gapL, top, width, size, 'left', shoulder - top);
      return;
    }
    // Overlay mode: stay below the face (top ~30% of the key art) and above ENTER LOBBY.
    const width = Math.max(220, dw - 24);
    const minTop = heroY + dh * 0.36;
    const maxBottom = Math.min(heroY + dh - 10, buttonTop - 10);
    const size = b.fit(width, maxBottom - minTop);
    const bh = b.measureHeight(width, size);
    const top = Math.max(minTop, maxBottom - bh);
    b.place(heroX + (dw - width) / 2, top, width, size, 'up', heroX + dw * 0.58 - (heroX + (dw - width) / 2));
  }

  /** Narrow: under the hero, over the top of the server panel, above ENTER LOBBY. */
  private placeBriefingNarrow(w: number, heroX: number, heroY: number, dw: number, dh: number, panelTop: number, buttonTop: number): void {
    const b = this.briefing;
    if (!b) return;
    const width = Math.min(w - 16, 520);
    const x = (w - width) / 2;
    const faceLine = heroY + dh * 0.36;
    const bottom = buttonTop - 10;
    const size = b.fit(width, bottom - faceLine);
    const bh = b.measureHeight(width, size);
    const top = Math.max(faceLine, Math.min(panelTop + 6, bottom - bh));
    b.place(x, top, width, size, 'up', heroX + dw * 0.58 - x);
  }

  private conceptChip(): Phaser.GameObjects.Container {
    const root = this.add.container(0, 0);
    const g = this.add.graphics();
    g.fillStyle(0x070814, 0.72);
    g.fillRoundedRect(0, 0, 108, 28, 14);
    g.lineStyle(1, 0xff2bd6, 0.75);
    g.strokeRoundedRect(0, 0, 108, 28, 14);
    const label = this.add
      .text(54, 14, 'CONCEPT', {
        fontFamily: DISPLAY,
        fontSize: '12px',
        fontStyle: '700',
        color: '#ffb6ea',
        resolution: 2,
      })
      .setOrigin(0.5);
    root.add([g, label]);
    return root;
  }

  private enterButton(): Phaser.GameObjects.Container {
    const root = this.add.container(0, 0);
    const g = this.add.graphics();
    const label = this.add
      .text(0, 0, 'ENTER LOBBY', {
        fontFamily: DISPLAY,
        fontSize: '18px',
        fontStyle: '700',
        color: INK.navy,
        resolution: 2,
      })
      .setOrigin(0.5);
    const draw = (hover: boolean) => {
      g.clear();
      g.fillStyle(hover ? 0xbffbff : 0x67e7ff, 1);
      g.fillRoundedRect(-130, -26, 260, 52, 8);
      g.fillStyle(0xffffff, 0.28);
      g.fillRoundedRect(-130, -26, 260, 16, { tl: 8, tr: 8, bl: 0, br: 0 });
    };
    draw(false);
    const zone = this.add.zone(0, 0, 260, 52);
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => this.enter());
    root.add([g, label, zone]);
    return root;
  }
}
