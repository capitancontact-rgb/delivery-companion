import { useState } from 'react';
import { Header, NoVoiceNotice, Segmented } from '../components/common';
import { PhraseCard } from '../components/PhraseCard';
import { QuickCard } from '../components/QuickCard';
import { listenAsQuick, listenCopies } from '../data/catalog';
import { LISTENING } from '../data/listening';
import { PHRASES, type Category, type Phrase } from '../data/phrases';
import { QUICK } from '../data/quick';
import { favoritesStore } from '../lib/storage';
import { useStore } from '../lib/store';

const TITLES: Record<Category, string> = {
  restaurante: 'Restaurante',
  cliente: 'Cliente',
  incidencias: 'Incidencias',
};

export function CategoryScreen({ category }: { category: Category }) {
  const [kind, setKind] = useState<Phrase['kind']>('decir');
  const inCategory = PHRASES.filter((p) => p.categories.includes(category));
  const hasHeard = inCategory.some((p) => p.kind === 'oir');
  return (
    <>
      <Header title={TITLES[category]} />
      {hasHeard && (
        <Segmented
          label="Tipo de frases"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'decir', label: 'Lo que digo' },
            { value: 'oir', label: 'Lo que oigo' },
          ]}
        />
      )}
      <NoVoiceNotice>Puedes enseñar el texto a pantalla completa.</NoVoiceNotice>
      {inCategory
        .filter((p) => p.kind === kind)
        .map((p) => (
          <PhraseCard key={p.id} phrase={p} />
        ))}
    </>
  );
}

export function FavoritesScreen() {
  const favorites = useStore(favoritesStore);
  const quick = QUICK.filter((p) => favorites.includes(p.id));
  const copies = favorites.flatMap(listenCopies);
  const heard = LISTENING.filter((e) => favorites.includes(e.id) && !copies.includes(e.id));
  return (
    <>
      <Header title="Favoritas" />
      {favorites.length === 0 ? (
        <p className="notice">
          Todavía no hay favoritas. Pulsa la estrella de una frase para tenerla siempre a mano aquí.
        </p>
      ) : (
        PHRASES.filter((p) => favorites.includes(p.id)).map((p) => <PhraseCard key={p.id} phrase={p} />)
      )}
      {quick.length > 0 && <h2 className="section-title">Japonés rápido</h2>}
      {quick.map((p) => (
        <QuickCard key={p.id} phrase={p} />
      ))}
      {heard.length > 0 && <h2 className="section-title">Interfono · Qué oír</h2>}
      {heard.map((e) => (
        <QuickCard key={e.id} phrase={listenAsQuick(e)} />
      ))}
    </>
  );
}
