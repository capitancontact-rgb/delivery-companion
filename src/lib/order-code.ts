import { AMBIGUITIES, CHARS, DIGITS, LETTERS, type Ambiguity, type CharEntry } from '../data/alphabet';

export const MAX_CODE_LENGTH = 32;

export interface ParsedCode {
  /** Texto introducido, normalizado y en mayúsculas, con separadores y caracteres no válidos. */
  display: string;
  /** Solo los caracteres válidos, en su orden original. */
  entries: CharEntry[];
  /** Caracteres no compatibles encontrados, sin repetir. */
  invalid: string[];
  tooLong: boolean;
}

// Espacios y guiones de cualquier tipo. Incluye ー, que el teclado japonés escribe en lugar del guion.
const SEPARATOR = /[\s\-‐‑‒–—―−ー]/;

export function parseCode(input: string): ParsedCode {
  // Solo se pasan a mayúsculas a-z: toUpperCase() convertiría, por ejemplo, ß en SS.
  const display = input
    .normalize('NFKC')
    .replace(/[a-z]/g, (c) => c.toUpperCase())
    .trim();
  const entries: CharEntry[] = [];
  const invalid = new Set<string>();
  for (const char of display) {
    const entry = CHARS.get(char);
    if (entry) entries.push(entry);
    else if (!SEPARATOR.test(char)) invalid.add(char);
  }
  return { display, entries, invalid: [...invalid], tooLong: entries.length > MAX_CODE_LENGTH };
}

/** Nombre legible de un carácter no compatible, también si es invisible. */
export function describeChar(char: string): string {
  return /[\p{C}\p{Z}]/u.test(char)
    ? `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
    : char;
}

export const toRomaji = (entries: CharEntry[]): string =>
  entries.length ? `${entries.map((e) => e.romaji).join(', ')}.` : '';

/** Cadena japonesa: es también el único texto que se envía a la voz. */
export const toJapanese = (entries: CharEntry[]): string =>
  entries.length ? `${entries.map((e) => e.jp).join('、')}。` : '';

export function ambiguitiesIn(entries: CharEntry[]): Ambiguity[] {
  return AMBIGUITIES.filter((a) => entries.some((e) => a.chars.includes(e.char)));
}

export type CodeMode = 'numeros' | 'letras' | 'mixto';

export function generateCode(mode: CodeMode, length: number, random: () => number = Math.random): string {
  const pool = mode === 'numeros' ? DIGITS : mode === 'letras' ? LETTERS : [...DIGITS, ...LETTERS];
  return Array.from({ length }, () => pool[Math.floor(random() * pool.length)]!.char).join('');
}

export type PositionStatus = 'correct' | 'homophone' | 'similar' | 'wrong' | 'missing' | 'extra';

export interface PositionResult {
  expected: string | null;
  given: string | null;
  status: PositionStatus;
  note?: string;
}

export interface GradeResult {
  positions: PositionResult[];
  /** Posiciones aceptadas: correctas u homófonas (Q/9). */
  accepted: number;
  total: number;
  passed: boolean;
}

export function gradeAnswer(expected: string, answer: string): GradeResult {
  const given = parseCode(answer).entries.map((e) => e.char);
  const positions = Array.from({ length: Math.max(expected.length, given.length) }, (_, i): PositionResult => {
    const e = expected[i] ?? null;
    const g = given[i] ?? null;
    if (e === null) return { expected: e, given: g, status: 'extra' };
    if (g === null) return { expected: e, given: g, status: 'missing' };
    if (e === g) return { expected: e, given: g, status: 'correct' };
    const pair = AMBIGUITIES.find((a) => a.chars.includes(e) && a.chars.includes(g));
    if (!pair) return { expected: e, given: g, status: 'wrong' };
    return { expected: e, given: g, status: pair.homophone ? 'homophone' : 'similar', note: pair.note };
  });
  const accepted = positions.filter((p) => p.status === 'correct' || p.status === 'homophone').length;
  return { positions, accepted, total: expected.length, passed: accepted === positions.length };
}
