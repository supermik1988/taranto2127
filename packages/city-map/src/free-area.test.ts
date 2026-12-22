/** Area della mappa libera dai comandi (T12e): ora comune ai due giochi. */
import { expect, it } from 'vitest';
import { freeAreaFrom } from './free-area.js';

const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, width: right - left, height: bottom - top });

it('toglie la barra in alto e la colonna a destra', () => {
  expect(freeAreaFrom(rect(0, 0, 640, 300), [rect(0, 0, 640, 44), rect(590, 44, 640, 300)])).toEqual({ left: 0, top: 44, right: 590, bottom: 300 });
});

it('ignora un comando fuori dalla mappa', () => {
  expect(freeAreaFrom(rect(0, 0, 640, 300), [rect(700, 0, 760, 60)])).toEqual({ left: 0, top: 0, right: 640, bottom: 300 });
});
