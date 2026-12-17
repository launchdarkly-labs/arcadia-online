import type { RegionId } from './theme.ts';

export interface ArcadiaBridge {
  enter: () => void;
  toggle: () => void;
  find: () => void;
  select: (id: RegionId) => void;
  mode: () => string;
}

declare global {
  interface Window {
    __arcadia?: ArcadiaBridge;
  }
}

export function setBridge(bridge: ArcadiaBridge | undefined): void {
  if (bridge) window.__arcadia = bridge;
  else delete window.__arcadia;
}
