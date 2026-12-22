/** Le regole che tengono fluida la città nuova (C5): ombre, risoluzione, livelli. */
import { describe, expect, it } from 'vitest';
import style from '../../../content/geo/stile-citta.json';
import { DETAILS, chooseDetail } from './detail.js';
import { NOISE_SIZE, createGround, noiseBytes } from './ground.js';
import { IdlePace, IDLE_RULES } from './idle.js';
import { AdaptiveQuality, QUALITY_RULES } from './quality.js';
import { SHADOW_RULES, ShadowSchedule, type ShadowView } from './shadow-schedule.js';
import type { TerrainMesh } from './terrain.js';

const view = (over: Partial<ShadowView> = {}): ShadowView => ({ right: 0, up: 0, half: 100, content: 'a', moving: false, far: false, now: 0, ...over });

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

  it('dopo uno spostamento breve, dentro il riquadro, si rifanno una volta da fermi', () => {
    const s = new ShadowSchedule();
    s.request(view());
    expect(s.request(view({ right: 10, moving: true, now: 300 }))).toBe(false);
    expect(s.request(view({ right: 10, now: 316 }))).toBe(true);
    expect(s.request(view({ right: 10, now: 5000 }))).toBe(false);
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

describe('vista lontana', () => {
  it('le ombre si rifanno una volta passando alla vista lontana, poi mai fino al ritorno', () => {
    const s = new ShadowSchedule();
    s.request(view());
    expect(s.request(view({ far: true, now: 16 }))).toBe(true);
    for (let i = 2; i < 300; i++) expect(s.request(view({ far: true, moving: true, right: i * 50, content: `${i}`, now: i * 16 }))).toBe(false);
    expect(s.request(view({ now: 5000 }))).toBe(true);
  });

  it('se la grafica è stata riattivata si rifanno anche da lontano', () => {
    const s = new ShadowSchedule();
    s.request(view({ far: true }));
    s.invalidate();
    expect(s.request(view({ far: true, now: 16 }))).toBe(true);
  });

  it('terreno e mare smettono di cercare le ombre', () => {
    const grid = { x0: 0, y0: 0, cell: 10, cols: 2, rows: 2 };
    const sea = { grid, bytes: new Uint8Array(4) };
    const ground = createGround({
      mesh: { buffers: () => ({ positions: new Float32Array(9), indices: new Uint32Array([0, 1, 2]) }), box: { minX: 0, minY: 0, maxX: 20, maxY: 20 } } as unknown as TerrainMesh,
      play: { minX: 0, minY: 0, maxX: 20, maxY: 20 },
      crops: { codes: new Uint8Array(4), grid: { x0: 0, y0: 0, stepX: 10, stepY: 10, cols: 2, rows: 2 } },
      seaNear: sea,
      seaFar: sea,
      grain: false,
      anisotropy: 1,
    });
    const receiving = () => ground.group.children.filter((m) => m.receiveShadow).map((m) => m.name);
    expect(receiving()).toEqual(['terreno', 'mare']);
    ground.setShadows(false);
    expect(receiving()).toEqual([]);
    ground.setShadows(true);
    expect(receiving()).toEqual(['terreno', 'mare']);
    ground.dispose();
  });
});

describe('trama del rumore del suolo', () => {
  it('è sempre la stessa, usa tutti i valori ed è equilibrata', () => {
    const a = noiseBytes();
    expect(a).toEqual(noiseBytes());
    expect(a).toHaveLength(NOISE_SIZE * NOISE_SIZE);
    expect(new Set(a).size).toBe(256);
    expect(a.reduce((x, y) => x + y, 0) / a.length / 255).toBeCloseTo(0.5, 1);
  });
});

describe('ritmo a riposo', () => {
  /** Quante immagini si disegnano in un secondo su uno schermo da `hz`, da `from` in poi. */
  const drawn = (p: IdlePace, hz: number, from: number): number => {
    let n = 0;
    for (let i = 0; i < hz; i++) if (p.shouldDraw(from + (i * 1000) / hz)) n++;
    return n;
  };

  it('mentre ci si muove disegna sempre; dopo un po’ di quiete, circa 30 immagini al secondo su ogni schermo', () => {
    for (const [hz, rest] of [[60, 30], [90, 30], [120, 30], [144, 28.8]] as const) {
      const p = new IdlePace();
      p.busy(0);
      expect(drawn(p, hz, 0), `${hz} Hz`).toBe(hz);
      const n = drawn(p, hz, IDLE_RULES.afterMs + 500);
      expect(Math.abs(n - rest), `${hz} Hz: ${n}`).toBeLessThanOrEqual(1);
    }
  });

  it('al primo tocco torna subito al ritmo pieno', () => {
    const p = new IdlePace();
    p.busy(0);
    drawn(p, 60, 5000);
    p.busy(6001);
    expect(drawn(p, 60, 6001)).toBe(60);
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

describe('rallentamenti passeggeri e distanti', () => {
  it('ogni volta la risoluzione torna piena nello stesso tempo', () => {
    const q = new AdaptiveQuality();
    const windows = (ms: number, n: number) => {
      for (let i = 0; i < n * QUALITY_RULES.window; i++) q.add(ms, false);
    };
    for (let episode = 0; episode < 6; episode++) {
      windows(50, 1);
      expect(q.scale).toBe(QUALITY_RULES.steps[1]);
      windows(12, QUALITY_RULES.patience);
      expect(q.scale, `episodio ${episode}`).toBe(1);
      windows(12, QUALITY_RULES.settled);
    }
  });
});

describe('livello scelto dalla scheda video', () => {
  const cases: [string, string][] = [
    ['ANGLE (Intel, Intel(R) HD Graphics 630 (0x0000591B) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'leggero'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'leggero'],
    ['ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (AMD, AMD Radeon(TM) 610M (0x00001506) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (AMD, AMD Radeon(TM) R5 Graphics (0x00009874) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Intel, Intel(R) Arc(TM) 140V GPU (0x000064A0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'leggero'],
    ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'pc'],
    ['ANGLE (AMD, AMD Radeon RX 6600M (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'pc'],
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
