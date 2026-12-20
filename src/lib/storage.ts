// Único módulo que escribe en localStorage: preferencias, favoritos y estadísticas agregadas.
// Los códigos de pedido nunca llegan aquí.
import { KNOWN_IDS, listenCopies } from '../data/catalog';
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

const KEYS = {
  settings: 'dc.settings',
  favorites: 'dc.favorites',
  stats: 'dc.stats',
  listen: 'dc.listen',
  recognition: 'dc.recognition',
  listenLimit: 'dc.listenLimit',
} as const;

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
  return Array.isArray(raw) ? KNOWN_IDS.filter((id) => raw.includes(id)) : [];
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
  // En Favoritas una frase repetida sale una sola vez: al quitarla se quita también su copia de «Qué oír».
  const removed = [id, ...listenCopies(id)];
  favoritesStore.set(current.includes(id) ? current.filter((f) => !removed.includes(f)) : [...current, id]);
  write(KEYS.favorites, favoritesStore.get());
}

export function addStats(patch: Partial<Stats>): void {
  const next = { ...statsStore.get() };
  for (const key of Object.keys(patch) as (keyof Stats)[]) next[key] += patch[key] ?? 0;
  statsStore.set(next);
  write(KEYS.stats, next);
}

export function resetSettings(): void {
  updateSettings(DEFAULT_SETTINGS);
  updateListen({ rates: DEFAULT_LISTEN.rates });
  updateListenLimit(DEFAULT_LISTEN_LIMIT);
}

export function resetStats(): void {
  statsStore.set(EMPTY_STATS);
  write(KEYS.stats, EMPTY_STATS);
  updateListen({ answers: 0, correct: 0, sessions: 0 });
}

// --- Escucha real: velocidades propias y totales. No cambia las velocidades globales. ---

export type ListenLevel = 'lento' | 'normal' | 'fluido';

export interface ListenData {
  rates: Record<ListenLevel, number>;
  answers: number;
  correct: number;
  sessions: number;
}

export const LISTEN_RATE_LIMITS = { min: 0.5, max: 1.3 } as const;

export const DEFAULT_LISTEN: ListenData = {
  rates: { lento: 0.7, normal: 0.9, fluido: 1.05 },
  answers: 0,
  correct: 0,
  sessions: 0,
};

export function loadListen(): ListenData {
  const raw = read(KEYS.listen);
  if (!isRecord(raw)) return DEFAULT_LISTEN;
  const rates = isRecord(raw.rates) ? raw.rates : {};
  const rate = (level: ListenLevel) => {
    const v = rates[level];
    return typeof v === 'number' && v >= LISTEN_RATE_LIMITS.min && v <= LISTEN_RATE_LIMITS.max ? v : DEFAULT_LISTEN.rates[level];
  };
  const count = (key: 'answers' | 'correct' | 'sessions') => {
    const v = raw[key];
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0;
  };
  return {
    rates: { lento: rate('lento'), normal: rate('normal'), fluido: rate('fluido') },
    answers: count('answers'),
    correct: Math.min(count('correct'), count('answers')),
    sessions: count('sessions'),
  };
}

export const listenStore: Store<ListenData> = createStore(loadListen());

export function updateListen(patch: Partial<ListenData>): void {
  listenStore.set({ ...listenStore.get(), ...patch });
  write(KEYS.listen, listenStore.get());
}

// --- Duración máxima de la escucha, en segundos. 120 es la parada manual con límite de seguridad. ---

export const LISTEN_LIMITS = [15, 30, 60, 120] as const;
export type ListenLimit = (typeof LISTEN_LIMITS)[number];
export const DEFAULT_LISTEN_LIMIT: ListenLimit = 30;

export function loadListenLimit(): ListenLimit {
  const raw = read(KEYS.listenLimit);
  return LISTEN_LIMITS.find((n) => n === raw) ?? DEFAULT_LISTEN_LIMIT;
}

export const listenLimitStore: Store<ListenLimit> = createStore(loadListenLimit());

export function updateListenLimit(limit: ListenLimit): void {
  listenLimitStore.set(limit);
  write(KEYS.listenLimit, limit);
}

// --- Última prueba técnica del reconocimiento: solo el resultado, nunca el texto ni el audio. ---

export interface RecognitionTest {
  at: string;
  mode: 'local' | 'remota';
  outcome: string;
  ms?: number;
  /** Cortes del navegador durante la sesión, y cuándo y por qué fue el primero. */
  cuts?: number;
  firstCutMs?: number;
  firstCutCause?: string;
}

export function loadRecognitionTest(): RecognitionTest | null {
  const raw = read(KEYS.recognition);
  if (!isRecord(raw) || typeof raw.at !== 'string' || typeof raw.outcome !== 'string') return null;
  if (raw.mode !== 'local' && raw.mode !== 'remota') return null;
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
  return {
    at: raw.at,
    mode: raw.mode,
    outcome: raw.outcome,
    ms: num(raw.ms),
    cuts: num(raw.cuts),
    firstCutMs: num(raw.firstCutMs),
    firstCutCause: typeof raw.firstCutCause === 'string' ? raw.firstCutCause : undefined,
  };
}

export const recognitionTestStore: Store<RecognitionTest | null> = createStore(loadRecognitionTest());

export function saveRecognitionTest(test: RecognitionTest | null): void {
  recognitionTestStore.set(test);
  if (test) write(KEYS.recognition, test);
  else {
    try {
      localStorage.removeItem(KEYS.recognition);
    } catch {
      // Sin acceso al almacenamiento: no hay nada que borrar.
    }
  }
}
