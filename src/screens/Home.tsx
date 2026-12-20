import { Icon, type IconName } from '../components/Icon';
import { useOnline, type OfflineStatus } from '../lib/pwa';
import { useSpeech } from '../lib/speech';

const TRANSLATE = 'https://translate.google.com/?op=translate';

const OFFLINE_TEXT: Record<OfflineStatus, string> = {
  ready: 'Offline: lista',
  preparing: 'Offline: preparando',
  unavailable: 'Offline: no disponible',
};

function Tile({ href, icon, label, tone }: { href: string; icon: IconName; label: string; tone?: string }) {
  return (
    <a className={`tile ${tone ?? ''}`} href={href}>
      <Icon name={icon} size={32} />
      <span>{label}</span>
    </a>
  );
}

export function Home({ offline }: { offline: OfflineStatus }) {
  const online = useOnline();
  const { voice } = useSpeech();
  return (
    <>
      <header className="header home-header">
        <h1>Delivery Companion</h1>
        <a className="icon-btn" href="#/ajustes" aria-label="Ajustes">
          <Icon name="gear" />
        </a>
      </header>

      <a className="chips" href="#/diagnostico" aria-label="Estado. Abrir diagnóstico">
        <span className={`chip ${online ? 'ok' : 'off'}`}>{online ? 'Con internet' : 'Sin internet'}</span>
        <span className={`chip ${offline === 'ready' ? 'ok' : 'off'}`}>{OFFLINE_TEXT[offline]}</span>
        <span className={`chip ${voice ? 'ok' : 'off'}`}>{voice ? 'Voz japonesa: sí' : 'Voz japonesa: no'}</span>
      </a>

      <nav className="tiles" aria-label="Funciones de reparto">
        <a className="tile code-tile" href="#/codigo">
          <span className="code-sample" aria-hidden="true">
            A7B29
          </span>
          <span>Código de pedido</span>
        </a>
        <a className="tile quick-tile" href="#/rapido">
          <Icon name="bolt" size={32} />
          <span>
            Japonés rápido
            <span className="small">Expresiones cortas</span>
          </span>
        </a>
        <a className="tile quick-tile" href="#/interfono">
          <Icon name="intercom" size={32} />
          <span>
            Interfono
            <span className="small">Decir y entender</span>
          </span>
        </a>
        <Tile href="#/restaurante" icon="shop" label="Restaurante" />
        <Tile href="#/cliente" icon="person" label="Cliente" />
        <Tile href="#/incidencias" icon="alert" label="Incidencias" tone="orange" />
        <Tile href="#/favoritas" icon="star" label="Favoritas" />
      </nav>

      <section aria-labelledby="gt">
        <h2 id="gt" className="section-title">
          Google Translate
        </h2>
        <div className="row">
          <a className="btn grow" href={`${TRANSLATE}&sl=es&tl=ja`} target="_blank" rel="noopener noreferrer">
            Español → Japonés <Icon name="external" size={18} />
          </a>
          <a className="btn grow" href={`${TRANSLATE}&sl=ja&tl=es`} target="_blank" rel="noopener noreferrer">
            Japonés → Español <Icon name="external" size={18} />
          </a>
        </div>
      </section>

      <p className="reminder">
        <Icon name="bike" size={20} /> Úsala solo con la bicicleta detenida.
      </p>
    </>
  );
}
