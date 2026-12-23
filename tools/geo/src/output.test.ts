/**
 * Prove dei file della città già scritti in packages/content/geo/citta/ (C4a): fonti e licenze,
 * peso, formato, coerenza tra immagini e metadati, nessun nome dove non serve (regola 6).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { inside, signedArea, vertexMean } from './geometry.js';
import { decodePng, readHeader } from './png.js';
import type { Pt } from './projection.js';

const dir = new URL('../../../packages/content/geo/citta/', import.meta.url);
const read = (name: string): Buffer => readFileSync(new URL(name, dir));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = (name: string): any => JSON.parse(read(name).toString('utf8'));
const names = readdirSync(dir).sort();

const zona = json('zona.json') as { mappe: { minX: number; minY: number; maxX: number; maxY: number }; giocabile: typeof zona.mappe };

describe('i file della città', () => {
  it('ci sono tutti, e solo questi', () => {
    expect(names).toEqual([
      'aree.json', 'colture.json', 'colture.png', 'costa.json', 'edifici.json', 'lotti.json', 'mare.json', 'simboli.json',
      'strade.json', 'terreno.json', 'terreno.png', 'zona.json',
    ]);
  });

  it('ogni file di dati ha fonte, licenza e proiezione del plastico (regola 7)', () => {
    for (const n of names.filter((f) => f.endsWith('.json'))) {
      const d = json(n);
      expect(typeof d.fonte, n).toBe('string');
      expect(d.fonte.length, n).toBeGreaterThan(10);
      expect(typeof d.licenza, n).toBe('string');
      expect(d.proiezione.lat0, n).toBe(40.495);
      expect(d.proiezione.lon0, n).toBe(17.206);
    }
  });

  it('aree: i quartieri di città ci sono, gli usi sono anelli antiorari dentro le mappe', () => {
    const a = json('aree.json');
    const names = a.luoghi.map((l: { nome: string }) => l.nome);
    for (const n of ['Tamburi', 'Borgo Umbertino', 'Isola del Borgo Antico', 'Quartiere Paolo VI', 'Tre Carrare', 'Talsano']) expect(names).toContain(n);
    let bad = 0;
    for (const rings of Object.values(a.usi) as [number, number][][][]) {
      for (const r of rings) {
        let s = 0;
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j]![0] + r[i]![0]) * (r[i]![1] - r[j]![1]);
        if (s <= 0 || r.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y))) bad++;
      }
    }
    expect(bad).toBe(0);
    expect(a.usi.aree_industriali.length).toBeGreaterThan(5);
    expect(Object.keys(a.quartieri).sort()).toEqual(['borgo', 'citta-vecchia', 'tamburi']);
  });

  it('pesano in tutto meno di 8 MB compressi', () => {
    const total = names.reduce((s, n) => s + gzipSync(read(n), { level: 9 }).length, 0);
    expect(total).toBeLessThan(8 * 1024 * 1024);
  });

  it('la zona giocabile sta dentro la zona delle mappe', () => {
    const { mappe, giocabile } = zona;
    expect(giocabile.minX).toBeGreaterThan(mappe.minX);
    expect(giocabile.minY).toBeGreaterThan(mappe.minY);
    expect(giocabile.maxX).toBeLessThan(mappe.maxX);
    expect(giocabile.maxY).toBeLessThan(mappe.maxY);
  });
});

describe('terreno e colture', () => {
  for (const base of ['terreno', 'colture']) {
    it(`${base}: l'immagine ha le misure dei metadati`, () => {
      const meta = json(`${base}.json`);
      const h = readHeader(read(`${base}.png`));
      expect([h.width, h.height]).toEqual([meta.colonne, meta.righe]);
    });
  }

  it('le colture coprono la zona delle mappe e usano solo codici della legenda', () => {
    const meta = json('colture.json');
    expect(meta.x0).toBeLessThanOrEqual(zona.mappe.minX);
    expect(meta.y0).toBeGreaterThanOrEqual(zona.mappe.maxY);
    expect(meta.x0 + meta.passoX * (meta.colonne - 1)).toBeGreaterThanOrEqual(zona.mappe.maxX);
    expect(meta.y0 - meta.passoY * (meta.righe - 1)).toBeLessThanOrEqual(zona.mappe.minY);
    const codes = new Set(decodePng(read('colture.png')).samples);
    for (const c of codes) expect(meta.legenda[String(c)]).toBeDefined();
  });

  it('il terreno: mare a zero, terra almeno a 0,3 m, quote plausibili, Mar Piccolo e città al loro posto', () => {
    const meta = json('terreno.json');
    const img = decodePng(read('terreno.png'));
    const at = ([x, y]: Pt): number => {
      const c = Math.round((x - meta.x0) / meta.passoX);
      const r = Math.round((meta.y0 - y) / meta.passoY);
      const i = (r * meta.colonne + c) * 3;
      return (img.samples[i]! * 256 + img.samples[i + 1]!) / 10;
    };
    let max = 0;
    let wrong = 0;
    for (let i = 0; i < img.samples.length; i += 3) {
      const v = (img.samples[i]! * 256 + img.samples[i + 1]!) / 10;
      if (v !== 0 && v < 0.3) wrong += 1;
      max = Math.max(max, v);
    }
    expect(wrong).toBe(0);
    expect(max).toBeGreaterThan(200);
    expect(max).toBeLessThan(480);
    expect(at([4500, 0])).toBe(0); // primo seno del Mar Piccolo
    expect(at([0, -4000])).toBe(0); // Mar Grande
    expect(at([2721, -2691])).toBeGreaterThan(0); // Palazzo del Governo, nel Borgo
  });
});

describe('edifici', () => {
  const d = json('edifici.json');
  const metodi = Object.keys(d.metodi);

  it('sono tanti, unici, nella zona, con contorno antiorario e cortili orari', () => {
    expect(d.edifici.length).toBeGreaterThan(15000);
    const ids = new Set<number>();
    const problems: string[] = [];
    for (const e of d.edifici) {
      const [outer, ...holes] = e.a as Pt[][];
      if (!Object.keys(e).every((k) => ['id', 't', 'h', 'm', 'a'].includes(k))) problems.push(`${e.id}: chiavi`);
      if (ids.has(e.id)) problems.push(`${e.id}: doppio`);
      if (signedArea(outer!) < 25) problems.push(`${e.id}: contorno`);
      if (holes.some((h) => signedArea(h) >= 0)) problems.push(`${e.id}: cortile`);
      if (!inside(vertexMean(outer!), zona.mappe)) problems.push(`${e.id}: fuori zona`);
      if (e.h !== undefined && !(e.h > 0 && e.h < 200 && metodi.includes(e.m))) problems.push(`${e.id}: altezza`);
      ids.add(e.id);
    }
    expect(problems).toEqual([]);
  });

  it('le altezze col censimento coprono buona parte della città', () => {
    const censite = d.edifici.filter((e: { m?: string }) => e.m === 'c').length;
    expect(censite / d.edifici.length).toBeGreaterThan(0.25);
  });
});

describe('strade, costa e luoghi simbolo', () => {
  it('strade e binari: classi ammesse, punti interi', () => {
    const d = json('strade.json');
    expect(d.strade.length).toBeGreaterThan(3000);
    const bad = d.strade.filter(
      (s: { c: number; l: number[][] }) => ![1, 2, 3, 4, 5].includes(s.c) || s.l.length < 2 || !s.l.every((p) => p.every(Number.isInteger)),
    );
    expect(bad).toEqual([]);
    expect(d.ferrovie.length).toBeGreaterThan(100);
  });

  it('pontili e frangiflutti ci sono', () => {
    const d = json('costa.json');
    expect(d.pontili.length + d.pontiliAree.length).toBeGreaterThan(20);
    expect(d.frangiflutti.length + d.frangifluttiAree.length).toBeGreaterThan(5);
  });

  it('i sei luoghi simbolo, ognuno con la sua fonte, dentro la zona giocabile', () => {
    const d = json('simboli.json');
    expect(d.simboli.map((s: { chiave: string }) => s.chiave).sort()).toEqual(
      ['castello', 'concattedrale', 'duomo', 'governo', 'marinai', 'ponte_girevole'],
    );
    for (const s of d.simboli) {
      expect(s.fonte.length).toBeGreaterThan(10);
      expect(inside([s.x, s.y], zona.giocabile)).toBe(true);
    }
  });
});
