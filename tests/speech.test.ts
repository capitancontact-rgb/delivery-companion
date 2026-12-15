import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickVoice, refreshVoices, speak, stop, useSpeech } from '../src/lib/speech';
import { DEFAULT_SETTINGS, resetSettings, updateSettings } from '../src/lib/storage';
import { installSpeech, removeSpeech, voice } from './fake-speech';

const LOCAL = voice('Kyoko', 'ja_JP', true);
const REMOTE = voice('Google 日本語', 'ja-JP', false);
const ENGLISH = voice('English', 'en-US', true);

const spoken = (synth: ReturnType<typeof installSpeech>) => synth.speak.mock.calls.map(([u]) => u);

describe('síntesis de voz', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSettings();
  });
  afterEach(() => {
    act(() => stop());
    vi.useRealTimers();
  });

  it('usa la voz japonesa local con la velocidad elegida', () => {
    const synth = installSpeech([ENGLISH, REMOTE, LOCAL]);
    speak('ゼロ。', 'a', 'slow');
    vi.advanceTimersByTime(100);
    expect(spoken(synth)).toHaveLength(1);
    expect(spoken(synth)[0]).toMatchObject({ text: 'ゼロ。', voice: LOCAL, lang: 'ja-JP', rate: 0.65 });
  });

  it('no acumula reproducciones al pulsar muchas veces', () => {
    const synth = installSpeech([LOCAL]);
    for (let i = 0; i < 10; i++) speak(`${i}`, 'a');
    vi.advanceTimersByTime(100);
    expect(spoken(synth).map((u) => u.text)).toEqual(['9']);
    expect(synth.cancel.mock.calls.length).toBeGreaterThanOrEqual(10);
  });

  it('ignora los eventos de una reproducción sustituida', () => {
    const synth = installSpeech([LOCAL]);
    const { result } = renderHook(() => useSpeech());
    act(() => {
      speak('1', 'a');
      vi.advanceTimersByTime(100);
      speak('2', 'b');
      vi.advanceTimersByTime(100);
    });
    act(() => spoken(synth)[0]!.onerror!({ error: 'interrupted' }));
    expect(result.current.activeKey).toBe('b');
    act(() => spoken(synth)[1]!.onend!());
    expect(result.current.activeKey).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('detener cancela también una reproducción pendiente', () => {
    const synth = installSpeech([LOCAL]);
    speak('1', 'a');
    stop();
    vi.advanceTimersByTime(10_000);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('avisa si el motor falla o no responde', () => {
    const synth = installSpeech([LOCAL]);
    const { result } = renderHook(() => useSpeech());
    act(() => {
      speak('1', 'a');
      vi.advanceTimersByTime(100);
    });
    act(() => spoken(synth)[0]!.onerror!({ error: 'synthesis-failed' }));
    expect(result.current.error).toMatch(/No se ha podido/);
    act(() => {
      speak('2', 'a');
      vi.advanceTimersByTime(7000);
    });
    expect(result.current).toMatchObject({ activeKey: null, error: expect.stringMatching(/no responde/) });
  });

  it('no usa una voz inglesa, ni una remota sin autorización', () => {
    const synth = installSpeech([ENGLISH, REMOTE]);
    const { result } = renderHook(() => useSpeech());
    act(() => {
      speak('1', 'a');
      vi.advanceTimersByTime(100);
    });
    expect(synth.speak).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ available: false, voices: [REMOTE] });

    act(() => {
      updateSettings({ allowRemoteVoice: true });
      speak('1', 'a');
      vi.advanceTimersByTime(100);
    });
    expect(spoken(synth)[0]!.voice).toBe(REMOTE);
  });

  it('respeta la voz elegida y recurre a otra si desaparece', () => {
    const other = voice('Otoya', 'ja-JP', true);
    expect(pickVoice([LOCAL, other], { ...DEFAULT_SETTINGS, voiceURI: 'Otoya' })).toBe(other);
    expect(pickVoice([LOCAL], { ...DEFAULT_SETTINGS, voiceURI: 'Otoya' })).toBe(LOCAL);
  });

  it('no falla si el navegador no tiene síntesis de voz', () => {
    removeSpeech();
    const { result } = renderHook(() => useSpeech());
    act(() => {
      refreshVoices();
      speak('1', 'a');
    });
    expect(result.current).toMatchObject({ supported: false, available: false });
    expect(result.current.error).toMatch(/No hay una voz/);
  });
});
