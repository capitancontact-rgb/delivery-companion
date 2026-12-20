import { Header, PlayButtons, Segmented } from '../components/common';
import { phrase } from '../data/phrases';
import { useOnline, type OfflineStatus } from '../lib/pwa';
import { useSpeech } from '../lib/speech';
import { RATE_LIMITS, resetSettings, resetStats, settingsStore, updateSettings } from '../lib/storage';
import { useStore } from '../lib/store';

const TEST_PHRASE = phrase('R02');

function RateSlider({ name, label }: { name: 'normalRate' | 'slowRate'; label: string }) {
  const value = useStore(settingsStore)[name];
  return (
    <label className="setting column">
      <span>
        {label}: <strong>{value.toFixed(2)}</strong>
      </span>
      <input
        type="range"
        {...RATE_LIMITS[name]}
        step={0.05}
        value={value}
        onChange={(e) => updateSettings({ [name]: Number(e.target.value) })}
      />
    </label>
  );
}

export function SettingsScreen() {
  const settings = useStore(settingsStore);
  const { voices, voice } = useSpeech();
  return (
    <>
      <Header title="Ajustes" />

      <h2 className="section-title">Voz</h2>
      <label className="setting column">
        <span>Voz japonesa</span>
        <select
          value={voice?.voiceURI ?? ''}
          disabled={!voice}
          onChange={(e) => updateSettings({ voiceURI: e.target.value })}
        >
          {!voice && <option value="">No disponible</option>}
          {voices.map((v, i) => (
            <option
              key={`${v.voiceURI}-${i}`}
              value={v.voiceURI}
              disabled={!v.localService && !settings.allowRemoteVoice}
            >
              {v.name} ({v.localService ? 'local' : 'remota'})
            </option>
          ))}
        </select>
      </label>
      <RateSlider name="normalRate" label="Velocidad normal" />
      <RateSlider name="slowRate" label="Velocidad lenta" />
      <div className="row">
        <PlayButtons text={TEST_PHRASE.jp} id="settings-test" />
      </div>
      <label className="setting">
        <span>
          Permitir voces remotas
          <span className="small">El texto, códigos incluidos, se enviaría al proveedor de la voz.</span>
        </span>
        <input
          type="checkbox"
          checked={settings.allowRemoteVoice}
          onChange={(e) => updateSettings({ allowRemoteVoice: e.target.checked })}
        />
      </label>

      <h2 className="section-title">Texto</h2>
      <label className="setting">
        <span>Mostrar romaji</span>
        <input
          type="checkbox"
          checked={settings.showRomaji}
          onChange={(e) => updateSettings({ showRomaji: e.target.checked })}
        />
      </label>
      <p className="field-label">Tamaño del japonés</p>
      <Segmented
        label="Tamaño del japonés"
        value={settings.jpSize}
        onChange={(jpSize) => updateSettings({ jpSize })}
        options={[
          { value: 'normal', label: 'Normal' },
          { value: 'grande', label: 'Grande' },
          { value: 'muy-grande', label: 'Muy grande' },
        ]}
      />
      <p className="jp" lang="ja">
        {TEST_PHRASE.jp}
      </p>

      <h2 className="section-title">Datos</h2>
      <a className="btn" href="#/diagnostico">
        Diagnóstico de voz y offline
      </a>
      <button
        type="button"
        className="btn"
        onClick={() => {
          if (confirm('¿Restablecer las preferencias? Tus frases favoritas se conservan.')) resetSettings();
        }}
      >
        Restablecer preferencias
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => {
          if (confirm('¿Poner a cero las estadísticas de aprendizaje?')) resetStats();
        }}
      >
        Restablecer estadísticas
      </button>

      <h2 className="section-title">Información</h2>
      <p>Delivery Companion V0.3.1. Aplicación personal, gratuita y sin relación con Uber Eats.</p>
      <p className="small">
        En este teléfono solo se guardan las preferencias, las frases favoritas y los totales de los ejercicios. Los
        códigos de pedido nunca se guardan.
      </p>
    </>
  );
}

export const OFFLINE_DETAIL: Record<OfflineStatus, string> = {
  ready: 'Lista: los archivos están guardados en el dispositivo',
  preparing: 'Preparando: mantén la conexión unos segundos',
  unavailable: 'No disponible: ábrela por HTTPS en Chrome',
};

export function DiagnosticsScreen({ offline }: { offline: OfflineStatus }) {
  const online = useOnline();
  const { supported, voices, voice } = useSpeech();
  const rows: [string, string, boolean][] = [
    ['Internet', online ? 'Conectado' : 'Sin conexión', online],
    ['Aplicación offline', OFFLINE_DETAIL[offline], offline === 'ready'],
    ['Web Speech API', supported ? 'Disponible' : 'No disponible', supported],
    ['Voces japonesas', String(voices.length), voices.length > 0],
    ['Voz seleccionada', voice?.name ?? 'Ninguna', voice !== null],
    [
      'Tipo de voz',
      voice ? (voice.localService ? 'Local, según el navegador' : 'Remota, según el navegador') : 'Sin voz',
      voice?.localService ?? false,
    ],
  ];
  return (
    <>
      <Header title="Diagnóstico" />
      <dl className="diag">
        {rows.map(([name, value, ok]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className={ok ? 'ok' : 'off'}>{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="section-title">Probar la voz</h2>
      <p className="jp" lang="ja">
        {TEST_PHRASE.jp}
      </p>
      <p className="romaji">{TEST_PHRASE.romaji}</p>
      <div className="row">
        <PlayButtons text={TEST_PHRASE.jp} id="diag-test" />
      </div>
      <p className="notice">
        Que una voz figure como «local» no garantiza que suene sin conexión. Solo lo confirma la prueba en modo avión.
      </p>

      <h2 className="section-title">Instalar la voz japonesa</h2>
      <ol className="steps">
        <li>Abre los Ajustes de Android y busca «Texto a voz».</li>
        <li>En «Motor preferido», elige el motor de Google o el de Samsung.</li>
        <li>Pulsa la rueda dentada del motor y entra en «Instalar datos de voz».</li>
        <li>Descarga «Japonés (Japón)» con wifi.</li>
        <li>Cierra por completo Delivery Companion y Chrome, y vuelve a abrir la aplicación.</li>
      </ol>
      <p className="small">Los nombres de los menús cambian un poco según el modelo y la versión de Android.</p>

      <h2 className="section-title">Prueba en modo avión</h2>
      <ol className="steps">
        <li>Comprueba arriba que la aplicación offline está lista.</li>
        <li>Activa el modo avión y confirma que el wifi también está apagado.</li>
        <li>Cierra la aplicación del todo y ábrela desde su icono.</li>
        <li>Vuelve a esta pantalla y pulsa «Oír» y «Lento».</li>
        <li>Convierte un código inventado, por ejemplo A7B29, y escúchalo.</li>
        <li>Si no suena, instala los datos de voz o prueba otra voz en Ajustes.</li>
      </ol>
    </>
  );
}
