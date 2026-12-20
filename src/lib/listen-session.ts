// Sesión de escucha (beta). Una pulsación del usuario abre una sesión; dentro de ella el navegador
// puede cortar por silencio (Chrome Android lo hace aunque continuous sea true) y aquí se reanuda,
// con un máximo de tiempo y de reintentos. El texto solo vive en memoria mientras dura la sesión.
import { LANG, type Recognition, type RecognitionClass } from './recognition';

/** Espera antes de reanudar: Chrome necesita soltar el micrófono. */
export const RESUME_DELAY_MS = 250;
/** Si tras stop() el navegador no responde, se cierra con lo que haya. */
export const STOP_GRACE_MS = 2500;
/** Un corte sin voz antes de este tiempo es un fallo, no un silencio. */
const QUICK_CUT_MS = 700;
const MAX_QUICK_CUTS = 3;
/** Con menos tiempo restante no merece la pena reanudar. */
const MIN_REMAINING_MS = 1000;

/** Reanudaciones permitidas: una por cada 2 s de sesión (15 en 30 s, 60 en 120 s). */
export const maxResumes = (limitMs: number): number => Math.floor(limitMs / 2000);

export interface Segment {
  /** Alternativas del navegador; la primera es la principal. */
  alts: string[];
  /** El navegador cortó antes de dar este texto por definitivo. */
  partial: boolean;
}

/** preparando/reanudando/cerrando: el micrófono no está escuchando. */
export type ListenPhase = 'preparando' | 'escuchando' | 'reanudando' | 'cerrando';

export type ListenEnd = 'manual' | 'limite' | 'reintentos' | 'error';

/** Por qué cortó el navegador: sin voz, fin de frase o sin explicación. */
export type CutCause = 'no-speech' | 'speechend' | 'end' | 'network';

export interface ListenOutcome {
  end: ListenEnd;
  error: string | null;
  /** Transcripción completa y alternativas; vacío si no se oyó nada. */
  texts: string[];
  /** Algún tramo quedó sin confirmar: puede faltar el final (y en japonés la negación va al final). */
  incomplete: boolean;
  ms: number;
  cuts: number;
  firstCut: { ms: number; cause: CutCause } | null;
}

export interface ListenSession {
  /** Detiene, espera el resultado pendiente y entrega la transcripción. */
  stop(): void;
  /** Apaga el micrófono y descarta todo, sin avisar. */
  cancel(): void;
}

const bare = (s: string) => s.replace(/[\s、。，．,.!?！？]/g, '');

/**
 * Añade un tramo sin duplicar. Chrome Android repite resultados finales y a veces los envía
 * acumulados («今» / «今開け» / «今開けます»): el que amplía al anterior lo sustituye.
 */
export function addSegment(list: readonly Segment[], next: Segment): Segment[] {
  const text = bare(next.alts[0] ?? '');
  if (!text) return [...list];
  const last = list.at(-1);
  const before = last ? bare(last.alts[0]!) : '';
  if (last && text === before) return [...list.slice(0, -1), last.partial ? next : last];
  if (last && text.startsWith(before)) return [...list.slice(0, -1), next];
  // Un provisional que es solo el principio de lo ya confirmado no aporta nada.
  if (last && next.partial && before.startsWith(text)) return [...list];
  return [...list, next];
}

const SENTENCE_END = /(です|ます|した|ません|さい|ですか|ますか|よ|ね|はい|いいえ|どうぞ|[。？！?!])$/;

/** Une los tramos. Solo separa frases acabadas, para no partir «右では / なく左です». */
export function joinTexts(parts: readonly string[]): string {
  return parts.reduce((all, part) => {
    if (!all) return part;
    return all + (SENTENCE_END.test(all) && !/[。？！?!]$/.test(all) ? '。' : '') + part;
  }, '');
}

/** Transcripción completa y sus alternativas, sin repetir. */
export function transcripts(list: readonly Segment[]): string[] {
  const texts = [0, 1, 2].map((k) => joinTexts(list.map((s) => s.alts[k] ?? s.alts[0]!)));
  return [...new Set(texts)].filter(Boolean);
}

export function startListening(options: {
  ctor: RecognitionClass;
  local: boolean;
  limitMs: number;
  onPhase: (phase: ListenPhase) => void;
  onText: (text: string) => void;
  onDone: (outcome: ListenOutcome) => void;
}): ListenSession {
  const { ctor, local, limitMs, onPhase, onText, onDone } = options;
  const startedAt = Date.now();
  const elapsed = () => Date.now() - startedAt;

  let rec: Recognition | null = null;
  let done: Segment[] = []; // Tramos de escuchas ya cerradas.
  let current: Segment[] = []; // Finales de la escucha en curso.
  let interim = '';
  let ending: 'manual' | 'limite' | null = null;
  let finished = false;
  let cuts = 0;
  let firstCut: ListenOutcome['firstCut'] = null;
  let quickCuts = 0;
  let networkErrors = 0;
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;

  const all = () => {
    const segments = current.reduce(addSegment, done);
    return interim ? addSegment(segments, { alts: [interim], partial: true }) : segments;
  };
  const detach = () => {
    if (!rec) return;
    rec.onstart = rec.onend = rec.onerror = rec.onresult = rec.onaudioend = rec.onspeechend = null;
    rec = null;
  };
  const close = () => {
    finished = true;
    clearTimeout(limitTimer);
    clearTimeout(resumeTimer);
    clearTimeout(graceTimer);
    detach();
  };
  const finish = (end: ListenEnd, error: string | null = null) => {
    if (finished) return;
    const segments = all();
    close();
    onDone({
      end,
      error,
      texts: transcripts(segments),
      incomplete: segments.some((s) => s.partial),
      ms: elapsed(),
      cuts,
      firstCut,
    });
  };

  const requestStop = (why: 'manual' | 'limite') => {
    if (finished || ending) return;
    ending = why;
    clearTimeout(limitTimer);
    clearTimeout(resumeTimer);
    const r = rec;
    if (!r) {
      finish(why); // Entre dos escuchas: no hay nada pendiente.
      return;
    }
    onPhase('cerrando');
    graceTimer = setTimeout(() => {
      finish(why);
      r.abort();
    }, STOP_GRACE_MS);
    r.stop();
  };

  const open = () => {
    const r = new ctor();
    r.lang = LANG;
    r.continuous = true; // Chrome Android puede ignorarlo: por eso existe la reanudación.
    r.interimResults = true;
    r.maxAlternatives = 3;
    if (local) r.processLocally = true;
    const openedAt = Date.now();
    let error: string | null = null;
    let speechEnded = false;
    let heard = false;

    r.onstart = () => {
      if (!ending) onPhase('escuchando');
    };
    // El navegador ya no capta audio, aunque aún no haya enviado «end».
    r.onaudioend = () => {
      if (!ending) onPhase('reanudando');
    };
    r.onspeechend = () => {
      speechEnded = true;
    };
    r.onresult = (e) => {
      heard = true;
      networkErrors = 0;
      // Se reconstruye desde la lista completa: recibir dos veces el mismo evento no duplica.
      current = [];
      interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]!;
        const alts = Array.from({ length: res.length }, (_, k) => res[k]!.transcript.trim()).filter(Boolean);
        if (!alts.length) continue;
        if (res.isFinal) current = addSegment(current, { alts, partial: false });
        else interim = alts[0]!.startsWith(interim) ? alts[0]! : interim + alts[0]!;
      }
      onText(joinTexts(all().map((s) => s.alts[0]!)));
    };
    r.onerror = (e) => {
      error = e.error;
    };
    r.onend = () => {
      done = all();
      current = [];
      interim = '';
      detach();
      if (ending) {
        finish(ending, error === 'no-speech' || error === 'aborted' ? null : error);
        return;
      }
      if (error === 'network') networkErrors++;
      const temporary = error === null || error === 'no-speech' || (error === 'network' && networkErrors < 2);
      if (!temporary) {
        finish('error', error);
        return;
      }
      const cause = (error ?? (speechEnded ? 'speechend' : 'end')) as CutCause;
      firstCut ??= { ms: elapsed(), cause };
      cuts++;
      quickCuts = !heard && Date.now() - openedAt < QUICK_CUT_MS ? quickCuts + 1 : 0;
      if (quickCuts >= MAX_QUICK_CUTS || cuts > maxResumes(limitMs)) {
        finish('reintentos');
        return;
      }
      if (limitMs - elapsed() < MIN_REMAINING_MS) {
        finish('limite');
        return;
      }
      onPhase('reanudando');
      resumeTimer = setTimeout(open, RESUME_DELAY_MS);
    };

    rec = r;
    try {
      r.start();
    } catch {
      detach();
      finish('error', 'start-failed');
    }
  };

  const limitTimer = setTimeout(() => requestStop('limite'), limitMs);
  onPhase('preparando');
  open();

  return {
    stop: () => requestStop('manual'),
    cancel: () => {
      if (finished) return;
      const r = rec;
      close();
      r?.abort();
    },
  };
}
