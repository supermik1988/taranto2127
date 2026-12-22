/**
 * Le partite salvate del gioco online si riaprono solo se l'impronta dei dati resta la
 * stessa (T12d). Cambiarla rende illeggibili le partite di chi gioca: si aggiorna questo
 * valore solo con il sì di Michele. Ultimo cambio: scheda M1, dicembre 2026.
 */
import { expect, it } from 'vitest';
import { VERSIONE_DATI } from './engine.js';

it('l’impronta dei dati del gioco online non cambia', () => {
  expect(VERSIONE_DATI).toBe('16cc4b82');
});
