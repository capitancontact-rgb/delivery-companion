import { useState } from 'react';
import { Header, NoVoiceNotice, PlayButtons } from '../components/common';
import { INTERCOM_SCENARIOS, SCENARIOS, type Line, type Scenario } from '../data/scenarios';
import { makeQuestion, shuffle } from '../lib/quiz';
import { speak, stop, useSpeech } from '../lib/speech';
import { addStats } from '../lib/storage';

const ttsOf = (lines: Line[]) => lines.map((l) => l.tts ?? l.jp).join('');

export function PhraseQuizScreen() {
  const { available } = useSpeech();
  const [{ target, options }, setQuestion] = useState(() => makeQuestion());
  const [chosen, setChosen] = useState<string | null>(null);
  const correct = chosen === target.id;

  const choose = (id: string) => {
    setChosen(id);
    addStats({ phraseAnswers: 1, phraseCorrect: id === target.id ? 1 : 0 });
  };

  const next = () => {
    stop();
    setQuestion(makeQuestion(target.id));
    setChosen(null);
  };

  return (
    <>
      <Header title="Comprender frases" />
      <NoVoiceNotice>Mientras tanto, puedes practicar leyendo el romaji.</NoVoiceNotice>
      <p>Escucha la frase y elige su significado.</p>
      {/* Antes de responder solo se muestra texto si no hay voz. */}
      {!available && chosen === null && <p className="reading">{target.romaji}</p>}
      <div className="row">
        <PlayButtons text={target.tts ?? target.jp} id="quiz" />
      </div>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          disabled={chosen !== null}
          className={`btn option ${
            chosen === null ? '' : o.id === target.id ? 'right' : o.id === chosen ? 'wrong' : ''
          }`}
          onClick={() => choose(o.id)}
        >
          <span>{o.es}</span>
          {chosen !== null && (o.id === target.id ? '✓' : o.id === chosen ? '✗' : '')}
        </button>
      ))}
      {chosen !== null && (
        <>
          <p className={`result ${correct ? 'good' : 'bad'}`} role="status">
            {correct ? '¡Correcto!' : 'No era esa'}
          </p>
          <div className="card">
            <p className="es">{target.es}</p>
            <p className="romaji">{target.romaji}</p>
            <p className="jp" lang="ja">
              {target.jp}
            </p>
          </div>
          <button type="button" className="btn primary" onClick={next}>
            Siguiente
          </button>
        </>
      )}
    </>
  );
}

const SCENARIO_GROUPS: [string, Scenario[]][] = [
  ['Restaurante y entrega', SCENARIOS],
  ['Interfono', INTERCOM_SCENARIOS],
];

export function SimulationsScreen() {
  return (
    <>
      <Header title="Simulaciones" />
      {SCENARIO_GROUPS.map(([title, list]) => (
        <section key={title} className="stack">
          <h2 className="section-title">{title}</h2>
          {list.map((s) => (
            <a key={s.id} className="menu-link" href={`#/aprender/simulaciones/${s.id}`}>
              {s.title}
              <span className="small">{s.situation}</span>
            </a>
          ))}
        </section>
      ))}
    </>
  );
}

function DialogueLine({ who, line, me = false }: { who: string; line: Line; me?: boolean }) {
  return (
    <div className={`dialogue ${me ? 'me' : ''}`}>
      <p className="small">{who}</p>
      <p className="es">{line.es}</p>
      <p className="romaji">{line.romaji}</p>
      <p className="jp" lang="ja">
        {line.jp}
      </p>
    </div>
  );
}

export function SimulationScreen({ id }: { id: string }) {
  const scenario = [...SCENARIOS, ...INTERCOM_SCENARIOS].find((s) => s.id === id);
  return scenario ? <Simulation scenario={scenario} /> : <Header title="Simulación no encontrada" />;
}

const optionsFor = (scenario: Scenario, index: number) => {
  const turn = scenario.turns[index]!;
  return shuffle([turn.reply, ...turn.distractors]);
};

function Simulation({ scenario }: { scenario: Scenario }) {
  const { available } = useSpeech();
  const [index, setIndex] = useState(0);
  const [options, setOptions] = useState(() => optionsFor(scenario, 0));
  const [tried, setTried] = useState<string[]>([]);
  const [help, setHelp] = useState(false);
  const [finished, setFinished] = useState(false);

  const turn = scenario.turns[index]!;
  const answered = tried.includes(turn.reply.id);
  const showHelp = help || answered || !available;

  const goTo = (i: number) => {
    stop();
    setIndex(i);
    setOptions(optionsFor(scenario, i));
    setTried([]);
    setHelp(false);
    setFinished(false);
    const heard = scenario.turns[i]!.heard;
    if (heard.length > 0 && available) speak(ttsOf(heard), 'sim-heard:normal');
  };

  const choose = (line: Line) => {
    setTried([...tried, line.id]);
    if (line.id === turn.reply.id && available) speak(ttsOf([line]), 'sim-reply:normal');
  };

  const advance = () => {
    if (index + 1 < scenario.turns.length) {
      goTo(index + 1);
    } else {
      stop();
      setFinished(true);
      addStats({ simulations: 1 });
    }
  };

  if (finished) {
    return (
      <>
        <Header title={scenario.title} />
        <p className="result good" role="status">
          Simulación completada
        </p>
        <p>Esta es la conversación entera. Léela en voz alta para repasarla.</p>
        {scenario.turns.flatMap((t, i) => [
          ...t.heard.map((l) => <DialogueLine key={`${i}-${l.id}`} who={scenario.speaker} line={l} />),
          <DialogueLine key={`${i}-me`} who="Tú" line={t.reply} me />,
        ])}
        <button type="button" className="btn" onClick={() => goTo(0)}>
          Repetir
        </button>
        <a className="btn primary" href="#/aprender/simulaciones">
          Otra simulación
        </a>
      </>
    );
  }

  return (
    <>
      <Header title={scenario.title}>
        <span className="small">
          {index + 1} / {scenario.turns.length}
        </span>
      </Header>
      {index === 0 && <p>{scenario.situation}</p>}
      <NoVoiceNotice>Puedes hacer la simulación leyendo el romaji.</NoVoiceNotice>

      {turn.heard.length > 0 && (
        <div className="card">
          <p className="card-title">{scenario.speaker}</p>
          <div className="row">
            <PlayButtons text={ttsOf(turn.heard)} id="sim-heard" />
          </div>
          {showHelp &&
            turn.heard.map((l) => (
              <div key={l.id}>
                <p className="romaji">{l.romaji}</p>
                <p className="jp" lang="ja">
                  {l.jp}
                </p>
                {answered && <p className="small">{l.es}</p>}
              </div>
            ))}
        </div>
      )}

      <p className="es">{turn.cue}</p>
      {options.map((o) => {
        const isReply = o.id === turn.reply.id;
        const wasTried = tried.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            disabled={answered || wasTried}
            className={`btn option ${wasTried ? (isReply ? 'right' : 'wrong') : ''}`}
            onClick={() => choose(o)}
          >
            <span>
              {o.es}
              {(showHelp || wasTried) && <span className="small">{o.romaji}</span>}
            </span>
            {wasTried && (isReply ? '✓' : '✗')}
          </button>
        );
      })}

      {!answered && (
        <>
          {tried.length > 0 && (
            <p className="result bad" role="status">
              Esa respuesta no encaja aquí. Prueba otra.
            </p>
          )}
          {!showHelp && (
            <button type="button" className="btn" onClick={() => setHelp(true)}>
              Ayuda: ver romaji
            </button>
          )}
        </>
      )}

      {answered && (
        <>
          <p className="result good" role="status">
            ¡Bien! Ahora dilo en voz alta.
          </p>
          <div className="card">
            <p className="romaji">{turn.reply.romaji}</p>
            <p className="jp" lang="ja">
              {turn.reply.jp}
            </p>
            <div className="row">
              <PlayButtons text={ttsOf([turn.reply])} id="sim-reply" />
            </div>
          </div>
          <button type="button" className="btn primary" onClick={advance}>
            {index + 1 < scenario.turns.length ? 'Continuar' : 'Terminar'}
          </button>
        </>
      )}
    </>
  );
}
