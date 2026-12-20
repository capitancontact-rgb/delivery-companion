import { anyPhrase } from './catalog';
import { phrase, type Phrase } from './phrases';

export type Line = Pick<Phrase, 'id' | 'es' | 'jp' | 'romaji' | 'tts'>;

export interface Turn {
  /** Qué debe hacer el repartidor en este momento. */
  cue: string;
  /** Lo que dice el interlocutor antes de responder (puede estar vacío). */
  heard: Line[];
  reply: Line;
  /** Respuestas incorrectas para esta situación. */
  distractors: Line[];
}

export interface Scenario {
  id: string;
  title: string;
  situation: string;
  speaker: string;
  turns: Turn[];
}

const CAN_YOU_SPEAK: Line = {
  id: 'X01',
  es: '¿Habla japonés?',
  jp: '日本語は話せますか？',
  romaji: 'Nihongo wa hanasemasu ka?',
};

const UNDERSTOOD: Line = {
  id: 'X02',
  es: 'Sí, de acuerdo.',
  jp: 'はい、わかりました。',
  romaji: 'Hai, wakarimashita.',
};

const turn = (cue: string, heard: (string | Line)[], reply: string, distractors: string[]): Turn => ({
  cue,
  heard: heard.map((h) => (typeof h === 'string' ? phrase(h) : h)),
  reply: phrase(reply),
  distractors: distractors.map(phrase),
});

export const SCENARIOS: Scenario[] = [
  {
    id: 'S1',
    title: 'Recogida normal',
    situation: 'Entras en el restaurante para recoger un pedido.',
    speaker: 'Empleado',
    turns: [
      turn('Preséntate al empleado.', [], 'R01', ['I13', 'C10']),
      turn('Responde a lo que te pide.', ['H06'], 'R03', ['R07', 'R09']),
      turn('Te entrega algo. ¿Qué dices?', ['H09'], 'R12', ['R05', 'C07']),
    ],
  },
  {
    id: 'S2',
    title: 'Pedido todavía no preparado',
    situation: 'Llegas al restaurante, pero hay mucho trabajo en la cocina.',
    speaker: 'Empleado',
    turns: [
      turn('Preséntate al empleado.', [], 'R01', ['C06', 'R11']),
      turn('Pregunta lo que necesitas saber.', ['H02'], 'R06', ['C04', 'R11']),
      turn('Reacciona a su respuesta.', ['H04'], 'R07', ['R03', 'C08']),
    ],
  },
  {
    id: 'S3',
    title: 'Confirmar la recogida',
    situation: 'El empleado tiene el pedido y quiere comprobar que es el tuyo.',
    speaker: 'Empleado',
    turns: [
      turn('Responde a lo que te pide.', ['H07'], 'R03', ['R06', 'C09']),
      turn('Responde a lo que te pide.', ['H08'], 'R11', ['R05', 'C05']),
      turn('Ya tienes el pedido. Despídete.', [], 'R12', ['I04', 'R02']),
    ],
  },
  {
    id: 'S4',
    title: 'Entrega en un edificio',
    situation: 'Llegas al edificio del cliente y llamas al interfono.',
    speaker: 'Cliente',
    turns: [
      turn('Preséntate al cliente.', [], 'C01', ['R05', 'I09']),
      turn('Di dónde te encuentras.', [], 'C03', ['R03', 'I08']),
      turn('Reacciona a su respuesta.', ['H13', 'H15'], 'R12', ['R06', 'I10']),
    ],
  },
  {
    id: 'S5',
    title: 'Dificultad lingüística',
    situation: 'Alguien te habla deprisa y te cuesta seguir la conversación.',
    speaker: 'Interlocutor',
    turns: [
      turn('Responde a su pregunta.', [CAN_YOU_SPEAK], 'I01', ['R08', 'C02']),
      turn('Pide ayuda para poder entenderle.', [], 'I03', ['I12', 'C11']),
      turn('Reacciona a su respuesta.', [UNDERSTOOD], 'R12', ['I05', 'C07']),
    ],
  },
];

// Interfono (V0.3). Usan las expresiones de Japonés rápido y el corpus auditivo.
const line = (id: string): Line => {
  const p = anyPhrase(id);
  return { id: p.id, es: p.es, jp: p.jp, romaji: p.romaji, tts: p.tts };
};

const intercomTurn = (cue: string, heard: string[], reply: string, distractors: string[]): Turn => ({
  cue,
  heard: heard.map(line),
  reply: line(reply),
  distractors: distractors.map(line),
});

export const INTERCOM_SCENARIOS: Scenario[] = [
  {
    id: 'S6',
    title: 'Te identifican y abren',
    situation: 'Llamas al interfono de un edificio con puerta automática.',
    speaker: 'Cliente (interfono)',
    turns: [
      intercomTurn('Contestan. ¿Qué dices?', ['L01', 'L02'], 'QE01', ['QR06', 'QR13']),
      intercomTurn('Reacciona a su respuesta.', ['L05'], 'QE08', ['QC14', 'QI08']),
    ],
  },
  {
    id: 'S7',
    title: 'Dejar el pedido en la puerta',
    situation: 'El cliente prefiere no recibir el pedido en mano.',
    speaker: 'Cliente (interfono)',
    turns: [
      intercomTurn('Te preguntan quién eres.', ['L02'], 'QE01', ['QR06', 'QR13']),
      intercomTurn('Reacciona a su petición.', ['L21'], 'QE04', ['QE09', 'QC08']),
      intercomTurn('Ya lo has dejado. Avisa.', [], 'QC09', ['QR07', 'QI08']),
    ],
  },
  {
    id: 'S8',
    title: 'Planta y apartamento',
    situation: 'Te abren la entrada, pero no sabes adónde subir.',
    speaker: 'Cliente (interfono)',
    turns: [
      intercomTurn('Reacciona a lo que te dicen.', ['L06'], 'QE08', ['QR06', 'QI08']),
      intercomTurn('Pregunta a qué planta subir.', [], 'QC04', ['QR01', 'QI07']),
      intercomTurn('Reacciona a su respuesta.', ['L12', 'L20'], 'QE04', ['QR09', 'QC14']),
    ],
  },
  {
    id: 'S9',
    title: 'El cliente baja',
    situation: 'El cliente prefiere bajar a recoger el pedido.',
    speaker: 'Cliente (interfono)',
    turns: [
      intercomTurn('Te preguntan quién eres.', ['L02'], 'QE01', ['QR13', 'QI10']),
      intercomTurn('Reacciona a lo que te dice.', ['L10', 'L27'], 'QR03', ['QC10', 'QR13']),
      intercomTurn('El cliente llega. Entrégale el pedido.', [], 'QK02', ['QI10', 'QR02']),
    ],
  },
  {
    id: 'S10',
    title: 'Pedir que lo repitan',
    situation: 'Te dan indicaciones demasiado rápido.',
    speaker: 'Cliente (interfono)',
    turns: [
      intercomTurn('Contestan. ¿Qué dices?', ['L01'], 'QE01', ['QR06', 'QI08']),
      intercomTurn('No has entendido las indicaciones.', ['L16', 'L19'], 'QI05', ['QE04', 'QE08']),
      intercomTurn('Te lo repiten despacio y ahora lo entiendes.', ['L19'], 'QE04', ['QR06', 'QI08']),
    ],
  },
];
