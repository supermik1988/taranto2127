/**
 * Scrive i file della città del nuovo gioco (C4a) dai dati dell'analista.
 *
 *   pnpm geo:citta -- <cartella ricerca/dati/mappa del ramo ricerca/dati-citta> [cartella di uscita]
 *
 * Senza cartella di uscita scrive in packages/content/geo/citta/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCity } from './city.js';

const [source, target] = process.argv.slice(2).filter((a) => a !== '--');
if (!source) {
  console.error('Uso: pnpm geo:citta -- <cartella ricerca/dati/mappa> [cartella di uscita]');
  process.exit(1);
}
const out = resolve(target ?? fileURLToPath(new URL('../../../packages/content/geo/citta', import.meta.url)));
mkdirSync(out, { recursive: true });
const files = buildCity(resolve(source));
for (const [name, data] of Object.entries(files.json)) writeFileSync(join(out, name), `${JSON.stringify(data)}\n`);
for (const [name, data] of Object.entries(files.png)) writeFileSync(join(out, name), data);
for (const [what, n] of Object.entries(files.summary)) console.log(`${what}: ${n}`);
console.log(`Scritto in ${out}`);
