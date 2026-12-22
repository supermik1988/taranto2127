/** Le regole che tengono fluida la città nuova (C5): ombre, risoluzione, livelli. */
import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { DETAILS, chooseDetail } from './detail.js';
import { AdaptiveQuality, QUALITY_RULES } from './quality.js';
import { SHADOW_RULES, ShadowSchedule, type ShadowView } from './shadow-schedule.js';

const view = (over: Partial<ShadowView> = {}): ShadowView => ({ right: 0, up: 0, half: 100, content: 'a', moving: false, now: 0, ...over });

describe('ombre: si ridisegnano solo quando serve', () => {
  it('a telecamera ferma una volta sola', () => {
    const s = new ShadowSchedule();
    expect(s.request(view())).toBe(true);
    for (let i = 1; i < 500; i++) expect(s.request(view({ now: i * 16 }))).toBe(false);
  });

  it('spostandosi, la vista resta sempre dentro il riquadro disegnato', () => {
    const s = new ShadowSchedule();
    let center = 0;
    let passes = 0;
    for (let i = 0; i < 600; i++) {
      const right = i * 0.7;
      if (s.request(view({ right, moving: true, now: i * 16 }))) {
        center = right;
        passes++;
      }
      expect(Math.abs(right - center) + 100).toBeLessThanOrEqual(s.half);
    }
    // Dieci secondi di movimento: molte meno delle 600 immagini, almeno una ogni `everyMs`.
    expect(passes).toBeLessThan(40);
    expect(passes).toBeGreaterThanOrEqual(Math.floor(9600 / SHADOW_RULES.everyMs));
  });

  it('avvicinandosi il riquadro si stringe, allontanandosi si allarga', () => {
    const s = new ShadowSchedule();
    s.request(view());
    expect(s.request(view({ half: 95 }))).toBe(false);
    expect(s.request(view({ half: 60 }))).toBe(true);
    expect(s.half).toBeCloseTo(72);
    expect(s.request(view({ half: 80 }))).toBe(true);
  });

  it('se cambia ciò che fa ombra, se ci si ferma dopo un movimento o se la grafica è stata riattivata', () => {
    const s = new ShadowSchedule();
    s.request(view());
    expect(s.request(view({ content: 'b', now: 16 }))).toBe(true);
    expect(s.request(view({ content: 'c', moving: true, now: 32 }))).toBe(true);
    expect(s.request(view({ content: 'c', now: 48 }))).toBe(true);
    expect(s.request(view({ content: 'c', now: 64 }))).toBe(false);
    s.invalidate();
    expect(s.request(view({ content: 'c', now: 80 }))).toBe(true);
  });
});

describe('risoluzione che si adatta', () => {
  const feed = (q: AdaptiveQuality, ms: number, windows: number, building = false): number[] => {
    const seen: number[] = [];
    for (let i = 0; i < windows * QUALITY_RULES.window; i++) if (q.add(ms, building)) seen.push(q.scale);
    return seen;
  };

  it('a 60 immagini al secondo resta piena; sotto le 30 scende un gradino alla volta fino al minimo', () => {
    const q = new AdaptiveQuality();
    expect(feed(q, 16.7, 20)).toEqual([]);
    expect(feed(q, 50, 10)).toEqual(QUALITY_RULES.steps.slice(1));
    expect(q.scale).toBe(QUALITY_RULES.steps.at(-1));
  });

  it('qualche scatto isolato, le pause lunghe e la costruzione dei riquadri non la abbassano', () => {
    const q = new AdaptiveQuality();
    for (let i = 0; i < 900; i++) expect(q.add(i % 5 === 0 ? 80 : 16, false)).toBe(false);
    expect(feed(q, 5000, 5)).toEqual([]);
    expect(feed(q, 90, 5, true)).toEqual([]);
    expect(q.scale).toBe(1);
  });

  it('dopo un rallentamento passeggero torna piena; se risalire non regge, aspetta il doppio', () => {
    const q = new AdaptiveQuality();
    feed(q, 50, 1);
    expect(q.scale).toBe(QUALITY_RULES.steps[1]);
    expect(feed(q, 12, QUALITY_RULES.patience)).toEqual([1]);
    feed(q, 50, 1); // la risalita non ha retto
    expect(feed(q, 12, QUALITY_RULES.patience * 2 - 1)).toEqual([]);
    expect(feed(q, 12, 1)).toEqual([1]);
  });
});

describe('livello scelto dalla scheda video', () => {
  const cases: [string, string][] = [
    ['ANGLE (Intel, Intel(R) HD Graphics 630 (0x0000591B) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'leggero'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'leggero'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 (0x00001C8D) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'pc'],
    ['ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'pc'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'pc'],
    ['', 'pc'],
  ];
  for (const [gpu, expected] of cases) it(`${gpu.slice(0, 60) || 'scheda sconosciuta'} → ${expected}`, () => expect(chooseDetail(false, null, gpu)).toBe(expected));

  it('con le dita è sempre «telefono», e si può forzare ogni livello', () => {
    expect(chooseDetail(true, null, 'Intel')).toBe('telefono');
    for (const d of ['pc', 'leggero', 'telefono']) expect(chooseDetail(true, d, 'Intel')).toBe(d);
    expect(chooseDetail(false, 'toString', '')).toBe('pc');
  });

  it('ogni livello ha le sue distanze nei dati, e «leggero» non chiede mai più di «PC»', () => {
    const levels = style.dettaglio;
    expect(Object.keys(levels).filter((k) => k !== 'nota').sort()).toEqual(Object.keys(DETAILS).sort());
    for (const [key, value] of Object.entries(levels.leggero)) if (typeof value === 'number') expect(value, key).toBeLessThanOrEqual(levels.pc[key as 'autoFinoA']);
  });
});
