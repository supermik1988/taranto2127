/**
 * Crea l'immagine di caricamento fotografando la nostra mappa: nessun servizio
 * esterno e nessun costo. Serve il gioco già costruito.
 *
 *   pnpm --filter @taranto2127/citta build
 *   pnpm --filter @taranto2127/citta immagini
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from './serve.js';

const app = fileURLToPath(new URL('../', import.meta.url));
const WIDTH = 1600;
const HEIGHT = 720;
const MAX_BYTES = 200_000;

const server = await serve(`${app}dist`);
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.goto(server.url);
  await page.click('[data-testid=inizia]', { timeout: 120_000 });
  await page.click('[data-testid=velocita-0]');
  await page.addStyleTag({ content: '[data-hud], .notice-bar { display: none !important; }' });
  // Da lontano: stabilimento, parchi minerali, Tamburi, i due mari e la Città Vecchia.
  await page.mouse.move(WIDTH / 2, HEIGHT / 2);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 240);
  await page.waitForTimeout(3000);
  const png = (await page.screenshot({ type: 'png' })).toString('base64');

  // Playwright non salva in WebP: la conversione la fa il browser, con la qualità più alta che sta nel limite.
  let image = Buffer.alloc(0);
  for (const quality of [0.8, 0.7, 0.6, 0.5, 0.44, 0.38, 0.32]) {
    const data = await page.evaluate(
      async ([source, q]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${source}`;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.getContext('2d')!.drawImage(img, 0, 0);
        return canvas.toDataURL('image/webp', q);
      },
      [png, quality] as const,
    );
    if (!data.startsWith('data:image/webp')) throw new Error('il browser non sa scrivere WebP');
    image = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
    if (image.length <= MAX_BYTES) break;
  }
  if (image.length > MAX_BYTES) throw new Error(`immagine troppo grande: ${image.length} byte`);
  writeFileSync(`${app}public/caricamento.webp`, image);
  console.log(`caricamento.webp: ${WIDTH} × ${HEIGHT}, ${Math.round(image.length / 1000)} kB`);
} finally {
  await browser.close();
  await server.close();
}

// ---------- Icone: disegnate dal codice, con il rosso e il blu della città, senza stemmi ----------
const iconBrowser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await iconBrowser.newPage();
  for (const size of [192, 512]) {
    const data = await page.evaluate((s) => {
      const canvas = document.createElement('canvas');
      canvas.width = s;
      canvas.height = s;
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#b3262f';
      g.fillRect(0, 0, s / 2, s);
      g.fillStyle = '#1c5c9c';
      g.fillRect(s / 2, 0, s / 2, s);
      // Una città stilizzata: tre case bianche su una linea di costa.
      g.fillStyle = '#ffffff';
      const u = s / 16;
      for (const [x, w, h] of [[3, 3, 6], [6.5, 3, 8], [10, 3, 5]] as const) {
        g.fillStyle = '#ffffff';
        g.fillRect(x * u, (12 - h) * u, w * u, h * u);
        // Finestre a due colonne, del colore dello sfondo: così si leggono come case, non come barre.
        for (let row = 12 - h + 1; row <= 10; row += 1.6) {
          for (const col of [0.55, 1.75]) {
            g.fillStyle = (x + col) * u < s / 2 ? '#b3262f' : '#1c5c9c';
            g.fillRect((x + col) * u, row * u, 0.7 * u, 0.8 * u);
          }
        }
      }
      g.fillStyle = '#ffffff';
      g.fillRect(2 * u, 12 * u, 12 * u, 0.8 * u);
      return canvas.toDataURL('image/png');
    }, size);
    writeFileSync(`${app}public/icona-${size}.png`, Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    console.log(`icona-${size}.png`);
  }
} finally {
  await iconBrowser.close();
}
