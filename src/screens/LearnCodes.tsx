import { useState, type FormEvent } from 'react';
import { CodeText, Header, NoVoiceNotice, PlayButtons, Segmented } from '../components/common';
import {
  generateCode,
  gradeAnswer,
  parseCode,
  toJapanese,
  toRomaji,
  type CodeMode,
  type GradeResult,
} from '../lib/order-code';
import { stop, useSpeech } from '../lib/speech';
import { addStats } from '../lib/storage';

const MIN_LENGTH = 3;
const MAX_LENGTH = 8;

interface Config {
  mode: CodeMode;
  length: number;
}

const DEFAULT_CONFIG: Config = { mode: 'mixto', length: 5 };

function CodeConfig({ config, onChange }: { config: Config; onChange: (config: Config) => void }) {
  const { mode, length } = config;
  return (
    <>
      <Segmented
        label="Tipo de código"
        value={mode}
        onChange={(m) => onChange({ mode: m, length })}
        options={[
          { value: 'numeros', label: 'Números' },
          { value: 'letras', label: 'Letras' },
          { value: 'mixto', label: 'Mixto' },
        ]}
      />
      <div className="setting">
        <span>
          Longitud: <strong>{length}</strong>
        </span>
        <span className="row">
          <button
            type="button"
            className="btn square"
            aria-label="Código más corto"
            disabled={length <= MIN_LENGTH}
            onClick={() => onChange({ mode, length: length - 1 })}
          >
            −
          </button>
          <button
            type="button"
            className="btn square"
            aria-label="Código más largo"
            disabled={length >= MAX_LENGTH}
            onClick={() => onChange({ mode, length: length + 1 })}
          >
            +
          </button>
        </span>
      </div>
    </>
  );
}

export function PronounceScreen() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [code, setCode] = useState(() => generateCode(config.mode, config.length));
  const [revealed, setRevealed] = useState(false);
  const { entries } = parseCode(code);

  const next = (c: Config) => {
    stop();
    setConfig(c);
    setCode(generateCode(c.mode, c.length));
    setRevealed(false);
  };

  return (
    <>
      <Header title="Pronunciar códigos" />
      <CodeConfig config={config} onChange={next} />
      <p>Di este código inventado en voz alta, carácter a carácter. Después, compruébalo.</p>
      <p className="big-code">
        <CodeText code={code} />
      </p>
      <p className="small">En verde, los números.</p>
      {revealed ? (
        <>
          <div className="card">
            <p className="reading">{toRomaji(entries)}</p>
            <p className="jp" lang="ja">
              {toJapanese(entries)}
            </p>
            <div className="row">
              <PlayButtons text={toJapanese(entries)} id="pronounce" />
            </div>
          </div>
          <NoVoiceNotice>Compara tu pronunciación con el romaji.</NoVoiceNotice>
          <button type="button" className="btn primary" onClick={() => next(config)}>
            Otro código
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setRevealed(true);
            addStats({ pronounced: 1 });
          }}
        >
          Comprobar pronunciación
        </button>
      )}
    </>
  );
}

function Result({ result, code }: { result: GradeResult; code: string }) {
  const notes = [...new Set(result.positions.flatMap((p) => (p.note ? [p.note] : [])))];
  return (
    <>
      <p className={`result ${result.passed ? 'good' : 'bad'}`} role="status">
        {result.passed ? '¡Correcto!' : `${result.accepted} de ${result.total} caracteres correctos`}
      </p>
      <ol className="positions" aria-label="Resultado por posición">
        {result.positions.map((p, i) => (
          <li key={i} className={p.status}>
            <span className="char">
              <CodeText code={p.expected ?? '–'} />
            </span>
            <span className="small">
              {p.status === 'correct' ? '✓' : p.status === 'homophone' ? `${p.given} ≈ ✓` : `${p.given ?? '–'} ✗`}
            </span>
          </li>
        ))}
      </ol>
      <p className="small">Arriba, el código correcto. Debajo, lo que has escrito. En verde, los números.</p>
      {result.positions.some((p) => p.status === 'homophone') && (
        <p className="notice">Q y 9 no se distinguen de oído, así que se dan por buenas.</p>
      )}
      {notes.map((note) => (
        <p key={note} className="small">
          {note}
        </p>
      ))}
      <p className="reading">{toRomaji(parseCode(code).entries)}</p>
    </>
  );
}

export function ListenCodeScreen() {
  const { available } = useSpeech();
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [code, setCode] = useState(() => generateCode(config.mode, config.length));
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<GradeResult | null>(null);
  const canSubmit = parseCode(answer).entries.length > 0;

  const next = (c: Config) => {
    stop();
    setConfig(c);
    setCode(generateCode(c.mode, c.length));
    setAnswer('');
    setResult(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || result) return;
    const graded = gradeAnswer(code, answer);
    setResult(graded);
    addStats({
      codeExercises: 1,
      codePassed: graded.passed ? 1 : 0,
      codeChars: graded.total,
      codeCharsAccepted: graded.accepted,
    });
  };

  return (
    <>
      <Header title="Escuchar códigos" />
      {!available ? (
        <NoVoiceNotice>Este ejercicio es solo de escucha y necesita una voz japonesa.</NoVoiceNotice>
      ) : (
        <>
          <CodeConfig config={config} onChange={next} />
          <p>Escucha el código tantas veces como quieras y escribe lo que oyes.</p>
          <div className="row">
            <PlayButtons text={toJapanese(parseCode(code).entries)} id="listen" />
          </div>
          {result ? (
            <>
              <Result result={result} code={code} />
              <button type="button" className="btn primary" onClick={() => next(config)}>
                Siguiente
              </button>
            </>
          ) : (
            <form className="row" onSubmit={submit}>
              <input
                className="code-input"
                type="text"
                aria-label="Código que has oído"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="done"
              />
              <button type="submit" className="btn primary" disabled={!canSubmit}>
                Validar
              </button>
            </form>
          )}
        </>
      )}
    </>
  );
}
