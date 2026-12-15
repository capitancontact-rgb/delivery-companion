import { describe, expect, it } from 'vitest';
import { CHARS, DIGITS, LETTERS } from '../src/data/alphabet';
import {
  ambiguitiesIn,
  describeChar,
  generateCode,
  gradeAnswer,
  MAX_CODE_LENGTH,
  parseCode,
  toJapanese,
  toRomaji,
} from '../src/lib/order-code';

const chars = (input: string) =>
  parseCode(input)
    .entries.map((e) => e.char)
    .join('');
const jp = (input: string) => toJapanese(parseCode(input).entries);
const romaji = (input: string) => toRomaji(parseCode(input).entries);

describe('conversor de códigos', () => {
  it('tiene 36 caracteres', () => {
    expect(DIGITS).toHaveLength(10);
    expect(LETTERS).toHaveLength(26);
    expect([...CHARS.keys()].join('')).toBe('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  });

  it('convierte A7B29', () => {
    expect(romaji('A7B29')).toBe('ē, nana, bī, ni, kyū.');
    expect(jp('A7B29')).toBe('エー、ナナ、ビー、ニ、キュウ。');
  });

  it('conserva los ceros iniciales y lee dígito a dígito', () => {
    expect(chars('0042')).toBe('0042');
    expect(jp('0042')).toBe('ゼロ、ゼロ、ヨン、ニ。');
    expect(jp('100')).toBe('イチ、ゼロ、ゼロ。');
  });

  it('nunca envía letras latinas ni cifras a la voz', () => {
    expect(jp([...CHARS.keys()].slice(0, 32).join(''))).not.toMatch(/[0-9A-Za-z]/);
    expect(jp('WXYZ')).not.toMatch(/[0-9A-Za-z]/);
  });

  it.each([
    ['abc123', 'ABC123'],
    ['Q9O0', 'Q9O0'],
    ['BDVMN', 'BDVMN'],
    ['Ａ７Ｂ２９', 'A7B29'],
    ['ａｂ－１', 'AB1'],
    [' A7 B29 ', 'A7B29'],
    ['A7-B2–9', 'A7B29'],
    ['A7ーB29', 'A7B29'],
    ['Z', 'Z'],
  ])('normaliza %s conservando el orden', (input, expected) => {
    expect(chars(input)).toBe(expected);
    expect(parseCode(input).invalid).toEqual([]);
  });

  it('acepta una entrada vacía', () => {
    expect(parseCode('')).toEqual({ display: '', entries: [], invalid: [], tooLong: false });
    expect(jp('')).toBe('');
    expect(chars(' - ')).toBe('');
  });

  it('avisa de los caracteres no compatibles sin ocultarlos', () => {
    const parsed = parseCode('#A7ñ#ß');
    expect(parsed.invalid).toEqual(['#', 'ñ', 'ß']);
    expect(parsed.display).toBe('#A7ñ#ß');
    expect(chars('#A7ñ#ß')).toBe('A7');
    expect(describeChar('​')).toBe('U+200B');
  });

  it('admite 32 caracteres y avisa a partir de 33', () => {
    expect(parseCode('A'.repeat(MAX_CODE_LENGTH)).tooLong).toBe(false);
    expect(parseCode('AB-'.repeat(16)).tooLong).toBe(false);
    expect(parseCode('A'.repeat(MAX_CODE_LENGTH + 1)).tooLong).toBe(true);
  });

  it('detecta ambigüedades', () => {
    const groups = (c: string) => ambiguitiesIn(parseCode(c).entries).map((a) => a.chars.join(''));
    expect(groups('Q')).toEqual(['Q9']);
    expect(groups('BDVMN')).toEqual(['BDV', 'MN']);
    expect(groups('A7')).toEqual([]);
  });
});

describe('generador', () => {
  it.each([
    ['numeros', /^[0-9]+$/],
    ['letras', /^[A-Z]+$/],
    ['mixto', /^[0-9A-Z]+$/],
  ] as const)('solo produce caracteres válidos: %s', (mode, pattern) => {
    for (let length = 3; length <= 8; length++) {
      for (let i = 0; i < 200; i++) {
        const code = generateCode(mode, length);
        expect(code).toHaveLength(length);
        expect(code).toMatch(pattern);
      }
    }
  });

  it('respeta los extremos del azar', () => {
    expect(generateCode('mixto', 3, () => 0)).toBe('000');
    expect(generateCode('mixto', 3, () => 0.999999)).toBe('ZZZ');
  });
});

describe('corrección de ejercicios', () => {
  const statuses = (expected: string, answer: string) =>
    gradeAnswer(expected, answer).positions.map((p) => p.status);

  it('acepta la respuesta exacta, también en minúsculas o con separadores', () => {
    expect(gradeAnswer('A7B29', 'a7-b29')).toMatchObject({ passed: true, accepted: 5, total: 5 });
  });

  it('señala errores por posición', () => {
    expect(statuses('A7B29', 'A1B29')).toEqual(['correct', 'wrong', 'correct', 'correct', 'correct']);
    expect(gradeAnswer('A7B29', 'A1B29')).toMatchObject({ passed: false, accepted: 4 });
  });

  it('no penaliza Q/9 en ningún sentido', () => {
    expect(statuses('Q9A', '9QA')).toEqual(['homophone', 'homophone', 'correct']);
    expect(gradeAnswer('Q9A', '9QA').passed).toBe(true);
  });

  it('explica las confusiones cercanas sin darlas por buenas', () => {
    const result = gradeAnswer('BMG0', 'DNJO');
    expect(result.positions.every((p) => p.status === 'similar' && p.note)).toBe(true);
    expect(result.passed).toBe(false);
  });

  it('señala caracteres que faltan o sobran', () => {
    expect(statuses('ABC', 'AB')).toEqual(['correct', 'correct', 'missing']);
    expect(statuses('ABC', 'ABCD')).toEqual(['correct', 'correct', 'correct', 'extra']);
    expect(gradeAnswer('ABC', 'ABCD').passed).toBe(false);
  });
});
