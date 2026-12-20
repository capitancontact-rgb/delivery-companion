import { useState } from 'react';
import { Header, NoVoiceNotice, PlayButtons, Segmented } from '../components/common';
import { ALTERNATE_READINGS, AMBIGUITIES, DIGITS, LETTERS } from '../data/alphabet';
import { listenStore, statsStore } from '../lib/storage';
import { useStore } from '../lib/store';

const LINKS = [
  ['caracteres', 'Números y letras', 'Escucha los 36 caracteres'],
  ['pronunciar', 'Pronunciar códigos', 'Dilo en voz alta y comprueba'],
  ['escuchar', 'Escuchar códigos', 'Escribe lo que oyes'],
  ['frases', 'Comprender frases', 'Elige el significado'],
  ['escucha', 'Escucha real', 'Interfono y restaurante, sin leer'],
  ['simulaciones', 'Simulaciones', 'Diez situaciones de reparto'],
] as const;

const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)} %` : '–');

export function LearnHome() {
  const s = useStore(statsStore);
  const l = useStore(listenStore);
  return (
    <>
      <header className="header home-header">
        <h1>Aprender</h1>
      </header>
      <a className="menu-link quick" href="#/rapido">
        Japonés rápido
        <span className="small">Expresiones cortas y vocabulario</span>
      </a>
      {LINKS.map(([path, title, text]) => (
        <a key={path} className="menu-link" href={`#/aprender/${path}`}>
          {title}
          <span className="small">{text}</span>
        </a>
      ))}
      <h2 className="section-title">Tu práctica</h2>
      <dl className="diag">
        <div>
          <dt>Códigos pronunciados</dt>
          <dd>{s.pronounced}</dd>
        </div>
        <div>
          <dt>Códigos escuchados</dt>
          <dd>
            {s.codePassed} de {s.codeExercises}
          </dd>
        </div>
        <div>
          <dt>Caracteres acertados</dt>
          <dd>{percent(s.codeCharsAccepted, s.codeChars)}</dd>
        </div>
        <div>
          <dt>Frases acertadas</dt>
          <dd>
            {s.phraseCorrect} de {s.phraseAnswers}
          </dd>
        </div>
        <div>
          <dt>Escucha real</dt>
          <dd>
            {l.correct} de {l.answers}
          </dd>
        </div>
        <div>
          <dt>Simulaciones completadas</dt>
          <dd>{s.simulations}</dd>
        </div>
      </dl>
    </>
  );
}

export function CharactersScreen() {
  const [group, setGroup] = useState<'numeros' | 'letras'>('numeros');
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const list = group === 'numeros' ? DIGITS : LETTERS;
  const allShown = list.every((e) => shown.has(e.char));

  const toggle = (char: string) => {
    const next = new Set(shown);
    if (!next.delete(char)) next.add(char);
    setShown(next);
  };

  return (
    <>
      <Header title="Números y letras" />
      <Segmented
        label="Grupo"
        value={group}
        onChange={setGroup}
        options={[
          { value: 'numeros', label: 'Números' },
          { value: 'letras', label: 'Letras' },
        ]}
      />
      <NoVoiceNotice>Puedes estudiar con el romaji.</NoVoiceNotice>
      <button
        type="button"
        className="btn"
        onClick={() => setShown(allShown ? new Set() : new Set(list.map((e) => e.char)))}
      >
        {allShown ? 'Ocultar la escritura japonesa' : 'Mostrar la escritura japonesa'}
      </button>
      <div>
        {list.map((e) => (
          <div key={e.char} className="char-row">
            <span className={`char ${group === 'numeros' ? 'digit' : ''}`}>{e.char}</span>
            <strong className="names">{e.romaji}</strong>
            <button
              type="button"
              className="jp-toggle"
              aria-label={shown.has(e.char) ? `Ocultar escritura de ${e.char}` : `Ver escritura de ${e.char}`}
              onClick={() => toggle(e.char)}
            >
              {shown.has(e.char) ? <span lang="ja">{e.jp}</span> : <span className="small">Ver</span>}
            </button>
            <PlayButtons text={`${e.jp}。`} id={`char-${e.char}`} compact />
          </div>
        ))}
      </div>
      {group === 'numeros' && <p className="notice">{ALTERNATE_READINGS}</p>}
      <h2 className="section-title">Fáciles de confundir</h2>
      {AMBIGUITIES.map((a) => (
        <p key={a.note}>{a.note}</p>
      ))}
    </>
  );
}
