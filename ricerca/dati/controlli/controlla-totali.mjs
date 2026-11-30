// Controlla i totali del pacchetto dati per quartiere (compito 3).
//
// Uso, dalla radice del repository:   node ricerca/dati/controlli/controlla-totali.mjs
//
// Completa controlla-pacchetto.mjs dell'istruttore, che controlla il formato e le fonti. Qui:
//  1. la somma di quartieri e zone dà i totali ufficiali del Comune (tavole ISTAT diverse dai file
//     per sezione): popolazione, età, donne, studi per età, condizione per età;
//  2. dentro ogni quartiere le tabelle stimate rispettano età, titoli di studio e occupati contati;
//  3. le percentuali del pacchetto sono quelle che vengono dai conteggi;
//  4. popolazione e sezioni coincidono con i quartieri approvati (compito 1).
// Esce con codice 1 se qualcosa non torna.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = (...p) => JSON.parse(readFileSync(join(radice, ...p), 'utf8'));
const { comune_ufficiale: ufficiale, quartieri: conteggi } = leggi('pacchetto-controllo', 'conteggi.json');
const comune = leggi('pacchetto', 'comune.json');
const approvati = leggi('quartieri', 'quartieri.json').quartieri.filter((q) => q.tipo !== 'senza-luogo');

const errori = [];
let prove = 0;
function uguale(dove, trovato, atteso, tolleranza = 0) {
  prove++;
  if (!(Math.abs(trovato - atteso) <= tolleranza)) errori.push(`${dove}: ${trovato} invece di ${atteso}`);
}
const somma = (valori) => valori.reduce((a, b) => a + b, 0);
const abitati = comune.quartieri.filter((id) => !conteggi[id].zona);
const righe = [...abitati, 'zone'];

// 1. Totali del Comune.
uguale('popolazione', somma(comune.quartieri.map((id) => conteggi[id].popolazione)), ufficiale.popolazione);
uguale('popolazione di comune.json', comune.popolazione.valore, ufficiale.popolazione);
uguale('donne', somma(righe.map((id) => conteggi[id].donne)), ufficiale.donne);
for (const [k, v] of Object.entries(ufficiale.eta)) uguale(`età ${k}`, somma(righe.map((id) => conteggi[id].eta[k])), v);
for (const tabella of ['studi_per_eta', 'condizione_per_eta'])
  for (const [fascia, classi] of Object.entries(ufficiale[tabella]))
    for (const [classe, v] of Object.entries(classi))
      uguale(`${tabella} ${fascia} ${classe}`, somma(righe.map((id) => conteggi[id][tabella][fascia][classe])), v, 0.1);

// 2. Tabelle stimate contro i conteggi di ogni quartiere.
for (const id of righe) {
  const c = conteggi[id];
  for (const [titolo, v] of Object.entries(c.studi_9_e_piu))
    uguale(`${id}, ${titolo}`, somma(Object.values(c.studi_per_eta).map((f) => f[titolo])), v, 0.1);
  const giovani = ['15-24', '25-49', '50-64'];
  uguale(`${id}, occupati 15-64`, somma(giovani.map((f) => c.condizione_per_eta[f].occupati)), c.occupati_15_64, 0.1);
  const eta15 = somma(Object.entries(c.eta).map(([k, v]) => (k === '0-14' ? 0 : v)));
  uguale(`${id}, 15 anni e più`, somma(Object.values(c.condizione_per_eta).flatMap((f) => Object.values(f))), eta15, 0.1);
  uguale(`${id}, 65 anni e più`, somma(Object.values(c.studi_per_eta['65+'])), c.eta['65-74'] + c.eta['75+'], 0.1);
}

// 3 e 4. Percentuali del pacchetto, popolazione e sezioni.
const ARROTONDAMENTO = 0.051;
const ordinati = (x) => [...x].sort().join();
if (ordinati(comune.quartieri) !== ordinati(approvati.map((q) => q.id)))
  errori.push('i quartieri del pacchetto non sono quelli approvati');
for (const a of approvati) {
  const q = leggi('pacchetto', 'quartieri', `${a.id}.json`);
  const c = conteggi[a.id];
  uguale(`${a.id}, sezioni`, q.sezioni_censimento.length, a.sezioni.valore);
  uguale(`${a.id}, popolazione approvata`, c.popolazione, a.residenti_2023.valore);
  uguale(`${a.id}, popolazione`, q.popolazione?.valore ?? 0, c.popolazione);
  if (q.zona) continue;
  const quota = (dove, v, parte, tutto) => uguale(`${a.id}, ${dove}`, v.valore, (100 * parte) / tutto, ARROTONDAMENTO);
  uguale(`${a.id}, somma delle età`, somma(Object.values(c.eta)), c.popolazione);
  for (const [k, v] of Object.entries(c.eta)) quota(`età ${k}`, q.eta[k], v, c.popolazione);
  quota('donne', q.donne, c.donne, c.popolazione);
  quota('stranieri', q.stranieri, c.stranieri, c.popolazione);
  quota('case vuote', q.case_vuote, c.abitazioni_non_occupate, c.abitazioni);
  uguale(`${a.id}, famiglie`, q.famiglie.valore, c.famiglie);
  const adulti = ['25-49', '50-64', '65+'];
  const tutti25 = somma(adulti.flatMap((f) => Object.values(c.studi_per_eta[f])));
  for (const [t, v] of Object.entries(q.studi))
    quota(`studi ${t}`, v, somma(adulti.map((f) => c.studi_per_eta[f][t])), tutti25);
  const tutti15 = somma(Object.values(c.condizione_per_eta).flatMap((f) => Object.values(f)));
  for (const [k, v] of Object.entries(q.condizione))
    quota(`condizione ${k}`, v, somma(Object.values(c.condizione_per_eta).map((f) => f[k])), tutti15);
  for (const [campo, tabella] of [
    ['studi_per_eta_istat', 'studi_per_eta'],
    ['condizione_per_eta_istat', 'condizione_per_eta'],
  ])
    for (const [fascia, classi] of Object.entries(q[campo]))
      for (const [k, v] of Object.entries(classi))
        quota(`${campo} ${fascia} ${k}`, v, c[tabella][fascia][k], somma(Object.values(c[tabella][fascia])));
}

if (errori.length) {
  console.error(`Controllo dei totali: ${errori.length} problemi su ${prove} confronti`);
  for (const e of errori.slice(0, 40)) console.error(' -', e);
  process.exit(1);
}
console.log(
  `Controllo dei totali: tutto torna (${prove} confronti). ${abitati.length} quartieri, ` +
    `${comune.quartieri.length - abitati.length} zone, ${ufficiale.popolazione} residenti.`,
);
