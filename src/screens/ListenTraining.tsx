import { useState } from 'react';
import { Header, NoVoiceNotice, Segmented } from '../components/common';
import { Icon } from '../components/Icon';
import { QuickCard } from '../components/QuickCard';
import { anyPhrase } from '../data/catalog';
import { LISTENING, type ListenEntry } from '../data/listening';
import { makeListenQuestion, type ListenQuestion } from '../lib/quiz';
import { speak, stop, useSpeech } from '../lib/speech';
import { LISTEN_RATE_LIMITS, listenStore, updateListen, type ListenLevel } from '../lib/storage';
import { useStore } from '../lib/store';

type Context = 'interfono' | 'restaurante' | 'mixto';

const SESSION_LENGTH = 10;

const LEVELS: { value: ListenLevel; label: string; goal: string }[] = [
  { value: 'lento', label: '1 · Lento', goal: 'Identificar las palabras' },
  { value: 'normal', label: '2 · Normal', goal: 'Comprender la expresión' },
  { value: 'fluido', label: '3 · Fluido', goal: 'Reaccionar con más rapidez' },
];

const poolFor = (context: Context) =>
  context === 'mixto' ? LISTENING : LISTENING.filter((e) => e.context === context);

interface Run {
  free: boolean;
  question: ListenQuestion;
  index: number;
  correct: number;
  chosen: string | null;
  finished: boolean;
}

export function ListenTrainingScreen() {
  const { available } = useSpeech();
  const data = useStore(listenStore);
  const [context, setContext] = useState<Context>('interfono');
  const [level, setLevel] = useState<ListenLevel>('normal');
  const [run, setRun] = useState<Run | null>(null);

  const play = (entry: ListenEntry, rate: number) => speak(entry.tts ?? entry.jp, 'listen:normal', 'normal', rate);

  const start = (free: boolean) => {
    const question = makeListenQuestion(poolFor(context));
    setRun({ free, question, index: 1, correct: 0, chosen: null, finished: false });
    play(question.target, data.rates[level]);
  };

  if (!run) {
    return (
      <>
        <Header title="Escucha real" />
        <p>Escucha sin ver el texto y elige qué significa. Al responder verás la frase, las palabras clave y una respuesta posible.</p>
        <NoVoiceNotice>Este ejercicio necesita una voz japonesa.</NoVoiceNotice>
        <p className="field-label">Dónde</p>
        <Segmented
          label="Contexto"
          value={context}
          onChange={setContext}
          options={[
            { value: 'interfono', label: 'Interfono' },
            { value: 'restaurante', label: 'Restaurante' },
            { value: 'mixto', label: 'Mixto' },
          ]}
        />
        <p className="field-label">Nivel</p>
        <Segmented label="Nivel" value={level} onChange={setLevel} options={LEVELS} />
        <p className="small">{LEVELS.find((l) => l.value === level)!.goal}</p>
        <div className="row">
          <button type="button" className="btn primary grow" disabled={!available} onClick={() => start(false)}>
            Sesión de {SESSION_LENGTH}
          </button>
          <button type="button" className="btn grow" disabled={!available} onClick={() => start(true)}>
            Práctica libre
          </button>
        </div>
        <p className="notice">
          Nivel 4 · Interfono: pendiente. El navegador no deja filtrar su voz para que suene como un altavoz pequeño.
        </p>
        <h2 className="section-title">Velocidades de este ejercicio</h2>
        {LEVELS.map((l) => (
          <label key={l.value} className="setting column">
            <span>
              {l.label}: <strong>{data.rates[l.value].toFixed(2)}</strong>
            </span>
            <input
              type="range"
              {...LISTEN_RATE_LIMITS}
              step={0.05}
              value={data.rates[l.value]}
              onChange={(e) => updateListen({ rates: { ...data.rates, [l.value]: Number(e.target.value) } })}
            />
          </label>
        ))}
        <p className="small">No cambian las velocidades del resto de la aplicación.</p>
      </>
    );
  }

  const { question, chosen } = run;
  const target = question.target;
  const leave = () => {
    stop();
    setRun(null);
  };

  if (run.finished) {
    return (
      <>
        <Header title="Escucha real" />
        <p className="result good" role="status">
          Sesión terminada: {run.correct} de {SESSION_LENGTH}
        </p>
        <button type="button" className="btn primary" onClick={() => start(false)}>
          Otra sesión
        </button>
        <button type="button" className="btn" onClick={leave}>
          Cambiar contexto o nivel
        </button>
      </>
    );
  }

  const choose = (id: string) => {
    stop();
    const right = id === target.id;
    updateListen({ answers: data.answers + 1, correct: data.correct + (right ? 1 : 0) });
    setRun({ ...run, chosen: id, correct: run.correct + (right ? 1 : 0) });
  };

  const next = () => {
    if (!run.free && run.index >= SESSION_LENGTH) {
      stop();
      updateListen({ sessions: data.sessions + 1 });
      setRun({ ...run, finished: true });
      return;
    }
    const nextQuestion = makeListenQuestion(poolFor(context), target.id);
    setRun({ ...run, question: nextQuestion, index: run.index + 1, chosen: null });
    play(nextQuestion.target, data.rates[level]);
  };

  const reply = anyPhrase(target.replies[0]!);

  return (
    <>
      <Header title="Escucha real">
        <span className="small">{run.free ? `${run.index}` : `${run.index} / ${SESSION_LENGTH}`}</span>
      </Header>
      <NoVoiceNotice>Este ejercicio necesita una voz japonesa.</NoVoiceNotice>
      <div className="row">
        <button type="button" className="btn primary grow" onClick={() => play(target, data.rates[level])}>
          <Icon name="play" size={20} /> Repetir
        </button>
        <button type="button" className="btn grow" onClick={() => play(target, data.rates.lento)}>
          <Icon name="play" size={20} /> Más lento
        </button>
      </div>
      <p className="es">¿Qué significa o qué te pide?</p>
      {question.options.map((o) => (
        <button
          key={o.id}
          type="button"
          disabled={chosen !== null}
          className={`btn option ${chosen === null ? '' : o.id === target.id ? 'right' : o.id === chosen ? 'wrong' : ''}`}
          onClick={() => choose(o.id)}
        >
          <span>{o.es}</span>
          {chosen !== null && (o.id === target.id ? '✓' : o.id === chosen ? '✗' : '')}
        </button>
      ))}
      {chosen !== null && (
        <>
          <p className={`result ${chosen === target.id ? 'good' : 'bad'}`} role="status">
            {chosen === target.id ? '¡Correcto!' : 'No era esa'}
          </p>
          <div className="card">
            <p className="quick-romaji">{target.romaji}</p>
            <p className="es">{target.es}</p>
            <p className="quick-jp" lang="ja">
              {target.jp}
            </p>
            <p className="small">{target.note}</p>
            <p className="field-label">Palabras clave</p>
            <ul className="keywords">
              {target.keywords.map(([jp, romaji, es]) => (
                <li key={jp}>
                  <strong>{romaji}</strong> <span lang="ja">{jp}</span> · {es}
                </li>
              ))}
            </ul>
          </div>
          <p className="field-label">Respuesta posible</p>
          <QuickCard phrase={reply} />
          <button type="button" className="btn primary" onClick={next}>
            {!run.free && run.index >= SESSION_LENGTH ? 'Ver resultado' : 'Siguiente'}
          </button>
          {run.free && (
            <button type="button" className="btn" onClick={leave}>
              Terminar
            </button>
          )}
        </>
      )}
    </>
  );
}
