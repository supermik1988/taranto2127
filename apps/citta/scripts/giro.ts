/**
 * Giro di controllo della città nuova (C4): fotografa dall'alto tutta la zona giocabile a riquadri
 * di 1 km e scrive un foglio (`foglio.html`) con i riquadri in ordine, da nord a sud, con le
 * coordinate: si guarda tutto in una volta per trovare i difetti senza chiedere schermate a Michele.
 * Le immagini vanno in una cartella fuori dal repository. Il server si chiude sempre.
 *
 *   pnpm --filter @taranto2127/citta giro -- <cartella di uscita> [lato del riquadro in metri]
 *
 * Usa il gioco già costruito (`pnpm --filter @taranto2127/citta build`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright-core';
import { serve } from './serve.js';

const [target, sideArg] = process.argv.slice(2).filter((a) => a !== '--');
if (target === undefined) {
  console.error('Uso: pnpm --filter @taranto2127/citta giro -- <cartella di uscita> [lato del riquadro in metri]');
  process.exit(1);
}
const out = resolve(target);
const repo = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
if (out.toLowerCase().startsWith(repo.toLowerCase())) {
  console.error('La cartella di uscita deve stare fuori dal repository.');
  process.exit(1);
}
const SIDE = Number(sideArg ?? 1000);
const PIXELS = 900;
mkdirSync(out, { recursive: true });

const server = await serve(fileURLToPath(new URL('../dist', import.meta.url)));
let browser: Browser | undefined;
try {
  browser = await chromium.launch({ channel: process.env['BROWSER'] === 'chrome' ? 'chrome' : 'msedge' });
  const page = await browser.newPage({ viewport: { width: PIXELS, height: PIXELS } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}?mappa=gioco&dettaglio=pc`);
  await page.waitForFunction(() => (window as unknown as { taranto2127Gioco?: unknown }).taranto2127Gioco !== undefined, undefined, { timeout: 90_000 });
  await page.addStyleTag({ content: '.new-map-measures, .new-map-footer { display: none !important; }' });
  const play = await page.evaluate(() => (window as unknown as { taranto2127Gioco: { info(): { play: { minX: number; minY: number; maxX: number; maxY: number } } } }).taranto2127Gioco.info().play);
  const tiles: { name: string; x: number; y: number }[] = [];
  for (let y = play.maxY - SIDE / 2; y > play.minY - SIDE / 2; y -= SIDE) {
    for (let x = play.minX + SIDE / 2; x < play.maxX + SIDE / 2; x += SIDE) tiles.push({ name: `r_${Math.round(x)}_${Math.round(y)}.png`, x: Math.round(x), y: Math.round(y) });
  }
  const columns = Math.ceil((play.maxX - play.minX) / SIDE);
  console.log(`riquadri: ${tiles.length}`);
  for (const t of tiles) {
    await page.evaluate(
      ([x, y, side]) => (window as unknown as { taranto2127Gioco: { overhead(x: number, y: number, s: number): void } }).taranto2127Gioco.overhead(x, y, side),
      [t.x, t.y, SIDE] as const,
    );
    // Si fotografa la città costruita tutta: i riquadri di edifici si fanno a telecamera ferma.
    await page.waitForTimeout(300);
    await page
      .waitForFunction(
        () => {
          const i = (window as unknown as { taranto2127Gioco: { info(): { buildingTiles: { pending: number }; treeTiles: { pending: number } } } }).taranto2127Gioco.info();
          return i.buildingTiles.pending === 0 && i.treeTiles.pending === 0;
        },
        undefined, { timeout: 60_000 })
      .catch(() => errors.push(`${t.name}: edifici non finiti di costruire`));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${t.name}` });
  }
  const cells = tiles.map((t) => `<figure><img src="${t.name}" alt=""><figcaption>${t.x}, ${t.y}</figcaption></figure>`).join('\n');
  writeFileSync(
    `${out}/foglio.html`,
    `<!DOCTYPE html><html lang="it"><meta charset="utf-8"><title>Giro di controllo della città nuova</title>
<style>body{margin:8px;font:12px system-ui;background:#222;color:#eee}main{display:grid;grid-template-columns:repeat(${columns},1fr);gap:2px}
figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:2px;top:2px;background:#000a;padding:1px 4px}</style>
<h1>Giro di controllo · riquadri di ${SIDE} m, nord in alto</h1><main>${cells}</main></html>\n`,
  );
  console.log(`Foglio: ${out}/foglio.html${errors.length > 0 ? `\nErrori nella pagina: ${errors.join(' | ')}` : ''}`);
  process.exitCode = errors.length === 0 ? 0 : 1;
} finally {
  await browser?.close();
  await server.close();
}
