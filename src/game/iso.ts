export const ISO = {
  ox: 318,
  oy: 118,
  hw: 40,
  hh: 22,
  cols: 9,
  rows: 7,
};

/** Top corner of an isometric cell. */
export function project(c: number, r: number): { x: number; y: number } {
  return {
    x: ISO.ox + (c - r) * ISO.hw,
    y: ISO.oy + (c + r) * ISO.hh,
  };
}

/** Center of a cell, where a character's feet sit. */
export function cellCenter(c: number, r: number): { x: number; y: number } {
  const top = project(c, r);
  return { x: top.x, y: top.y + ISO.hh };
}

export interface PodSpot {
  id: 'us' | 'eu' | 'apac';
  c: number;
  r: number;
  approachC: number;
  approachR: number;
}

export const POD_SPOTS: PodSpot[] = [
  { id: 'us', c: 1.15, r: 0.85, approachC: 1.9, approachR: 2.35 },
  { id: 'eu', c: 4.05, r: 0.55, approachC: 4.15, approachR: 2.15 },
  { id: 'apac', c: 6.95, r: 0.9, approachC: 6.35, approachR: 2.4 },
];

export function roamTarget(): { c: number; r: number } {
  return {
    c: 0.4 + Math.random() * 7.6,
    r: 2.45 + Math.random() * 3.05,
  };
}

export function queueSlot(index: number): { c: number; r: number } {
  const col = index % 4;
  const row = Math.floor(index / 4);
  return { c: 0.85 + col * 1.95, r: 3.55 + row * 1.45 };
}
