import { REGIONS, type Mode, type RegionId } from './theme.ts';

export interface RoutePlan {
  region: RegionId;
  ping: number;
  cross: boolean;
}

/**
 * Illustrative routing only.
 * Classic keeps the squad on the server the visitor selected.
 * The "update" shortens the queue and peels some nearby players onto a far region.
 */
export function planRoute(mode: Mode, home: RegionId, selected: RegionId, roll: number): RoutePlan {
  const peel = mode === 'updated' && home !== 'apac' && roll < 0.62;
  if (peel) {
    const ping = 164 + Math.floor(roll * 36);
    return { region: 'apac', ping, cross: true };
  }
  const ping = REGIONS[selected].ping + Math.round((roll - 0.5) * 3);
  const cross = selected !== home && REGIONS[selected].ping >= 100;
  return { region: selected, ping, cross };
}

export function expectedPing(mode: Mode, selected: RegionId): number {
  const local = REGIONS[selected].ping;
  if (mode === 'classic') return local;
  if (selected === 'apac') return local + 8;
  return Math.round(local * 0.35 + 176 * 0.65);
}

export function queueSeconds(mode: Mode): number {
  return mode === 'classic' ? 16 : 4;
}

export function queueLength(mode: Mode): number {
  return mode === 'classic' ? 7 : 2;
}
