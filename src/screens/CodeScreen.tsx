import { useRef, useState } from 'react';
import { Header, NoVoiceNotice, PlayButtons } from '../components/common';
import { Icon } from '../components/Icon';
import {
  ambiguitiesIn,
  describeChar,
  MAX_CODE_LENGTH,
  parseCode,
  toJapanese,
  toRomaji,
} from '../lib/order-code';
import { openOverlay } from '../lib/overlay';
import { stop, useSpeech } from '../lib/speech';
import { settingsStore } from '../lib/storage';
import { useStore } from '../lib/store';

interface Props {
  /** Solo en memoria: se pierde al recargar o cerrar. */
  value: string;
  onChange: (value: string) => void;
}

export function CodeScreen({ value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [pasteFailed, setPasteFailed] = useState(false);
  const { activeKey } = useSpeech();
  const { showRomaji } = useStore(settingsStore);

  const { display, entries, invalid, tooLong } = parseCode(value);
  const usable = entries.length > 0 && !tooLong;
  const japanese = toJapanese(entries);
  const ambiguities = ambiguitiesIn(entries);
  const homophones = ambiguities.filter((a) => a.homophone);
  const similar = ambiguities.filter((a) => !a.homophone);

  const change = (next: string) => {
    stop(); // El audio en curso ya no correspondería al código.
    setPasteFailed(false);
    onChange(next);
  };

  const paste = async () => {
    try {
      change(await navigator.clipboard.readText());
    } catch {
      setPasteFailed(true);
      input.current?.focus();
    }
  };

  return (
    <>
      <Header title="Código de pedido" />
      <label className="field-label" htmlFor="code">
        Escribe o pega el código
      </label>
      <div className="row">
        <input
          id="code"
          ref={input}
          className="code-input"
          type="text"
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          placeholder="A7B29"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          aria-describedby="code-messages"
        />
        <button type="button" className="btn" onClick={() => void paste()}>
          Pegar
        </button>
      </div>

      <div id="code-messages" role="status">
        {pasteFailed && (
          <p className="notice warn">No se ha podido pegar. Mantén pulsado el campo y elige «Pegar».</p>
        )}
        {invalid.length > 0 && (
          <p className="notice warn">
            Caracteres no compatibles, no se pronunciarán: <strong>{invalid.map(describeChar).join('  ')}</strong>
          </p>
        )}
        {tooLong && (
          <p className="notice warn">
            El código tiene {entries.length} caracteres y el máximo es {MAX_CODE_LENGTH}. Acórtalo para oírlo.
          </p>
        )}
      </div>

      {usable && (
        <>
          <div className="row">
            <PlayButtons text={japanese} id="code" />
            <button type="button" className="btn play" disabled={!activeKey} onClick={stop}>
              <Icon name="stop" size={20} /> Detener
            </button>
          </div>
        </>
      )}
      {display !== '' && (
        <div className="row">
          <button
            type="button"
            className="btn grow"
            onClick={() => openOverlay({ kind: 'code', text: display })}
          >
            <Icon name="expand" size={20} /> Mostrar código
          </button>
          <button
            type="button"
            className="btn grow"
            onClick={() => {
              change('');
              input.current?.focus();
            }}
          >
            <Icon name="close" size={20} /> Borrar
          </button>
        </div>
      )}

      {usable && (
        <>
          <NoVoiceNotice>Enseña el código o lee el romaji.</NoVoiceNotice>
          <ol className="char-grid" aria-label="Pronunciación por carácter">
            {entries.map((e, i) => (
              <li key={i}>
                <span className={`char ${/\d/.test(e.char) ? 'digit' : ''}`}>{e.char}</span>
                {showRomaji && <span className="romaji">{e.romaji}</span>}
                <span className="jp-small" lang="ja">
                  {e.jp}
                </span>
              </li>
            ))}
          </ol>
          <div className="card">
            {showRomaji && <p className="reading">{toRomaji(entries)}</p>}
            <p className="jp" lang="ja">
              {japanese}
            </p>
          </div>
          {homophones.map((a) => (
            <p key={a.note} className="notice warn">
              {a.note} Enseña el código para evitar dudas.
            </p>
          ))}
          {similar.length > 0 && (
            <p className="small">
              Fáciles de confundir: {similar.map((a) => a.chars.join('/')).join(' · ')}. Si hay dudas, enseña el
              código.
            </p>
          )}
        </>
      )}
      {display === '' && (
        <p className="small">El código no se guarda: desaparece al cerrar o recargar la aplicación.</p>
      )}
    </>
  );
}
