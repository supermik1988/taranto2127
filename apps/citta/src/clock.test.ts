/** L'orologio: 36 secondi per anno, due velocità, blocchi, e mai anni passati di colpo. */
import { describe, expect, it } from 'vitest';
import { createClock, hold, isRunning, release, setSpeed, tick, type Clock } from './clock.js';

const YEAR = 36_000;

function run(start: Clock, steps: number, delta: number): { clock: Clock; years: number } {
  let clock = start;
  let years = 0;
  for (let i = 0; i < steps; i++) {
    const result = tick(clock, delta, YEAR);
    clock = result.clock;
    if (result.yearClosed) years++;
  }
  return { clock, years };
}

describe('il tempo che passa', () => {
  it('chiude un anno in 36 secondi a velocità normale e in 18 a velocità doppia', () => {
    expect(run(createClock(), 359, 100).years).toBe(0);
    expect(run(createClock(), 360, 100).years).toBe(1);
    expect(run(setSpeed(createClock(), 2), 179, 100).years).toBe(0);
    expect(run(setSpeed(createClock(), 2), 180, 100).years).toBe(1);
  });

  it('conserva il resto quando chiude l’anno', () => {
    expect(tick(createClock(35_950), 100, YEAR)).toMatchObject({ yearClosed: true, clock: { elapsedMs: 50 } });
  });

  it('dopo ore in secondo piano avanza al massimo di un secondo', () => {
    expect(tick(createClock(), 3 * 3_600_000, YEAR)).toMatchObject({ yearClosed: false, clock: { elapsedMs: 1000 } });
  });

  it('il limite di un secondo si applica prima della velocità doppia', () => {
    expect(tick(setSpeed(createClock(), 2), 3 * 3_600_000, YEAR).clock.elapsedMs).toBe(2000);
  });

  it('ignora un tempo negativo o non valido', () => {
    expect(tick(createClock(500), -100, YEAR).clock.elapsedMs).toBe(500);
    expect(tick(createClock(500), Number.NaN, YEAR).clock.elapsedMs).toBe(500);
  });
});

describe('pausa e blocchi', () => {
  it('con due blocchi riparte solo quando finiscono entrambi', () => {
    const both = hold(hold(hold(createClock(), 'portrait'), 'dilemma'), 'portrait');
    expect(both.holds).toEqual(['portrait', 'dilemma']);
    expect(isRunning(release(both, 'portrait'))).toBe(false);
    expect(isRunning(release(release(both, 'portrait'), 'dilemma'))).toBe(true);
  });

  it('in pausa o bloccato non avanza', () => {
    expect(tick(setSpeed(createClock(), 0), 500, YEAR).clock.elapsedMs).toBe(0);
    expect(tick(hold(createClock(), 'menu'), 500, YEAR).clock.elapsedMs).toBe(0);
  });

  it('togliere un blocco non toglie la pausa scelta dal giocatore', () => {
    const paused = hold(setSpeed(createClock(), 0), 'menu');
    expect(isRunning(release(paused, 'menu'))).toBe(false);
  });

  it('se non cambia niente restituisce lo stesso orologio', () => {
    const clock = hold(createClock(), 'menu');
    expect(hold(clock, 'menu')).toBe(clock);
    expect(release(clock, 'hidden')).toBe(clock);
    expect(setSpeed(clock, 1)).toBe(clock);
    expect(tick(clock, 100, YEAR).clock).toBe(clock);
  });
});

it('il resto non supera mai un anno', () => {
  const { clock } = tick(createClock(10 * YEAR), 100, YEAR);
  expect(clock.elapsedMs).toBeLessThan(YEAR);
});
