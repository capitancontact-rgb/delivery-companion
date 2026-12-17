// Único módulo que escribe en localStorage: preferencias, favoritos y estadísticas agregadas.
// Los códigos de pedido nunca llegan aquí.
import { PHRASES } from '../data/phrases';
import { QUICK } from '../data/quick';
import { createStore, type Store } from './store';

export type JpSize = 'normal' | 'grande' | 'muy-grande';

export interface Settings {
  voiceURI: string | null;
  allowRemoteVoice: boolean;
  normalRate: number;
  slowRate: number;
  showRomaji: boolean;
  jpSize: JpSize;
  /** Escritura japonesa visible en Japonés rápido. */
  quickShowJp: boolean;
}

export const RATE_LIMITS = {
  normalRate: { min: 0.7, max: 1.2 },
  slowRate: { min: 0.4, max: 0.7 },
} as const;

export const DEFAULT_SETTINGS: Settings = {
  voiceURI: null,
  allowRemoteVoice: false,
  normalRate: 0.9,
  slowRate: 0.65,
  showRomaji: true,
  jpSize: 'normal',
  quickShowJp: true,
};

export interface Stats {
  pronounced: number;
  codeExercises: number;
  codePassed: number;
  codeChars: number;
  codeCharsAccepted: number;
  phraseAnswers: number;
  phraseCorrect: number;
  simulations: number;
}

export const EMPTY_STATS: Stats = {
  pronounced: 0,
  codeExercises: 0,
  codePassed: 0,
  codeChars: 0,
  codeCharsAccepted: 0,
  phraseAnswers: 0,
  phraseCorrect: 0,
  simulations: 0,
};

const KEYS = { settings: 'dc.settings', favorites: 'dc.favorites', stats: 'dc.stats' } as const;

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Almacenamiento lleno o bloqueado: la aplicación sigue funcionando en memoria.
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function loadSettings(): Settings {
  const raw = read(KEYS.settings);
  if (!isRecord(raw)) return DEFAULT_SETTINGS;
  const rate = (key: 'normalRate' | 'slowRate') => {
    const v = raw[key];
    const { min, max } = RATE_LIMITS[key];
    return typeof v === 'number' && v >= min && v <= max ? v : DEFAULT_SETTINGS[key];
  };
  return {
    voiceURI: typeof raw.voiceURI === 'string' ? raw.voiceURI : null,
    allowRemoteVoice: raw.allowRemoteVoice === true,
    normalRate: rate('normalRate'),
    slowRate: rate('slowRate'),
    showRomaji: raw.showRomaji !== false,
    jpSize: raw.jpSize === 'grande' || raw.jpSize === 'muy-grande' ? raw.jpSize : 'normal',
    quickShowJp: raw.quickShowJp !== false,
  };
}

export function loadFavorites(): string[] {
  const raw = read(KEYS.favorites);
  return Array.isArray(raw) ? [...PHRASES, ...QUICK].filter((p) => raw.includes(p.id)).map((p) => p.id) : [];
}

export function loadStats(): Stats {
  const raw = read(KEYS.stats);
  const stats = { ...EMPTY_STATS };
  if (isRecord(raw)) {
    for (const key of Object.keys(stats) as (keyof Stats)[]) {
      const v = raw[key];
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0) stats[key] = v;
    }
  }
  return stats;
}

export const settingsStore: Store<Settings> = createStore(loadSettings());
export const favoritesStore: Store<string[]> = createStore(loadFavorites());
export const statsStore: Store<Stats> = createStore(loadStats());

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set({ ...settingsStore.get(), ...patch });
  write(KEYS.settings, settingsStore.get());
}

export function toggleFavorite(id: string): void {
  const current = favoritesStore.get();
  favoritesStore.set(current.includes(id) ? current.filter((f) => f !== id) : [...current, id]);
  write(KEYS.favorites, favoritesStore.get());
}

export function addStats(patch: Partial<Stats>): void {
  const next = { ...statsStore.get() };
  for (const key of Object.keys(patch) as (keyof Stats)[]) next[key] += patch[key] ?? 0;
  statsStore.set(next);
  write(KEYS.stats, next);
}

export const resetSettings = (): void => updateSettings(DEFAULT_SETTINGS);

export function resetStats(): void {
  statsStore.set(EMPTY_STATS);
  write(KEYS.stats, EMPTY_STATS);
}
