import { useEffect, useRef, useState } from 'react';
import { Header, NoVoiceNotice, Segmented } from '../components/common';
import { Icon } from '../components/Icon';
import { QuickCard } from '../components/QuickCard';
import { anyPhrase, INTERCOM_SAY, listenAsQuick } from '../data/catalog';
import { LISTENING, type ListenContext } from '../data/listening';
import { interpret, LEVEL_TEXT, UNKNOWN_TEXT, type Interpretation } from '../lib/interpret';
import type { OfflineStatus } from '../lib/pwa';
import {
  describeError,
  getRecognition,
  installLocalPack,
  LANG,
  LISTEN_LIMIT_MS,
  localPackStatus,
  micStatus,
  PACK_TEXT,
  supportsLocal,
  type MicStatus,
  type PackStatus,
  type Recognition,
  type RecognitionAlternative,
} from '../lib/recognition';
import { stop as stopSpeech, useSpeech } from '../lib/speech';
import {
  recognitionTestStore,
  saveRecognitionTest,
  settingsStore,
  updateSettings,
  type RecognitionTest,
} from '../lib/storage';
import { createStore, useStore } from '../lib/store';
import { OFFLINE_DETAIL } from './SettingsScreens';

type Tab = 'decir' | 'oir' | 'escuchar';

const TRANSLATE = 'https://translate.google.com/?op=translate&sl=ja&tl=es';

export function IntercomScreen() {
  const [tab, setTab] = useState<Tab>('decir');
  const { quickShowJp } = useStore(settingsStore);
  return (
    <>
      <Header title="Interfono" />
      <Segmented
        label="Función"
        value={tab}
        onChange={(next) => {
          stopSpeech();
          setTab(next);
        }}
        options={[
          { value: 'decir', label: 'Qué decir' },
          { value: 'oir', label: 'Qué oír' },
          { value: 'escuchar', label: 'Escuchar (beta)' },
        ]}
      />
      {tab !== 'escuchar' && (
        <>
          <button type="button" className="btn" onClick={() => updateSettings({ quickShowJp: !quickShowJp })}>
            {quickShowJp ? 'Ocultar la escritura japonesa' : 'Mostrar la escritura japonesa'}
          </button>
          <NoVoiceNotice>Puedes leer el romaji o mostrar el japonés a pantalla completa.</NoVoiceNotice>
        </>
      )}
      {tab === 'decir' && INTERCOM_SAY.map((id) => <QuickCard key={id} phrase={anyPhrase(id)} />)}
      {tab === 'oir' && (
        <>
          <p className="notice">Lo que te pueden decir por el interfono. Escúchalo para reconocerlo.</p>
          {LISTENING.filter((e) => e.context === 'interfono').map((e) => (
            <QuickCard key={e.id} phrase={listenAsQuick(e)} />
          ))}
        </>
      )}
      {tab === 'escuchar' && <Assistant />}
    </>
  );
}

// --- Asistente: modo manual (estable) y micrófono (beta) ---

/** Autorización del modo remoto: solo en memoria, se pierde al cerrar la aplicación. */
const remoteAllowedStore = createStore(false);

type Mode = 'local' | 'remota' | 'bloqueada' | 'no-disponible';

const MODE_TEXT: Record<Mode, string> = {
  local: 'Local: el audio no sale del teléfono.',
  remota: 'Remota: el audio puede enviarse a servidores externos.',
  bloqueada: 'Sin modo local disponible. Puedes autorizar el remoto o usar el modo manual.',
  'no-disponible': 'Este navegador no tiene reconocimiento de voz. Usa el modo manual.',
};

function useRecognitionSupport() {
  const [{ api, ctor }] = useState(getRecognition);
  const [pack, setPack] = useState<PackStatus | 'checking'>(ctor ? 'checking' : 'unavailable');
  useEffect(() => {
    if (!ctor) return;
    let alive = true;
    void localPackStatus(ctor).then((s) => alive && setPack(s));
    return () => {
      alive = false;
    };
  }, [ctor]);
  const install = async () => {
    if (!ctor) return;
    setPack('downloading');
    await installLocalPack(ctor);
    setPack(await localPackStatus(ctor));
  };
  return { api, ctor, pack, install, local: ctor !== null && pack === 'available' && supportsLocal(ctor) };
}

function Assistant() {
  const { ctor, pack, install, local } = useRecognitionSupport();
  const remoteAllowed = useStore(remoteAllowedStore);
  const { activeKey } = useSpeech();
  const [context, setContext] = useState<ListenContext>('interfono');
  const [manual, setManual] = useState('');
  const [result, setResult] = useState<Interpretation | null>(null);
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const mode: Mode = !ctor ? 'no-disponible' : local ? 'local' : remoteAllowed ? 'remota' : 'bloqueada';

  const cancel = () => {
    const r = rec.current;
    rec.current = null;
    clearTimeout(timer.current);
    if (r) {
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      r.abort();
    }
    setListening(false);
    setPartial('');
  };

  // Al salir, cambiar de aplicación o bloquear la pantalla, el micrófono se apaga.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', cancel);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', cancel);
      cancel();
    };
  }, []);

  // Para no escucharse a sí mismo: si empieza a sonar una frase, se deja de escuchar.
  useEffect(() => {
    if (activeKey !== null && rec.current) cancel();
  }, [activeKey]);

  const show = (texts: string[]) => {
    const all = texts.map((t) => interpret(t, context));
    const best = all.find((r) => r.level === 'alta') ?? all.find((r) => r.level === 'posible') ?? all[0]!;
    setResult(best);
    setAlternatives(texts.filter((t) => t !== best.text));
  };

  const listen = () => {
    if (rec.current || !ctor || (mode !== 'local' && mode !== 'remota')) return;
    stopSpeech();
    const r = new ctor();
    r.lang = LANG;
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 3;
    if (mode === 'local') r.processLocally = true;
    const started = performance.now();
    let final = false;
    let failure: string | null = null;

    r.onresult = (e) => {
      if (rec.current !== r) return;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) {
          final = true;
          const alts: RecognitionAlternative[] = Array.from({ length: res.length }, (_, k) => res[k]!);
          show(alts.map((a) => a.transcript.trim()).filter(Boolean));
        } else interim += res[0]?.transcript ?? '';
      }
      setPartial(interim);
    };
    r.onerror = (e) => {
      if (rec.current !== r) return;
      failure = e.error;
      const message = describeError(e.error);
      if (message) setError(message);
    };
    r.onend = () => {
      if (rec.current !== r) return;
      rec.current = null;
      clearTimeout(timer.current);
      setListening(false);
      setPartial('');
      if (!final && !failure) setError('La escucha terminó sin resultado. Vuelve a probar.');
      saveRecognitionTest({
        at: new Date().toISOString(),
        mode,
        outcome: final ? 'ok' : (failure ?? 'sin-resultado'),
        ms: final ? Math.round(performance.now() - started) : undefined,
      });
    };

    rec.current = r;
    setError(null);
    setListening(true);
    try {
      r.start();
    } catch {
      rec.current = null;
      setListening(false);
      setError('No se ha podido iniciar el micrófono. Vuelve a probar.');
      return;
    }
    timer.current = setTimeout(() => r.stop(), LISTEN_LIMIT_MS);
  };

  const clear = () => {
    cancel();
    setResult(null);
    setAlternatives([]);
    setManual('');
    setError(null);
  };

  return (
    <>
      <p className="field-label">Dónde estás</p>
      <Segmented
        label="Contexto"
        value={context}
        onChange={(c) => {
          setContext(c);
          if (result) setResult(interpret(result.text, c));
        }}
        options={[
          { value: 'interfono', label: 'Interfono' },
          { value: 'restaurante', label: 'Restaurante' },
        ]}
      />

      <section className="card stack" aria-labelledby="mic-title">
        <h2 id="mic-title" className="card-title">
          Micrófono · beta
        </h2>
        <p className="small">{MODE_TEXT[mode]}</p>
        {ctor && pack === 'downloadable' && (
          <button type="button" className="btn" onClick={() => void install()}>
            Descargar japonés para reconocimiento local
          </button>
        )}
        {ctor && pack === 'downloading' && <p className="small">Descargando el paquete japonés…</p>}
        {mode === 'bloqueada' && (
          <label className="setting">
            <span>
              Permitir el reconocimiento remoto del navegador
              <span className="small">
                El audio puede enviarse a servidores externos (Google, en Chrome). Pruébalo solo con frases ficticias
                dichas por ti, nunca con conversaciones reales sin consentimiento. Se desactiva al cerrar la aplicación.
              </span>
            </span>
            <input type="checkbox" checked={false} onChange={() => remoteAllowedStore.set(true)} />
          </label>
        )}
        {mode === 'remota' && (
          <button type="button" className="btn" onClick={() => remoteAllowedStore.set(false)}>
            Retirar la autorización remota
          </button>
        )}
        {(mode === 'local' || mode === 'remota') &&
          (listening ? (
            <>
              <p className="mic-on" role="status">
                <Icon name="mic" /> Micrófono activo
              </p>
              <button type="button" className="btn primary big" onClick={() => rec.current?.stop()}>
                Detener
              </button>
            </>
          ) : (
            <button type="button" className="btn primary big" disabled={activeKey !== null} onClick={listen}>
              <Icon name="mic" /> Escuchar japonés
            </button>
          ))}
        {partial && (
          <p className="partial" lang="ja">
            {partial}
          </p>
        )}
        {error && (
          <p className="notice warn" role="alert">
            {error}
          </p>
        )}
        <a className="small" href="#/interfono/diagnostico">
          Diagnóstico del reconocimiento
        </a>
      </section>

      <section className="card stack" aria-labelledby="manual-title">
        <h2 id="manual-title" className="card-title">
          Modo manual
        </h2>
        <label className="field-label" htmlFor="manual-text">
          Escribe o pega japonés de prueba
        </label>
        <textarea
          id="manual-text"
          lang="ja"
          rows={2}
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="row">
          <button
            type="button"
            className="btn primary grow"
            disabled={!manual.trim()}
            onClick={() => {
              setError(null);
              show([manual.trim()]);
            }}
          >
            Interpretar
          </button>
          <button
            type="button"
            className="btn grow"
            onClick={() => setManual(LISTENING[Math.floor(Math.random() * LISTENING.length)]!.jp)}
          >
            Ejemplo
          </button>
        </div>
      </section>

      {result && <ResultView result={result} alternatives={alternatives} onClear={clear} onRetry={mode === 'local' || mode === 'remota' ? listen : undefined} />}
    </>
  );
}

function ResultView({
  result,
  alternatives,
  onClear,
  onRetry,
}: {
  result: Interpretation;
  alternatives: string[];
  onClear: () => void;
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const phrase = result.phrase;
  return (
    <section className="stack" aria-labelledby="result-title">
      <h2 id="result-title" className="section-title">
        Resultado
      </h2>
      <p className="transcript" lang="ja">
        {result.text}
      </p>
      {alternatives.length > 0 && (
        <p className="small">
          También podría ser: <span lang="ja">{alternatives.join(' / ')}</span>
        </p>
      )}
      <p className={`level ${result.level}`}>{LEVEL_TEXT[result.level]}</p>
      {result.level === 'ninguna' && <p className="es">{UNKNOWN_TEXT}</p>}
      {phrase && (
        <p className="es">
          {phrase.exact ? 'Frase conocida: ' : 'Se parece a (no es una traducción completa): '}«{phrase.entry.es}»
        </p>
      )}
      {result.findings.length > 0 && (
        <ul className="findings">
          {result.findings.map((f, i) => (
            <li key={i} className={f.negated ? 'negated' : f.level}>
              <strong>{f.meaning}</strong>
              {f.detail && <span className="small">{f.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {result.warnings.map((w) => (
        <p key={w} className="notice warn">
          {w}
        </p>
      ))}
      <p className="field-label">Respuestas posibles</p>
      {result.replies.map((id) => (
        <QuickCard key={id} phrase={anyPhrase(id)} />
      ))}
      <div className="row">
        {onRetry && (
          <button type="button" className="btn grow" onClick={onRetry}>
            Escuchar otra vez
          </button>
        )}
        <button type="button" className="btn grow" onClick={() => void copy()}>
          {copied ? 'Copiado' : 'Copiar'}
        </button>
        <button type="button" className="btn grow" onClick={onClear}>
          Borrar
        </button>
      </div>
      <a className="btn" href={TRANSLATE} target="_blank" rel="noopener noreferrer">
        Abrir Google Translate <Icon name="external" size={18} />
      </a>
      <p className="small">Google Translate se abre vacío: pega allí el texto copiado si quieres traducirlo.</p>
    </section>
  );
}

// --- Diagnóstico del reconocimiento ---

const PERMISSION_TEXT: Record<MicStatus['permission'], string> = {
  granted: 'Permitido',
  denied: 'Denegado',
  prompt: 'Se pedirá al escuchar',
  unknown: 'El navegador no lo indica',
};

function testText(test: RecognitionTest): string {
  const when = new Date(test.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  const outcome =
    test.outcome === 'ok'
      ? `correcta en ${((test.ms ?? 0) / 1000).toFixed(1)} s`
      : test.outcome === 'sin-resultado'
        ? 'sin resultado'
        : `error (${test.outcome})`;
  return `${when} · ${test.mode} · ${outcome}`;
}

export function IntercomDiagnosticsScreen({ offline }: { offline: OfflineStatus }) {
  const { voice } = useSpeech();
  const { api, ctor, pack } = useRecognitionSupport();
  const test = useStore(recognitionTestStore);
  const [mic, setMic] = useState<MicStatus | null>(null);
  useEffect(() => {
    let alive = true;
    void micStatus().then((m) => alive && setMic(m));
    return () => {
      alive = false;
    };
  }, []);

  const rows: [string, string, boolean][] = [
    ['Síntesis japonesa', voice ? voice.name : 'No disponible', voice !== null],
    ['Aplicación offline', OFFLINE_DETAIL[offline], offline === 'ready'],
    ['Reconocimiento de voz', api ?? 'No disponible', api !== null],
    ['Procesamiento local compatible', ctor ? (supportsLocal(ctor) ? 'Sí' : 'No') : 'No', ctor !== null && supportsLocal(ctor)],
    ['Paquete japonés local', pack === 'checking' ? 'Comprobando…' : PACK_TEXT[pack], pack === 'available'],
    [
      'Micrófono',
      mic
        ? `${PERMISSION_TEXT[mic.permission]}${mic.devices === null ? '' : ` · ${mic.devices} detectado${mic.devices === 1 ? '' : 's'}`}`
        : 'Comprobando…',
      mic?.permission === 'granted' || (mic?.devices ?? 0) > 0,
    ],
    ['Última prueba técnica', test ? testText(test) : 'Ninguna', test?.outcome === 'ok'],
  ];
  return (
    <>
      <Header title="Diagnóstico del reconocimiento" />
      <dl className="diag">
        {rows.map(([name, value, ok]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className={ok ? 'ok' : 'off'}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="notice">
        Que la aplicación funcione sin conexión no significa que el reconocimiento también lo haga. Solo el modo local
        puede funcionar sin red, y solo se confirma probándolo en modo avión.
      </p>
      <p className="small">La última prueba guarda la fecha, el modo y el resultado. Nunca el audio ni el texto.</p>
      {test && (
        <button type="button" className="btn" onClick={() => saveRecognitionTest(null)}>
          Borrar la última prueba
        </button>
      )}
    </>
  );
}
