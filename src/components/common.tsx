import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { speak, stop, useSpeech } from '../lib/speech';
import { favoritesStore, toggleFavorite } from '../lib/storage';
import { useStore } from '../lib/store';

export function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="header">
      <button type="button" className="icon-btn" aria-label="Volver" onClick={() => history.back()}>
        <Icon name="back" />
      </button>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

/** Botones de reproducción. Mientras suena, el botón activo sirve para detener. */
export function PlayButtons({ text, id, compact = false }: { text: string; id: string; compact?: boolean }) {
  const { activeKey, available } = useSpeech();
  const button = (speed: 'normal' | 'slow', label: string) => {
    const key = `${id}:${speed}`;
    const active = activeKey === key;
    return (
      <button
        type="button"
        className={`btn play ${speed === 'normal' ? 'primary' : ''} ${active ? 'active' : ''}`}
        disabled={!available}
        aria-label={active ? 'Detener' : speed === 'normal' ? 'Reproducir' : 'Reproducir lento'}
        onClick={() => (active ? stop() : speak(text, key, speed))}
      >
        {(active || speed === 'normal' || !compact) && <Icon name={active ? 'stop' : 'play'} size={20} />}
        {compact && (active || speed === 'normal') ? null : <span>{active ? 'Parar' : label}</span>}
      </button>
    );
  };
  return (
    <>
      {button('normal', 'Oír')}
      {button('slow', 'Lento')}
    </>
  );
}

export function FavoriteButton({ id }: { id: string }) {
  const favorite = useStore(favoritesStore).includes(id);
  return (
    <button
      type="button"
      className={`icon-btn star ${favorite ? 'on' : ''}`}
      aria-label={favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      aria-pressed={favorite}
      onClick={() => toggleFavorite(id)}
    >
      <Icon name="star" />
    </button>
  );
}

export function NoVoiceNotice({ children }: { children?: ReactNode }) {
  const { available, voices } = useSpeech();
  if (available) return null;
  return (
    <div className="notice warn" role="status">
      <p>
        {voices.length > 0
          ? 'Solo hay voces japonesas remotas, que enviarían el texto a internet. Puedes autorizarlas en Ajustes.'
          : 'No se ha detectado ninguna voz japonesa en este dispositivo.'}{' '}
        {children}
      </p>
      <a className="btn" href="#/diagnostico">
        Cómo solucionarlo
      </a>
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Reparte las opciones en varias filas. */
  wrap?: boolean;
}

export function Segmented<T extends string>({ label, value, options, onChange, wrap }: SegmentedProps<T>) {
  return (
    <div className={`segmented ${wrap ? 'wrap' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Código con los números en otro color, para distinguir 0 de O y 1 de I. */
export function CodeText({ code }: { code: string }) {
  return [...code].map((c, i) => (
    <span key={i} className={/[0-9]/.test(c) ? 'digit' : undefined}>
      {c}
    </span>
  ));
}
