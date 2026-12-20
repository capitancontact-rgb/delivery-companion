import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { PHRASES } from '../src/data/phrases';
import { QUICK, QUICK_CATEGORIES, quickList } from '../src/data/quick';
import { parseCode, toJapanese, toRomaji } from '../src/lib/order-code';
import { refreshVoices } from '../src/lib/speech';
import { loadFavorites, loadSettings, loadStats, resetSettings } from '../src/lib/storage';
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
const openCategory = (name: string) =>
  fireEvent.click(within(screen.getByRole('group', { name: 'Categoría' })).getByRole('button', { name }));
const card = (romaji: string) => within(screen.getByText(romaji).closest('article')!);

beforeEach(() => {
  window.scrollTo = () => undefined;
  act(() => resetSettings());
  localStorage.clear();
  location.hash = '';
  removeSpeech();
  act(() => refreshVoices());
});
afterEach(cleanup);

describe('contenido de Japonés rápido', () => {
  it('tiene las 100 expresiones previstas, sin chocar con las frases existentes', () => {
    // V0.3: Cortesía (15, de ellas 7 reutilizadas) y 12 expresiones operativas nuevas.
    expect(QUICK).toHaveLength(100);
    const counts = QUICK_CATEGORIES.map((c) => quickList(c.value).length);
    expect(counts).toEqual([9, 15, 13, 15, 10, 15, 30]);
    const ids = [...PHRASES, ...QUICK].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('romaji, español y japonés coinciden en forma y puntuación', () => {
    for (const line of QUICK.flatMap((p) => [p, ...(p.steps ?? [])])) {
      expect(line.romaji, line.romaji).toMatch(/^[A-ZŌŪĪ][a-zA-ZāīūēōŌŪĪ0-9' ,…-]*[.?]?$/);
      expect(line.jp, line.romaji).toMatch(/[぀-ヿ一-鿿]/);
      expect(line.jp.endsWith('？'), line.romaji).toBe(line.romaji.endsWith('?'));
      expect(line.jp.endsWith('。'), line.romaji).toBe(line.romaji.endsWith('.'));
      expect(/\?( \(informal\))?$/.test(line.es), line.romaji).toBe(line.romaji.endsWith('?'));
      // La voz nunca recibe la plantilla ni un código sin convertir.
      expect(line.tts ?? line.jp, line.romaji).not.toMatch(/…|[A-Z]/);
    }
  });

  it('el código de ejemplo se lee igual que en el conversor', () => {
    const { entries } = parseCode('A123');
    const template = QUICK.find((p) => p.romaji.includes('…'))!;
    expect(template.note).toContain(toRomaji(entries).replace(/\.$/, ''));
    for (const line of [template, ...template.steps!.slice(1)]) {
      expect(line.tts).toContain(toJapanese(entries).replace(/。$/, ''));
    }
  });

  it('cada ampliación tiene tres niveles distintos', () => {
    const expandable = QUICK.filter((p) => p.steps);
    expect(new Set(expandable.map((p) => p.steps)).size).toBe(6);
    for (const p of expandable) expect(new Set(p.steps!.map((s) => s.romaji)).size, p.id).toBe(3);
  });
});

describe('pantalla Japonés rápido', () => {
  it('se abre desde Reparto y desde Aprender', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /Japonés rápido/ }).getAttribute('href')).toBe('#/rapido');
    go('aprender');
    expect(screen.getByRole('link', { name: /Japonés rápido/ }).getAttribute('href')).toBe('#/rapido');
    go('rapido');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Japonés rápido');
    expect(screen.getByText('Sumimasen.')).toBeTruthy();
  });

  it('muestra las siete categorías e identifica lo que se oye', () => {
    render(<App />);
    go('rapido');
    for (const { value, label } of QUICK_CATEGORIES) {
      openCategory(label);
      expect(screen.getAllByRole('article')).toHaveLength(quickList(value).length);
      expect(screen.queryAllByText('Lo que oyes')).toHaveLength(value === 'comprender' ? 15 : 0);
    }
  });

  it('oculta y recuerda la escritura japonesa sin tocar otras preferencias', () => {
    const { unmount } = render(<App />);
    go('rapido');
    expect(screen.getByText('すみません。')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar la escritura japonesa' }));
    expect(screen.queryByText('すみません。')).toBeNull();
    expect(loadSettings()).toMatchObject({ quickShowJp: false, showRomaji: true });
    unmount();
    render(<App />);
    expect(screen.queryByText('すみません。')).toBeNull();
    expect(screen.getByText('Sumimasen.')).toBeTruthy();
  });

  it('reproduce normal y lento con el texto de síntesis correcto', () => {
    vi.useFakeTimers();
    try {
      const synth = installSpeech([voice('Kyoko', 'ja-JP', true)]);
      act(() => refreshVoices());
      render(<App />);
      go('rapido');
      openCategory('Vocabulario');
      fireEvent.click(card('Nanpun').getByRole('button', { name: 'Reproducir' }));
      act(() => void vi.advanceTimersByTime(100));
      fireEvent.click(card('Chūmon').getByRole('button', { name: 'Reproducir lento' }));
      act(() => void vi.advanceTimersByTime(100));
      const [first, second] = synth.speak.mock.calls.map(([u]) => u);
      expect(first!.text).toBe('なんぷん');
      expect(second!.text).toBe('注文');
      expect(second!.rate).toBeLessThan(first!.rate);
    } finally {
      vi.useRealTimers();
    }
  });

  it('amplía una expresión y cada nivel suena por separado', () => {
    installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('rapido');
    openCategory('Incidencias');
    const c = card('Yukkuri onegai shimasu.');
    expect(c.queryByRole('button', { name: 'Ampliar expresión' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar expresión' }));
    const levels = screen.getAllByRole('listitem');
    expect(levels).toHaveLength(3);
    expect(within(levels[2]!).getByText('Disculpe, no lo entiendo bien.')).toBeTruthy();
    fireEvent.click(within(levels[1]!).getByRole('button', { name: 'Reproducir' }));
    expect(screen.getAllByRole('button', { name: 'Detener' })).toHaveLength(1);
    expect(within(levels[1]!).getByRole('button', { name: 'Detener' })).toBeTruthy();
  });

  it('solo ofrece pantalla completa para lo que dice el repartidor', () => {
    render(<App />);
    go('rapido');
    const show = 'Mostrar a pantalla completa';
    expect(card('Bangō wa… desu.').queryByRole('button', { name: show })).toBeNull();
    fireEvent.click(card('Dōzo.').getByRole('button', { name: show }));
    expect(within(screen.getByRole('dialog')).getByText('どうぞ。')).toBeTruthy();
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
    openCategory('Vocabulario');
    expect(screen.queryByRole('button', { name: show })).toBeNull();
  });

  it('las favoritas nuevas conviven con las anteriores', () => {
    render(<App />);
    go('restaurante');
    fireEvent.click(screen.getAllByRole('button', { name: 'Añadir a favoritos' })[1]!);
    go('rapido');
    fireEvent.click(card('Sumimasen.').getByRole('button', { name: 'Añadir a favoritos' }));
    expect(loadFavorites()).toEqual(['R02', 'QE05']);
    go('favoritas');
    expect(screen.getByText('Vengo a recoger un pedido.')).toBeTruthy();
    fireEvent.click(card('Sumimasen.').getByRole('button', { name: 'Quitar de favoritos' }));
    expect(loadFavorites()).toEqual(['R02']);
  });
});

it('conserva los datos guardados por la V0.1', () => {
  const settings = {
    voiceURI: 'Kyoko', allowRemoteVoice: true, normalRate: 1.1, slowRate: 0.5, showRomaji: false, jpSize: 'grande',
  };
  const stats = {
    pronounced: 3, codeExercises: 4, codePassed: 2, codeChars: 20, codeCharsAccepted: 17,
    phraseAnswers: 9, phraseCorrect: 7, simulations: 1,
  };
  localStorage.setItem('dc.settings', JSON.stringify(settings));
  localStorage.setItem('dc.favorites', '["R01","I04","H07"]');
  localStorage.setItem('dc.stats', JSON.stringify(stats));
  expect(loadSettings()).toEqual({ ...settings, quickShowJp: true });
  expect([...loadFavorites()].sort()).toEqual(['H07', 'I04', 'R01']);
  expect(loadStats()).toEqual(stats);
});
