export const REGION_IDS = ['us', 'eu', 'apac'] as const;
export type RegionId = (typeof REGION_IDS)[number];
export type Mode = 'classic' | 'updated';

export interface RegionInfo {
  id: RegionId;
  name: string;
  city: string;
  ping: number;
  bars: number;
  flag: string;
  color: number;
}

export const REGIONS: Record<RegionId, RegionInfo> = {
  us: {
    id: 'us',
    name: 'US CENTRAL',
    city: 'Dallas',
    ping: 22,
    bars: 4,
    flag: 'flag-us',
    color: 0x3ee0ff,
  },
  eu: {
    id: 'eu',
    name: 'EU WEST',
    city: 'London',
    ping: 45,
    bars: 3,
    flag: 'flag-uk',
    color: 0xf0b429,
  },
  apac: {
    id: 'apac',
    name: 'APAC',
    city: 'Tokyo',
    ping: 160,
    bars: 2,
    flag: 'flag-jp',
    color: 0xff4b8a,
  },
};

export const INK = {
  bg: 0x07061a,
  panel: 0x07101f,
  text: '#f4f7ff',
  muted: '#93a0c4',
  dim: '#6d7898',
  teal: 0x3ee0ff,
  tealCss: '#3ee0ff',
  magenta: 0xff2bd6,
  magentaCss: '#ff4ad8',
  good: 0x2ef2c8,
  amber: 0xf0b429,
  bad: 0xff4b6a,
  navy: '#071018',
};

export const DISPLAY = '"Chakra Petch", sans-serif';
export const UI = '"Rajdhani", sans-serif';

export function pingColor(ms: number): number {
  if (ms < 40) return INK.good;
  if (ms < 100) return INK.amber;
  return INK.bad;
}

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function rollHome(roll: number): RegionId {
  if (roll < 0.6) return 'us';
  if (roll < 0.88) return 'eu';
  return 'apac';
}

export const PANEL = { w: 500, h: 590 };
export const WORLD = { w: 780, h: 520 };
