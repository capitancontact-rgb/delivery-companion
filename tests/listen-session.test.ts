// Sesión de escucha con un navegador simulado: no valida el reconocimiento acústico real.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asIncomplete, interpret } from '../src/lib/interpret';
import {
  joinTexts,
  maxResumes,
  RESUME_DELAY_MS,
  startListening,
  STOP_GRACE_MS,
  type ListenOutcome,
  type ListenPhase,
} from '../src/lib/listen-session';
import type { RecognitionClass } from '../src/lib/recognition';

let instances: Fake[] = [];
class Fake {
  processLocally = false;
  continuous = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onaudioend: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    instances.push(this);
  }
  /** Lista completa de resultados, como la entrega el navegador: [texto, definitivo]. */
  results(...list: [string | string[], boolean][]) {
    const results = list.map(([t, isFinal]) =>
      Object.assign([t].flat().map((transcript) => ({ transcript, confidence: 0.9 })), { isFinal }),
    );
    this.onresult?.({ resultIndex: 0, results });
  }
  end(error?: string) {
    if (error) this.onerror?.({ error });
    this.onend?.();
  }
}
const last = () => instances.at(-1)!;

let outcome: ListenOutcome | null;
let phases: ListenPhase[];
let text: string;
const onDone = vi.fn((o: ListenOutcome) => {
  outcome = o;
});
const open = (seconds = 30) =>
  startListening({
    ctor: Fake as unknown as RecognitionClass,
    local: true,
    limitMs: seconds * 1000,
    onPhase: (p) => phases.push(p),
    onText: (t) => {
      text = t;
    },
    onDone,
  });
const wait = (ms: number) => vi.advanceTimersByTime(ms);
/** Chrome corta por silencio tras `ms` y la sesión se reanuda. */
const silence = (ms: number, error: string | null = 'no-speech') => {
  wait(ms);
  last().end(error ?? undefined);
  wait(RESUME_DELAY_MS);
};

beforeEach(() => {
  vi.useFakeTimers();
  instances = [];
  outcome = null;
  phases = [];
  text = '';
  onDone.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('silencios y reanudación', () => {
  it('espera la respuesta aunque el navegador corte varias veces antes de que hablen', () => {
    const s = open();
    expect(last()).toMatchObject({ continuous: true, processLocally: true });
    for (let i = 0; i < 4; i++) silence(2500);
    expect(outcome).toBeNull();
    expect(instances).toHaveLength(5);
    last().results(['どちら様ですか', true]);
    expect(outcome).toBeNull(); // El primer resultado no termina la sesión.
    s.stop();
    last().end();
    expect(outcome).toMatchObject({ end: 'manual', texts: ['どちら様ですか'], cuts: 4, firstCut: { ms: 2500, cause: 'no-speech' } });
  });

  it('si el navegador aguanta el silencio, no abre otra escucha', () => {
    open(60);
    wait(45_000);
    expect(instances).toHaveLength(1);
    expect(last().stop).not.toHaveBeenCalled();
  });

  it('no dice que escucha mientras el micrófono está cortado', () => {
    open();
    expect(phases).toEqual(['preparando', 'escuchando']);
    last().onaudioend?.();
    expect(phases.at(-1)).toBe('reanudando');
    last().end();
    wait(RESUME_DELAY_MS - 1);
    expect(instances).toHaveLength(1);
    expect(phases.at(-1)).toBe('reanudando');
    wait(1);
    expect(phases.at(-1)).toBe('escuchando');
  });

  it('anota si el corte fue por fin de frase', () => {
    const s = open();
    last().results(['はい', true]);
    last().onspeechend?.();
    silence(1000, null);
    s.cancel();
    expect(onDone).not.toHaveBeenCalled();
    const t = open();
    last().onspeechend?.();
    silence(2000, null);
    t.stop();
    last().end();
    expect(outcome?.firstCut?.cause).toBe('speechend');
  });
});

describe('límites: nunca hay un bucle infinito', () => {
  it.each([15, 30, 60, 120])('a los %i s pide parar y termina', (seconds) => {
    open(seconds);
    wait(seconds * 1000 - 1);
    expect(last().stop).not.toHaveBeenCalled();
    wait(1);
    expect(last().stop).toHaveBeenCalledTimes(1);
    last().end();
    expect(outcome).toMatchObject({ end: 'limite' });
    wait(600_000);
    expect(instances).toHaveLength(1);
  });

  it.each([15, 30, 60, 120])('con cortes continuos en %i s respeta tiempo y reintentos', (seconds) => {
    open(seconds);
    for (let i = 0; i < 1000 && !outcome; i++) silence(900);
    expect(outcome).not.toBeNull();
    expect(outcome!.ms).toBeLessThanOrEqual(seconds * 1000);
    expect(instances.length).toBeLessThanOrEqual(maxResumes(seconds * 1000) + 1);
    const n = instances.length;
    wait(600_000);
    expect(instances).toHaveLength(n);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('abandona tras tres cortes inmediatos seguidos', () => {
    open(120);
    for (let i = 0; i < 10; i++) silence(50, null);
    expect(instances).toHaveLength(3);
    expect(outcome).toMatchObject({ end: 'reintentos', texts: [] });
  });
});

describe('cuándo no se reanuda', () => {
  it.each(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'aborted'])(
    'tras el error %s',
    (code) => {
      open();
      last().results(['はい', true]);
      silence(2000, code);
      wait(60_000);
      expect(instances).toHaveLength(1);
      expect(outcome).toMatchObject({ end: 'error', error: code, texts: ['はい'] }); // Lo oído no se pierde.
    },
  );

  it('un fallo de red se reintenta una vez; si persiste, termina', () => {
    open();
    silence(2000, 'network');
    expect(instances).toHaveLength(2);
    silence(2000, 'network');
    wait(60_000);
    expect(instances).toHaveLength(2);
    expect(outcome).toMatchObject({ end: 'error', error: 'network' });
  });

  it('tras la parada manual, también entre dos escuchas', () => {
    const s = open();
    last().results(['はい', true]);
    last().end();
    s.stop();
    expect(outcome).toMatchObject({ end: 'manual', texts: ['はい'] });
    wait(60_000);
    expect(instances).toHaveLength(1);
  });

  it('tras cancelar: apaga el micrófono y no entrega nada', () => {
    const s = open();
    const r = last();
    r.results(['はい', true]);
    s.cancel();
    expect(r.abort).toHaveBeenCalledTimes(1);
    expect(r.onresult).toBeNull();
    wait(60_000);
    expect(instances).toHaveLength(1);
    expect(onDone).not.toHaveBeenCalled();

    const t = open();
    last().end();
    t.cancel(); // Cancelar durante la pausa también anula la reanudación.
    wait(60_000);
    expect(instances).toHaveLength(2);
  });

  it('si start() falla, termina con error', () => {
    class Broken extends Fake {
      override start = vi.fn(() => {
        throw new Error('InvalidStateError');
      });
    }
    startListening({ ctor: Broken as unknown as RecognitionClass, local: false, limitMs: 30_000, onPhase: () => undefined, onText: () => undefined, onDone });
    expect(outcome).toMatchObject({ end: 'error', error: 'start-failed' });
  });
});

describe('recuperación al detener', () => {
  it('incluye el resultado definitivo que llega después de stop()', () => {
    const s = open();
    last().results(['今開け', false]);
    s.stop();
    expect(last().stop).toHaveBeenCalledTimes(1);
    expect(last().abort).not.toHaveBeenCalled();
    expect(outcome).toBeNull();
    last().results([['今開けます', '今あけます'], true]);
    last().end();
    expect(outcome).toMatchObject({ texts: ['今開けます', '今あけます'], incomplete: false });
  });

  it('usa el parcial si no llega nada mejor, marcado como incompleto', () => {
    const s = open();
    last().results(['今開け', false]);
    s.stop();
    wait(STOP_GRACE_MS); // El navegador no responde a stop().
    expect(instances[0]!.abort).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({ end: 'manual', texts: ['今開け'], incomplete: true });
  });

  it('una frase cortada nunca se da por segura', () => {
    const r = asIncomplete(interpret('今開けます'));
    expect(r.level).toBe('posible');
    expect(r.replies.slice(0, 2)).toEqual(['QI05', 'QI04']);
    expect(r.warnings[0]).toMatch(/Puede faltar el final/);
  });
});

describe('acumulación sin duplicados', () => {
  it('une varias intervenciones y las interpreta juntas', () => {
    const s = open();
    last().results(['今開けます', true]);
    last().results(['今開けます', true], ['二階', false]);
    expect(text).toBe('今開けます。二階');
    last().results(['今開けます', true], ['二階です', true]);
    silence(2000);
    last().results(['玄関の前に置いてください', true]);
    s.stop();
    last().end();
    expect(outcome!.texts).toEqual(['今開けます。二階です。玄関の前に置いてください']);
    expect(interpret(outcome!.texts[0]!).findings.map((f) => f.intent)).toEqual(
      expect.arrayContaining(['apertura-prevista', 'planta', 'dejar']),
    );
  });

  it('ignora eventos repetidos y los finales acumulados de Chrome Android', () => {
    const s = open();
    last().results(['今', true], ['今開け', true], ['今開けます', true], ['今開けます', true]);
    last().results(['今', true], ['今開け', true], ['今開けます', true], ['今開けます', true]);
    silence(2000, null);
    last().results(['今開けます', true]);
    s.stop();
    last().end();
    expect(outcome!.texts).toEqual(['今開けます']);
  });

  it('un parcial cortado se completa en la escucha siguiente', () => {
    const s = open();
    last().results(['三階', false]);
    silence(2000, null);
    last().results(['三階です', true]);
    s.stop();
    last().end();
    expect(outcome).toMatchObject({ texts: ['三階です'], incomplete: false });
  });

  it('no separa una frase partida por una pausa', () => {
    expect(joinTexts(['右では', 'なく左です'])).toBe('右ではなく左です');
    expect(joinTexts(['はい', '開けました。', '二階です'])).toBe('はい。開けました。二階です');
  });
});
