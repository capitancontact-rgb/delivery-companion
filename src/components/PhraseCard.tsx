import { useEffect, useState } from 'react';
import type { Phrase } from '../data/phrases';
import { openOverlay } from '../lib/overlay';
import { favoritesStore, settingsStore, toggleFavorite } from '../lib/storage';
import { useStore } from '../lib/store';
import { PlayButtons } from './common';
import { Icon } from './Icon';

export function PhraseCard({ phrase }: { phrase: Phrase }) {
  const favorite = useStore(favoritesStore).includes(phrase.id);
  const { showRomaji } = useStore(settingsStore);
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(phrase.jp);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
  };

  return (
    <article className={`card ${phrase.categories.includes('incidencias') ? 'incident' : ''}`}>
      <div className="card-head">
        <div>
          <p className="card-title">{phrase.title}</p>
          <p className="es">{phrase.es}</p>
        </div>
        <button
          type="button"
          className={`icon-btn star ${favorite ? 'on' : ''}`}
          aria-label={favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          aria-pressed={favorite}
          onClick={() => toggleFavorite(phrase.id)}
        >
          <Icon name="star" />
        </button>
      </div>
      <p className="jp" lang="ja">
        {phrase.jp}
      </p>
      {showRomaji && <p className="romaji">{phrase.romaji}</p>}
      <div className="row">
        <PlayButtons text={phrase.tts ?? phrase.jp} id={phrase.id} />
        <button type="button" className="btn square" aria-label="Copiar japonés" onClick={() => void copy()}>
          <Icon name={copied === 'ok' ? 'check' : copied === 'error' ? 'close' : 'copy'} />
        </button>
        <button
          type="button"
          className="btn square"
          aria-label="Mostrar a pantalla completa"
          onClick={() => openOverlay({ kind: 'phrase', text: phrase.jp, caption: phrase.es })}
        >
          <Icon name="expand" />
        </button>
      </div>
      <p className="sr-only" role="status">
        {copied === 'ok' ? 'Copiado' : copied === 'error' ? 'No se ha podido copiar' : ''}
      </p>
      {copied === 'error' && <p className="small">No se ha podido copiar.</p>}
    </article>
  );
}
