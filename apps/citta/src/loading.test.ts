/** La barra di caricamento avanza solo con ciò che è davvero finito. */
import { expect, it } from 'vitest';
import { LOAD_STEPS, progressOf, type LoadStep } from './loading.js';

const after = (...steps: LoadStep[]) => progressOf(new Set(steps));

it('avanza solo con passaggi davvero completati, in ordine', () => {
  expect(after()).toBe(0);
  expect(after('code')).toBe(10);
  expect(after('code', 'map-code')).toBe(45);
  expect(after('code', 'map-code', 'city-built')).toBe(90);
  expect(after(...LOAD_STEPS)).toBe(100);
});

it('un passaggio fuori ordine non la fa avanzare', () => {
  expect(after('code', 'city-built')).toBe(10);
  expect(after('first-frame')).toBe(0);
});
