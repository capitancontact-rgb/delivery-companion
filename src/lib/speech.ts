// Síntesis de voz centralizada. Solo habla con una voz japonesa; si no hay, no habla.
import { createStore, useStore } from './store';
import { settingsStore, type Settings } from './storage';

interface SpeechState {
  supported: boolean;
  /** Voces japonesas detectadas, primero las locales. */
  voices: SpeechSynthesisVoice[];
  /** Identifica qué botón está sonando, o null si no suena nada. */
  activeKey: string | null;
  error: string | null;
}

const store = createStore<SpeechState>({ supported: false, voices: [], activeKey: null, error: null });
const patch = (p: Partial<SpeechState>) => store.set({ ...store.get(), ...p });

const START_DELAY_MS = 60; // Chrome puede ignorar speak() justo después de cancel().
const START_TIMEOUT_MS = 6000;

let token = 0;
let startTimer: ReturnType<typeof setTimeout> | undefined;
let watchdog: ReturnType<typeof setTimeout> | undefined;
// Se conserva la referencia: Chrome puede perder onend si el objeto se recolecta.
let current: SpeechSynthesisUtterance | null = null;

const getSynth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && window.speechSynthesis && 'SpeechSynthesisUtterance' in window
    ? window.speechSynthesis
    : null;

// Android puede devolver «ja_JP» en lugar de «ja-JP».
const isJapanese = (v: SpeechSynthesisVoice) => /^ja([-_]|$)/i.test(v.lang);

export function refreshVoices(): void {
  const synth = getSynth();
  if (!synth) {
    patch({ supported: false, voices: [] });
    return;
  }
  const voices = synth
    .getVoices()
    .filter(isJapanese)
    .sort((a, b) => Number(b.localService) - Number(a.localService));
  patch({ supported: true, voices });
}

export function initSpeech(): void {
  refreshVoices();
  const synth = getSynth();
  if (!synth) return;
  synth.addEventListener?.('voiceschanged', refreshVoices);
  // Algunos navegadores Android no emiten voiceschanged: se reintenta unos segundos.
  for (const ms of [300, 1000, 2500, 5000]) {
    setTimeout(() => {
      if (store.get().voices.length === 0) refreshVoices();
    }, ms);
  }
}

/** Voz elegida o, si no está, la primera local. Las remotas requieren autorización explícita. */
export function pickVoice(voices: SpeechSynthesisVoice[], settings: Settings): SpeechSynthesisVoice | null {
  const allowed = voices.filter((v) => v.localService || settings.allowRemoteVoice);
  return allowed.find((v) => v.voiceURI === settings.voiceURI) ?? allowed[0] ?? null;
}

const ERRORS: Record<string, string> = {
  network: 'La voz necesita internet y no hay conexión.',
  'language-unavailable': 'El japonés no está instalado en el motor de voz.',
  'voice-unavailable': 'La voz seleccionada no está disponible.',
  'not-allowed': 'El navegador ha bloqueado el audio. Pulsa otra vez.',
  'audio-busy': 'Otra aplicación está usando el audio.',
};

function clearTimers(): void {
  clearTimeout(startTimer);
  clearTimeout(watchdog);
}

export function stop(): void {
  token++;
  clearTimers();
  current = null;
  getSynth()?.cancel();
  if (store.get().activeKey !== null || store.get().error !== null) patch({ activeKey: null, error: null });
}

/** rate: velocidad propia de un ejercicio; si falta, se usan las de Ajustes. */
export function speak(text: string, key: string, speed: 'normal' | 'slow' = 'normal', rate?: number): void {
  stop();
  refreshVoices();
  const synth = getSynth();
  const settings = settingsStore.get();
  const voice = pickVoice(store.get().voices, settings);
  if (!synth || !voice || !text) {
    if (!voice) patch({ error: 'No hay una voz japonesa disponible. Puedes mostrar el texto.' });
    return;
  }

  const id = token;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = 'ja-JP';
  utterance.rate = rate ?? (speed === 'slow' ? settings.slowRate : settings.normalRate);

  const finish = (error: string | null) => {
    if (id !== token) return; // Evento de una reproducción ya sustituida.
    clearTimers();
    current = null;
    patch({ activeKey: null, error });
  };
  utterance.onstart = () => {
    if (id === token) clearTimeout(watchdog);
  };
  utterance.onend = () => finish(null);
  utterance.onerror = (e) =>
    finish(
      e.error === 'canceled' || e.error === 'interrupted'
        ? null
        : (ERRORS[e.error] ?? 'No se ha podido reproducir la voz.'),
    );

  current = utterance;
  patch({ activeKey: key, error: null });
  startTimer = setTimeout(() => {
    if (current) synth.speak(current);
  }, START_DELAY_MS);
  watchdog = setTimeout(() => {
    if (id !== token) return;
    stop();
    patch({ error: 'La voz no responde. Revisa el diagnóstico en Ajustes.' });
  }, START_TIMEOUT_MS);
}

export function useSpeech() {
  const state = useStore(store);
  const settings = useStore(settingsStore);
  const voice = pickVoice(state.voices, settings);
  return { ...state, voice, available: voice !== null };
}
