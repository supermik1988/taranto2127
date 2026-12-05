/**
 * Prepara l'immagine di caricamento e le icone a partire dall'immagine originale fatta con
 * Higgsfield (scheda C2, approvata da Michele il 5 dicembre 2026). L'originale (PNG da 2688 × 1520)
 * resta fuori dal repository, nella cartella di lavoro: qui si annotano solo i passaggi.
 *
 *   pnpm --filter @taranto2127/citta immagini -- <percorso dell'originale>.png
 *
 * Il ridimensionamento, la conversione in WebP e la scritta del logo li fa il browser: nessun
 * altro programma e nessun servizio esterno. La scritta usa lo stesso carattere del gioco (Inter).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const app = fileURLToPath(new URL('../', import.meta.url));
const given = process.argv.slice(2).find((a) => a !== '--');
if (given === undefined) throw new Error('manca il percorso dell’immagine originale');
// pnpm lancia lo script dalla cartella del gioco: il percorso vale da dove l'ha scritto chi lo usa.
const source = resolve(process.env.INIT_CWD ?? process.cwd(), given);

const LOADING_WIDTH = 1600;
const MAX_BYTES = 200_000;
/** L'originale atteso: il ritaglio dell'icona vale solo per questa misura. */
const SOURCE_SIZE = { width: 2688, height: 1520 };
/** Il quadrato dell'icona scelta da Michele (la 2), in pixel dell'originale. */
const ICON_CROP = { x: 450, y: 0, size: 1520 };
/** 48 px per la scheda del browser (leggera, si scarica a ogni avvio); 192 e 512 per l'installazione. */
const ICON_SIZES = [48, 192, 512];

const image = readFileSync(source).toString('base64');
const font = readFileSync(`${app}src/fonts/inter-latin-900-normal.woff2`).toString('base64');
const fontYear = readFileSync(`${app}src/fonts/inter-latin-800-normal.woff2`).toString('base64');

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage();

  const measured = await page.evaluate(async (png) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    return { width: img.width, height: img.height };
  }, image);
  if (measured.width !== SOURCE_SIZE.width || measured.height !== SOURCE_SIZE.height)
    throw new Error(`l’originale misura ${measured.width} × ${measured.height}, non ${SOURCE_SIZE.width} × ${SOURCE_SIZE.height}: rivedi il ritaglio dell’icona`);

  // ---------- Caricamento: larga 1600 px, la qualità più alta che sta nel limite ----------
  let loading = Buffer.alloc(0);
  for (const quality of [0.8, 0.72, 0.64, 0.56, 0.5, 0.44, 0.38]) {
    const data = await page.evaluate(
      async ([png, width, q]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = Math.round((img.height * width) / img.width);
        const g = canvas.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        return `${canvas.width}x${canvas.height}|${canvas.toDataURL('image/webp', q)}`;
      },
      [image, LOADING_WIDTH, quality] as const,
    );
    const [size, url] = data.split('|') as [string, string];
    if (!url.startsWith('data:image/webp')) throw new Error('il browser non sa scrivere WebP');
    loading = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (loading.length <= MAX_BYTES) {
      console.log(`caricamento.webp: ${size}, qualità ${quality}, ${Math.round(loading.length / 1000)} kB`);
      break;
    }
  }
  if (loading.length > MAX_BYTES) throw new Error(`immagine troppo grande: ${loading.length} byte`);
  writeFileSync(`${app}public/caricamento.webp`, loading);

  // ---------- Icone: il quadrato scelto, angoli arrotondati, la scritta del logo sopra ----------
  for (const size of ICON_SIZES) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html><style>
      @font-face { font-family: Inter; font-weight: 900; src: url(data:font/woff2;base64,${font}) format('woff2'); }
      @font-face { font-family: Inter; font-weight: 800; src: url(data:font/woff2;base64,${fontYear}) format('woff2'); }
      html, body { margin: 0; background: transparent; }
      .icon { position: relative; width: ${size}px; height: ${size}px; overflow: hidden; border-radius: 22%; font-size: ${size / 512}px; }
      canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
      .w { position: absolute; left: 0; right: 0; top: 7%; text-align: center; color: #fff; font: 900 74em/1 Inter;
        letter-spacing: -0.025em; -webkit-text-stroke: 0.16em #0b3b5e; paint-order: stroke fill;
        text-shadow: 0 0.08em 0 #0b3b5e, 0 0.14em 0.2em rgb(0 0 0 / 40%); }
      .y { display: inline-block; margin-top: 0.25em; padding: 0.08em 0.5em; border-radius: 0.4em; font: 800 0.62em/1 Inter;
        letter-spacing: 0.02em; color: #3b2500; -webkit-text-stroke: 0; text-shadow: none;
        background: linear-gradient(#ffe48a, #f2a524); box-shadow: 0 0 0 0.1em #fff; }
    </style><div class="icon"><canvas width="${size * 2}" height="${size * 2}"></canvas><div class="w">TARANTO<br><span class="y">2127</span></div></div>`);
    await page.evaluate(
      async ([png, crop]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const canvas = document.querySelector('canvas')!;
        const g = canvas.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, crop.x, crop.y, crop.size, crop.size, 0, 0, canvas.width, canvas.height);
        // Si chiede il carattere esplicitamente: fonts.ready non aspetta quelli non ancora richiesti.
        await document.fonts.load('900 74px Inter');
        await document.fonts.load('800 46px Inter');
      },
      [image, ICON_CROP] as const,
    );
    const png = await page.locator('.icon').screenshot({ omitBackground: true });
    writeFileSync(`${app}public/icona-${size}.png`, png);
    console.log(`icona-${size}.png: ${Math.round(png.length / 1000)} kB`);
  }
} finally {
  await browser.close();
}
