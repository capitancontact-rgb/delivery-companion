import { useState } from 'react';
import { Header, NoVoiceNotice, Segmented } from '../components/common';
import { QuickCard } from '../components/QuickCard';
import { QUICK, QUICK_CATEGORIES, type QuickCategory } from '../data/quick';
import { stop } from '../lib/speech';
import { settingsStore, updateSettings } from '../lib/storage';
import { useStore } from '../lib/store';

export function QuickScreen() {
  const [category, setCategory] = useState<QuickCategory>('esenciales');
  const { quickShowJp } = useStore(settingsStore);
  return (
    <>
      <Header title="Japonés rápido" />
      <Segmented
        label="Categoría"
        value={category}
        onChange={(next) => {
          stop();
          setCategory(next);
        }}
        options={QUICK_CATEGORIES}
        wrap
      />
      <button type="button" className="btn" onClick={() => updateSettings({ quickShowJp: !quickShowJp })}>
        {quickShowJp ? 'Ocultar la escritura japonesa' : 'Mostrar la escritura japonesa'}
      </button>
      <NoVoiceNotice>Puedes estudiar con el romaji.</NoVoiceNotice>
      {category === 'comprender' && (
        <p className="notice">Frases que te dirán a ti. Escúchalas para reconocerlas: no necesitas decirlas.</p>
      )}
      {QUICK.filter((p) => p.category === category).map((p) => (
        <QuickCard key={p.id} phrase={p} />
      ))}
    </>
  );
}
