import Phaser from 'phaser';

export interface Look {
  skin: string;
  skinDeep: string;
  hair: 'afro' | 'short' | 'bun' | 'puff' | 'cap';
  hairColor: string;
  jacket: string;
  collar: string;
  pants: string;
  shoe: string;
  sole: string;
  accent: string;
}

export const LOOKS: Look[] = [
  {
    skin: '#8d5a3c',
    skinDeep: '#5c3826',
    hair: 'afro',
    hairColor: '#140e0c',
    jacket: '#f4f6fb',
    collar: '#ffc14a',
    pants: '#1b2130',
    shoe: '#f7f8fc',
    sole: '#ff7a2f',
    accent: '#ff2bd6',
  },
  {
    skin: '#4a2c22',
    skinDeep: '#2c1814',
    hair: 'short',
    hairColor: '#120e0c',
    jacket: '#12343c',
    collar: '#3ee0ff',
    pants: '#141820',
    shoe: '#d8fff8',
    sole: '#14c8d4',
    accent: '#3ee0ff',
  },
  {
    skin: '#c48b62',
    skinDeep: '#8d5d40',
    hair: 'bun',
    hairColor: '#2a120f',
    jacket: '#3a1238',
    collar: '#ff4ad8',
    pants: '#221828',
    shoe: '#ffe6f6',
    sole: '#ff2bd6',
    accent: '#ff7ad8',
  },
  {
    skin: '#e0b08a',
    skinDeep: '#a8724e',
    hair: 'cap',
    hairColor: '#1a120c',
    jacket: '#3a2a12',
    collar: '#f0b429',
    pants: '#241c14',
    shoe: '#fff6e4',
    sole: '#f0b429',
    accent: '#ffd36a',
  },
  {
    skin: '#6b3e2e',
    skinDeep: '#3e241c',
    hair: 'puff',
    hairColor: '#1a1018',
    jacket: '#f2f1f6',
    collar: '#ff4ad8',
    pants: '#1a1c28',
    shoe: '#ffffff',
    sole: '#ff4b6a',
    accent: '#ff4ad8',
  },
  {
    skin: '#3c241c',
    skinDeep: '#241410',
    hair: 'short',
    hairColor: '#0e0c10',
    jacket: '#101826',
    collar: '#9af6ff',
    pants: '#12141c',
    shoe: '#e8fbff',
    sole: '#3ee0ff',
    accent: '#3ee0ff',
  },
];

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRound(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
): void {
  rounded(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function afro(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  const bumps: Array<[number, number, number]> = [
    [0, 0.05, 0.92],
    [-0.62, 0.12, 0.58],
    [0.62, 0.1, 0.58],
    [-0.38, -0.55, 0.52],
    [0.4, -0.52, 0.52],
    [0, -0.22, 0.78],
  ];
  ctx.fillStyle = color;
  for (const [ox, oy, s] of bumps) {
    ctx.beginPath();
    ctx.arc(x + ox * r, y + oy * r, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintPilot(ctx: CanvasRenderingContext2D, look: Look, frame: number): void {
  const w = 128;
  const h = 168;
  ctx.clearRect(0, 0, w, h);
  const cx = 64;
  const spread = frame === 0 ? 8 : 16;
  const arm = frame === 0 ? -3 : 3;

  const leg = (x: number) => {
    fillRound(ctx, x, 108, 16, 36, 6, look.pants);
    fillRound(ctx, x - 2, 138, 22, 12, 4, look.shoe);
    fillRound(ctx, x - 2, 146, 22, 5, 2, look.sole);
  };
  leg(cx - spread - 14);
  leg(cx + spread - 2);

  fillRound(ctx, cx - 22 + arm, 78, 12, 32, 5, look.jacket);
  fillRound(ctx, cx + 10 - arm, 78, 12, 32, 5, look.jacket);
  fillRound(ctx, cx - 22 + arm, 102, 12, 10, 3, '#1a1d27');
  fillRound(ctx, cx + 10 - arm, 102, 12, 10, 3, '#1a1d27');

  fillRound(ctx, cx - 20, 74, 40, 44, 12, look.jacket);
  fillRound(ctx, cx - 10, 74, 20, 10, 3, look.collar);
  ctx.fillStyle = look.accent;
  ctx.fillRect(cx - 20, 96, 4, 18);

  if (look.hair === 'afro') afro(ctx, cx, 46, 28, look.hairColor);
  if (look.hair === 'puff') afro(ctx, cx, 42, 22, look.hairColor);

  ctx.beginPath();
  ctx.ellipse(cx, 52, 16, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = look.skin;
  ctx.fill();

  if (look.hair === 'short') {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, 42, 16, 10, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  if (look.hair === 'bun') {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(cx, 30, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, 42, 16, 9, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  if (look.hair === 'cap') {
    fillRound(ctx, cx - 18, 34, 36, 10, 4, '#202433');
    ctx.fillStyle = look.accent;
    ctx.fillRect(cx - 18, 42, 36, 3);
  }
  if (look.hair === 'afro' || look.hair === 'puff') {
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(cx - 14, 48, 7, 0, Math.PI * 2);
    ctx.arc(cx + 14, 48, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#140e0c';
  ctx.fillRect(cx - 8, 50, 3, 3);
  ctx.fillRect(cx + 4, 50, 3, 3);

  ctx.fillStyle = look.accent;
  ctx.beginPath();
  ctx.arc(cx, 86, 3.5, 0, Math.PI * 2);
  ctx.fill();
}


function paintFlag(ctx: CanvasRenderingContext2D, kind: 'us' | 'uk' | 'jp'): void {
  const w = 72;
  const h = 48;
  ctx.clearRect(0, 0, w, h);
  rounded(ctx, 1, 1, w - 2, h - 2, 4);
  ctx.save();
  ctx.clip();
  if (kind === 'us') {
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#c0392b' : '#f4f6fb';
      ctx.fillRect(0, i * (h / 7), w, h / 7 + 1);
    }
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(0, 0, 32, 26);
    ctx.fillStyle = '#f4f6fb';
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        ctx.fillRect(4 + x * 7, 4 + y * 7, 2, 2);
      }
    }
  } else if (kind === 'uk') {
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f6fb';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, h);
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, h);
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();
    ctx.fillStyle = '#f4f6fb';
    ctx.fillRect(w / 2 - 7, 0, 14, h);
    ctx.fillRect(0, h / 2 - 7, w, 14);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(w / 2 - 4, 0, 8, h);
    ctx.fillRect(0, h / 2 - 4, w, 8);
  } else {
    ctx.fillStyle = '#f4f6fb';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  rounded(ctx, 1, 1, w - 2, h - 2, 4);
  ctx.stroke();
}

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  texture.refresh();
}

export function buildTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, 'mote', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  makeCanvas(scene, 'shadow', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.7)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  makeCanvas(scene, 'beam', 80, 320, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(52, 0);
    ctx.lineTo(80, 320);
    ctx.lineTo(0, 320);
    ctx.closePath();
    ctx.fill();
  });

  makeCanvas(scene, 'vignette', 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 150);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  makeCanvas(scene, 'pointer', 40, 48, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.lineTo(4, 34);
    ctx.lineTo(12, 26);
    ctx.lineTo(18, 42);
    ctx.lineTo(24, 39);
    ctx.lineTo(18, 24);
    ctx.lineTo(30, 24);
    ctx.closePath();
    ctx.fillStyle = '#f7fbff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#071018';
    ctx.stroke();
  });

  paintFlagNamed(scene, 'flag-us', 'us');
  paintFlagNamed(scene, 'flag-uk', 'uk');
  paintFlagNamed(scene, 'flag-jp', 'jp');

  LOOKS.forEach((look, index) => {
    makeCanvas(scene, `pilot-${index}-0`, 128, 168, (ctx) => paintPilot(ctx, look, 0));
    makeCanvas(scene, `pilot-${index}-1`, 128, 168, (ctx) => paintPilot(ctx, look, 1));
  });
}

function paintFlagNamed(scene: Phaser.Scene, key: string, kind: 'us' | 'uk' | 'jp'): void {
  makeCanvas(scene, key, 72, 48, (ctx) => paintFlag(ctx, kind));
}
