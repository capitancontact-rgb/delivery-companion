export type QuickCategory = 'esenciales' | 'restaurante' | 'cliente' | 'incidencias' | 'comprender' | 'vocabulario';

export interface QuickStep {
  romaji: string;
  es: string;
  jp: string;
  /** Texto alternativo para la voz, solo si el original puede leerse mal. */
  tts?: string;
}

export interface QuickPhrase extends QuickStep {
  id: string;
  category: QuickCategory;
  /** Situación en la que se usa, solo si la expresión depende del contexto. */
  note?: string;
  /** Expresión ampliada paso a paso. */
  steps?: QuickStep[];
}

export const QUICK_CATEGORIES: { value: QuickCategory; label: string }[] = [
  { value: 'esenciales', label: 'Esenciales' },
  { value: 'restaurante', label: 'Restaurante' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'incidencias', label: 'Incidencias' },
  { value: 'comprender', label: 'Comprender' },
  { value: 'vocabulario', label: 'Vocabulario' },
];

const step = (romaji: string, es: string, jp: string, tts?: string): QuickStep => ({ romaji, es, jp, tts });

const NUMBER = [
  step('Bangō', 'Número', '番号'),
  step('Bangō wa A123 desu.', 'El número es A123.', '番号はA123です。', '番号は、エー、イチ、ニ、サン、です。'),
  step(
    'Chūmon bangō wa A123 desu.',
    'El número de pedido es A123.',
    '注文番号はA123です。',
    '注文番号は、エー、イチ、ニ、サン、です。',
  ),
];
const CONFIRM = [
  step('Kakunin', 'Confirmación', '確認'),
  step('Kakunin shimasu.', 'Lo confirmo.', '確認します。'),
  step('Chūmon bangō o kakunin shimasu.', 'Confirmo el número de pedido.', '注文番号を確認します。'),
];
const MINUTES = [
  step('Ato nanpun?', '¿Cuánto falta? (informal)', 'あと何分？'),
  step('Ato nanpun desu ka?', '¿Cuántos minutos faltan?', 'あと何分ですか？'),
  step('Ato nanpun kurai desu ka?', '¿Cuántos minutos faltan, más o menos?', 'あと何分くらいですか？'),
];
// 何階 admite nankai y nangai: se fuerza la lectura del romaji.
const FLOOR = [
  step('Nankai', 'Qué planta', '何階', 'なんかい'),
  step('Nankai desu ka?', '¿Qué planta es?', '何階ですか？', 'なんかいですか？'),
  step(
    'Nankai made ikeba ii desu ka?',
    '¿Hasta qué planta tengo que ir?',
    '何階まで行けばいいですか？',
    'なんかいまで行けばいいですか？',
  ),
];
const ENTRANCE = [
  step('Iriguchi', 'Entrada', '入口'),
  step('Iriguchi wa doko desu ka?', '¿Dónde está la entrada?', '入口はどこですか？'),
  step('Tatemono no iriguchi wa doko desu ka?', '¿Dónde está la entrada del edificio?', '建物の入口はどこですか？'),
];
const NOT_UNDERSTOOD = [
  step('Wakarimasen.', 'No entiendo.', 'わかりません。'),
  step('Yoku wakarimasen.', 'No lo entiendo bien.', 'よくわかりません。'),
  step('Sumimasen, yoku wakarimasen.', 'Disculpe, no lo entiendo bien.', 'すみません、よくわかりません。'),
];

type Row = [romaji: string, es: string, jp: string, extra?: Pick<QuickPhrase, 'tts' | 'note' | 'steps'>];

// Los identificadores se guardan en favoritos: las expresiones nuevas van al final de su lista.
const build = (category: QuickCategory, prefix: string, rows: Row[]): QuickPhrase[] =>
  rows.map(([romaji, es, jp, extra], i) => ({
    id: `${prefix}${String(i + 1).padStart(2, '0')}`,
    category,
    romaji,
    es,
    jp,
    ...extra,
  }));

export const QUICK: QuickPhrase[] = [
  ...build('esenciales', 'QE', [
    ['Ūbā Ītsu desu.', 'Soy de Uber Eats.', 'ウーバーイーツです。'],
    ['Bangō wa… desu.', 'El número es…', '番号は…です。', {
      tts: '番号は、エー、イチ、ニ、サン、です。',
      note: 'Di tu código en lugar de «…». El audio usa el ejemplo A123: ē, ichi, ni, san.',
      steps: NUMBER,
    }],
    ['Kochira desu.', 'Es este.', 'こちらです。', { note: 'Al mostrar el número o señalar algo.' }],
    ['Wakarimashita.', 'Entendido.', 'わかりました。'],
    ['Sumimasen.', 'Disculpe.', 'すみません。', { note: 'Para llamar la atención o disculparte.' }],
    ['Dōzo.', 'Aquí tiene.', 'どうぞ。', { note: 'Al entregar algo en mano.' }],
    ['Onegai shimasu.', 'Por favor.', 'お願いします。', { note: 'Al pedir algo o mostrar la pantalla.' }],
    ['Arigatō gozaimasu.', 'Muchas gracias.', 'ありがとうございます。'],
  ]),
  ...build('restaurante', 'QR', [
    ['Mō dekite imasu ka?', '¿Ya está preparado?', 'もうできていますか？'],
    ['Ato nanpun desu ka?', '¿Cuántos minutos faltan?', 'あと何分ですか？', { steps: MINUTES }],
    ['Machimasu.', 'Esperaré.', '待ちます。', { note: 'Si el pedido todavía no está listo.' }],
    ['Kore de zenbu desu ka?', '¿Esto es todo?', 'これで全部ですか？'],
    ['Nomimono wa arimasu ka?', '¿Hay bebidas?', '飲み物はありますか？'],
    ['Niken desu.', 'Son dos pedidos.', '二件です。', { note: 'Si recoges dos pedidos a la vez.' }],
    ['Kakunin shimasu.', 'Lo confirmo.', '確認します。', { steps: CONFIRM }],
    ['Kore desu ka?', '¿Es este?', 'これですか？', { note: 'Al señalar una bolsa o un pedido.' }],
  ]),
  ...build('cliente', 'QC', [
    ['Tōchaku shimashita.', 'He llegado.', '到着しました。'],
    ['Iriguchi ni imasu.', 'Estoy en la entrada.', '入口にいます。'],
    ['Iriguchi wa doko desu ka?', '¿Dónde está la entrada?', '入口はどこですか？', { steps: ENTRANCE }],
    ['Nankai desu ka?', '¿Qué planta es?', '何階ですか？', {
      tts: 'なんかいですか？',
      note: 'En Japón, la planta de la calle es la primera (ikkai).',
      steps: FLOOR,
    }],
    ['Heya bangō wa?', '¿El número de apartamento?', '部屋番号は？', {
      note: 'Muy directa. Más educado: Heya bangō o oshiete itadakemasu ka?',
    }],
    ['Koko de ii desu ka?', '¿Está bien aquí?', 'ここでいいですか？', { note: 'Al señalar el lugar de entrega.' }],
    ['Koko ni oite mo ii desu ka?', '¿Puedo dejarlo aquí?', 'ここに置いてもいいですか？'],
    ['Akete kudasai.', 'Abra, por favor.', '開けてください。', {
      note: 'Directa. Más educado: Doa o akete itadakemasu ka?',
    }],
    ['Oite okimashita.', 'Ya lo he dejado.', '置いておきました。'],
  ]),
  ...build('incidencias', 'QI', [
    ['Wakarimasen.', 'No entiendo.', 'わかりません。', { steps: NOT_UNDERSTOOD }],
    ['Sukoshi dake desu.', 'Solo un poco.', '少しだけです。', { note: 'Si te preguntan si hablas japonés.' }],
    ['Mada benkyōchū desu.', 'Todavía estoy estudiando.', 'まだ勉強中です。'],
    ['Yukkuri onegai shimasu.', 'Despacio, por favor.', 'ゆっくりお願いします。'],
    ['Mō ichido onegai shimasu.', 'Una vez más, por favor.', 'もう一度お願いします。'],
    ['Chotto matte kudasai.', 'Un momento, por favor.', 'ちょっと待ってください。', {
      note: 'Más formal: Shōshō omachi kudasai.',
    }],
    ['Chigau mitai desu.', 'Parece que no es correcto.', '違うみたいです。', {
      note: 'Si el pedido o la dirección no coincide.',
    }],
    ['Sukoshi okuremasu.', 'Me retrasaré un poco.', '少し遅れます。'],
    ['Mitsukarimasen.', 'No lo encuentro.', '見つかりません。', { note: 'Al buscar la entrada o la dirección.' }],
    ["Hon'yaku apuri, ii desu ka?", '¿Puedo utilizar el traductor?', '翻訳アプリ、いいですか？', {
      note: 'Mientras enseñas el teléfono.',
    }],
  ]),
  ...build('comprender', 'QH', [
    ['Bangō wa?', '¿El número?', '番号は？', { note: 'Te piden el número de pedido.' }],
    ['Nanban desu ka?', '¿Qué número es?', '何番ですか？'],
    ['Gamen o misete kudasai.', 'Muéstreme la pantalla.', '画面を見せてください。'],
    ['Chotto matte kudasai.', 'Espere un momento.', 'ちょっと待ってください。'],
    ['Mada desu.', 'Todavía no está listo.', 'まだです。'],
    ['Mō sugu desu.', 'Enseguida.', 'もうすぐです。'],
    ['Go-fun kurai.', 'Unos cinco minutos.', '5分くらい。'],
    ['Juppun kurai.', 'Unos diez minutos.', '10分くらい。', { tts: 'じゅっぷんくらい。' }],
    ['Kochira desu.', 'Es este / por aquí.', 'こちらです。', { note: 'Fíjate en si señala un pedido o un camino.' }],
    ['Kakunin onegai shimasu.', 'Confírmelo, por favor.', '確認お願いします。'],
    ['Oite kudasai.', 'Déjelo, por favor.', '置いてください。'],
    ['Nikai desu.', 'Segunda planta.', '二階です。', {
      note: 'Es la planta justo encima de la calle, que en Japón es la primera.',
    }],
    ['Ima ikimasu.', 'Voy ahora.', '今行きます。', { note: 'Quien habla va hacia ti.' }],
    ['Daijōbu desu.', 'Está bien / no hay problema.', '大丈夫です。', {
      note: 'Si ofreces algo, puede significar «no, gracias».',
    }],
    ['Ki o tsukete.', 'Ten cuidado.', '気をつけて。', { note: 'Despedida amable.' }],
  ]),
  ...build('vocabulario', 'QV', [
    ['Bangō', 'Número', '番号', { steps: NUMBER }],
    ['Chūmon', 'Pedido', '注文'],
    ['Uketori', 'Recogida', '受け取り'],
    ['Haitatsu', 'Reparto', '配達'],
    ['Kakunin', 'Confirmación', '確認', { steps: CONFIRM }],
    ['Gamen', 'Pantalla', '画面'],
    ['Zenbu', 'Todo', '全部'],
    ['Nomimono', 'Bebida', '飲み物'],
    ['Ato', 'Lo que falta', 'あと', { note: 'Va delante del tiempo: ato go-fun, faltan cinco minutos.' }],
    // Sin contexto, 何分 también se lee «nanibun».
    ['Nanpun', 'Cuántos minutos', '何分', { tts: 'なんぷん', steps: MINUTES }],
    ['Mada', 'Todavía', 'まだ'],
    ['Mō sugu', 'Enseguida', 'もうすぐ'],
    ['Iriguchi', 'Entrada', '入口', { steps: ENTRANCE }],
    ['Deguchi', 'Salida', '出口'],
    ['Jūsho', 'Dirección', '住所'],
    ['Heya', 'Habitación', '部屋', { note: 'Heya bangō es el número de apartamento.' }],
    ['Nankai', 'Qué planta', '何階', { tts: 'なんかい', note: 'También se oye nangai.', steps: FLOOR }],
    ['Genkan', 'Entrada de la vivienda', '玄関'],
    ['Mae', 'Delante', '前', { tts: 'まえ' }], // Sola, 前 también se lee «zen».
    ['Ura', 'Parte trasera', '裏'],
    ['Migi', 'Derecha', '右'],
    ['Hidari', 'Izquierda', '左'],
    ['Koko', 'Aquí', 'ここ'],
    ['Doko', 'Dónde', 'どこ'],
    ['Sukoshi', 'Un poco', '少し'],
    ['Yukkuri', 'Despacio', 'ゆっくり'],
    ['Chigau', 'Ser diferente / no ser correcto', '違う'],
    ['Daijōbu', 'Estar bien', '大丈夫'],
    ['Onaji', 'Igual', '同じ'],
    ['Machigai', 'Error', '間違い'],
  ]),
];
