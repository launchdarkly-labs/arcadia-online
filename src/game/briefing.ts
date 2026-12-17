import Phaser from 'phaser';
import { DISPLAY, UI } from './theme.ts';

export const BRIEFING_TEXT =
  "Welcome to Arcadia Online, a fictional game lobby. Each player is a person waiting for a match, and the glowing pods are game servers in Dallas, London, and Tokyo. The New matchmaking update toggle stands in for a code change that's just been deployed. Turn it on to see queues get shorter while some players get sent to a faraway region and their ping spikes. A change can look like a win on one metric and still hurt players somewhere else.";

export type TailSide = 'left' | 'up' | 'none';

const PAD_X = 18;
const PAD_TOP = 14;
const HEADER_H = 22;
const PAD_BOTTOM = 16;
const CPS = 85;
const FONT_WEIGHT = '600';

let measureCtx: CanvasRenderingContext2D | null = null;

function measure(text: string, size: number): number {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * size * 0.45;
  measureCtx.font = `${FONT_WEIGHT} ${size}px ${UI}`;
  return measureCtx.measureText(text).width;
}

/**
 * Greedy wrap that only swaps spaces for newlines, so the wrapped string has the same
 * length as the source and a typewriter index maps 1:1 across re-wraps on resize.
 */
function wrap(text: string, size: number, width: number): string {
  const words = text.split(' ');
  let out = '';
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, size) > width) {
      out += `${line}\n`;
      line = word;
    } else {
      line = next;
    }
  }
  return out + line;
}

/** Narration dialog for the title screen. Typewriter reveal; click to finish, × to dismiss. */
export class Briefing {
  readonly root: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly header: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly close: Phaser.GameObjects.Text;
  private readonly hit: Phaser.GameObjects.Zone;
  private wrapped = BRIEFING_TEXT;
  private shown = 0;
  private startedAt = -1;
  private boxW = 300;
  private boxH = 160;
  private closed = false;

  private readonly onClose: () => void;

  constructor(scene: Phaser.Scene, instant: boolean, onClose: () => void) {
    this.onClose = onClose;
    this.root = scene.add.container(0, 0);
    this.bg = scene.add.graphics();
    this.header = scene.add
      .text(PAD_X, PAD_TOP, 'BRIEFING', {
        fontFamily: DISPLAY,
        fontSize: '12px',
        fontStyle: '700',
        color: '#ff8fe6',
        letterSpacing: 2,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.body = scene.add
      .text(PAD_X, PAD_TOP + HEADER_H, '', {
        fontFamily: UI,
        fontSize: '16px',
        fontStyle: FONT_WEIGHT,
        color: '#e6ecff',
        lineSpacing: 2,
        resolution: 2,
      })
      .setOrigin(0, 0);
    this.hit = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0);
    this.hit.setInteractive();
    this.hit.on('pointerdown', () => this.skip());
    this.close = scene.add
      .text(0, PAD_TOP - 6, '×', {
        fontFamily: UI,
        fontSize: '24px',
        fontStyle: '700',
        color: '#93a0c4',
        resolution: 2,
      })
      .setOrigin(1, 0)
      .setPadding(8, 0, 4, 4)
      .setInteractive({ useHandCursor: true });
    this.close.on('pointerover', () => this.close.setColor('#ffffff'));
    this.close.on('pointerout', () => this.close.setColor('#93a0c4'));
    this.close.on('pointerdown', () => this.dismiss());
    this.root.add([this.bg, this.header, this.body, this.hit, this.close]);
    this.root.setName('briefing');
    this.shown = instant ? BRIEFING_TEXT.length : 0;
  }

  get done(): boolean {
    return this.shown >= BRIEFING_TEXT.length;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  get height(): number {
    return this.boxH;
  }

  /** Height the bubble would need at this width and font size (measured with the real text object). */
  measureHeight(width: number, size: number): number {
    const current = this.body.text;
    const currentSize = this.body.style.fontSize;
    this.body.setFontSize(size);
    this.body.setText(wrap(BRIEFING_TEXT, size, width - PAD_X * 2));
    const textH = this.body.height;
    this.body.setFontSize(currentSize);
    this.body.setText(current);
    return Math.ceil(PAD_TOP + HEADER_H + textH + PAD_BOTTOM);
  }

  /** Largest font size (16 down to 12) that fits in maxH. */
  fit(width: number, maxH: number): number {
    for (const size of [16, 15, 14, 13]) {
      if (this.measureHeight(width, size) <= maxH) return size;
    }
    return 12;
  }

  place(x: number, y: number, width: number, size: number, tail: TailSide, tailAt: number): void {
    this.boxW = width;
    this.wrapped = wrap(BRIEFING_TEXT, size, width - PAD_X * 2);
    this.body.setFontSize(size);
    this.body.setText(this.wrapped);
    this.boxH = Math.ceil(PAD_TOP + HEADER_H + this.body.height + PAD_BOTTOM);
    this.body.setText(this.wrapped.slice(0, this.shown));
    this.root.setPosition(x, y);
    this.close.setPosition(width - 8, PAD_TOP - 8);
    this.hit.setSize(width, this.boxH);
    if (this.hit.input) this.hit.input.hitArea.setTo(0, 0, width, this.boxH);
    this.draw(tail, tailAt);
  }

  update(): void {
    if (this.closed || this.done) return;
    // Wall-clock based so a slow frame rate (Phaser caps delta) cannot stretch the reveal.
    const now = performance.now();
    if (this.startedAt < 0) this.startedAt = now;
    const next = Math.min(BRIEFING_TEXT.length, Math.floor(((now - this.startedAt) / 1000) * CPS));
    if (next === this.shown) return;
    this.shown = next;
    this.body.setText(this.wrapped.slice(0, this.shown));
  }

  skip(): void {
    this.shown = BRIEFING_TEXT.length;
    this.body.setText(this.wrapped);
  }

  dismiss(): void {
    if (this.closed) return;
    this.closed = true;
    this.skip();
    this.root.setVisible(false);
    this.onClose();
  }

  private draw(tail: TailSide, tailAt: number): void {
    const g = this.bg;
    const w = this.boxW;
    const h = this.boxH;
    g.clear();
    // Soft magenta halo.
    g.fillStyle(0xff2bd6, 0.08);
    g.fillRoundedRect(-4, -4, w + 8, h + 8, 16);
    g.fillStyle(0x070814, 0.92);
    g.fillRoundedRect(0, 0, w, h, 12);
    g.lineStyle(1.5, 0x3ee0ff, 0.85);
    g.strokeRoundedRect(0, 0, w, h, 12);
    // Accent bar beside the header.
    g.fillStyle(0xff2bd6, 0.95);
    g.fillRoundedRect(0, PAD_TOP + 1, 4, 14, { tl: 0, bl: 0, tr: 2, br: 2 });
    g.lineStyle(1, 0x3ee0ff, 0.22);
    g.lineBetween(PAD_X, PAD_TOP + HEADER_H - 3, w - PAD_X, PAD_TOP + HEADER_H - 3);

    if (tail === 'left') {
      const t = Phaser.Math.Clamp(tailAt, 22, h - 22);
      g.fillStyle(0x070814, 0.92);
      g.fillTriangle(1, t - 10, -14, t, 1, t + 10);
      g.lineStyle(1.5, 0x3ee0ff, 0.85);
      g.lineBetween(0, t - 10, -14, t);
      g.lineBetween(-14, t, 0, t + 10);
    } else if (tail === 'up') {
      const t = Phaser.Math.Clamp(tailAt, 24, w - 24);
      g.fillStyle(0x070814, 0.92);
      g.fillTriangle(t - 10, 1, t, -14, t + 10, 1);
      g.lineStyle(1.5, 0x3ee0ff, 0.85);
      g.lineBetween(t - 10, 0, t, -14);
      g.lineBetween(t, -14, t + 10, 0);
    }
  }
}
