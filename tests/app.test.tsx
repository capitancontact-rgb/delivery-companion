import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { initOverlay } from '../src/lib/overlay';
import { refreshVoices } from '../src/lib/speech';
import { loadFavorites, loadSettings, loadStats, DEFAULT_SETTINGS, EMPTY_STATS } from '../src/lib/storage';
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

const SECRET = 'ZX81QK';

initOverlay();

beforeEach(() => {
  window.scrollTo = () => undefined;
  localStorage.clear();
  location.hash = '';
  removeSpeech();
  act(() => refreshVoices());
});
afterEach(cleanup);

describe('aplicación sin voz disponible', () => {
  it('arranca en Reparto y abre todas las pantallas', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Reparto' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByText('Código de pedido')).toBeTruthy();
    for (const [route, title] of [
      ['codigo', 'Código de pedido'],
      ['restaurante', 'Restaurante'],
      ['cliente', 'Cliente'],
      ['incidencias', 'Incidencias'],
      ['favoritas', 'Favoritas'],
      ['ajustes', 'Ajustes'],
      ['diagnostico', 'Diagnóstico'],
      ['aprender', 'Aprender'],
      ['aprender/caracteres', 'Números y letras'],
      ['aprender/pronunciar', 'Pronunciar códigos'],
      ['aprender/escuchar', 'Escuchar códigos'],
      ['aprender/frases', 'Comprender frases'],
      ['aprender/simulaciones', 'Simulaciones'],
    ] as const) {
      go(route);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
    }
  });

  it('el ejercicio de escucha se desactiva con una explicación', () => {
    render(<App />);
    go('aprender/escuchar');
    expect(screen.getByText(/necesita una voz japonesa/)).toBeTruthy();
    expect(screen.queryByText('Validar')).toBeNull();
  });

  it('el conversor sigue mostrando la pronunciación', () => {
    render(<App />);
    go('codigo');
    fireEvent.change(screen.getByLabelText('Escribe o pega el código'), { target: { value: 'a7b29' } });
    expect(screen.getByText('ē, nana, bī, ni, kyū.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Reproducir' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('privacidad y persistencia', () => {
  it('el código no llega a localStorage, sessionStorage, URL ni historial', async () => {
    installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    const { unmount } = render(<App />);
    go('codigo');
    fireEvent.change(screen.getByLabelText('Escribe o pega el código'), { target: { value: SECRET } });
    fireEvent.click(screen.getByRole('button', { name: 'Reproducir' }));
    fireEvent.click(screen.getByRole('button', { name: /Mostrar código/ }));
    expect(within(screen.getByRole('dialog')).getByText('Z')).toBeTruthy();

    const everything = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state]);
    expect(everything).not.toContain(SECRET);

    // El botón Atrás cierra la pantalla completa sin salir del conversor.
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();

    unmount();
    render(<App />);
    expect((screen.getByLabelText('Escribe o pega el código') as HTMLInputElement).value).toBe('');
  });

  it('los favoritos persisten y aparecen en su pantalla', () => {
    render(<App />);
    go('restaurante');
    fireEvent.click(screen.getAllByRole('button', { name: 'Añadir a favoritos' })[1]!);
    expect(loadFavorites()).toEqual(['R02']);
    go('favoritas');
    expect(screen.getByText('Vengo a recoger un pedido.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de favoritos' }));
    expect(loadFavorites()).toEqual([]);
  });

  it('tolera datos guardados corruptos', () => {
    localStorage.setItem('dc.settings', '{"normalRate":99,"jpSize":5}');
    localStorage.setItem('dc.favorites', '["R01","NOPE"]');
    localStorage.setItem('dc.stats', 'no es json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(loadFavorites()).toEqual(['R01']);
    expect(loadStats()).toEqual(EMPTY_STATS);
  });
});

describe('ejercicios', () => {
  it('escuchar códigos corrige y guarda solo totales', () => {
    installSpeech([voice('Kyoko', 'ja-JP', true)]);
    act(() => refreshVoices());
    render(<App />);
    go('aprender/escuchar');
    fireEvent.change(screen.getByLabelText('Código que has oído'), { target: { value: '?' } });
    expect((screen.getByText('Validar') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Código que has oído'), { target: { value: 'AAAAA' } });
    fireEvent.click(screen.getByText('Validar'));
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(loadStats()).toMatchObject({ codeExercises: 1, codeChars: 5 });
    expect(localStorage.getItem('dc.stats')).not.toContain('AAAAA');
    fireEvent.click(screen.getByText('Siguiente'));
    expect(screen.getByText('Validar')).toBeTruthy();
  });

  it('una simulación se puede completar, con una respuesta fallida por el camino', () => {
    render(<App />);
    go('aprender/simulaciones/S1');
    fireEvent.click(screen.getByText('Voy a contactar con el soporte de Uber Eats.'));
    expect(screen.getByText(/no encaja/)).toBeTruthy();
    fireEvent.click(screen.getByText('Hola, soy de Uber Eats.'));
    fireEvent.click(screen.getByText('Continuar'));
    fireEvent.click(screen.getByText('Este es el número de pedido.'));
    fireEvent.click(screen.getByText('Continuar'));
    fireEvent.click(screen.getByText('Muchas gracias.'));
    fireEvent.click(screen.getByText('Terminar'));
    expect(screen.getByText('Simulación completada')).toBeTruthy();
    expect(loadStats().simulations).toBeGreaterThan(0);
  });
});
