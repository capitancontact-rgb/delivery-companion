import { LISTEN_NEAR, type ListenEntry } from '../data/listening';
import { NEAR_SYNONYMS, PHRASES, type Phrase } from '../data/phrases';

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface PhraseQuestion {
  target: Phrase;
  options: Phrase[];
}

const tooClose = (a: Phrase, b: Phrase) =>
  a.id === b.id || a.jp === b.jp || NEAR_SYNONYMS.some((g) => g.includes(a.id) && g.includes(b.id));

/** Una frase y tres significados posibles, sin opciones equivalentes entre sí. */
export function makeQuestion(previousId?: string, random: () => number = Math.random): PhraseQuestion {
  const deck = shuffle(PHRASES, random);
  const target = deck.find((p) => p.id !== previousId)!;
  const options = [target];
  for (const p of deck) {
    if (options.length === 3) break;
    if (!options.some((o) => tooClose(o, p))) options.push(p);
  }
  return { target, options: shuffle(options, random) };
}

export interface ListenQuestion {
  target: ListenEntry;
  options: ListenEntry[];
}

const listenTooClose = (a: ListenEntry, b: ListenEntry) =>
  a.id === b.id || a.es === b.es || LISTEN_NEAR.some((g) => g.includes(a.id) && g.includes(b.id));

/** Escucha real: una expresión del grupo elegido y tres significados distintos. */
export function makeListenQuestion(
  pool: readonly ListenEntry[],
  previousId?: string,
  random: () => number = Math.random,
): ListenQuestion {
  const deck = shuffle(pool, random);
  const target = deck.find((e) => e.id !== previousId) ?? deck[0]!;
  const options = [target];
  for (const e of deck) {
    if (options.length === 3) break;
    if (!options.some((o) => listenTooClose(o, e))) options.push(e);
  }
  return { target, options: shuffle(options, random) };
}
