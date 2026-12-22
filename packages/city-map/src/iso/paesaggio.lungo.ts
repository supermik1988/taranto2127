/**
 * C3 (D42): il paesaggio non giocabile del nuovo gioco. Si costruisce uguale a ogni apertura,
 * aggiunge campagna, muretti, barche al largo e allevamenti di cozze, e il gioco attuale
 * (senza opzioni) non li ha.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { costruisciCitta, type Citta } from './citta.js';

/** Per ogni oggetto con un nome: quante istanze o quanti vertici. */
function impronta(c: Citta): Record<string, number> {
  const out: Record<string, number> = {};
  c.gruppo.traverse((o) => {
    if (o.name === '') return;
    const n = o instanceof THREE.InstancedMesh ? o.count : o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).getAttribute('position').count : 0;
    out[o.name] = (out[o.name] ?? 0) + n;
  });
  return out;
}

describe('paesaggio del nuovo gioco', () => {
  it('si costruisce uguale due volte, e ha muretti, barche al largo e allevamenti di cozze', () => {
    const a = impronta(costruisciCitta({ paesaggioRicco: true }));
    const b = impronta(costruisciCitta({ paesaggioRicco: true }));
    expect(a).toEqual(b);
    for (const nome of ['muretti', 'barche-largo', 'scie-largo', 'vivai-cozze']) expect(a[nome] ?? 0, nome).toBeGreaterThan(0);
    // Ordini di grandezza dichiarati in docs/GRAFICA.md.
    expect(a['alberi-ulivo'] ?? 0).toBeLessThan(40_000);
    expect(a['vivai-cozze'] ?? 0).toBeLessThan(8_000);
    console.log('paesaggio ricco:', JSON.stringify({ ulivi: a['alberi-ulivo'], cespugli: a['cespugli'], barche: a['barche-largo'], galleggianti: a['vivai-cozze'], muretti: a['muretti'] }));
  });

  it('il gioco attuale non ha niente di tutto questo', () => {
    const c = impronta(costruisciCitta());
    for (const nome of ['muretti', 'barche-largo', 'scie-largo', 'vele-largo', 'pescherecci-largo', 'vivai-cozze']) expect(c[nome], nome).toBeUndefined();
  });
});
