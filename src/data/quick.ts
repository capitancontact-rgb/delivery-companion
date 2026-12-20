export type QuickCategory =
  | 'esenciales'
  | 'cortesia'
  | 'restaurante' | 'cliente' | 'incidencias' | 'comprender' | 'vocabulario';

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
  /** Respuesta breve posible, por identificador. */
  reply?: string;
}

export const QUICK_CATEGORIES: { value: QuickCategory; label: string }[] = [
  { value: 'esenciales', label: 'Esenciales' },
  { value: 'cortesia', label: 'Cortesía' },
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

type Row = [id: string, romaji: string, es: string, jp: string, extra?: Pick<QuickPhrase, 'tts' | 'note' | 'steps'>];

// Los identificadores se guardan en favoritos: nunca se cambian ni se reutilizan.
const build = (category: QuickCategory, rows: Row[]): QuickPhrase[] =>
  rows.map(([id, romaji, es, jp, extra]) => ({ id, category, romaji, es, jp, ...extra }));

export const QUICK: QuickPhrase[] = [
  ...build('esenciales', [
    ['QE01', 'Ūbā Ītsu desu.', 'Soy de Uber Eats.', 'ウーバーイーツです。'],
    ['QE02', 'Bangō wa… desu.', 'El número es…', '番号は…です。', {
      tts: '番号は、エー、イチ、ニ、サン、です。',
      note: 'Di tu código en lugar de «…». El audio usa el ejemplo A123: ē, ichi, ni, san.',
      steps: NUMBER,
    }],
    ['QE09', 'A123 desu.', 'Es el A123.', 'A123です。', {
      tts: 'エー、イチ、ニ、サン、です。',
      note: 'Cuando ya te han preguntado el número. Di tu código en lugar de A123.',
    }],
    ['QE03', 'Kochira desu.', 'Es este.', 'こちらです。', { note: 'Al mostrar el número o señalar algo.' }],
    ['QE04', 'Wakarimashita.', 'Entendido.', 'わかりました。'],
    ['QE05', 'Sumimasen.', 'Disculpe.', 'すみません。', { note: 'Para llamar la atención o disculparte.' }],
    ['QE06', 'Dōzo.', 'Aquí tiene.', 'どうぞ。', { note: 'Al entregar algo en mano.' }],
    ['QE07', 'Onegai shimasu.', 'Por favor.', 'お願いします。', { note: 'Al pedir algo o mostrar la pantalla.' }],
    ['QE08', 'Arigatō gozaimasu.', 'Muchas gracias.', 'ありがとうございます。'],
  ]),
  ...build('cortesia', [
    ['QK01', 'Shitsurei shimasu.', 'Con permiso.', '失礼します。', {
      note: 'Al entrar en un local o en un edificio, y también al despedirte.',
    }],
    ['QK02', 'Omatase shimashita.', 'Disculpe la espera.', 'お待たせしました。', {
      note: 'Al entregar algo que el cliente estaba esperando.',
    }],
    ['QK03', 'Gochūmon no shina desu.', 'Aquí tiene lo que ha pedido.', 'ご注文の品です。', {
      tts: 'ご注文のしなです。',
      note: 'Al entregar el pedido en mano.',
    }],
    ['QK04', 'Arigatō gozaimashita.', 'Muchas gracias (al finalizar una interacción).', 'ありがとうございました。', {
      note: 'En pasado: agradece algo que ya ha terminado, como la recogida o la entrega.',
    }],
    ['QK05', 'Kashikomarimashita.', 'De acuerdo, entendido. (Formal).', 'かしこまりました。', {
      note: 'Correcta, pero más formal de lo que sueles necesitar: con Wakarimashita basta.',
    }],
    ['QK06', 'Oisogashii tokoro sumimasen.', 'Disculpe por molestarle mientras está ocupado.', 'お忙しいところすみません。', {
      note: 'Al pedir algo a alguien que está trabajando.',
    }],
    ['QK07', 'Go kyōryoku arigatō gozaimasu.', 'Gracias por su colaboración.', 'ご協力ありがとうございます。', {
      note: 'Cuando alguien te ayuda, por ejemplo a encontrar la entrada.',
    }],
    ['QK08', 'Ki o tsukete kudasai.', 'Cuídese / tenga cuidado.', '気をつけてください。', {
      note: 'No suele hacer falta como despedida a un cliente que está en su casa.',
    }],
  ]),
  ...build('restaurante', [
    ['QR01', 'Mō dekite imasu ka?', '¿Ya está preparado?', 'もうできていますか？'],
    ['QR02', 'Ato nanpun desu ka?', '¿Cuántos minutos faltan?', 'あと何分ですか？', { steps: MINUTES }],
    ['QR03', 'Machimasu.', 'Esperaré.', '待ちます。', { note: 'Si el pedido todavía no está listo.' }],
    ['QR04', 'Kore de zenbu desu ka?', '¿Esto es todo?', 'これで全部ですか？'],
    ['QR05', 'Nomimono wa arimasu ka?', '¿Hay bebidas?', '飲み物はありますか？'],
    ['QR06', 'Niken desu.', 'Son dos pedidos.', '二件です。', { note: 'Se entiende si ya estáis hablando de pedidos.' }],
    ['QR09', 'Niken arimasu.', 'Hay dos.', '二件あります。', { note: 'Al avisar de que recoges dos pedidos.' }],
    ['QR10', 'Niken uketori ni kimashita.', 'Vengo a recoger dos pedidos.', '二件受け取りに来ました。'],
    ['QR11', 'Mō ikken arimasu.', 'Hay otro pedido más.', 'もう一件あります。', { tts: 'もういっけんあります。' }],
    ['QR12', 'Betsu no chūmon desu.', 'Es otro pedido distinto.', '別の注文です。'],
    ['QR07', 'Kakunin shimasu.', 'Lo confirmo.', '確認します。', { note: 'Lo vas a comprobar ahora.', steps: CONFIRM }],
    ['QR13', 'Kakunin shimashita.', 'Ya lo he confirmado.', '確認しました。', { note: 'Ya está comprobado.' }],
    ['QR08', 'Kore desu ka?', '¿Es este?', 'これですか？', { note: 'Al señalar una bolsa o un pedido.' }],
  ]),
  ...build('cliente', [
    ['QC01', 'Tōchaku shimashita.', 'He llegado.', '到着しました。'],
    ['QC02', 'Iriguchi ni imasu.', 'Estoy en la entrada.', '入口にいます。'],
    ['QC03', 'Iriguchi wa doko desu ka?', '¿Dónde está la entrada?', '入口はどこですか？', { steps: ENTRANCE }],
    ['QC12', 'Dochira no iriguchi desu ka?', '¿Qué entrada es?', 'どちらの入口ですか？', {
      note: 'Si el edificio tiene varias entradas.',
    }],
    ['QC04', 'Nankai desu ka?', '¿Qué planta es?', '何階ですか？', {
      tts: 'なんかいですか？',
      note: 'En Japón, la planta de la calle es la primera (ikkai).',
      steps: FLOOR,
    }],
    ['QC05', 'Heya bangō wa?', '¿El número de apartamento?', '部屋番号は？', {
      note: 'Muy directa. Más natural: Heya bangō wa nanban desu ka?',
    }],
    ['QC11', 'Heya bangō wa nanban desu ka?', '¿Cuál es el número de apartamento?', '部屋番号は何番ですか？'],
    ['QC06', 'Koko de ii desu ka?', '¿Está bien aquí?', 'ここでいいですか？', { note: 'Al señalar el lugar de entrega.' }],
    ['QC07', 'Koko ni oite mo ii desu ka?', '¿Puedo dejarlo aquí?', 'ここに置いてもいいですか？'],
    ['QC13', 'Genkan no mae ni oite mo ii desu ka?', '¿Puedo dejarlo delante de la puerta de su vivienda?', '玄関の前に置いてもいいですか？'],
    ['QC14', 'Oki-hai de yoroshii desu ka?', '¿Está bien si dejo el pedido sin entregárselo en mano?', '置き配でよろしいですか？', {
      tts: 'おきはいでよろしいですか？',
      note: 'Oki-hai: dejar el pedido sin entrega en mano.',
    }],
    ['QC08', 'Akete kudasai.', 'Abra, por favor.', '開けてください。', {
      note: 'Directa. Por el interfono es mejor Akete itadakemasu ka?',
    }],
    ['QC10', 'Akete itadakemasu ka?', '¿Podría abrirme?', '開けていただけますか？', {
      note: 'La forma preferible para pedir por el interfono que abran.',
    }],
    ['QC09', 'Oite okimashita.', 'Ya lo he dejado.', '置いておきました。'],
    ['QC15', 'Ima ikimasu.', 'Voy ahora.', '今行きます。', { note: 'Cuando te piden que subas o que vayas.' }],
  ]),
  ...build('incidencias', [
    ['QI01', 'Wakarimasen.', 'No entiendo.', 'わかりません。', { steps: NOT_UNDERSTOOD }],
    ['QI02', 'Sukoshi dake desu.', 'Solo un poco.', '少しだけです。', { note: 'Si te preguntan si hablas japonés.' }],
    ['QI03', 'Mada benkyōchū desu.', 'Todavía estoy estudiando.', 'まだ勉強中です。'],
    ['QI04', 'Yukkuri onegai shimasu.', 'Despacio, por favor.', 'ゆっくりお願いします。'],
    ['QI05', 'Mō ichido onegai shimasu.', 'Una vez más, por favor.', 'もう一度お願いします。'],
    ['QI06', 'Chotto matte kudasai.', 'Un momento, por favor.', 'ちょっと待ってください。', {
      note: 'Más formal: Shōshō omachi kudasai.',
    }],
    ['QI07', 'Chigau mitai desu.', 'Parece que no es correcto.', '違うみたいです。', {
      note: 'Si el pedido o la dirección no coincide.',
    }],
    ['QI08', 'Sukoshi okuremasu.', 'Me retrasaré un poco.', '少し遅れます。'],
    ['QI09', 'Mitsukarimasen.', 'No lo encuentro.', '見つかりません。', { note: 'Al buscar la entrada o la dirección.' }],
    ['QI10', "Hon'yaku apuri, ii desu ka?", '¿Puedo utilizar el traductor?', '翻訳アプリ、いいですか？', {
      note: 'Mientras enseñas el teléfono.',
    }],
  ]),
  ...build('comprender', [
    ['QH01', 'Bangō wa?', '¿El número?', '番号は？', { note: 'Te piden el número de pedido.' }],
    ['QH02', 'Nanban desu ka?', '¿Qué número es?', '何番ですか？'],
    ['QH03', 'Gamen o misete kudasai.', 'Muéstreme la pantalla.', '画面を見せてください。'],
    ['QH04', 'Chotto matte kudasai.', 'Espere un momento.', 'ちょっと待ってください。'],
    ['QH05', 'Mada desu.', 'Todavía no está listo.', 'まだです。'],
    ['QH06', 'Mō sugu desu.', 'Enseguida.', 'もうすぐです。'],
    ['QH07', 'Go-fun kurai.', 'Unos cinco minutos.', '5分くらい。'],
    ['QH08', 'Juppun kurai.', 'Unos diez minutos.', '10分くらい。', { tts: 'じゅっぷんくらい。' }],
    ['QH09', 'Kochira desu.', 'Es este / por aquí.', 'こちらです。', { note: 'Fíjate en si señala un pedido o un camino.' }],
    ['QH10', 'Kakunin onegai shimasu.', 'Confírmelo, por favor.', '確認お願いします。'],
    ['QH11', 'Oite kudasai.', 'Déjelo, por favor.', '置いてください。'],
    ['QH12', 'Nikai desu.', 'Segunda planta.', '二階です。', {
      note: 'Es la planta justo encima de la calle, que en Japón es la primera.',
    }],
    ['QH13', 'Ima ikimasu.', 'Voy ahora.', '今行きます。', { note: 'Quien habla va hacia ti.' }],
    ['QH14', 'Daijōbu desu.', 'Está bien / no hay problema.', '大丈夫です。', {
      note: 'Si ofreces algo, puede significar «no, gracias».',
    }],
    ['QH15', 'Ki o tsukete.', 'Ten cuidado.', '気をつけて。', { note: 'Despedida amable.' }],
  ]),
  ...build('vocabulario', [
    ['QV01', 'Bangō', 'Número', '番号', { steps: NUMBER }],
    ['QV02', 'Chūmon', 'Pedido', '注文'],
    ['QV03', 'Uketori', 'Recogida', '受け取り'],
    ['QV04', 'Haitatsu', 'Reparto', '配達'],
    ['QV05', 'Kakunin', 'Confirmación', '確認', { steps: CONFIRM }],
    ['QV06', 'Gamen', 'Pantalla', '画面'],
    ['QV07', 'Zenbu', 'Todo', '全部'],
    ['QV08', 'Nomimono', 'Bebida', '飲み物'],
    ['QV09', 'Ato', 'Lo que falta', 'あと', { note: 'Va delante del tiempo: ato go-fun, faltan cinco minutos.' }],
    // Sin contexto, 何分 también se lee «nanibun».
    ['QV10', 'Nanpun', 'Cuántos minutos', '何分', { tts: 'なんぷん', steps: MINUTES }],
    ['QV11', 'Mada', 'Todavía', 'まだ'],
    ['QV12', 'Mō sugu', 'Enseguida', 'もうすぐ'],
    ['QV13', 'Iriguchi', 'Entrada', '入口', { steps: ENTRANCE }],
    ['QV14', 'Deguchi', 'Salida', '出口'],
    ['QV15', 'Jūsho', 'Dirección', '住所'],
    ['QV16', 'Heya', 'Habitación', '部屋', { note: 'Heya bangō es el número de apartamento.' }],
    ['QV17', 'Nankai', 'Qué planta', '何階', { tts: 'なんかい', note: 'También se oye nangai.', steps: FLOOR }],
    ['QV18', 'Genkan', 'Entrada de la vivienda', '玄関'],
    ['QV19', 'Mae', 'Delante', '前', { tts: 'まえ' }], // Sola, 前 también se lee «zen».
    ['QV20', 'Ura', 'Parte trasera', '裏'],
    ['QV21', 'Migi', 'Derecha', '右'],
    ['QV22', 'Hidari', 'Izquierda', '左'],
    ['QV23', 'Koko', 'Aquí', 'ここ'],
    ['QV24', 'Doko', 'Dónde', 'どこ'],
    ['QV25', 'Sukoshi', 'Un poco', '少し'],
    ['QV26', 'Yukkuri', 'Despacio', 'ゆっくり'],
    ['QV27', 'Chigau', 'Ser diferente / no ser correcto', '違う'],
    ['QV28', 'Daijōbu', 'Estar bien', '大丈夫'],
    ['QV29', 'Onaji', 'Igual', '同じ'],
    ['QV30', 'Machigai', 'Error', '間違い'],
  ]),
];

const byId = new Map(QUICK.map((p) => [p.id, p]));

export function quickPhrase(id: string): QuickPhrase {
  const found = byId.get(id);
  if (!found) throw new Error(`Expresión desconocida: ${id}`);
  return found;
}

/** Cortesía reúne fórmulas nuevas y otras que ya estaban en Esenciales, sin duplicarlas. */
const COURTESY = ['QE05', 'QK01', 'QK02', 'QE01', 'QE03', 'QE06', 'QK03', 'QE08', 'QK04', 'QE07', 'QE04', 'QK05', 'QK06', 'QK07', 'QK08'];

export const quickList = (category: QuickCategory): QuickPhrase[] =>
  category === 'cortesia' ? COURTESY.map(quickPhrase) : QUICK.filter((p) => p.category === category);
