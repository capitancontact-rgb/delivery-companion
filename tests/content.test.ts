import { describe, expect, it } from 'vitest';
import { NEAR_SYNONYMS, PHRASES } from '../src/data/phrases';
import { SCENARIOS } from '../src/data/scenarios';
import { makeQuestion } from '../src/lib/quiz';

describe('biblioteca de frases', () => {
  const count = (prefix: string) => PHRASES.filter((p) => p.id.startsWith(prefix)).length;

  it('tiene 38 frases y 15 respuestas, con identificadores únicos', () => {
    expect([count('R'), count('C'), count('I'), count('H')]).toEqual([12, 12, 14, 15]);
    expect(PHRASES.filter((p) => p.kind === 'decir')).toHaveLength(38);
    expect(new Set(PHRASES.map((p) => p.id)).size).toBe(53);
  });

  it('tiene los campos completos y en el alfabeto correcto', () => {
    for (const p of PHRASES) {
      expect(p.title && p.es, p.id).toBeTruthy();
      expect(p.jp, p.id).toMatch(/[぀-ヿ一-鿿]/);
      expect(p.jp, p.id).toMatch(/[。？]$/);
      expect(p.romaji, p.id).toMatch(/^[A-ZŌŪĪ][a-zāīūēō' ,.\-A-ZŌŪĪ]*[.?]$/);
      expect(p.jp.endsWith('？'), p.id).toBe(p.romaji.endsWith('?'));
      expect(p.es.endsWith('?'), p.id).toBe(p.jp.endsWith('？'));
    }
  });
});

describe('ejercicio de frases', () => {
  it('ofrece tres significados distintos y uno correcto', () => {
    for (let i = 0; i < 2000; i++) {
      const { target, options } = makeQuestion('R01');
      expect(target.id).not.toBe('R01');
      expect(options).toHaveLength(3);
      expect(options).toContain(target);
      expect(new Set(options.map((o) => o.es)).size).toBe(3);
      expect(new Set(options.map((o) => o.jp)).size).toBe(3);
      for (const group of NEAR_SYNONYMS) {
        expect(options.filter((o) => group.includes(o.id)).length).toBeLessThan(2);
      }
    }
  });
});

describe('simulaciones', () => {
  it('reproducen los diálogos previstos', () => {
    const dialogues = SCENARIOS.map((s) => s.turns.flatMap((t) => [...t.heard, t.reply].map((l) => l.jp)));
    expect(dialogues).toEqual([
      ['ウーバーイーツです。', '番号を教えてください。', '注文番号はこちらです。', 'こちらです。', 'ありがとうございます。'],
      ['ウーバーイーツです。', 'まだできていません。', 'あと何分くらいですか？', '5分くらいです。', 'わかりました。待っています。'],
      ['画面を見せてください。', '注文番号はこちらです。', '受け取りの確認をお願いします。', '受け取りを確認します。', 'ありがとうございます。'],
      ['ウーバーイーツの配達員です。', '建物の入口にいます。', '二階です。', '今降りていきます。', 'ありがとうございます。'],
      ['日本語は話せますか？', '日本語は少ししか話せません。', 'もう少しゆっくり話していただけますか？', 'はい、わかりました。', 'ありがとうございます。'],
    ]);
  });

  it('no repiten la respuesta correcta entre las incorrectas', () => {
    for (const t of SCENARIOS.flatMap((s) => s.turns)) {
      const ids = [t.reply, ...t.distractors].map((l) => l.id);
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
    }
  });
});
