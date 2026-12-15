import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initOverlay } from './lib/overlay';
import { initSpeech } from './lib/speech';
import './styles.css';

// La aplicación siempre arranca en el modo Reparto, también al recargar.
if (location.hash) history.replaceState(null, '', location.pathname + location.search);

initSpeech();
initOverlay();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
