// Todas las expresiones de la aplicación con una misma forma, por identificador estable.
import { LISTENING, type ListenEntry } from './listening';
import { PHRASES, type Phrase } from './phrases';
import { QUICK, type QuickPhrase } from './quick';

export const listenAsQuick = (e: ListenEntry): QuickPhrase => ({
  id: e.id,
  category: 'comprender',
  romaji: e.romaji,
  es: e.es,
  jp: e.jp,
  tts: e.tts,
  note: e.note,
  reply: e.replies[0],
});

const phraseAsQuick = (p: Phrase): QuickPhrase => ({
  id: p.id,
  category: p.kind === 'oir' ? 'comprender' : p.categories.includes('incidencias') ? 'incidencias' : 'cliente',
  romaji: p.romaji,
  es: p.es,
  jp: p.jp,
  tts: p.tts,
});

const ALL = new Map<string, QuickPhrase>(
  [...PHRASES.map(phraseAsQuick), ...QUICK, ...LISTENING.map(listenAsQuick)].map((p) => [p.id, p]),
);

/** Expresiones de «Qué oír» con el mismo japonés que otra de la aplicación. */
export const listenCopies = (id: string): string[] =>
  LISTENING.filter((e) => e.id !== id && e.jp === ALL.get(id)?.jp).map((e) => e.id);

/** Identificadores que se pueden guardar en favoritos, en orden de aparición. */
export const KNOWN_IDS: readonly string[] = [...ALL.keys()];

export function anyPhrase(id: string): QuickPhrase {
  const found = ALL.get(id);
  if (!found) throw new Error(`Expresión desconocida: ${id}`);
  return found;
}

/** Interfono, «Qué decir»: referencias a expresiones que ya existen, sin duplicarlas. */
export const INTERCOM_SAY = [
  'QE01', 'QC01', 'QC02', 'QC10', 'QC04', 'QC11', 'QC12', 'QC06',
  'QC13', 'QC14', 'QI05', 'QI04', 'I05', 'QC15', 'QE04', 'QE08',
];
