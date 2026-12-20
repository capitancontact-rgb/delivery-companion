// Corpus auditivo: lo que el repartidor puede oír por el interfono o en el restaurante.
// Los identificadores L01…L36 se guardan en favoritos: nunca se cambian ni se reutilizan.

export type ListenContext = 'interfono' | 'restaurante';

export type Intent =
  | 'contesta'
  | 'identificacion'
  | 'apertura-prevista'
  | 'apertura-hecha'
  | 'entrar'
  | 'esperar'
  | 'bajar'
  | 'ubicacion'
  | 'planta'
  | 'apartamento'
  | 'direccion'
  | 'dejar'
  | 'en-mano'
  | 'recogida'
  | 'no-listo'
  | 'tiempo';

/** Palabra clave: japonés, romaji y español. */
export type Keyword = [jp: string, romaji: string, es: string];

export interface ListenEntry {
  id: string;
  context: ListenContext;
  romaji: string;
  es: string;
  jp: string;
  /** Texto alternativo para la voz, solo si el original puede leerse mal. */
  tts?: string;
  /** Situación en la que se oye. */
  note: string;
  /** Formas habituales con el mismo significado. Las que cambian el sentido no van aquí. */
  variants: string[];
  keywords: Keyword[];
  intents: Intent[];
  /** Respuestas breves posibles, por identificador de Japonés rápido o de las frases. */
  replies: string[];
}

type Row = [
  id: string,
  romaji: string,
  es: string,
  jp: string,
  note: string,
  intents: Intent[],
  keywords: Keyword[],
  variants: string[],
  replies: string[],
  tts?: string,
];

const build = (context: ListenContext, rows: Row[]): ListenEntry[] =>
  rows.map(([id, romaji, es, jp, note, intents, keywords, variants, replies, tts]) => ({
    id,
    context,
    romaji,
    es,
    jp,
    tts,
    note,
    variants,
    keywords,
    intents,
    replies,
  }));

const WAIT: Keyword = ['待って', 'matte', 'espere'];
const PUT: Keyword = ['置いて', 'oite', 'deje'];
const ENTRANCE: Keyword = ['入口', 'iriguchi', 'entrada'];
const FINE: Keyword = ['大丈夫', 'daijōbu', 'está bien'];

export const LISTENING: ListenEntry[] = [
  // A. Interfono: identificación y apertura
  ...build('interfono', [
    ['L01', 'Hai.', '¿Sí?', 'はい。', 'Contestan al interfono.', ['contesta'], [['はい', 'hai', 'sí / diga']], ['はーい'], ['QE01']],
    ['L02', 'Dochira-sama desu ka?', '¿Quién es?', 'どちら様ですか？', 'Preguntan quién llama.', ['identificacion'],
      [['どちら様', 'dochira-sama', 'quién (educado)']], ['どちらさまですか', 'どなたですか', 'どちら様でしょうか'], ['QE01']],
    ['L03', 'Ūbā desu ka?', '¿Es Uber?', 'ウーバーですか？', 'Comprueban que eres el repartidor.', ['identificacion'],
      [['ウーバー', 'ūbā', 'Uber']], ['ウーバーイーツですか', 'ウーバーさんですか', '配達の方ですか'], ['QE01']],
    ['L04', 'Chotto matte kudasai.', 'Espere un momento.', 'ちょっと待ってください。', 'Te piden un momento antes de abrir o de bajar.', ['esperar'],
      [['ちょっと', 'chotto', 'un poco'], WAIT], ['ちょっと待って', '少々お待ちください', 'お待ちください'], ['QE04']],
    ['L05', 'Ima akemasu.', 'Le abro ahora.', '今開けます。', 'Todavía no está abierto: espera al sonido de la puerta.', ['apertura-prevista'],
      [['今', 'ima', 'ahora'], ['開けます', 'akemasu', 'abro (voy a abrir)']], ['開けますね', '今開けますね', '開けます'], ['QE08']],
    ['L06', 'Akemashita.', 'Ya he abierto.', '開けました。', 'La puerta ya está abierta.', ['apertura-hecha'],
      [['開けました', 'akemashita', 'he abierto (ya)']], ['開けましたよ', 'もう開けました'], ['QE08']],
    ['L07', 'Dōzo, haitte kudasai.', 'Adelante, entre.', 'どうぞ、入ってください。', 'Te invitan a pasar.', ['entrar'],
      [['どうぞ', 'dōzo', 'adelante'], ['入って', 'haitte', 'entre']], ['お入りください', 'どうぞお入りください'], ['QK01'],
      'どうぞ、はいってください。'],
    ['L08', 'Doa wa aite imasu.', 'La puerta está abierta.', 'ドアは開いています。', 'No hace falta que te abran.', ['apertura-hecha'],
      [['ドア', 'doa', 'puerta'], ['開いています', 'aite imasu', 'está abierta']], ['ドア開いてます', 'ドアは開いてますよ'], ['QE08'],
      'ドアはあいています。'],
    ['L09', 'Ōtorokku o kaijo shimasu.', 'Voy a desbloquear el acceso automático.', 'オートロックを解除します。',
      'Edificio con puerta de cierre automático: se abrirá en un momento.', ['apertura-prevista'],
      [['オートロック', 'ōtorokku', 'puerta con cierre automático'], ['解除', 'kaijo', 'desbloquear']], ['オートロック開けます', '解除しますね'],
      ['QE08']],
    ['L10', 'Ima orite ikimasu.', 'Ahora bajo.', '今降りていきます。', 'El cliente baja a recoger el pedido.', ['bajar'],
      [['降りて', 'orite', 'bajar'], ['いきます', 'ikimasu', 'voy']], ['今降ります', '下に行きます', '今下ります'], ['QE04', 'QR03'],
      '今、おりていきます。'],
  ]),
  // B. Interfono: ubicación y desplazamientos
  ...build('interfono', [
    ['L11', 'Nikai desu.', 'Segunda planta japonesa.', '二階です。', 'En Japón la calle es la planta 1: es la primera planta sobre la calle.', ['planta'],
      [['二階', 'nikai', 'planta 2']], ['2階です', '二階'], ['QE04']],
    ['L12', 'Sangai desu.', 'Tercera planta japonesa.', '三階です。', 'Dos plantas por encima de la calle.', ['planta'],
      [['三階', 'sangai', 'planta 3']], ['3階です', '三階'], ['QE04'], 'さんがいです。'],
    ['L13', 'Yonkai desu.', 'Cuarta planta japonesa.', '四階です。', 'Tres plantas por encima de la calle.', ['planta'],
      [['四階', 'yonkai', 'planta 4']], ['4階です', '四階'], ['QE04'], 'よんかいです。'],
    ['L14', 'Erebētā de kite kudasai.', 'Suba por el ascensor, por favor.', 'エレベーターで来てください。', 'Te indican cómo subir.', ['direccion'],
      [['エレベーター', 'erebētā', 'ascensor'], ['来て', 'kite', 'venga']], ['エレベーターでどうぞ', 'エレベーターで上がってください'], ['QE04']],
    ['L15', 'Kaidan de kite kudasai.', 'Venga por las escaleras.', '階段で来てください。', 'Te indican cómo subir.', ['direccion'],
      [['階段', 'kaidan', 'escaleras'], ['来て', 'kite', 'venga']], ['階段でどうぞ', '階段で上がってください'], ['QE04']],
    ['L16', 'Migi ni magatte kudasai.', 'Gire a la derecha.', '右に曲がってください。', 'Indicaciones para llegar.', ['direccion'],
      [['右', 'migi', 'derecha'], ['曲がって', 'magatte', 'gire']], ['右へ曲がってください', '右に曲がって'], ['QE04']],
    ['L17', 'Hidari ni magatte kudasai.', 'Gire a la izquierda.', '左に曲がってください。', 'Indicaciones para llegar.', ['direccion'],
      [['左', 'hidari', 'izquierda'], ['曲がって', 'magatte', 'gire']], ['左へ曲がってください', '左に曲がって'], ['QE04']],
    ['L18', 'Massugu kite kudasai.', 'Venga todo recto.', 'まっすぐ来てください。', 'Indicaciones para llegar.', ['direccion'],
      [['まっすぐ', 'massugu', 'recto'], ['来て', 'kite', 'venga']], ['まっすぐです', 'まっすぐ進んでください'], ['QE04']],
    ['L19', 'Iriguchi wa ura ni arimasu.', 'La entrada está detrás.', '入口は裏にあります。', 'La entrada no es la de la calle principal.', ['ubicacion'],
      [ENTRANCE, ['裏', 'ura', 'parte trasera']], ['入口は裏です', '裏の入口です', '裏口です'], ['QE04']],
    ['L20', 'Heya bangō wa san-maru-ni desu.', 'El apartamento es el 302.', '部屋番号は302です。',
      'Los números de apartamento se dicen cifra a cifra; el 0 suele ser maru.', ['apartamento'],
      [['部屋番号', 'heya bangō', 'número de apartamento'], ['号室', 'gōshitsu', 'apartamento número…']], ['302号室です', '部屋は302です'], ['QE04'],
      '部屋番号は、さん、まる、に、です。'],
  ]),
  // C. Interfono: instrucciones de entrega
  ...build('interfono', [
    ['L21', 'Genkan no mae ni oite kudasai.', 'Déjelo delante de la puerta de mi vivienda.', '玄関の前に置いてください。', 'Entrega sin contacto en la puerta.', ['dejar'],
      [['玄関', 'genkan', 'puerta de la vivienda'], PUT], ['玄関前に置いてください', '玄関の前に置いておいてください'], ['QE04']],
    ['L22', 'Doa no mae de daijōbu desu.', 'Delante de la puerta está bien.', 'ドアの前で大丈夫です。', 'Te autorizan a dejarlo en la puerta.', ['dejar'],
      [['ドアの前', 'doa no mae', 'delante de la puerta'], FINE], ['ドアの前でいいです', 'ドア前で大丈夫です'], ['QE04']],
    ['L23', 'Oki-hai de onegai shimasu.', 'Déjelo sin entrega en mano, por favor.', '置き配でお願いします。', 'Entrega sin contacto.', ['dejar'],
      [['置き配', 'oki-hai', 'dejar sin entrega en mano']], ['置き配で', '置き配にしてください'], ['QE04'], 'おきはいでおねがいします。'],
    ['L24', 'Te-watashi de onegai shimasu.', 'Entréguemelo en mano, por favor.', '手渡しでお願いします。', 'Quiere recibirlo en persona.', ['en-mano'],
      [['手渡し', 'te-watashi', 'en mano']], ['手渡しで', '直接お願いします'], ['QE04'], 'てわたしでおねがいします。'],
    ['L25', 'Soko ni oite kudasai.', 'Déjelo ahí.', 'そこに置いてください。', 'Suele acompañarse de un gesto o de una cámara.', ['dejar'],
      [['そこ', 'soko', 'ahí'], PUT], ['そこに置いておいてください', 'そこでいいです'], ['QE04']],
    ['L26', 'Doa no yoko ni oite kudasai.', 'Déjelo junto a la puerta.', 'ドアの横に置いてください。', 'Entrega sin contacto.', ['dejar'],
      [['横', 'yoko', 'al lado'], PUT], ['ドアの横に置いておいてください'], ['QE04']],
    ['L27', 'Iriguchi de matte ite kudasai.', 'Espere en la entrada.', '入口で待っていてください。', 'El cliente va a bajar.', ['esperar', 'ubicacion'],
      [ENTRANCE, WAIT], ['入口で待っててください', '入口でお待ちください'], ['QE04', 'QR03']],
    ['L28', 'Pōsuto no shita ni oite kudasai.', 'Déjelo debajo del buzón.', 'ポストの下に置いてください。', 'Entrega sin contacto.', ['dejar'],
      [['ポスト', 'pōsuto', 'buzón'], ['下', 'shita', 'debajo'], PUT], ['ポストの下にお願いします'], ['QE04']],
    ['L29', 'Soko de daijōbu desu.', 'Ahí está bien.', 'そこで大丈夫です。', 'Te confirman el lugar que has propuesto.', ['dejar'],
      [['そこ', 'soko', 'ahí'], FINE], ['そこでいいです', 'そこで大丈夫'], ['QE04']],
    ['L30', 'Ima uketori ni ikimasu.', 'Voy a recogerlo ahora.', '今受け取りに行きます。', 'El cliente viene a por el pedido.', ['bajar'],
      [['受け取り', 'uketori', 'recoger'], ['行きます', 'ikimasu', 'voy']], ['取りに行きます', '今取りに行きます'], ['QE04', 'QR03']],
  ]),
  // D. Restaurante: comprensión rápida
  ...build('restaurante', [
    ['L31', 'Bangō wa?', '¿El número?', '番号は？', 'Te piden el número de pedido.', ['recogida'],
      [['番号', 'bangō', 'número']], ['番号をお願いします', '番号は何番ですか'], ['QE09']],
    ['L32', 'Gamen o misete kudasai.', 'Muéstreme la pantalla.', '画面を見せてください。', 'Enseña el pedido en la aplicación.', ['recogida'],
      [['画面', 'gamen', 'pantalla'], ['見せて', 'misete', 'muestre']], ['画面お願いします', '画面見せてもらえますか'], ['QE03']],
    ['L33', 'Mada dekite imasen.', 'Todavía no está preparado.', 'まだできていません。', 'Toca esperar.', ['no-listo'],
      [['まだ', 'mada', 'todavía'], ['できていません', 'dekite imasen', 'no está hecho']], ['まだです', 'まだできてないです'], ['QR03', 'QR02']],
    ['L34', 'Ato gofun kurai desu.', 'Faltan unos cinco minutos.', 'あと5分くらいです。', 'Tiempo de espera.', ['tiempo'],
      [['あと', 'ato', 'lo que falta'], ['5分', 'gofun', 'cinco minutos']], ['5分くらいです', 'あと5分ほどです'], ['QR03'],
      'あとごふんくらいです。'],
    ['L35', 'Kakunin onegai shimasu.', 'Confírmelo, por favor.', '確認お願いします。', 'Comprueba el pedido antes de llevártelo.', ['recogida'],
      [['確認', 'kakunin', 'confirmación']], ['確認をお願いします', 'ご確認ください'], ['QR07']],
    ['L36', 'Kochira de zenbu desu.', 'Esto es todo.', 'こちらで全部です。', 'Te entregan el pedido completo.', ['recogida'],
      [['全部', 'zenbu', 'todo']], ['以上です', 'これで全部です'], ['QE08']],
  ]),
];

const byId = new Map(LISTENING.map((e) => [e.id, e]));

export function listenEntry(id: string): ListenEntry {
  const found = byId.get(id);
  if (!found) throw new Error(`Expresión auditiva desconocida: ${id}`);
  return found;
}

/** Significados casi iguales: nunca se ofrecen juntos en un ejercicio. */
export const LISTEN_NEAR: string[][] = [
  ['L05', 'L09'],
  ['L06', 'L08'],
  ['L10', 'L30'],
];
