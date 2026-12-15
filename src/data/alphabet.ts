export interface CharEntry {
  char: string;
  romaji: string;
  jp: string;
}

const entry = (char: string, romaji: string, jp: string): CharEntry => ({ char, romaji, jp });

export const DIGITS: CharEntry[] = [
  entry('0', 'zero', 'ゼロ'),
  entry('1', 'ichi', 'イチ'),
  entry('2', 'ni', 'ニ'),
  entry('3', 'san', 'サン'),
  entry('4', 'yon', 'ヨン'),
  entry('5', 'go', 'ゴ'),
  entry('6', 'roku', 'ロク'),
  entry('7', 'nana', 'ナナ'),
  entry('8', 'hachi', 'ハチ'),
  entry('9', 'kyū', 'キュウ'),
];

export const LETTERS: CharEntry[] = [
  entry('A', 'ē', 'エー'),
  entry('B', 'bī', 'ビー'),
  entry('C', 'shī', 'シー'),
  entry('D', 'dī', 'ディー'),
  entry('E', 'ī', 'イー'),
  entry('F', 'efu', 'エフ'),
  entry('G', 'jī', 'ジー'),
  entry('H', 'eichi', 'エイチ'),
  entry('I', 'ai', 'アイ'),
  entry('J', 'jē', 'ジェー'),
  entry('K', 'kē', 'ケー'),
  entry('L', 'eru', 'エル'),
  entry('M', 'emu', 'エム'),
  entry('N', 'enu', 'エヌ'),
  entry('O', 'ō', 'オー'),
  entry('P', 'pī', 'ピー'),
  entry('Q', 'kyū', 'キュー'),
  entry('R', 'āru', 'アール'),
  entry('S', 'esu', 'エス'),
  entry('T', 'tī', 'ティー'),
  entry('U', 'yū', 'ユー'),
  entry('V', 'bui', 'ブイ'),
  entry('W', 'daburyū', 'ダブリュー'),
  entry('X', 'ekkusu', 'エックス'),
  entry('Y', 'wai', 'ワイ'),
  entry('Z', 'zetto', 'ゼット'),
];

export const CHARS: ReadonlyMap<string, CharEntry> = new Map(
  [...DIGITS, ...LETTERS].map((e) => [e.char, e]),
);

export interface Ambiguity {
  chars: string[];
  /** true: suenan igual, no se pueden distinguir de oído. */
  homophone: boolean;
  note: string;
}

export const AMBIGUITIES: Ambiguity[] = [
  {
    chars: ['Q', '9'],
    homophone: true,
    note: 'La letra Q (キュー) y el número 9 (キュウ) suenan prácticamente igual: kyū.',
  },
  {
    chars: ['O', '0'],
    homophone: false,
    note: 'La letra O (ō) y el número 0 (zero) suenan distinto, pero se parecen mucho escritos.',
  },
  {
    chars: ['B', 'D', 'V'],
    homophone: false,
    note: 'B (bī), D (dī) y V (bui) se confunden con facilidad, sobre todo con ruido.',
  },
  { chars: ['M', 'N'], homophone: false, note: 'M (emu) y N (enu) solo cambian en una consonante.' },
  { chars: ['G', 'J'], homophone: false, note: 'G (jī) y J (jē) solo cambian en la vocal final.' },
  {
    chars: ['E', 'I'],
    homophone: false,
    note: 'E suena ī e I suena ai: es fácil intercambiarlas si piensas en español.',
  },
];

export const ALTERNATE_READINGS =
  'En otros contextos oirás lecturas distintas: 4 también es shi, 7 también es shichi y 0 también es rei. ' +
  'Para los códigos usa siempre yon, nana y zero: son las más claras.';
