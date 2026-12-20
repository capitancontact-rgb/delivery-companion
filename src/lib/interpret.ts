// Motor de interpretación determinista: reglas fijas sobre la transcripción, sin red ni IA.
// Nunca inventa datos: solo extrae lo que aparece explícitamente en el texto.
import { LISTENING, type Intent, type ListenContext, type ListenEntry } from '../data/listening';

export type Level = 'alta' | 'posible' | 'ninguna';

export interface Finding {
  intent: Intent;
  negated: boolean;
  level: 'alta' | 'posible';
  meaning: string;
  /** Dato extraído del texto: planta, apartamento, lugar, dirección o tiempo. */
  detail?: string;
}

export interface Interpretation {
  text: string;
  normalized: string;
  findings: Finding[];
  warnings: string[];
  level: Level;
  /** Frase conocida del corpus: idéntica o muy parecida. */
  phrase?: { entry: ListenEntry; exact: boolean };
  replies: string[];
}

export const LEVEL_TEXT: Record<Level, string> = {
  alta: 'Coincidencia contextual alta',
  posible: 'Interpretación posible: confírmala',
  ninguna: 'Interpretación no disponible',
};

export const UNKNOWN_TEXT = 'No he podido interpretar esta expresión con fiabilidad.';

const MEANING: Record<Intent, string> = {
  contesta: 'Ha contestado al interfono.',
  identificacion: 'Pregunta quién llama.',
  'apertura-prevista': 'Va a abrir: todavía no está abierto.',
  'apertura-hecha': 'Ya está abierto.',
  entrar: 'Te pide que entres.',
  esperar: 'Te pide que esperes.',
  bajar: 'Va a bajar o viene hacia ti.',
  ubicacion: 'Da indicaciones sobre la entrada.',
  planta: 'Indica una planta.',
  apartamento: 'Indica el apartamento.',
  direccion: 'Indica por dónde ir.',
  dejar: 'Pide que dejes el pedido.',
  'en-mano': 'Pide que se lo entregues en mano.',
  recogida: 'Gestión de la recogida.',
  'no-listo': 'El pedido todavía no está preparado.',
  tiempo: 'Indica un tiempo de espera.',
};

const RESTAURANT: ReadonlySet<Intent> = new Set(['recogida', 'no-listo', 'tiempo']);
const NEUTRAL: ReadonlySet<Intent> = new Set(['contesta', 'esperar', 'ubicacion', 'direccion']);

const REPLIES: Record<Intent, string[]> = {
  contesta: ['QE01'],
  identificacion: ['QE01'],
  'apertura-prevista': ['QE08'],
  'apertura-hecha': ['QE08'],
  entrar: ['QK01'],
  esperar: ['QE04'],
  bajar: ['QE04', 'QR03'],
  ubicacion: ['QE04'],
  planta: ['QE04'],
  apartamento: ['QE04'],
  direccion: ['QE04'],
  dejar: ['QE04'],
  'en-mano': ['QE04'],
  recogida: ['QE04'],
  'no-listo': ['QR03'],
  tiempo: ['QR03'],
};
const ASK_AGAIN = 'QI05';
const SLOWER = 'QI04';

// --- Normalización ---

const SPELLINGS: [RegExp, string][] = [
  [/uber/g, 'ウーバー'],
  [/eats/g, 'イーツ'],
  [/分かり/g, 'わかり'],
  [/分から/g, 'わから'],
  [/下さい/g, 'ください'],
  [/入り口/g, '入口'],
  [/御願い/g, 'お願い'],
  [/有難う|有り難う/g, 'ありがとう'],
  [/真っ直ぐ|真っすぐ/g, 'まっすぐ'],
  [/出来/g, 'でき'],
  [/一寸/g, 'ちょっと'],
  [/すいません/g, 'すみません'],
  [/どちらさま/g, 'どちら様'],
  [/下りて|おりて/g, '降りて'],
  [/下ります|おります/g, '降ります'],
  [/あけ(ます|まし|ませ|られ|ない|て)/g, '開け$1'],
  [/あい(てます|ています|てる)/g, '開い$1'],
  [/はいって/g, '入って'],
  [/置いといて/g, '置いておいて'],
  [/ドア前/g, 'ドアの前'],
  [/玄関前/g, '玄関の前'],
  [/(右|左)側/g, '$1'],
  [/みぎ/g, '右'],
  [/ひだり/g, '左'],
];

const KANJI_DIGIT: Record<string, number> = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

function kanjiNumber(text: string): number {
  if (!/[十百]/.test(text)) return Number([...text].map((c) => KANJI_DIGIT[c]).join(''));
  let total = 0;
  let current = 0;
  for (const c of text) {
    if (c === '十' || c === '百') {
      total += (current || 1) * (c === '十' ? 10 : 100);
      current = 0;
    } else current = KANJI_DIGIT[c] ?? 0;
  }
  return total + current;
}

/** Texto comparable: NFKC, minúsculas, una sola grafía y números en cifras ante contadores. */
export function normalize(text: string): string {
  let s = text.normalize('NFKC').toLowerCase();
  for (const [re, to] of SPELLINGS) s = s.replace(re, to);
  s = s.replace(/[〇一二三四五六七八九十百]+(?=階|分|件|番|号室)/g, (n) => String(kanjiNumber(n)));
  s = s.replace(/(部屋(?:番号)?は)([〇一二三四五六七八九十百]+)/g, (_, a: string, n: string) => a + kanjiNumber(n));
  return s
    .replace(/[\s\u3000]+/g, '')
    .replace(/[、,，・「」『』()（）…]+/g, '')
    .replace(/[。.．!?！？\n]+/g, '。')
    .replace(/^。|。$/g, '');
}

const plain = (s: string) => s.replace(/。/g, '');

// --- Números de apartamento dichos cifra a cifra ---

const KANA_DIGITS: [string, string][] = [
  ['きゅう', '9'], ['ゼロ', '0'], ['ぜろ', '0'], ['まる', '0'], ['れい', '0'], ['いち', '1'], ['なな', '7'],
  ['しち', '7'], ['はち', '8'], ['さん', '3'], ['よん', '4'], ['ろく', '6'], ['に', '2'], ['ご', '5'], ['く', '9'],
];

function kanaDigits(text: string): string | null {
  let rest = text.replace(/ー/g, '');
  let out = '';
  while (rest) {
    const hit = KANA_DIGITS.find(([k]) => rest.startsWith(k));
    if (!hit) return null;
    out += hit[1];
    rest = rest.slice(hit[0].length);
  }
  return out || null;
}

// --- Reglas ---

interface Rule {
  intent: Intent;
  re: RegExp;
  strong: boolean;
  detail?: string;
}

const RULES: Rule[] = [
  { intent: 'identificacion', re: /どちら様|どなた|配達(の方)?(です|でしょう)か/, strong: true },
  { intent: 'identificacion', re: /ウーバー(イーツ)?(さん)?(です|でしょう)か/, strong: true },
  { intent: 'identificacion', re: /ウーバー/, strong: false },
  { intent: 'apertura-prevista', re: /開けます|開けましょうか|解除します|開けるので/, strong: true },
  { intent: 'apertura-hecha', re: /開けました|開きました|解除しました|開いて(い)?ます|開いてる/, strong: true },
  { intent: 'entrar', re: /入って(ください|くださ|いい|大丈夫)|お入りください|どうぞ。?入って/, strong: true },
  { intent: 'entrar', re: /入って/, strong: false },
  { intent: 'esperar', re: /待って(ください|くださ|いて|て|ね|。|$)|お待ちください|少々お待ち/, strong: true },
  { intent: 'bajar', re: /降りて(いき|行き)ます|降ります|今降り|下に行きます|(取り|受け取り)に行きます|(今|すぐ)行きます/, strong: true },
  { intent: 'ubicacion', re: /(入口|裏口)は(裏|表|横|奥|正面|こちら|あちら|右|左)|裏(に|です|の入口)|裏口/, strong: true, detail: 'Entrada trasera o lateral' },
  { intent: 'ubicacion', re: /入口(で|に|です)/, strong: true, detail: 'En la entrada' },
  { intent: 'ubicacion', re: /入口/, strong: false },
  { intent: 'direccion', re: /右(に|へ)曲が|右(です|に|へ)/, strong: true, detail: 'Derecha' },
  { intent: 'direccion', re: /左(に|へ)曲が|左(です|に|へ)/, strong: true, detail: 'Izquierda' },
  { intent: 'direccion', re: /右/, strong: false, detail: 'Derecha' },
  { intent: 'direccion', re: /左/, strong: false, detail: 'Izquierda' },
  { intent: 'direccion', re: /まっすぐ/, strong: true, detail: 'Todo recto' },
  { intent: 'direccion', re: /エレベーター/, strong: true, detail: 'Por el ascensor' },
  { intent: 'direccion', re: /階段/, strong: true, detail: 'Por las escaleras' },
  { intent: 'dejar', re: /置いて(ください|くださ|おいて|もらえ|いただけ|いい|大丈夫)|置き配/, strong: true },
  { intent: 'dejar', re: /(前|横|下|そこ|ここ|ボックス)(で|に)(大丈夫|いい|お願い)/, strong: true },
  { intent: 'en-mano', re: /手渡し|直接(お願い|渡し|受け取)/, strong: true },
  { intent: 'recogida', re: /(?<!部屋)番号(は|を|お願い)/, strong: true, detail: 'Te piden el número de pedido' },
  { intent: 'recogida', re: /画面/, strong: true, detail: 'Te piden ver la pantalla' },
  { intent: 'recogida', re: /確認/, strong: true, detail: 'Te piden confirmar' },
  { intent: 'recogida', re: /全部です|以上です/, strong: true, detail: 'Está todo' },
  { intent: 'no-listo', re: /まだ(でき|作っ)て(い)?(ません|ない)|まだです|もう少しかかり/, strong: true },
  { intent: 'tiempo', re: /もうすぐ|すぐでき/, strong: true, detail: 'Enseguida' },
];

const RULE_REPLY: Record<string, string> = {
  'Te piden el número de pedido': 'QE09',
  'Te piden ver la pantalla': 'QE03',
  'Te piden confirmar': 'QR07',
  'Está todo': 'QE08',
};

interface Negation {
  intent: Intent;
  re: RegExp;
  meaning: string;
}

const NEGATIONS: Negation[] = [
  {
    intent: 'apertura-prevista',
    re: /開け(られ)?ません|開け(られ)?ない|開かない|開きません|開いて(い)?ません|開いてない/,
    meaning: 'Dice que NO puede abrir o que no está abierto.',
  },
  { intent: 'entrar', re: /入らないで|入れません|入れない/, meaning: 'Te pide que NO entres.' },
  { intent: 'dejar', re: /置かないで|置かずに|置いちゃだめ/, meaning: 'Te pide que NO lo dejes.' },
  { intent: 'esperar', re: /待たなくて(いい|大丈夫|も)/, meaning: 'Dice que NO hace falta esperar.' },
  { intent: 'bajar', re: /降りられ(ません|ない)|行けません|行けない/, meaning: 'Dice que NO puede bajar ni venir.' },
  { intent: 'en-mano', re: /手渡し(は)?(できません|できない|しなくて)/, meaning: 'Dice que NO hace falta entregarlo en mano.' },
];

const PLACES: [RegExp, string][] = [
  [/玄関の前/, 'Delante de la puerta de la vivienda'],
  [/ドアの前/, 'Delante de la puerta'],
  [/ドアの横/, 'Junto a la puerta'],
  [/ポストの下/, 'Debajo del buzón'],
  [/宅配ボックス/, 'En la taquilla de paquetes'],
  [/置き配/, 'Sin entrega en mano'],
  [/入口/, 'En la entrada'],
  [/そこ/, 'Ahí, donde te indican'],
];

// --- Corpus ---

const CORPUS = LISTENING.map((entry) => ({
  entry,
  forms: [entry.jp, ...entry.variants].map((f) => plain(normalize(f))),
}));

function bigrams(s: string): Map<string, number> {
  const chars = [...s];
  const out = new Map<string, number>();
  if (chars.length < 2) out.set(s, 1);
  for (let i = 0; i + 1 < chars.length; i++) {
    const k = chars[i]! + chars[i + 1]!;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigrams(a);
  const B = bigrams(b);
  let shared = 0;
  let total = 0;
  for (const [k, n] of A) {
    shared += Math.min(n, B.get(k) ?? 0);
    total += n;
  }
  for (const n of B.values()) total += n;
  return (2 * shared) / total;
}

function findPhrase(text: string, sentences: string[]): Interpretation['phrase'] {
  for (const candidate of [plain(text), ...sentences]) {
    const exact = CORPUS.find((c) => c.forms.includes(candidate));
    if (exact) return { entry: exact.entry, exact: true };
  }
  let best: { entry: ListenEntry; score: number } | null = null;
  for (const c of CORPUS) {
    const score = Math.max(...c.forms.map((f) => similarity(plain(text), f)));
    if (score >= 0.75 && (!best || score > best.score)) best = { entry: c.entry, score };
  }
  return best ? { entry: best.entry, exact: false } : undefined;
}

// --- Interpretación ---

export function interpret(input: string, context: ListenContext = 'interfono'): Interpretation {
  const normalized = normalize(input);
  const warnings: string[] = [];
  const findings: Finding[] = [];
  let text = normalized;

  // «No X, sino Y»: se descarta X y se pide confirmar Y.
  text = text.replace(/([^。]*?)(では|じゃ)なく(て)?/g, (_, x: string) => {
    if (x) warnings.push(`Corrige algo («${x}»): confirma la indicación.`);
    return '';
  });

  for (const n of NEGATIONS) {
    if (!n.re.test(text)) continue;
    findings.push({ intent: n.intent, negated: true, level: 'posible', meaning: n.meaning });
    text = text.replace(new RegExp(n.re.source, 'g'), '');
  }
  if (/^(いいえ|いや)|違います|違う|ちがいます/.test(text)) {
    warnings.push('Dice que no o que algo no es correcto.');
  }

  const add = (intent: Intent, strong: boolean, detail?: string) => {
    if (findings.some((f) => f.negated && f.intent === intent)) return;
    const level = strong ? 'alta' : 'posible';
    const same = findings.find((f) => !f.negated && f.intent === intent);
    if (same) {
      if (level === 'alta') same.level = 'alta';
      if (detail && !(same.detail ?? '').split(' · ').includes(detail)) {
        same.detail = same.detail ? `${same.detail} · ${detail}` : detail;
      }
      return;
    }
    findings.push({ intent, negated: false, level, meaning: MEANING[intent], detail });
  };

  for (const rule of RULES) {
    if (rule.re.test(text)) add(rule.intent, rule.strong, rule.detail);
  }

  // Plantas: solo con número explícito; 階段 (escaleras) no es una planta.
  const floors = [...text.matchAll(/(地下)?(\d{1,2})階(?!段)/g)].map((m) =>
    m[1] ? `Sótano ${m[2]} (地下${m[2]}階)` : floorText(Number(m[2])),
  );
  for (const f of new Set(floors)) add('planta', true, f);
  if (new Set(floors).size > 1) warnings.push('Menciona varias plantas: confirma cuál es.');

  // Apartamento: solo con «号室» o «部屋番号».
  const room =
    text.match(/(\d{1,4})号室/)?.[1] ??
    text.match(/部屋(?:番号)?は(\d{1,4})(?!\d)/)?.[1] ??
    null;
  const kanaRoom = room ? null : text.match(/部屋(?:番号)?は([ぁ-んー]+?)(?:です|号室|。|$)/)?.[1];
  const spelled = kanaRoom ? kanaDigits(kanaRoom) : null;
  if (room) add('apartamento', true, `Apartamento ${room}`);
  else if (spelled) add('apartamento', false, `Apartamento ${spelled} (cifra a cifra)`);
  else if (/部屋番号|号室/.test(text)) {
    add('apartamento', false);
    warnings.push('Habla del apartamento, pero no he entendido el número.');
  }
  if (!room && !spelled && /(^|。)\d{2,4}です/.test(text)) {
    warnings.push('Dice un número sin indicar qué es: confírmalo.');
  }

  // Tiempo: minutos explícitos. «十分» también puede ser «suficiente».
  const minutes = text.match(/(\d{1,2})分/)?.[1];
  if (minutes) add('tiempo', true, `Unos ${minutes} minutos`);
  if (/十分/.test(input.normalize('NFKC')) && !/十分(くらい|ぐらい|ほど|で(?!す))/.test(input.normalize('NFKC'))) {
    warnings.push('«十分» puede ser «diez minutos» o «suficiente»: confírmalo.');
  }

  const dejar = findings.find((f) => f.intent === 'dejar' && !f.negated);
  if (dejar) dejar.detail = PLACES.find(([re]) => re.test(text))?.[1];

  const dir = findings.find((f) => f.intent === 'direccion' && !f.negated);
  if (dir?.detail?.includes('Derecha') && dir.detail.includes('Izquierda')) {
    warnings.push('Menciona derecha e izquierda: confirma la dirección.');
  }

  const sentences = text.split('。').filter(Boolean);
  if (plain(text) === '' && findings.length === 0) {
    // Solo había una negación o una corrección.
  } else if (findings.length === 0 && /^(はい|はーい|はいはい)$/.test(plain(text))) {
    add('contesta', true);
  }

  const phrase = findings.some((f) => f.negated) || warnings.length ? undefined : findPhrase(text, sentences);
  if (phrase?.exact) for (const intent of phrase.entry.intents) add(intent, true);

  // El contexto elegido rebaja las intenciones propias del otro lugar.
  for (const f of findings) {
    if (f.negated || NEUTRAL.has(f.intent)) continue;
    if ((context === 'interfono') === RESTAURANT.has(f.intent)) f.level = 'posible';
  }

  const level: Level =
    findings.length === 0 && warnings.length === 0
      ? 'ninguna'
      : findings.length > 0 && warnings.length === 0 && findings.every((f) => f.level === 'alta')
        ? 'alta'
        : 'posible';

  return { text: input, normalized, findings, warnings, level, phrase, replies: repliesFor(findings, level, phrase) };
}

function floorText(n: number): string {
  if (n === 1) return 'Planta 1 (1階): la de la calle';
  return `Planta ${n} (${n}階): ${n - 1}.ª sobre la calle`;
}

/** La escucha se cortó antes del final: en japonés la negación va al final, así que nunca es segura. */
export function asIncomplete(r: Interpretation): Interpretation {
  return {
    ...r,
    level: r.level === 'alta' ? 'posible' : r.level,
    warnings: ['Puede faltar el final de la frase: pide que lo repitan.', ...r.warnings],
    replies: [...new Set(['QI05', 'QI04', ...r.replies])].slice(0, 4),
  };
}

function repliesFor(findings: Finding[], level: Level, phrase: Interpretation['phrase']): string[] {
  const out: string[] = [];
  if (level !== 'alta') out.push(ASK_AGAIN, SLOWER);
  if (phrase?.exact) out.push(...phrase.entry.replies);
  for (const f of findings) {
    if (f.negated) continue;
    const special = f.detail ? RULE_REPLY[f.detail] : undefined;
    out.push(...(special ? [special] : REPLIES[f.intent]));
  }
  return [...new Set(out)].slice(0, 4);
}
