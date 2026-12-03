import { SAVE_KEY } from '../constants';

export interface Settings {
  music: number;
  sfx: number;
  autoAim: boolean;
  shake: boolean;
  damageNumbers: boolean;
  touch: boolean;
}

const DEFAULTS: Settings = {
  music: 0.55,
  sfx: 0.7,
  autoAim: false,
  shake: true,
  damageNumbers: true,
  touch: false,
};

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULTS, touch: isTouchDevice() };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULTS, ...parsed, touch: parsed.touch ?? isTouchDevice() };
  } catch {
    return { ...DEFAULTS, touch: isTouchDevice() };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(settings));
  } catch {
    /* storage may be unavailable */
  }
}

export const defaultSettings = DEFAULTS;