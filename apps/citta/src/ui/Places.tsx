import type { LoadedContent } from '@taranto2127/content';
import type { ReactNode } from 'react';
import { T } from '../texts.js';
import { LayerTitle } from './layers.js';

export interface Place {
  id: string;
  kind: 'lot' | 'district';
  name: string;
  description: string;
}

/** Tutti i lotti e i quartieri, con i testi dei dati. */
export function placesOf(content: LoadedContent): Place[] {
  const from = (kind: Place['kind'], texts: Record<string, { nome: string; descrizione: string }>): Place[] =>
    Object.entries(texts).map(([id, t]) => ({ id, kind, name: t.nome, description: t.descrizione }));
  return [...from('lot', content.texts.plantLots), ...from('district', content.texts.districts)];
}

/** Nome e descrizione di un luogo; `onShow` porta la mappa lì. `children`: che cosa si può fare lì, prima della descrizione. */
export function PlaceCard({ place, titleId, onClose, onShow, status, children }: { place: Place; titleId: string; onClose: () => void; onShow?: (() => void) | undefined; status?: string | undefined; children?: ReactNode }) {
  return (
    <div data-testid="luogo" data-luogo={place.id}>
      <LayerTitle id={titleId} title={place.name} onClose={onClose} />
      {status !== undefined && (
        <p role="status" data-testid="stato-luogo">
          <strong>{status}</strong>
        </p>
      )}
      {children}
      <p>{place.description}</p>
      {onShow !== undefined && (
        <button type="button" onClick={onShow} data-testid="porta-qui">
          {T.places.show}
        </button>
      )}
    </div>
  );
}

/** L'elenco dei luoghi: gli stessi della mappa, raggiungibili anche da tastiera. */
export function PlaceList({
  places,
  titleId,
  onSelect,
  onClose,
}: {
  places: Place[];
  titleId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div data-testid="elenco-luoghi">
      <LayerTitle id={titleId} title={T.places.title} onClose={onClose} />
      {(['lot', 'district'] as const).map((kind) => (
        <section key={kind}>
          <h3 className="place-group">{kind === 'lot' ? T.places.lots : T.places.districts}</h3>
          <div className="menu-actions">
            {places
              .filter((p) => p.kind === kind)
              .map((p) => (
                <button key={p.id} type="button" onClick={() => onSelect(p.id)} data-testid={`luogo-${p.id}`}>
                  {p.name}
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
