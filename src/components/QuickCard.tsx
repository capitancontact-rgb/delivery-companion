import { useState } from 'react';
import { anyPhrase } from '../data/catalog';
import type { QuickPhrase } from '../data/quick';
import { openOverlay } from '../lib/overlay';
import { settingsStore } from '../lib/storage';
import { useStore } from '../lib/store';
import { FavoriteButton, PlayButtons } from './common';
import { Icon } from './Icon';

/** Tarjeta con el romaji como texto principal. */
export function QuickCard({ phrase }: { phrase: QuickPhrase }) {
  const { quickShowJp } = useStore(settingsStore);
  const [expanded, setExpanded] = useState(false);
  const { category, steps } = phrase;
  // Solo tiene sentido enseñar lo que dice el repartidor, y completo.
  const canShow = category !== 'comprender' && category !== 'vocabulario' && !/…|A123/.test(phrase.jp);
  const reply = phrase.reply ? anyPhrase(phrase.reply) : null;

  return (
    <article className={`card ${category === 'incidencias' ? 'incident' : ''}`}>
      {category === 'comprender' && <p className="heard-tag">Lo que oyes</p>}
      <div className="card-head">
        <div>
          <p className="quick-romaji">{phrase.romaji}</p>
          <p className="es">{phrase.es}</p>
        </div>
        <FavoriteButton id={phrase.id} />
      </div>
      {quickShowJp && (
        <p className="quick-jp" lang="ja">
          {phrase.jp}
        </p>
      )}
      {phrase.note && <p className="small">{phrase.note}</p>}
      {reply && (
        <p className="small">
          Puedes responder: <strong>{reply.romaji}</strong> ({reply.es})
        </p>
      )}
      <div className="row">
        <PlayButtons text={phrase.tts ?? phrase.jp} id={phrase.id} />
        {canShow && (
          <button
            type="button"
            className="btn square"
            aria-label="Mostrar a pantalla completa"
            onClick={() => openOverlay({ kind: 'phrase', text: phrase.jp, caption: phrase.es })}
          >
            <Icon name="expand" />
          </button>
        )}
      </div>
      {steps && (
        <button type="button" className="btn" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Cerrar ampliación' : 'Ampliar expresión'}
        </button>
      )}
      {steps && expanded && (
        <ol className="quick-steps">
          {steps.map((s, i) => (
            <li key={s.romaji}>
              <p className="quick-romaji">{s.romaji}</p>
              <p>{s.es}</p>
              {quickShowJp && (
                <p className="quick-jp" lang="ja">
                  {s.jp}
                </p>
              )}
              <div className="row">
                <PlayButtons text={s.tts ?? s.jp} id={`${phrase.id}-${i + 1}`} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
