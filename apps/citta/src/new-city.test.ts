import { loadContent } from '@taranto2127/content';
import type { Project, ProjectPhase } from '@taranto2127/sim';
import { describe, expect, it } from 'vitest';
import { lotNote, lotStatus, wantsNewCity } from './new-city.js';
import { sampleSave } from './test-support.js';
import { T } from './texts.js';

describe('città nuova nella partita', () => {
  it('si apre solo con ?citta=nuova', () => {
    expect(wantsNewCity('?citta=nuova&misura=1')).toBe(true);
    for (const s of ['', '?citta=1', '?mappa=gioco']) expect(wantsNewCity(s)).toBe(false);
  });

  it('l’etichetta dice la fase del progetto finché non è in funzione, poi l’aspetto', () => {
    const { state } = sampleSave(loadContent());
    const lotId = state.plantLots[0]!.id;
    const during = (phase: ProjectPhase) => lotNote({ ...state, projects: [{ lotId, phase } as Project] }, lotId, 'fermo');
    // Nella scheda la fase la dicono i passi: lo stato dice che cosa si costruisce.
    expect(lotStatus(state, lotId, 'fermo')).toBe(T.build.paths.energy);
    expect(lotStatus({ ...state, projects: [] }, lotId, 'fermo')).toBe(T.lots.looks.fermo);
    expect(during('design')).toBe(T.lots.phases.design);
    expect(during('works')).toBe(T.lots.phases.works);
    expect(during('cancelled')).toBe(T.lots.looks.fermo);
    expect(during('operating')).toBe(T.lots.looks.fermo);
    expect(lotNote({ ...state, projects: [] }, lotId, 'energia')).toBe(T.lots.looks.energia);
  });
});
