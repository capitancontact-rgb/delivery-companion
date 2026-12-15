export type Category = 'restaurante' | 'cliente' | 'incidencias';

export interface Phrase {
  id: string;
  /** 'decir': la pronuncia el repartidor. 'oir': la dice el empleado o el cliente. */
  kind: 'decir' | 'oir';
  categories: Category[];
  title: string;
  es: string;
  jp: string;
  romaji: string;
  /** Texto alternativo para la voz, solo si el original puede leerse mal. */
  tts?: string;
}

type Row = [id: string, title: string, es: string, jp: string, romaji: string, tts?: string];

const build = (kind: Phrase['kind'], categories: Category[], rows: Row[]): Phrase[] =>
  rows.map(([id, title, es, jp, romaji, tts]) => ({ id, kind, categories, title, es, jp, romaji, tts }));

export const PHRASES: Phrase[] = [
  ...build('decir', ['restaurante'], [
    ['R01', 'Presentarse', 'Hola, soy de Uber Eats.', 'ウーバーイーツです。', 'Ūbā Ītsu desu.'],
    ['R02', 'Recoger un pedido', 'Vengo a recoger un pedido.', '注文を受け取りに来ました。', 'Chūmon o uketori ni kimashita.'],
    ['R03', 'Número de pedido', 'Este es el número de pedido.', '注文番号はこちらです。', 'Chūmon bangō wa kochira desu.'],
    ['R04', 'Mostrar la pantalla', '¿Puede comprobar esta pantalla, por favor?', 'この画面を確認していただけますか？', 'Kono gamen o kakunin shite itadakemasu ka?'],
    ['R05', 'Pedido preparado', '¿Está preparado el pedido?', '注文はできていますか？', 'Chūmon wa dekite imasu ka?'],
    ['R06', 'Tiempo de espera', '¿Cuántos minutos aproximadamente?', 'あと何分くらいですか？', 'Ato nanpun kurai desu ka?'],
    ['R07', 'Esperar', 'De acuerdo, esperaré.', 'わかりました。待っています。', 'Wakarimashita. Matte imasu.'],
    ['R08', 'Confirmar contenido', '¿Está todo el pedido aquí?', '注文はこれで全部ですか？', 'Chūmon wa kore de zenbu desu ka?'],
    ['R09', 'Bebidas', '¿Hay bebidas?', '飲み物はありますか？', 'Nomimono wa arimasu ka?'],
    ['R10', 'Dos pedidos', 'Tengo que recoger dos pedidos.', '注文を二件受け取りに来ました。', 'Chūmon o niken uketori ni kimashita.'],
    ['R11', 'Confirmación de recogida', 'Voy a confirmar la recogida.', '受け取りを確認します。', 'Uketori o kakunin shimasu.'],
    ['R12', 'Agradecimiento', 'Muchas gracias.', 'ありがとうございます。', 'Arigatō gozaimasu.'],
  ]),
  ...build('decir', ['cliente'], [
    ['C01', 'Presentarse', 'Hola, soy el repartidor de Uber Eats.', 'ウーバーイーツの配達員です。', 'Ūbā Ītsu no haitatsuin desu.'],
    ['C02', 'Llegada', 'He llegado.', '到着しました。', 'Tōchaku shimashita.'],
    ['C03', 'Entrada del edificio', 'Estoy en la entrada del edificio.', '建物の入口にいます。', 'Tatemono no iriguchi ni imasu.'],
    ['C04', 'Dirección', '¿Es correcta esta dirección?', 'この住所で合っていますか？', 'Kono jūsho de atte imasu ka?'],
    ['C05', 'Número de apartamento', '¿Cuál es el número de habitación o apartamento?', '部屋番号を教えていただけますか？', 'Heya bangō o oshiete itadakemasu ka?'],
    ['C06', 'Planta', '¿En qué planta está?', '何階ですか？', 'Nankai desu ka?'],
    ['C07', 'Entrada', '¿Dónde está la entrada?', '入口はどこですか？', 'Iriguchi wa doko desu ka?'],
    ['C08', 'Puerta', '¿Puede abrir la puerta, por favor?', 'ドアを開けていただけますか？', 'Doa o akete itadakemasu ka?'],
    ['C09', 'Entrega en la puerta', '¿Puedo dejar el pedido delante de la puerta?', '玄関の前に置いてもよろしいですか？', 'Genkan no mae ni oite mo yoroshii desu ka?'],
    ['C10', 'Pedido entregado', 'He dejado el pedido delante de la puerta.', '玄関の前に商品を置きました。', 'Genkan no mae ni shōhin o okimashita.'],
    ['C11', 'Entrega en mano', 'Aquí tiene su pedido.', 'ご注文の商品です。', 'Gochūmon no shōhin desu.'],
    // 一日 también se lee «tsuitachi»: se fuerza ichinichi.
    ['C12', 'Despedida', 'Gracias. Que tenga un buen día.', 'ありがとうございます。良い一日を。', 'Arigatō gozaimasu. Yoi ichinichi o.', 'ありがとうございます。良いいちにちを。'],
  ]),
  ...build('decir', ['incidencias'], [
    ['I01', 'Japonés limitado', 'Solo hablo un poco de japonés.', '日本語は少ししか話せません。', 'Nihongo wa sukoshi shika hanasemasen.'],
    ['I02', 'Estudiando japonés', 'Estoy estudiando japonés.', '日本語を勉強しています。', 'Nihongo o benkyō shite imasu.'],
    ['I03', 'Hablar despacio', '¿Puede hablar más despacio, por favor?', 'もう少しゆっくり話していただけますか？', 'Mō sukoshi yukkuri hanashite itadakemasu ka?'],
    ['I04', 'Repetir', 'Una vez más, por favor.', 'もう一度お願いします。', 'Mō ichido onegai shimasu.'],
    ['I05', 'No comprender', 'Disculpe, no lo entiendo bien.', 'すみません、よくわかりません。', 'Sumimasen, yoku wakarimasen.'],
    ['I06', 'Utilizar el traductor', '¿Puedo utilizar una aplicación de traducción?', '翻訳アプリを使ってもいいですか？', "Hon'yaku apuri o tsukatte mo ii desu ka?"],
    ['I07', 'Escribir', '¿Puede escribirlo aquí, por favor?', 'ここに書いていただけますか？', 'Koko ni kaite itadakemasu ka?'],
    ['I08', 'Un momento', 'Un momento, por favor.', '少々お待ちください。', 'Shōshō omachi kudasai.'],
    ['I09', 'Pedido incorrecto', 'Parece que este no es mi pedido.', 'この注文は違うようです。', 'Kono chūmon wa chigau yō desu.'],
    ['I10', 'Pedido incompleto', 'Parece que falta algún producto.', '商品が足りないようです。', 'Shōhin ga tarinai yō desu.'],
    ['I11', 'Dirección difícil de encontrar', 'No encuentro el lugar de entrega.', '配達先が見つかりません。', 'Haitatsusaki ga mitsukarimasen.'],
    ['I12', 'Retraso', 'Disculpe, voy a llegar un poco tarde.', 'すみません、少し遅れます。', 'Sumimasen, sukoshi okuremasu.'],
    ['I13', 'Contactar con soporte', 'Voy a contactar con el soporte de Uber Eats.', 'ウーバーイーツのサポートに連絡します。', 'Ūbā Ītsu no sapōto ni renraku shimasu.'],
    ['I14', 'Problema con la bicicleta', 'Tengo un problema con mi bicicleta.', '自転車のトラブルがありました。', 'Jitensha no toraburu ga arimashita.'],
  ]),
  ...build('oir', ['restaurante', 'cliente'], [
    ['H01', 'Espera', 'Espere un momento.', '少々お待ちください。', 'Shōshō omachi kudasai.'],
  ]),
  ...build('oir', ['restaurante'], [
    ['H02', 'No está listo', 'Todavía no está listo.', 'まだできていません。', 'Mada dekite imasen.'],
    ['H03', 'Casi listo', 'Estará listo pronto.', 'もうすぐできます。', 'Mō sugu dekimasu.'],
    ['H04', '5 minutos', 'Unos cinco minutos.', '5分くらいです。', 'Go-fun kurai desu.'],
    ['H05', '10 minutos', 'Unos diez minutos.', '10分くらいです。', 'Juppun kurai desu.', 'じゅっぷんくらいです。'],
    ['H06', 'Piden el número', 'Dígame el número.', '番号を教えてください。', 'Bangō o oshiete kudasai.'],
    ['H07', 'Piden ver la pantalla', 'Muéstreme la pantalla.', '画面を見せてください。', 'Gamen o misete kudasai.'],
    ['H08', 'Piden confirmar', 'Confirme la recogida.', '受け取りの確認をお願いします。', 'Uketori no kakunin o onegai shimasu.'],
    ['H09', 'Entregan el pedido', 'Este es el pedido.', 'こちらです。', 'Kochira desu.'],
    ['H10', 'Está completo', 'Es todo.', '以上です。', 'Ijō desu.'],
  ]),
  ...build('oir', ['restaurante', 'cliente'], [
    ['H11', 'Despedida', 'Tenga cuidado.', '気をつけて。', 'Ki o tsukete.'],
  ]),
  ...build('oir', ['cliente'], [
    ['H12', 'Dejar en la puerta', 'Déjelo delante de la puerta.', '玄関の前に置いてください。', 'Genkan no mae ni oite kudasai.'],
    ['H13', 'Segunda planta', 'Está en la segunda planta.', '二階です。', 'Nikai desu.'],
    ['H14', 'Entrada trasera', 'La entrada está detrás.', '入口は裏にあります。', 'Iriguchi wa ura ni arimasu.'],
    ['H15', 'El cliente baja', 'Voy a bajar ahora.', '今降りていきます。', 'Ima orite ikimasu.', '今、おりていきます。'],
  ]),
];

const byId = new Map(PHRASES.map((p) => [p.id, p]));

export function phrase(id: string): Phrase {
  const found = byId.get(id);
  if (!found) throw new Error(`Frase desconocida: ${id}`);
  return found;
}

/** Frases de significado casi idéntico: nunca se ofrecen juntas en un ejercicio. */
export const NEAR_SYNONYMS: string[][] = [
  ['R01', 'C01'],
  ['R12', 'C12'],
  ['I08', 'H01'],
  ['C11', 'H09'],
];
