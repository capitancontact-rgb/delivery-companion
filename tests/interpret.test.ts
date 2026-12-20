import { describe, expect, it } from 'vitest';
import { anyPhrase, INTERCOM_SAY, KNOWN_IDS } from '../src/data/catalog';
import { LISTENING, type Intent, type ListenContext } from '../src/data/listening';
import { PHRASES } from '../src/data/phrases';
import { QUICK, quickList } from '../src/data/quick';
import { interpret, normalize } from '../src/lib/interpret';
import { parseCode, toJapanese } from '../src/lib/order-code';

const intents = (text: string, context?: ListenContext) =>
  interpret(text, context)
    .findings.filter((f) => !f.negated)
    .map((f) => f.intent);
const negated = (text: string) =>
  interpret(text)
    .findings.filter((f) => f.negated)
    .map((f) => f.intent);
const details = (text: string, intent: Intent) =>
  interpret(text).findings.find((f) => f.intent === intent && !f.negated)?.detail;

describe('contenido V0.3', () => {
  it('el corpus tiene 36 expresiones completas con identificadores únicos', () => {
    expect(LISTENING).toHaveLength(36);
    expect(LISTENING.filter((e) => e.context === 'interfono')).toHaveLength(30);
    expect(new Set(KNOWN_IDS).size).toBe(PHRASES.length + QUICK.length + LISTENING.length);
    for (const e of LISTENING) {
      expect(e.id, e.romaji).toMatch(/^L\d{2}$/);
      expect(e.jp.endsWith('？'), e.id).toBe(e.romaji.endsWith('?'));
      expect(e.note && e.keywords.length && e.intents.length && e.variants.length, e.id).toBeTruthy();
      expect(e.tts ?? e.jp, e.id).not.toMatch(/[A-Za-z0-9]/);
      for (const id of e.replies) expect(() => anyPhrase(id), `${e.id} → ${id}`).not.toThrow();
    }
  });

  it('Interfono y Cortesía reutilizan expresiones sin duplicarlas', () => {
    expect(INTERCOM_SAY).toHaveLength(16);
    expect(new Set(INTERCOM_SAY).size).toBe(16);
    for (const id of INTERCOM_SAY) expect(() => anyPhrase(id)).not.toThrow();
    expect(anyPhrase('I05').romaji).toBe('Sumimasen, yoku wakarimasen.');
    const courtesy = quickList('cortesia');
    expect(courtesy).toHaveLength(15);
    expect(courtesy.filter((p) => p.id.startsWith('QK'))).toHaveLength(8);
    expect(new Set(courtesy.map((p) => p.jp)).size).toBe(15);
    // Las fórmulas nuevas no repiten ninguna expresión que ya existiera.
    const before = QUICK.filter((p) => !p.id.startsWith('QK')).map((p) => p.jp);
    for (const p of courtesy.filter((c) => c.id.startsWith('QK'))) expect(before, p.romaji).not.toContain(p.jp);
  });

  it('las variantes operativas distinguen tiempo y forma', () => {
    expect(anyPhrase('QR07').note).toMatch(/ahora/);
    expect(anyPhrase('QR13')).toMatchObject({ romaji: 'Kakunin shimashita.', jp: '確認しました。' });
    expect(anyPhrase('QC10').jp).toBe('開けていただけますか？');
    expect(anyPhrase('QC08').note).toMatch(/Akete itadakemasu ka/);
    expect(anyPhrase('QR06').note).toMatch(/pedidos/);
    const { entries } = parseCode('A123');
    expect(anyPhrase('QE09').tts).toBe(`${toJapanese(entries).replace(/。$/, '')}、です。`);
  });
});

describe('normalización', () => {
  it('unifica grafías, anchura y números ante contadores', () => {
    expect(normalize('分かりました')).toBe(normalize('わかりました'));
    expect(normalize('Uber Eatsですか？')).toBe(normalize('ウーバーイーツですか'));
    expect(normalize('二階です')).toBe(normalize('2階です'));
    expect(normalize('三百二号室')).toBe('302号室');
    expect(normalize('ちょっと 待って 下さい。')).toBe('ちょっと待ってください');
  });
});

describe('motor de interpretación', () => {
  it('reconoce cada expresión del corpus y sus variantes', () => {
    for (const e of LISTENING) {
      const r = interpret(e.jp, e.context);
      expect(r.level, e.id).toBe('alta');
      expect(r.phrase, e.id).toMatchObject({ exact: true, entry: { id: e.id } });
      for (const form of [e.jp, ...e.variants]) {
        for (const intent of e.intents) expect(intents(form, e.context), `${e.id}: ${form}`).toContain(intent);
      }
    }
  });

  it('separa varias intenciones de una misma intervención', () => {
    const r = interpret('今開けます。二階です。');
    expect(r.level).toBe('alta');
    expect(intents('今開けます。二階です。')).toEqual(['apertura-prevista', 'planta']);
    expect(details('今開けます。二階です。', 'planta')).toMatch(/Planta 2/);
    expect(intents('入口で待っていてください')).toEqual(expect.arrayContaining(['esperar', 'ubicacion']));
  });

  it('distingue la apertura prevista de la completada', () => {
    expect(intents('今開けます')).toEqual(['apertura-prevista']);
    expect(intents('開けました')).toEqual(['apertura-hecha']);
    expect(intents('オートロックを解除しました')).toEqual(['apertura-hecha']);
    expect(intents('ドアは開いています')).toEqual(['apertura-hecha']);
  });

  it('no convierte una negación en una instrucción afirmativa', () => {
    for (const [text, intent] of [
      ['開けません', 'apertura-prevista'],
      ['入らないでください', 'entrar'],
      ['置かないでください', 'dejar'],
      ['今は降りられません', 'bajar'],
    ] as const) {
      const r = interpret(text);
      expect(negated(text), text).toContain(intent);
      expect(intents(text), text).not.toContain(intent);
      expect(r.level, text).toBe('posible');
      expect(r.replies[0], text).toBe('QI05');
    }
    expect(intents('ドアは開いていません')).not.toContain('apertura-hecha');
  });

  it('ante una corrección descarta lo negado y pide confirmación', () => {
    const turn = interpret('右ではなく左です');
    expect(details('右ではなく左です', 'direccion')).toBe('Izquierda');
    expect(turn.level).toBe('posible');
    expect(turn.warnings[0]).toMatch(/右/);
    const place = interpret('玄関の前ではなく入口です');
    expect(place.findings.map((f) => f.detail)).not.toContain('Delante de la puerta de la vivienda');
    expect(place.findings.some((f) => f.detail === 'En la entrada')).toBe(true);
    expect(interpret('右に曲がって、それから左です').warnings.join()).toMatch(/derecha e izquierda/);
  });

  it('extrae plantas y apartamentos solo cuando son explícitos', () => {
    expect(details('三階です', 'planta')).toBe('Planta 3 (3階): 2.ª sobre la calle');
    expect(details('地下1階です', 'planta')).toMatch(/Sótano 1/);
    expect(intents('階段で来てください')).not.toContain('planta');
    expect(details('302号室です', 'apartamento')).toBe('Apartamento 302');
    expect(details('部屋番号は三〇二です', 'apartamento')).toBe('Apartamento 302');
    expect(details('部屋番号はさんまるにです', 'apartamento')).toMatch(/302/);
    expect(interpret('302です').findings).toHaveLength(0);
    expect(interpret('302です').warnings.join()).toMatch(/número sin indicar/);
    expect(interpret('二階です。三階です。').warnings.join()).toMatch(/varias plantas/);
    expect(interpret('部屋番号はちょっと').warnings.join()).toMatch(/no he entendido el número/);
  });

  it('no inventa: lo desconocido queda sin interpretar', () => {
    const r = interpret('今日はいい天気ですね');
    expect(r.level).toBe('ninguna');
    expect(r.findings).toEqual([]);
    expect(r.replies).toEqual(['QI05', 'QI04']);
    expect(interpret('').level).toBe('ninguna');
    expect(interpret('十分です').warnings.join()).toMatch(/suficiente/);
  });

  it('el contexto elegido rebaja lo propio del otro lugar', () => {
    expect(interpret('番号は？', 'restaurante').level).toBe('alta');
    expect(interpret('番号は？', 'interfono').level).toBe('posible');
    expect(intents('部屋番号は302です', 'interfono')).not.toContain('recogida');
    expect(interpret('二階です', 'restaurante').level).toBe('posible');
  });

  it('sugiere respuestas existentes según la intención', () => {
    expect(interpret('どちら様ですか').replies).toEqual(['QE01']);
    expect(interpret('今開けます').replies).toEqual(['QE08']);
    expect(interpret('今降りていきます').replies).toEqual(['QE04', 'QR03']);
    expect(interpret('画面を見せてください', 'restaurante').replies).toEqual(['QE03']);
    for (const r of [interpret('開けません'), interpret('右ではなく左です'), interpret('なにか')]) {
      expect(r.replies.slice(0, 2)).toEqual(['QI05', 'QI04']);
    }
  });
});
