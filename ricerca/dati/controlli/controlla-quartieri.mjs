// Controlla i quartieri proposti in ricerca/dati/quartieri/.
//
// Uso, dalla radice del repository:   node ricerca/dati/controlli/controlla-quartieri.mjs
//
// Verifica che:
//  1. ogni sezione di censimento 2021 del Comune compaia una sola volta e stia in un solo quartiere;
//  2. le sezioni siano tutte quelle del Comune (numero preso dalle basi territoriali ISTAT);
//  3. la somma dei residenti e delle famiglie dei quartieri dia il totale del Comune, preso da
//     una fonte diversa dalla somma delle sezioni;
//  4. i numeri di quartieri.json siano proprio la somma delle loro sezioni;
//  5. ogni numero di quartieri.json abbia una fonte e dica se è una stima;
//  6. i confini (quartieri.geojson) abbiano un poligono per ogni quartiere, e nessuno in più
//     (tranne la sezione fittizia dei senza fissa dimora, che non ha un luogo).
// Esce con codice 1 se qualcosa non torna.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cartella = join(dirname(fileURLToPath(import.meta.url)), '..', 'quartieri');
const errori = [];
const errore = (testo) => errori.push(testo);

/** Legge un CSV con virgolette doppie (RFC 4180). */
function leggiCsv(testo) {
  const righe = [];
  let riga = [];
  let campo = '';
  let tra = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (tra) {
      if (c === '"' && testo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') tra = false;
      else campo += c;
    } else if (c === '"') tra = true;
    else if (c === ',') {
      riga.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && testo[i + 1] === '\n') i++;
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = '';
    } else campo += c;
  }
  if (campo !== '' || riga.length) {
    riga.push(campo);
    righe.push(riga);
  }
  const [intestazione, ...dati] = righe.filter((r) => r.length > 1 || r[0] !== '');
  return dati.map((r) => Object.fromEntries(intestazione.map((k, j) => [k, r[j]])));
}

const sezioni = leggiCsv(readFileSync(join(cartella, 'sezioni_2021.csv'), 'utf8'));
const dati = JSON.parse(readFileSync(join(cartella, 'quartieri.json'), 'utf8'));
const confini = JSON.parse(readFileSync(join(cartella, 'quartieri.geojson'), 'utf8'));
const totali = dati.totali_comune;
const nomi = new Set(dati.quartieri.map((q) => q.nome));

// 1. Una sola volta, un solo quartiere, quartiere esistente.
const viste = new Set();
for (const s of sezioni) {
  if (viste.has(s.sez21)) errore(`la sezione ${s.sez21} compare più di una volta`);
  viste.add(s.sez21);
  if (!s.quartiere_proposto) errore(`la sezione ${s.sez21} non ha un quartiere`);
  else if (!nomi.has(s.quartiere_proposto))
    errore(`la sezione ${s.sez21} è nel quartiere «${s.quartiere_proposto}», che non è in quartieri.json`);
  if (!s.sez21_id.startsWith('73027')) errore(`la sezione ${s.sez21} non è del Comune di Taranto (${s.sez21_id})`);
}

// 2. Tutte le sezioni del Comune.
if (sezioni.length !== totali.sezioni_2021.valore)
  errore(`sezioni nel file: ${sezioni.length}; sezioni del Comune secondo ISTAT: ${totali.sezioni_2021.valore}`);

// 3. Somme contro i totali del Comune.
const somma = (righe, campo) => righe.reduce((t, r) => t + Number(r[campo]), 0);
for (const campo of ['residenti_2021', 'famiglie_2021', 'residenti_2023']) {
  const s = somma(sezioni, campo);
  if (s !== totali[campo].valore) errore(`${campo}: somma delle sezioni ${s}, totale del Comune ${totali[campo].valore}`);
  const q = dati.quartieri.reduce((t, x) => t + x[campo].valore, 0);
  if (q !== totali[campo].valore) errore(`${campo}: somma dei quartieri ${q}, totale del Comune ${totali[campo].valore}`);
}

// 4. Ogni quartiere = somma delle sue sezioni.
for (const q of dati.quartieri) {
  const sue = sezioni.filter((s) => s.quartiere_proposto === q.nome);
  if (sue.length !== q.sezioni.valore) errore(`${q.nome}: ${q.sezioni.valore} sezioni dichiarate, ${sue.length} nel file`);
  for (const campo of ['residenti_2021', 'famiglie_2021', 'residenti_2023']) {
    const s = somma(sue, campo);
    if (s !== q[campo].valore) errore(`${q.nome}: ${campo} dichiarati ${q[campo].valore}, somma delle sezioni ${s}`);
  }
  const dubbie = sue.filter((s) => s.confine_dubbio);
  if (dubbie.length !== q.confine_dubbio.sezioni)
    errore(`${q.nome}: ${q.confine_dubbio.sezioni} sezioni dubbie dichiarate, ${dubbie.length} nel file`);
  const decise = sue.filter((s) => s.decisione);
  if (decise.length !== q.confine_deciso.sezioni)
    errore(`${q.nome}: ${q.confine_deciso.sezioni} sezioni decise dichiarate, ${decise.length} nel file`);
  for (const s of decise)
    if (s.confine_dubbio.includes('circoscrizione ufficiale'))
      errore(`sezione ${s.sez21}: è decisa ma resta segnata come confine dubbio`);
}

// 5. Nessun numero senza fonte.
function cercaNumeri(nodo, percorso) {
  if (Array.isArray(nodo)) return nodo.forEach((x, i) => cercaNumeri(x, `${percorso}[${i}]`));
  if (nodo === null || typeof nodo !== 'object') return;
  const haFonte = typeof nodo.fonte === 'string' && nodo.fonte.length > 0;
  for (const [k, v] of Object.entries(nodo)) {
    if (typeof v === 'number' && !haFonte && !['anno'].includes(k))
      errore(`${percorso}.${k} = ${v} non ha una fonte`);
    else cercaNumeri(v, `${percorso}.${k}`);
  }
  if ('valore' in nodo && typeof nodo.stima !== 'boolean') errore(`${percorso} non dice se è una stima (campo "stima")`);
  if (nodo.stima === true && !nodo.metodo && !nodo.motivazione) errore(`${percorso} è una stima senza metodo`);
  if (haFonte && nodo.fonte in dati.fonti === false && !/\s/.test(nodo.fonte))
    errore(`${percorso}: la fonte «${nodo.fonte}» non è nell'elenco delle fonti`);
}
cercaNumeri(dati.quartieri, 'quartieri');
cercaNumeri(dati.totali_comune, 'totali_comune');
for (const q of dati.quartieri)
  for (const f of q.fonte_confini) if (!(f in dati.fonti)) errore(`${q.nome}: fonte dei confini «${f}» sconosciuta`);
for (const [k, f] of Object.entries(dati.fonti))
  for (const campo of ['titolo', 'ente', 'anno', 'link', 'licenza'])
    if (!f[campo]) errore(`la fonte «${k}» non ha il campo ${campo}`);

// 6. Confini.
const nomiConfini = confini.features.map((f) => f.properties.quartiere);
const senzaLuogo = new Set(dati.quartieri.filter((q) => q.tipo === 'senza-luogo').map((q) => q.nome));
for (const n of nomi) if (!senzaLuogo.has(n) && !nomiConfini.includes(n)) errore(`manca il confine di «${n}»`);
for (const n of nomiConfini) if (!nomi.has(n)) errore(`confine di «${n}», che non è in quartieri.json`);
if (new Set(nomiConfini).size !== nomiConfini.length) errore('un quartiere ha più di un confine');

if (errori.length) {
  console.error(`Controllo dei quartieri: ${errori.length} problemi`);
  for (const e of errori) console.error(' -', e);
  process.exit(1);
}
const abitati = dati.quartieri.filter((q) => q.tipo === 'quartiere');
const zone = dati.quartieri.filter((q) => q.tipo === 'zona');
console.log(
  `Controllo dei quartieri: tutto torna. ${sezioni.length} sezioni, ${abitati.length} quartieri abitati e ` +
    `${zone.length} zone (più ${senzaLuogo.size} voce senza luogo); residenti 2021 ${totali.residenti_2021.valore}, ` +
    `2023 ${totali.residenti_2023.valore}.`,
);
