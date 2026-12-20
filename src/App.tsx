import { useEffect, useState, useSyncExternalStore } from 'react';
import { FullScreen } from './components/FullScreen';
import { Icon } from './components/Icon';
import { usePwa } from './lib/pwa';
import { stop, useSpeech } from './lib/speech';
import { settingsStore } from './lib/storage';
import { useStore } from './lib/store';
import { CodeScreen } from './screens/CodeScreen';
import { Home } from './screens/Home';
import { CharactersScreen, LearnHome } from './screens/Learn';
import { ListenCodeScreen, PronounceScreen } from './screens/LearnCodes';
import { PhraseQuizScreen, SimulationScreen, SimulationsScreen } from './screens/LearnPhrases';
import { CategoryScreen, FavoritesScreen } from './screens/PhraseScreens';
import { IntercomDiagnosticsScreen, IntercomScreen } from './screens/Intercom';
import { ListenTrainingScreen } from './screens/ListenTraining';
import { QuickScreen } from './screens/QuickScreen';
import { DiagnosticsScreen, SettingsScreen } from './screens/SettingsScreens';

const currentRoute = () => location.hash.replace(/^#\/?/, '');

const subscribeRoute = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export default function App() {
  const route = useSyncExternalStore(subscribeRoute, currentRoute);
  const { jpSize } = useStore(settingsStore);
  const { error } = useSpeech();
  const pwa = usePwa();
  // El código real vive solo en memoria, para no perderlo al consultar otra pantalla.
  const [code, setCode] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
    return stop; // Al cambiar de pantalla se detiene el audio.
  }, [route]);

  const screen = () => {
    switch (route) {
      case 'codigo':
        return <CodeScreen value={code} onChange={setCode} />;
      case 'restaurante':
      case 'cliente':
      case 'incidencias':
        return <CategoryScreen key={route} category={route} />;
      case 'rapido':
        return <QuickScreen />;
      case 'interfono':
        return <IntercomScreen />;
      case 'interfono/diagnostico':
        return <IntercomDiagnosticsScreen offline={pwa.offline} />;
      case 'aprender/escucha':
        return <ListenTrainingScreen />;
      case 'favoritas':
        return <FavoritesScreen />;
      case 'ajustes':
        return <SettingsScreen />;
      case 'diagnostico':
        return <DiagnosticsScreen offline={pwa.offline} />;
      case 'aprender':
        return <LearnHome />;
      case 'aprender/caracteres':
        return <CharactersScreen />;
      case 'aprender/pronunciar':
        return <PronounceScreen />;
      case 'aprender/escuchar':
        return <ListenCodeScreen />;
      case 'aprender/frases':
        return <PhraseQuizScreen />;
      case 'aprender/simulaciones':
        return <SimulationsScreen />;
      default:
        if (route.startsWith('aprender/simulaciones/')) {
          return <SimulationScreen key={route} id={route.split('/')[2] ?? ''} />;
        }
        return <Home offline={pwa.offline} />;
    }
  };

  const learning = route.startsWith('aprender');
  return (
    <div className={`app jp-${jpSize}`}>
      <main>{screen()}</main>

      <div className="toasts" role="status">
        {error && (
          <div className="toast">
            <span>{error}</span>
            <button type="button" className="icon-btn" aria-label="Cerrar aviso" onClick={stop}>
              <Icon name="close" />
            </button>
          </div>
        )}
        {pwa.needRefresh && (
          <div className="toast">
            <span>Hay una versión nueva.</span>
            <button type="button" className="btn primary" onClick={pwa.applyUpdate}>
              Actualizar
            </button>
            <button type="button" className="btn" onClick={pwa.dismissUpdate}>
              Después
            </button>
          </div>
        )}
      </div>

      <nav className="bottom-nav" aria-label="Modo">
        <a href="#/" aria-current={learning ? undefined : 'page'}>
          <Icon name="bike" /> Reparto
        </a>
        <a href="#/aprender" aria-current={learning ? 'page' : undefined}>
          <Icon name="learn" /> Aprender
        </a>
      </nav>
      <FullScreen />
    </div>
  );
}
