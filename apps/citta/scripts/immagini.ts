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
