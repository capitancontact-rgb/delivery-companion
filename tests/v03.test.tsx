// Pruebas de interfaz de la V0.3. El reconocimiento se simula con eventos falsos:
// estas pruebas no validan el reconocimiento acústico real.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { LISTENING } from '../src/data/listening';
import { QUICK } from '../src/data/quick';
import { INTERCOM_SCENARIOS, SCENARIOS } from '../src/data/scenarios';
import { refreshVoices } from '../src/lib/speech';
import {
  loadFavorites,
  loadListen,
  loadListenLimit,
  loadRecognitionTest,
  loadSettings,
  loadStats,
  recognitionTestStore,
  resetSettings,
  toggleFavorite,
  updateListen,
  DEFAULT_LISTEN,
} from '../src/lib/storage';
import { installSpeech, removeSpeech, voice } from './fake-speech';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: async () => undefined,
  }),
}));

const go = (route: string) =>
  act(() => {
    location.hash = `#/${route}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
const flush = () => act(async () => undefined);
const tab = (name: string) => fireEvent.click(within(screen.getByRole('group', { name: 'Función' })).getByText(name));

// --- Reconocimiento falso ---

type Alt = { transcript: string; confidence: number };
class RemoteOnlyRecognition {
  static instances: RemoteOnlyRecognition[] = [];
  lang = '';
  continuous = true;
  interimResults = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  onaudioend: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    RemoteOnlyRecognition.instances.push(this);
  }
  emit(alternatives: string[], isFinal: boolean) {
    const result = Object.assign(
      alternatives.map((transcript): Alt => ({ transcript, confidence: 0.9 })),
      { isFinal },
    );
    act(() => this.onresult?.({ resultIndex: 0, results: [result] }));
  }
  end() {
    act(() => this.onend?.());
  }
  fail(error: string) {
    act(() => this.onerror?.({ error }));
    this.end();
  }
}
/** Con procesamiento local: available(), install() y processLocally. */
class FakeRecognition extends RemoteOnlyRecognition {
  static available = vi.fn(async () => 'available');
  static install = vi.fn(async () => true);
}
(FakeRecognition.prototype as unknown as { processLocally: boolean }).processLocally = false;

function installRecognition(ctor: unknown) {
  Object.defineProperty(window, 'SpeechRecognition', { value: ctor, configurable: true, writable: true });
}
const last = () => RemoteOnlyRecognition.instances.at(-1)!;

beforeEach(() => {
  window.scrollTo = () => undefined;
  act(() => {
    resetSettings();
    updateListen(DEFAULT_LISTEN);
  });
  localStorage.clear();
  location.hash = '';
  removeSpeech();
  act(() => refreshVoices());
  RemoteOnlyRecognition.instances = [];
  FakeRecognition.available.mockReset().mockResolvedValue('available');
  FakeRecognition.install.mockClear();
  installRecognition(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Interfono', () => {
  it('se abre desde Reparto con sus tres funciones', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /Interfono/ }).getAttribute('href')).toBe('#/interfono');
    go('interfono');
    expect(screen.getAllByRole('article')).toHaveLength(16);
    expect(screen.getByText('Akete itadakemasu ka?')).toBeTruthy();
    tab('Qué oír');
    expect(screen.getAllByText('Lo que oyes')).toHaveLength(30);
    expect(screen.getAllByText(/Puedes responder:/).length).toBeGreaterThan(0);
  });

  it('sin reconocimiento, el modo manual interpreta y sugiere respuestas', () => {
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    expect(screen.getByText(/no tiene reconocimiento de voz/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Escuchar japonés/ })).toBeNull();
    fireEvent.change(screen.getByLabelText('Escribe o pega japonés de prueba'), { target: { value: '今開けます。二階です。' } });
    fireEvent.click(screen.getByText('Interpretar'));
    expect(screen.getByText('Coincidencia contextual alta')).toBeTruthy();
    expect(screen.getByText('Va a abrir: todavía no está abierto.')).toBeTruthy();
    expect(screen.getByText(/Planta 2/)).toBeTruthy();
    expect(screen.getByText('Arigatō gozaimasu.')).toBeTruthy();
    fireEvent.click(screen.getByText('Borrar'));
    expect(screen.queryByText('Resultado')).toBeNull();
  });

  it('una frase desconocida no se interpreta y ofrece pedir que la repitan', () => {
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    fireEvent.change(screen.getByLabelText('Escribe o pega japonés de prueba'), { target: { value: '今日はいい天気ですね' } });
    fireEvent.click(screen.getByText('Interpretar'));
    expect(screen.getByText('No he podido interpretar esta expresión con fiabilidad.')).toBeTruthy();
    expect(screen.getByText('今日はいい天気ですね', { selector: 'p' })).toBeTruthy();
    expect(screen.getByText('Mō ichido onegai shimasu.')).toBeTruthy();
  });
});

describe('reconocimiento beta (eventos simulados)', () => {
  it('en modo local espera en silencio, acumula, se detiene a mano y no guarda el texto', async () => {
    installRecognition(FakeRecognition);
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    // Abrir la pantalla no crea el reconocimiento ni pide el micrófono.
    expect(RemoteOnlyRecognition.instances).toHaveLength(0);
    expect(FakeRecognition.install).not.toHaveBeenCalled();
    expect(screen.getByText(/Local: el audio no sale/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    const r = last();
    expect(r).toMatchObject({ lang: 'ja-JP', continuous: true, interimResults: true, maxAlternatives: 3, processLocally: true });
    expect(r.start).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Micrófono activo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Escuchar japonés/ })).toBeNull();

    // Chrome corta por silencio: el indicador se apaga hasta que vuelve a escuchar.
    vi.useFakeTimers();
    act(() => void vi.advanceTimersByTime(2500));
    last().fail('no-speech');
    expect(screen.queryByText('Micrófono activo')).toBeNull();
    expect(screen.getByText(/Reanudando/)).toBeTruthy();
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.getByText('Micrófono activo')).toBeTruthy();
    expect(last()).not.toBe(r);

    last().emit(['今開け'], false);
    expect(screen.getByText('今開け')).toBeTruthy();
    last().emit(['今開けます', '今あけます'], true);
    expect(screen.getByText('Micrófono activo')).toBeTruthy();
    expect(screen.queryByText('Resultado')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Detener e interpretar' }));
    expect(last().stop).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Terminando…')).toBeTruthy();
    last().end();
    expect(screen.queryByText('Micrófono activo')).toBeNull();
    expect(screen.getByText('Va a abrir: todavía no está abierto.')).toBeTruthy();

    const stored = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state]);
    expect(stored).not.toContain('開け');
    expect(recognitionTestStore.get()).toMatchObject({ mode: 'local', outcome: 'ok', cuts: 1, firstCutCause: 'no-speech' });
    go('interfono/diagnostico');
    expect(screen.getByText('1 · el primero a los 2,5 s (no-speech)')).toBeTruthy();
  });

  it('el modo remoto está desactivado hasta autorizarlo', async () => {
    installRecognition(RemoteOnlyRecognition);
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    expect(screen.queryByRole('button', { name: /Escuchar japonés/ })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /Permitir el reconocimiento remoto/ }));
    expect(screen.getByText(/Remota: el audio puede enviarse/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    expect((last() as { processLocally?: boolean }).processLocally).not.toBe(true);
    // Retirar la autorización apaga el micrófono en el acto.
    fireEvent.click(screen.getByText('Retirar la autorización remota'));
    expect(last().abort).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Escuchar japonés/ })).toBeNull();
  });

  it('el paquete japonés solo se descarga si el usuario lo pide', async () => {
    installRecognition(FakeRecognition);
    FakeRecognition.available.mockResolvedValue('downloadable');
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    expect(FakeRecognition.install).not.toHaveBeenCalled();
    FakeRecognition.available.mockResolvedValue('available');
    fireEvent.click(screen.getByText('Descargar japonés para reconocimiento local'));
    await flush();
    expect(FakeRecognition.install).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Escuchar japonés/ })).toBeTruthy();
  });

  it('explica los errores de permiso, micrófono e idioma, y el final sin resultado', async () => {
    installRecognition(FakeRecognition);
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    for (const [code, text] of [
      ['not-allowed', /Permiso del micrófono denegado/],
      ['audio-capture', /No se puede usar el micrófono/],
      ['aborted', /ha interrumpido la escucha/],
      ['language-not-supported', /japonés no está disponible/],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
      last().fail(code);
      expect(screen.getByRole('alert').textContent, code).toMatch(text);
    }
    expect(recognitionTestStore.get()).toMatchObject({ outcome: 'language-not-supported' });
    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Detener e interpretar' }));
    last().end();
    expect(screen.getByRole('alert').textContent).toMatch(/No se ha detectado voz/);
    expect(screen.getByRole('button', { name: /Escuchar japonés/ })).toBeTruthy();
  });

  it('se detiene a los 30 s, al ocultar la app, al sonar la voz y al salir', async () => {
    installRecognition(FakeRecognition);
    installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    vi.useFakeTimers();

    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    act(() => void vi.advanceTimersByTime(30_000));
    expect(last().stop).toHaveBeenCalledTimes(1);
    last().end();

    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    expect(last().abort).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Micrófono activo')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/al salir de la aplicación/);

    // Interpretar algo y reproducir una respuesta apaga el micrófono.
    fireEvent.change(screen.getByLabelText('Escribe o pega japonés de prueba'), { target: { value: 'どちら様ですか' } });
    fireEvent.click(screen.getByText('Interpretar'));
    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Reproducir' })[0]!);
    expect(last().abort).toHaveBeenCalledTimes(1);

    act(() => void vi.advanceTimersByTime(100));
    fireEvent.click(screen.getAllByRole('button', { name: 'Detener' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    go('');
    expect(last().abort).toHaveBeenCalledTimes(1);
    const total = RemoteOnlyRecognition.instances.length;
    act(() => void vi.advanceTimersByTime(300_000));
    expect(RemoteOnlyRecognition.instances).toHaveLength(total); // Nada se reanuda solo.
  });

  it('la duración máxima se elige, se guarda y se aplica', async () => {
    expect(loadListenLimit()).toBe(30);
    installRecognition(FakeRecognition);
    render(<App />);
    go('interfono');
    tab('Escuchar (beta)');
    await flush();
    vi.useFakeTimers();
    const group = within(screen.getByRole('group', { name: 'Duración máxima' }));
    expect(group.getByText('30 s').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(group.getByText('Manual'));
    expect(screen.getByText(/límite de 120 segundos/)).toBeTruthy();
    expect(loadListenLimit()).toBe(120);
    fireEvent.click(screen.getByRole('button', { name: /Escuchar japonés/ }));
    act(() => void vi.advanceTimersByTime(119_000));
    expect(last().stop).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1000));
    expect(last().stop).toHaveBeenCalledTimes(1);
    localStorage.setItem('dc.listenLimit', '9999');
    expect(loadListenLimit()).toBe(30);
  });

  it('lee la última prueba guardada por la V0.3', () => {
    localStorage.setItem('dc.recognition', '{"at":"2026-12-20T01:00:00.000Z","mode":"local","outcome":"ok","ms":1800}');
    expect(loadRecognitionTest()).toMatchObject({ outcome: 'ok', ms: 1800 });
    expect(loadRecognitionTest()?.cuts).toBeUndefined();
  });
});

describe('Escucha real', () => {
  it('usa sus propias velocidades por nivel y guarda solo totales', () => {
    vi.useFakeTimers();
    const synth = installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('aprender/escucha');
    const rates: number[] = [];
    for (const label of ['1 · Lento', '2 · Normal', '3 · Fluido']) {
      fireEvent.click(within(screen.getByRole('group', { name: 'Nivel' })).getByText(label));
      fireEvent.click(screen.getByText('Práctica libre'));
      act(() => void vi.advanceTimersByTime(100));
      rates.push(synth.speak.mock.calls.at(-1)![0].rate);
      fireEvent.click(screen.getAllByRole('button', { name: /./ }).find((b) => b.className.includes('option'))!);
      fireEvent.click(screen.getByText('Terminar'));
    }
    expect(rates).toEqual([0.7, 0.9, 1.05]);
    expect(rates[0]).toBeLessThan(rates[1]!);
    expect(rates[1]).toBeLessThan(rates[2]!);
    expect(loadListen()).toMatchObject({ answers: 3 });
    expect(loadSettings()).toMatchObject({ normalRate: 0.9, slowRate: 0.65 });
    const stored = localStorage.getItem('dc.listen')!;
    expect(stored).not.toMatch(/[ぁ-んァ-ン一-龯]/);
  });

  it('una sesión de 10 muestra el resultado, las palabras clave y una respuesta', () => {
    installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('aprender/escucha');
    fireEvent.click(screen.getByText('Sesión de 10'));
    expect(screen.queryByText('Palabras clave')).toBeNull();
    for (let i = 1; i <= 10; i++) {
      expect(screen.getByText(`${i} / 10`)).toBeTruthy();
      const options = screen.getAllByRole('button').filter((b) => b.className.includes('option'));
      expect(options).toHaveLength(3);
      fireEvent.click(options[0]!);
      expect(screen.getByText('Palabras clave')).toBeTruthy();
      expect(screen.getByText('Respuesta posible')).toBeTruthy();
      fireEvent.click(screen.getByText(i === 10 ? 'Ver resultado' : 'Siguiente'));
    }
    expect(screen.getByText(/Sesión terminada: \d+ de 10/)).toBeTruthy();
    expect(loadListen()).toMatchObject({ answers: 10, sessions: 1 });
  });

  it('sin voz japonesa no se puede empezar', () => {
    render(<App />);
    go('aprender/escucha');
    expect((screen.getByText('Sesión de 10') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Nivel 4 · Interfono: pendiente/)).toBeTruthy();
  });

  it('cambiar una velocidad del ejercicio no toca Ajustes', () => {
    act(() => updateListen({ rates: { ...DEFAULT_LISTEN.rates, fluido: 1.2 } }));
    expect(loadListen().rates.fluido).toBe(1.2);
    expect(loadSettings()).toMatchObject({ normalRate: 0.9 });
    localStorage.setItem('dc.listen', '{"rates":{"lento":9},"answers":-1,"correct":5}');
    expect(loadListen()).toEqual({ ...DEFAULT_LISTEN, correct: 0 });
  });
});

describe('simulaciones de interfono', () => {
  it('añaden cinco situaciones sin tocar las originales', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
    expect(INTERCOM_SCENARIOS.map((s) => s.id)).toEqual(['S6', 'S7', 'S8', 'S9', 'S10']);
    for (const t of INTERCOM_SCENARIOS.flatMap((s) => s.turns)) {
      expect(new Set([t.reply, ...t.distractors].map((l) => l.id)).size).toBe(3);
    }
  });

  it('se completan con el motor existente', () => {
    render(<App />);
    go('aprender/simulaciones');
    expect(screen.getByText('Planta y apartamento')).toBeTruthy();
    go('aprender/simulaciones/S8');
    for (const answer of ['Muchas gracias.', '¿Qué planta es?', 'Entendido.']) {
      fireEvent.click(screen.getByText(answer));
      fireEvent.click(screen.getByText(/Continuar|Terminar/));
    }
    expect(screen.getByText('Simulación completada')).toBeTruthy();
  });
});

it('conserva favoritos, preferencias y estadísticas de la V0.2', () => {
  const settings = { voiceURI: null, allowRemoteVoice: false, normalRate: 1.1, slowRate: 0.5, showRomaji: false, jpSize: 'grande', quickShowJp: false };
  const stats = { pronounced: 3, codeExercises: 4, codePassed: 2, codeChars: 20, codeCharsAccepted: 17, phraseAnswers: 9, phraseCorrect: 7, simulations: 1 };
  localStorage.setItem('dc.settings', JSON.stringify(settings));
  localStorage.setItem('dc.favorites', '["R02","QE05","QV10","L05"]');
  localStorage.setItem('dc.stats', JSON.stringify(stats));
  expect(loadSettings()).toEqual(settings);
  expect(loadStats()).toEqual(stats);
  expect(loadFavorites()).toEqual(['R02', 'QE05', 'QV10', 'L05']);
  expect(loadListen()).toEqual(DEFAULT_LISTEN);
});

describe('favoritas de Interfono → Qué oír', () => {
  const cards = () => screen.queryAllByRole('article');
  const star = (card: HTMLElement) => fireEvent.click(within(card).getByRole('button', { name: /favoritos/ }));

  it('aparecen en Favoritas, se reproducen y se pueden quitar', () => {
    vi.useFakeTimers();
    const synth = installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('interfono');
    tab('Qué oír');
    const first = cards()[0]!;
    const romaji = LISTENING[0]!.romaji;
    expect(within(first).getByText(romaji)).toBeTruthy();
    star(first);
    expect(loadFavorites()).toEqual(['L01']);

    go('favoritas');
    expect(cards()).toHaveLength(1);
    expect(screen.getByText('Interfono · Qué oír')).toBeTruthy();
    expect(within(cards()[0]!).getByText(romaji)).toBeTruthy();
    fireEvent.click(within(cards()[0]!).getByRole('button', { name: 'Reproducir' }));
    act(() => void vi.advanceTimersByTime(100));
    expect(synth.speak.mock.calls.at(-1)![0].text).toBe(LISTENING[0]!.tts ?? LISTENING[0]!.jp);

    star(cards()[0]!);
    expect(cards()).toHaveLength(0);
    expect(screen.getByText(/Todavía no hay favoritas/)).toBeTruthy();
    expect(loadFavorites()).toEqual([]);
  });

  it('una frase guardada también desde otra categoría sale una vez y se quita del todo', () => {
    const copy = LISTENING.find((e) => QUICK.some((q) => q.jp === e.jp))!;
    const original = QUICK.find((q) => q.jp === copy.jp)!;
    act(() => {
      toggleFavorite(original.id);
      toggleFavorite(copy.id);
    });
    expect(loadFavorites()).toEqual([original.id, copy.id]); // Se guardan ambos identificadores.
    render(<App />);
    go('favoritas');
    expect(cards()).toHaveLength(1);
    star(cards()[0]!);
    expect(cards()).toHaveLength(0);
    expect(loadFavorites()).toEqual([]);
  });

  it('todas las de «Qué oír» guardadas con la V0.3 se muestran', () => {
    const ids = LISTENING.filter((e) => e.context === 'interfono').map((e) => e.id);
    act(() => ids.forEach(toggleFavorite));
    render(<App />);
    go('favoritas');
    expect(cards()).toHaveLength(30);
    act(() => ids.forEach(toggleFavorite));
    expect(loadFavorites()).toEqual([]);
  });
});
