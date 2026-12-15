import type { CSSProperties } from 'react';
import { closeOverlay, overlayStore } from '../lib/overlay';
import { useStore } from '../lib/store';
import { CodeText } from './common';
import { Icon } from './Icon';

/** Texto muy grande para enseñar el teléfono a otra persona. */
export function FullScreen() {
  const overlay = useStore(overlayStore);
  if (!overlay) return null;
  const length = [...overlay.text].length;
  const size = overlay.kind === 'code' ? Math.max(13, Math.min(30, 140 / length)) : length > 14 ? 11 : 13;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Pantalla completa">
      <button type="button" className="btn overlay-close" autoFocus onClick={closeOverlay}>
        <Icon name="close" /> Cerrar
      </button>
      <div className="overlay-body">
        {overlay.kind === 'code' ? (
          <>
            <p className="overlay-code" style={{ '--size': `${size}vw` } as CSSProperties}>
              <CodeText code={overlay.text} />
            </p>
            <p className="overlay-legend" lang="ja">
              <span className="digit">緑＝数字</span>　白＝文字
            </p>
            <p className="small">Verde: números · Blanco: letras</p>
          </>
        ) : (
          <>
            <p className="overlay-jp" lang="ja" style={{ '--size': `${size}vw` } as CSSProperties}>
              {overlay.text}
            </p>
            <p className="small">{overlay.caption}</p>
          </>
        )}
      </div>
    </div>
  );
}
