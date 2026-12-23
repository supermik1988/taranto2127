// Controlla «Taranto oggi».   Uso: node ricerca/dati/taranto-oggi/controlla.mjs [cartella]
// Fallisce per: colonne o valori non ammessi, numeri non leggibili, fonti mancanti o mai usate, fatti «confermati» con una
// sola fonte che non è un atto o un ente, catene senza [D]/[I] o senza fonte, righe di PARTENZA senza fonte, nomi vietati.
// I nomi vietati sono salvati come impronte, così il controllo non pubblica i nomi che cerca.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = process.argv[2] ?? dirname(fileURLToPath(import.meta.url));
const dati = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = (f) => readFileSync(join(qui, f), 'utf8');
const errori = [];
const no = (m) => errori.push(m);

function righeCsv(testo) {
  const righe = [[]];
  for (const m of testo.trimEnd().matchAll(/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/g)) {
    righe.at(-1).push(m[1] !== undefined ? m[1].replaceAll('""', '"') : m[2]);
    if (m[3] === '\n') righe.push([]);
    if (m[3] === '') break;
  }
  return righe;
}

const COLONNE = 'id,tema,zona,fatto,data,numero,unita,stato,chi_ci_guadagna,chi_ci_perde,che_cosa_provoca,fonte,tipo_di_fonte,quanto_e_sicuro,stima,nota';
const STATI = ['annunciato', 'finanziato', 'in corso', 'fermo', 'finito', 'situazione'];
const TIPI = ['atto o dato ufficiale', 'ente o azienda interessata', 'stampa', 'parte in causa'];
const SICURO = ['confermato', 'una sola fonte', 'contestato'];
const quartieri = JSON.parse(readFileSync(join(dati, 'quartieri', 'quartieri.geojson'), 'utf8')).features.map((f) => f.properties.quartiere);
const ZONE = [...quartieri, 'Tutta la città', 'Provincia'];

// Fonti
const fonti = new Set();
for (const r of leggi('FONTI.md').split('\n').filter((x) => x.startsWith('| <a'))) {
  const c = r.split('|').map((x) => x.trim());
  const id = c[1].replace(/<[^>]*>/g, '');
  if (fonti.has(id)) no(`FONTI: ${id} doppia`);
  fonti.add(id);
  if (c.length !== 8 || c.slice(1, 7).some((x) => !x) || !/\]\(https?:\/\/\S+\)$/.test(c[5])) no(`FONTI: riga incompleta ${id}`);
}
const usate = new Set();

// Fatti
const [testa, ...fatti] = righeCsv(leggi('fatti.csv'));
if (testa.join(',') !== COLONNE) no('fatti: colonne diverse da quelle previste');
const visti = new Set();
for (const r of fatti) {
  const f = Object.fromEntries(testa.map((k, i) => [k, r[i]]));
  if (r.length !== testa.length) no(`${f.id}: ${r.length} colonne`);
  if (visti.has(f.id) || !/^T\d{3}$/.test(f.id)) no(`${f.id}: id doppio o sbagliato`);
  visti.add(f.id);
  for (const k of ['tema', 'fatto', 'fonte']) if (!f[k]) no(`${f.id}: manca ${k}`);
  if (!ZONE.includes(f.zona)) no(`${f.id}: zona «${f.zona}»`);
  if (!STATI.includes(f.stato)) no(`${f.id}: stato «${f.stato}»`);
  if (!TIPI.includes(f.tipo_di_fonte)) no(`${f.id}: tipo «${f.tipo_di_fonte}»`);
  if (!SICURO.includes(f.quanto_e_sicuro)) no(`${f.id}: sicurezza «${f.quanto_e_sicuro}»`);
  if (!['true', 'false'].includes(f.stima)) no(`${f.id}: stima «${f.stima}»`);
  if (f.stima === 'true' && !f.nota) no(`${f.id}: stima senza metodo`);
  if (f.numero && (!/^-?\d+(\.\d+)?$|^20\d\d-\d\d$/.test(f.numero) || !f.unita)) no(`${f.id}: numero o unità`);
  if (!f.data && !f.nota) no(`${f.id}: senza data e senza nota`);
  if (f.data && !/^20\d\d(-\d\d){0,2}$/.test(f.data)) no(`${f.id}: data «${f.data}»`);
  if (!/^(Documentato|Ipotesi): /.test(f.che_cosa_provoca)) no(`${f.id}: «che cosa provoca» non dice se è documentato o ipotesi`);
  const ids = f.fonte.split(';');
  for (const id of ids) {
    if (fonti.has(id)) usate.add(id);
    else no(`${f.id}: fonte ${id} inesistente`);
  }
  if (f.quanto_e_sicuro === 'confermato' && ids.length < 2 && !/^(atto|ente)/.test(f.tipo_di_fonte)) no(`${f.id}: confermato con una sola fonte`);
}

// Documenti
for (const nome of ['RAPPORTO.md', 'CATENE.md', 'PARTENZA.md']) {
  const t = leggi(nome);
  for (const m of t.matchAll(/\[\[(\d+)\]\]\(FONTI\.md#f(\d+)\)/g)) {
    const id = `F${m[1]}`;
    if (m[1] !== m[2] || !fonti.has(id)) no(`${nome}: rimando ${m[0]} sbagliato`);
    usate.add(id);
  }
  if (/\{\{/.test(t)) no(`${nome}: segnaposto rimasto`);
}
const catene = leggi('CATENE.md').split('\n').filter((r) => /^\*\*\d+\. /.test(r));
if (catene.length < 20 || catene.length > 30) no(`CATENE: ${catene.length} catene, attese da 20 a 30`);
for (const r of catene) {
  const nome = r.slice(0, 40);
  if (!r.includes('FONTI.md#')) no(`CATENE: senza fonte ${nome}`);
  for (const p of r.split('→')) if (!/\[[DI][\],]/.test(p)) no(`CATENE: passaggio senza segno in ${nome}: ${p.trim().slice(0, 50)}`);
}
for (const r of leggi('PARTENZA.md').split('\n').filter((x) => /^\d\. /.test(x))) {
  if (!/FONTI\.md#|brt\.json|aree-candidate\.csv/.test(r)) no(`PARTENZA: riga senza fonte «${r.slice(0, 50)}»`);
}
for (const id of fonti) if (!usate.has(id)) no(`FONTI: ${id} mai usata`);

// Nomi: persone vietate ovunque, aziende private ovunque, aziende pubbliche solo nel rapporto e tra le fonti
const impronta = (p) => createHash('sha256').update(p).digest('hex').slice(0, 10);
const VIETATI = new Set('9663b32728 9acde1a6f1 86b9bf5d7b 09dd447115 7a0087f1b9 ba0370c980 94aa9c6dbe e0acfdf35b a287834f01 6adf7507b8 b4d11c07aa c3f01efafd aa46d12dbd ea81a78d05 4603f89dac 26fe9f179f 5e5a8e8e85 529aa6ed1b d9eb3f2e13 3dbe0d3aca ed01af4fa5 de67fb0e16 648c4b67dd 2b2ca45eb2 e0a10e5d56 458dab6994 5ea7df7bbb e826a8c83a a80e3d1bc6 4dcf857b11 c86267fcf9 4ffb6bb387 16a0309a63 fa3e14a0b9 9ba3a747d2 895afd2675 89fae6878a 02be5b5816 ecfa04e435 c11cb5fe1f 9b0204b4ca 295562f049 3bcc231305 69270affc7 7b35777db2 c5a08240d9 023dc90f9a 681a5d28bf 0427f2e6ca 642796f7fc ea834f966b eaf8250cba 20bb8638bf 42312c72c0 de7ce2d5a6 c83d7e111f c9fab5875b 908d133120 d9d8e58bce 5ae36654de 001152c7f4 c69bcbe41f d1ecd25f4f dffd53cbd7 78c299aab1 dc571e60d5 84da8a252f d8c3063b1f 0d61d3f02f fb219a456a 1dab5e6490 dbb7ac3261 616d9affbe'.split(' '));
const SOLO_RAPPORTO = new Set('2cb9d2eea4 aec3dfe1ee 2145156fe2'.split(' '));
for (const nome of ['fatti.csv', 'RAPPORTO.md', 'CATENE.md', 'PARTENZA.md', 'FONTI.md']) {
  const t = leggi(nome).replace(/\]\([^)]*\)/g, ']').toLowerCase();
  for (const p of new Set(t.match(/[\p{L}]+/gu))) {
    const h = impronta(p);
    if (VIETATI.has(h)) no(`${nome}: nome vietato «${p}»`);
    if (SOLO_RAPPORTO.has(h) && !['RAPPORTO.md', 'FONTI.md'].includes(nome)) no(`${nome}: azienda «${p}», usare il ruolo`);
  }
}

if (errori.length) {
  console.error(errori.join('\n'));
  console.error(`\n${errori.length} errori`);
  process.exit(1);
}
console.log(`Taranto oggi: ${fatti.length} fatti, ${catene.length} catene, ${fonti.size} fonti, nessun errore`);
