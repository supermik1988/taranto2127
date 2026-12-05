/** Il pannello di misura: fluidità, peso scaricato, browser. I valori restano sul dispositivo. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { browserName, downloadedBytes, summarizeFrames, wantsMeasure } from './measure.js';

describe('misure', () => {
  it('calcola media e 95° percentile', () => {
    expect(summarizeFrames(Array(60).fill(20))).toEqual({ fps: 50, p95Ms: 20 });
    expect(summarizeFrames([20, 20])).toBeNull();
  });

  it('il 95° percentile vede gli scatti che la media nasconde', () => {
    const times = [...Array(95).fill(16), ...Array(5).fill(100)];
    const summary = summarizeFrames(times)!;
    expect(summary.p95Ms).toBe(100);
    expect(Math.round(summary.fps)).toBe(50);
  });

  it('somma i byte scaricati', () => {
    expect(downloadedBytes([{ transferSize: 100 }, {}, { transferSize: 50 }])).toBe(150);
  });

  it('si apre solo con ?misura=1', () => {
    expect(wantsMeasure('?misura=1')).toBe(true);
    expect(wantsMeasure('?a=2&misura=1')).toBe(true);
    expect(wantsMeasure('')).toBe(false);
    expect(wantsMeasure('?misura=0')).toBe(false);
  });

  it('riconosce i browser dei telefoni, senza altri dati', () => {
    expect(browserName('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.39 Mobile Safari/537.36')).toBe('Chrome 131.0 (Android)');
    expect(browserName('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36')).toBe('Samsung Internet 26.0 (Android)');
    expect(browserName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari 18.1 (iOS)');
  });
});

describe('installazione', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8')) as {
    icons: { src: string; sizes: string }[];
  };

  it('il manifest chiede l’orizzontale e resta dentro l’anteprima', () => {
    expect(manifest).toMatchObject({ orientation: 'landscape', display: 'fullscreen', start_url: './', scope: './' });
  });

  it('le icone indicate esistono, con le misure dichiarate', () => {
    expect(manifest.icons.map((i) => i.sizes).sort()).toEqual(['192x192', '512x512']);
    for (const icon of manifest.icons) {
      const png = readFileSync(new URL(`../public/${icon.src}`, import.meta.url));
      expect(png.subarray(1, 4).toString(), icon.src).toBe('PNG');
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
  });

  it('la pagina lo collega, e nessun service worker', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(html).not.toMatch(/serviceWorker/);
  });
});
