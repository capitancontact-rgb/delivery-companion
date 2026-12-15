// Pantalla completa. Se apoya en el historial para que el botón Atrás de Android la cierre,
// sin escribir nunca el contenido en la URL ni en el historial.
import { createStore } from './store';

export interface Overlay {
  kind: 'code' | 'phrase';
  text: string;
  caption?: string;
}

export const overlayStore = createStore<Overlay | null>(null);

export function openOverlay(overlay: Overlay): void {
  if (overlayStore.get() === null) history.pushState({ overlay: true }, '');
  overlayStore.set(overlay);
}

export function closeOverlay(): void {
  if (overlayStore.get() !== null) history.back(); // popstate la cierra
}

export function initOverlay(): void {
  window.addEventListener('popstate', () => {
    if (overlayStore.get() !== null) overlayStore.set(null);
  });
}
