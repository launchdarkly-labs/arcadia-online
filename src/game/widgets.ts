import Phaser from 'phaser';
import {
  cssHex,
  DISPLAY,
  INK,
  PANEL,
  pingColor,
  REGIONS,
  REGION_IDS,
  UI,
  type Mode,
  type RegionId,
} from './theme.ts';

const ROW_Y = [128, 214, 300];
const ROW_H = 78;

export class ServerPanel {
  readonly root: Phaser.GameObjects.Container;
  readonly tab: Phaser.GameObjects.Container;
  selected: RegionId = 'us';
  open = true;

  private readonly rows: Phaser.GameObjects.Graphics;
  private readonly waves = new Map<RegionId, Phaser.GameObjects.Graphics>();
  private readonly meter: Phaser.GameObjects.Graphics;
  private readonly buttonGfx: Phaser.GameObjects.Graphics;
  private readonly buttonLabel: Phaser.GameObjects.Text;
  private readonly queueText: Phaser.GameObjects.Text;
  private readonly waitText: Phaser.GameObjects.Text;
  private readonly pingText: Phaser.GameObjects.Text;
  private readonly spike: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly cursor: Phaser.GameObjects.Image;
  private readonly poster: boolean;
  private mode: Mode = 'classic';
  private matching = false;
  private hover = false;
  private time = 0;
  private shownPing = 22;
  private sampleAcc = 0;
  private samples: number[] = Array.from({ length: 36 }, () => 22);
  private pingTarget = 22;
  private onSelect: (id: RegionId) => void;
  private onFind: () => void;
  private onOpen: (open: boolean) => void;

  constructor(
    scene: Phaser.Scene,
    options: {
      poster?: boolean;
      onSelect?: (id: RegionId) => void;
      onFind?: () => void;
      onOpen?: (open: boolean) => void;
    } = {},
  ) {
    this.poster = options.poster ?? false;
    this.onSelect = options.onSelect ?? (() => undefined);
    this.onFind = options.onFind ?? (() => undefined);
    this.onOpen = options.onOpen ?? (() => undefined);
    this.root = scene.add.container(0, 0);
    this.rows = scene.add.graphics();
    this.meter = scene.add.graphics();

    const bg = scene.add.graphics();
    this.paintChrome(bg);

    const title = scene.add
      .text(PANEL.w / 2, 22, 'SERVER SELECT', {
        fontFamily: DISPLAY,
        fontSize: '26px',
        fontStyle: '700',
        color: INK.text,
        resolution: 2,
      })
      .setOrigin(0.5, 0);
    const comp = scene.add
      .text(PANEL.w / 2, 56, 'COMPETITIVE', {
        fontFamily: UI,
        fontSize: '16px',
        fontStyle: '600',
        color: INK.muted,
        letterSpacing: 3,
        resolution: 2,
      })
      .setOrigin(0.5, 0);

    const headers = ['REGION', 'PING', 'STATUS'];
    const headerX = [36, 248, 340];
    const headerTexts = headers.map((label, i) =>
      scene.add
        .text(headerX[i] ?? 0, 100, label, {
          fontFamily: UI,
          fontSize: '13px',
          fontStyle: '700',
          color: INK.dim,
          letterSpacing: 1.2,
          resolution: 2,
        })
        .setOrigin(0, 0),
    );

    const rowNodes: Phaser.GameObjects.GameObject[] = [];
    REGION_IDS.forEach((id, index) => {
      const y = ROW_Y[index] ?? 0;
      const info = REGIONS[id];
      const flag = scene.add.image(40, y + ROW_H / 2, info.flag).setDisplaySize(42, 28);
      const name = scene.add
        .text(78, y + 18, info.name, {
          fontFamily: UI,
          fontSize: '20px',
          fontStyle: '700',
          color: INK.text,
          resolution: 2,
        })
        .setOrigin(0, 0);
      const city = scene.add
        .text(78, y + 42, info.city, {
          fontFamily: UI,
          fontSize: '15px',
          fontStyle: '600',
          color: INK.muted,
          resolution: 2,
        })
        .setOrigin(0, 0);
      const ping = scene.add
        .text(292, y + ROW_H / 2, `${info.ping}ms`, {
          fontFamily: DISPLAY,
          fontSize: '22px',
          fontStyle: '700',
          color: cssHex(pingColor(info.ping)),
          resolution: 2,
        })
        .setOrigin(0.5);
      const wave = scene.add.graphics();
      wave.setPosition(338, y + 22);
      this.waves.set(id, wave);
      const bars = scene.add.graphics();
      this.paintBars(bars, 430, y + 16, info.bars, pingColor(info.ping));
      const zone = scene.add.zone(PANEL.w / 2, y + ROW_H / 2, PANEL.w - 28, ROW_H);
      if (!this.poster) {
        zone.setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => {
          this.selected = id;
          this.paintRows();
          this.onSelect(id);
        });
      }
      rowNodes.push(flag, name, city, ping, wave, bars, zone);
    });

    const pingLabel = scene.add
      .text(28, 382, 'PLAYER PING', {
        fontFamily: UI,
        fontSize: '12px',
        fontStyle: '700',
        color: INK.dim,
        letterSpacing: 1.1,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.pingText = scene.add
      .text(28, 398, '22ms', {
        fontFamily: DISPLAY,
        fontSize: '26px',
        fontStyle: '700',
        color: cssHex(INK.good),
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.spike = scene.add
      .text(120, 404, 'SPIKE', {
        fontFamily: DISPLAY,
        fontSize: '12px',
        fontStyle: '700',
        color: '#ffd0d8',
        backgroundColor: '#ff4b6a',
        padding: { x: 6, y: 2 },
        resolution: 2,
      })
      .setOrigin(0, 0)
      .setVisible(false);
    this.note = scene.add
      .text(36, 438, 'Matches the selected server.', {
        fontFamily: UI,
        fontSize: '14px',
        fontStyle: '600',
        color: INK.muted,
        resolution: 2,
      })
      .setOrigin(0, 0);

    const engine = scene.add
      .text(28, 478, 'MATCHMAKING ENGINE', {
        fontFamily: UI,
        fontSize: '12px',
        fontStyle: '700',
        color: INK.dim,
        letterSpacing: 1.1,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.queueText = scene.add
      .text(28, 496, '0:16', {
        fontFamily: DISPLAY,
        fontSize: '32px',
        fontStyle: '700',
        color: INK.tealCss,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.waitText = scene.add
      .text(108, 514, '7 waiting', {
        fontFamily: UI,
        fontSize: '15px',
        fontStyle: '600',
        color: INK.muted,
        resolution: 2,
      })
      .setOrigin(0, 0);

    this.buttonGfx = scene.add.graphics();
    this.buttonLabel = scene.add
      .text(392, 530, 'FIND MATCH', {
        fontFamily: DISPLAY,
        fontSize: '16px',
        fontStyle: '700',
        color: INK.navy,
        resolution: 2,
      })
      .setOrigin(0.5);
    this.paintButton();
    const buttonZone = scene.add.zone(392, 530, 176, 48);
    if (!this.poster) {
      buttonZone.setInteractive({ useHandCursor: true });
      buttonZone.on('pointerover', () => {
        this.hover = true;
        this.paintButton();
      });
      buttonZone.on('pointerout', () => {
        this.hover = false;
        this.paintButton();
      });
      buttonZone.on('pointerdown', () => {
        if (!this.matching) this.onFind();
      });
    }

    this.cursor = scene.add.image(300, ROW_Y[0]! + 36, 'pointer').setScale(0.72);

    const close = scene.add
      .text(PANEL.w - 28, 24, '×', {
        fontFamily: UI,
        fontSize: '28px',
        color: INK.muted,
        resolution: 2,
      })
      .setOrigin(0.5);
    if (!this.poster) {
      close.setInteractive({ useHandCursor: true });
      close.on('pointerdown', () => this.setOpen(false));
      close.on('pointerover', () => close.setColor('#ffffff'));
      close.on('pointerout', () => close.setColor(INK.muted));
    } else {
      close.setVisible(false);
    }

    this.root.add([
      bg,
      title,
      comp,
      ...headerTexts,
      this.rows,
      ...rowNodes,
      this.meter,
      this.pingText,
      pingLabel,
      this.spike,
      this.note,
      engine,
      this.queueText,
      this.waitText,
      this.buttonGfx,
      this.buttonLabel,
      buttonZone,
      this.cursor,
      close,
    ]);
    this.paintRows();
    this.drawMeter();

    this.tab = scene.add.container(0, 0);
    const tabBg = scene.add.graphics();
    tabBg.fillStyle(0x07101f, 0.94);
    tabBg.fillRoundedRect(0, 0, 210, 44, 10);
    tabBg.lineStyle(1.5, INK.teal, 0.9);
    tabBg.strokeRoundedRect(0, 0, 210, 44, 10);
    const tabLabel = scene.add
      .text(105, 22, 'SERVER SELECT', {
        fontFamily: DISPLAY,
        fontSize: '14px',
        fontStyle: '700',
        color: INK.text,
        resolution: 2,
      })
      .setOrigin(0.5);
    this.tab.add([tabBg, tabLabel]);
    this.tab.setSize(210, 44);
    this.tab.setInteractive({ useHandCursor: true });
    this.tab.on('pointerdown', () => this.setOpen(true));
    this.tab.setVisible(false);
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.root.setVisible(open);
    this.tab.setVisible(!open && !this.poster);
    this.onOpen(open);
  }

  choose(id: RegionId): void {
    this.selected = id;
    this.paintRows();
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    this.paintRows();
    this.note.setText(mode === 'classic' ? 'Matches the selected server.' : 'Higher than the server list.');
    this.queueText.setColor(mode === 'classic' ? INK.tealCss : INK.magentaCss);
  }

  setQueue(seconds: number, waiting: number): void {
    const whole = Math.max(0, Math.round(seconds));
    const text = `0:${whole.toString().padStart(2, '0')}`;
    this.queueText.setText(text);
    this.waitText.setText(`${waiting} waiting`);
  }

  setPingTarget(target: number): void {
    this.pingTarget = target;
  }

  pushPing(value: number): void {
    this.shownPing = value;
    this.samples.push(value);
    if (this.samples.length > 36) this.samples.shift();
    this.drawMeter();
  }

  get playerPing(): number {
    return this.shownPing;
  }

  get pingSamples(): readonly number[] {
    return this.samples;
  }

  setMatching(on: boolean): void {
    this.matching = on;
    this.buttonLabel.setText(on ? 'MATCHING…' : 'FIND MATCH');
    this.paintButton();
  }

  update(dt: number): void {
    this.time += dt;
    this.drawWaves();
    const row = REGION_IDS.indexOf(this.selected);
    const baseY = (ROW_Y[row] ?? 128) + 34;
    this.cursor.setY(baseY + 16 + Math.sin(this.time * 3) * 2);
    this.cursor.setX(360);

    this.shownPing += (this.pingTarget - this.shownPing) * Math.min(1, dt * 2.4);
    this.sampleAcc += dt;
    const hurry = Math.abs(this.pingTarget - this.shownPing) > 24 ? 0.04 : 0.12;
    if (this.sampleAcc >= hurry) {
      this.sampleAcc = 0;
      const jitter = (Math.random() - 0.5) * 6;
      this.samples.push(this.shownPing + jitter);
      if (this.samples.length > 36) this.samples.shift();
      this.drawMeter();
    }
  }

  private paintChrome(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x3ee0ff, 0.08);
    g.fillRoundedRect(-8, -8, PANEL.w + 16, PANEL.h + 16, 22);
    g.fillStyle(INK.panel, 0.94);
    g.fillRoundedRect(0, 0, PANEL.w, PANEL.h, 18);
    g.lineStyle(2, 0x6ae8ff, 0.95);
    g.strokeRoundedRect(0, 0, PANEL.w, PANEL.h, 18);
    g.lineStyle(1, 0xff2bd6, 0.45);
    g.strokeRoundedRect(6, 6, PANEL.w - 12, PANEL.h - 12, 14);
    g.lineStyle(2, 0x9af6ff, 0.8);
    const corners: Array<[number, number, number, number]> = [
      [14, 14, 1, 1],
      [PANEL.w - 14, 14, -1, 1],
      [14, PANEL.h - 14, 1, -1],
      [PANEL.w - 14, PANEL.h - 14, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      g.beginPath();
      g.moveTo(x, y + sy * 16);
      g.lineTo(x, y);
      g.lineTo(x + sx * 16, y);
      g.strokePath();
    }
  }

  private paintRows(): void {
    this.rows.clear();
    REGION_IDS.forEach((id, index) => {
      const y = ROW_Y[index] ?? 0;
      const hot = id === this.selected;
      const warn = id === 'apac' && this.mode === 'updated';
      if (hot || warn) {
        this.rows.fillStyle(warn && !hot ? 0xff4b6a : 0x3ee0ff, hot ? 0.1 : 0.06);
        this.rows.fillRoundedRect(16, y, PANEL.w - 32, ROW_H, 10);
        this.rows.lineStyle(2, warn && !hot ? 0xff4b6a : 0x3ee0ff, hot ? 0.95 : 0.55);
        this.rows.strokeRoundedRect(16, y, PANEL.w - 32, ROW_H, 10);
      }
    });
  }

  private paintBars(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    active: number,
    color: number,
  ): void {
    for (let i = 0; i < 4; i += 1) {
      const h = 8 + i * 5;
      g.fillStyle(i < active ? color : 0x243049, 1);
      g.fillRoundedRect(x + i * 8, y + 24 - h, 5, h, 1);
    }
  }

  private paintButton(): void {
    const x = 304;
    const y = 506;
    const w = 176;
    const h = 48;
    this.buttonGfx.clear();
    this.buttonGfx.fillStyle(this.hover && !this.matching ? 0xbffbff : 0x67e7ff, this.matching ? 0.55 : 1);
    this.buttonGfx.fillRoundedRect(x, y, w, h, 8);
    this.buttonGfx.fillStyle(0xffffff, 0.28);
    this.buttonGfx.fillRoundedRect(x, y, w, 14, { tl: 8, tr: 8, bl: 0, br: 0 });
  }

  private drawWaves(): void {
    REGION_IDS.forEach((id) => {
      const g = this.waves.get(id);
      if (!g) return;
      g.clear();
      const wild = id === 'apac' && this.mode === 'updated';
      const color = wild ? INK.bad : pingColor(REGIONS[id].ping);
      const amp = wild ? 10 : id === 'apac' ? 6 : id === 'eu' ? 5 : 3.5;
      g.lineStyle(2, color, 1);
      g.beginPath();
      const steps = 18;
      for (let i = 0; i <= steps; i += 1) {
        const x = (i / steps) * 72;
        const n =
          Math.sin(i * 0.85 + this.time * (wild ? 9 : 4)) * amp +
          Math.sin(i * 1.7 + this.time * (wild ? 13 : 2)) * amp * (wild ? 0.55 : 0.2);
        const y = 16 + n;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
    });
  }

  private drawMeter(): void {
    this.meter.clear();
    const x = 248;
    const y = 386;
    const w = 224;
    const h = 42;
    const value = this.samples[this.samples.length - 1] ?? this.shownPing;
    const color = pingColor(value);
    this.pingText.setText(`${Math.round(this.shownPing)}ms`).setColor(cssHex(pingColor(this.shownPing)));
    this.spike.setPosition(28 + this.pingText.width + 10, 402);
    this.spike.setVisible(this.shownPing >= 100);
    this.meter.lineStyle(1.5, color, 0.9);
    this.meter.beginPath();
    this.samples.forEach((sample, i) => {
      const px = x + (i / Math.max(1, this.samples.length - 1)) * w;
      const py = y + h - Math.max(0, Math.min(1, sample / 200)) * (h - 6) - 3;
      if (i === 0) this.meter.moveTo(px, py);
      else this.meter.lineTo(px, py);
    });
    this.meter.strokePath();
  }
}

export class MatchToggle {
  readonly root: Phaser.GameObjects.Container;
  on = false;
  private readonly knob: Phaser.GameObjects.Graphics;
  private readonly track: Phaser.GameObjects.Graphics;
  private readonly stateText: Phaser.GameObjects.Text;
  private readonly onChange: (on: boolean) => void;

  constructor(scene: Phaser.Scene, onChange: (on: boolean) => void) {
    this.onChange = onChange;
    this.root = scene.add.container(0, 0);
    const label = scene.add
      .text(0, 16, 'New matchmaking update', {
        fontFamily: UI,
        fontSize: '18px',
        fontStyle: '700',
        color: INK.text,
        resolution: 2,
      })
      .setOrigin(0, 0.5);
    this.stateText = scene.add
      .text(236, 16, 'OFF', {
        fontFamily: DISPLAY,
        fontSize: '13px',
        fontStyle: '700',
        color: INK.dim,
        resolution: 2,
      })
      .setOrigin(0, 0.5);
    this.track = scene.add.graphics();
    this.knob = scene.add.graphics();
    this.paint(false);
    const zone = scene.add.zone(170, 16, 340, 40);
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.set(!this.on));
    this.root.add([label, this.stateText, this.track, this.knob, zone]);
    this.root.setSize(340, 36);
  }

  set(on: boolean, silent = false): void {
    if (this.on === on) return;
    this.on = on;
    this.paint(true);
    if (!silent) this.onChange(on);
  }

  private paint(animate: boolean): void {
    this.track.clear();
    this.track.fillStyle(this.on ? 0xff2bd6 : 0x1a2238, 1);
    this.track.fillRoundedRect(278, 4, 56, 26, 13);
    this.track.lineStyle(1.5, this.on ? 0xff8ae4 : 0x3ee0ff, 0.9);
    this.track.strokeRoundedRect(278, 4, 56, 26, 13);
    const x = this.on ? 308 : 284;
    this.knob.clear();
    this.knob.fillStyle(0xf7fbff, 1);
    this.knob.fillCircle(x, 17, 9);
    this.stateText.setText(this.on ? 'ON' : 'OFF').setColor(this.on ? INK.magentaCss : INK.dim);
    if (!animate) this.knob.setPosition(0, 0);
  }
}

export class QueueCard {
  readonly root: Phaser.GameObjects.Container;
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly pingText: Phaser.GameObjects.Text;
  private readonly waitText: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Graphics;
  private readonly frame: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0);
    this.frame = scene.add.graphics();
    this.paintFrame(false);
    const q = scene.add
      .text(14, 10, 'QUEUE', {
        fontFamily: UI,
        fontSize: '12px',
        fontStyle: '700',
        color: INK.dim,
        letterSpacing: 1.2,
        resolution: 2,
      })
      .setOrigin(0, 0);
    const p = scene.add
      .text(150, 10, 'PLAYER PING', {
        fontFamily: UI,
        fontSize: '12px',
        fontStyle: '700',
        color: INK.dim,
        letterSpacing: 1,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.timeText = scene.add
      .text(14, 26, '0:16', {
        fontFamily: DISPLAY,
        fontSize: '28px',
        fontStyle: '700',
        color: INK.tealCss,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.pingText = scene.add
      .text(150, 26, '22ms', {
        fontFamily: DISPLAY,
        fontSize: '28px',
        fontStyle: '700',
        color: cssHex(INK.good),
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.waitText = scene.add
      .text(14, 62, '7 waiting', {
        fontFamily: UI,
        fontSize: '14px',
        fontStyle: '600',
        color: INK.muted,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.line = scene.add.graphics();
    this.root.add([this.frame, q, p, this.timeText, this.pingText, this.waitText, this.line]);
    this.root.setSize(280, 86);
  }

  render(seconds: number, waiting: number, ping: number, samples: readonly number[], hot: boolean): void {
    const whole = Math.max(0, Math.round(seconds));
    this.timeText.setText(`0:${whole.toString().padStart(2, '0')}`);
    this.timeText.setColor(hot ? INK.magentaCss : INK.tealCss);
    this.pingText.setText(`${Math.round(ping)}ms`).setColor(cssHex(pingColor(ping)));
    this.waitText.setText(hot ? `${waiting} waiting · wider net` : `${waiting} waiting`);
    this.paintFrame(hot);
    this.line.clear();
    const color = pingColor(ping);
    this.line.lineStyle(2, color, 0.95);
    this.line.beginPath();
    samples.forEach((sample, i) => {
      const x = 148 + (i / Math.max(1, samples.length - 1)) * 118;
      const y = 78 - Math.max(0, Math.min(1, sample / 200)) * 22;
      if (i === 0) this.line.moveTo(x, y);
      else this.line.lineTo(x, y);
    });
    this.line.strokePath();
  }

  private paintFrame(hot: boolean): void {
    this.frame.clear();
    this.frame.fillStyle(0x07101f, 0.82);
    this.frame.fillRoundedRect(0, 0, 280, 86, 12);
    this.frame.lineStyle(1.5, hot ? INK.bad : INK.teal, 0.85);
    this.frame.strokeRoundedRect(0, 0, 280, 86, 12);
  }
}

export class Toast {
  readonly root: Phaser.GameObjects.Container;
  private readonly text: Phaser.GameObjects.Text;
  private readonly bg: Phaser.GameObjects.Graphics;
  private hideTimer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0);
    this.bg = scene.add.graphics();
    this.text = scene.add
      .text(0, 0, '', {
        fontFamily: UI,
        fontSize: '18px',
        fontStyle: '700',
        color: INK.text,
        resolution: 2,
      })
      .setOrigin(0.5);
    this.root.add([this.bg, this.text]);
    this.root.setAlpha(0);
    this.root.setDepth(50);
  }

  show(scene: Phaser.Scene, message: string, tone: 'good' | 'bad' | 'info'): void {
    this.text.setText(message);
    const w = this.text.width + 36;
    const h = 36;
    const color = tone === 'bad' ? INK.bad : tone === 'good' ? INK.good : INK.teal;
    this.bg.clear();
    this.bg.fillStyle(0x070814, 0.9);
    this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    this.bg.lineStyle(1.5, color, 0.95);
    this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
    this.root.setAlpha(1);
    if (this.hideTimer) this.hideTimer.remove(false);
    this.hideTimer = scene.time.delayedCall(2800, () => {
      scene.tweens.add({ targets: this.root, alpha: 0, duration: 280 });
    });
  }
}
