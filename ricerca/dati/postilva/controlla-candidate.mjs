// Controlla i luoghi candidati (aree-candidate.csv).   Uso: node ricerca/dati/postilva/controlla-candidate.mjs
// Fallisce per: quartiere sbagliato rispetto al punto, meno di 3 o più di 6 luoghi (tranne le eccezioni dichiarate),
// campi vuoti, fonte o pagina non valide, «sopralluogo» senza data, case, nomi di persone o aziende.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = dirname(fileURLToPath(import.meta.url));
const errori = [];
const testo = readFileSync(join(qui, 'aree-candidate.csv'), 'utf8');
const righe = testo.trimEnd().split('\n').map((r) => [...r.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2]).replace(/""/g, '"')));
const testa = righe.shift();
const luoghi = righe.map((r) => Object.fromEntries(testa.map((k, i) => [k, r[i]])));
const sigla = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const conf = JSON.parse(readFileSync(join(qui, '..', 'quartieri', 'quartieri.geojson'), 'utf8')).features;
const QUARTIERI = ['tamburi', 'lido-azzurro', 'paolo-vi', 'citta-vecchia', 'borgo', 'tre-carrare-battisti', 'italia-montegranaro',
  'salinella', 'solito-corvisea', 'talsano', 'san-vito-lama-carelli'];
// Quartieri con meno di 3 luoghi: dichiarati e spiegati nel README.
const ECCEZIONI = { 'lido-azzurro': 1 };
const dentro = (x, y, g) =>
  (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).some(
    (p) => p.reduce((n, a) => n + a.slice(1).reduce((k, [x2, y2], i) => {
      const [x1, y1] = a[i];
      return k + (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? 1 : 0);
    }, 0), 0) % 2 === 1);

const STATI = new Set(['abbandonato', 'chiuso', 'rudere', 'dismesso', 'cantiere', 'sottoutilizzato', 'in-uso', 'libero', 'da-riqualificare', 'da-completare', 'da-verificare']);
const PERSONE = /motolese|valente|paradiso|mazzarello|melucci|bitetti|stano\b|ungaretti|gabelli|pastore|briganti|imprendita|archimpresa|kyma|S\.?p\.?A\b|S\.?r\.?l\b/i;
for (const r of luoghi) {
  const dove = `${r.id} (${r.nome})`;
  const q = conf.find((f) => dentro(Number(r.lon), Number(r.lat), f.geometry));
  if (!q || sigla(q.properties.quartiere) !== r.quartiere) errori.push(`${dove}: il punto cade in «${q?.properties.quartiere ?? 'nessun quartiere'}»`);
  for (const k of ['nome', 'uso_di_oggi', 'stato', 'verificato', 'perche', 'fonte_ufficiale', 'nota_posizione']) if (!r[k]) errori.push(`${dove}: manca ${k}`);
  if (!/^https:\/\/taranto\.trasparenza-valutazione-merito\.it\//.test(r.url_fonte)) errori.push(`${dove}: fonte ufficiale senza indirizzo`);
  if (r.pagina_postilva && !r.pagina_postilva.startsWith('https://patrimonio.postilva.it/')) errori.push(`${dove}: pagina di Postilva non valida`);
  if (!STATI.has(r.stato)) errori.push(`${dove}: stato «${r.stato}»`);
  if (!['forte', 'media', 'debole'].includes(r.giudizio)) errori.push(`${dove}: giudizio «${r.giudizio}»`);
  if (!['particella', 'indicativa'].includes(r.posizione)) errori.push(`${dove}: posizione «${r.posizione}»`);
  if (r.verificato === 'sopralluogo' ? !/^2026-\d\d-\d\d$/.test(r.data_sopralluogo) : r.verificato !== 'da-verificare') errori.push(`${dove}: verifica incoerente`);
  if (Boolean(r.importo_eur) !== Boolean(r.che_cosa_e_l_importo)) errori.push(`${dove}: importo senza spiegazione, o viceversa`);
  if (/^(appartament|alloggi|casa |case )/i.test(r.nome)) errori.push(`${dove}: sembra una casa`);
}
for (const q of QUARTIERI) {
  const n = luoghi.filter((r) => r.quartiere === q).length;
  if ((n < 3 || n > 6) && ECCEZIONI[q] !== n) errori.push(`${q}: ${n} luoghi`);
}
if (new Set(luoghi.map((r) => r.id)).size !== luoghi.length) errori.push('codici ripetuti');
for (const f of ['aree-candidate.csv', 'CANDIDATE.md']) {
  const m = readFileSync(join(qui, f), 'utf8').match(PERSONE);
  if (m) errori.push(`${f}: compare «${m[0]}»`);
}
console.log(`Luoghi candidati: ${luoghi.length}, di cui ${luoghi.filter((r) => r.giudizio === 'forte').length} forti e ${luoghi.filter((r) => r.verificato === 'sopralluogo').length} visti sul posto.`);
if (errori.length) {
  console.error(errori.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}
console.log('Nessun errore.');
