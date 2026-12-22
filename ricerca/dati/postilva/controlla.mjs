// Controlla i dati estratti da Postilva in ricerca/dati/postilva/.
//
// Uso, dalla radice del repository:   node ricerca/dati/postilva/controlla.mjs
//
// ERRORI (il controllo fallisce):
//  - un quartiere o una zona che non esiste tra quelli approvati (ricerca/dati/quartieri/quartieri.json);
//  - un'area nel Comune di Taranto senza quartiere, o fuori dal Comune non nella «zona di confine» (D38);
//  - un'area dell'area industriale senza una delle quattro sottozone (stabilimento, falda, discariche, aree verdi);
//  - nella zona di confine (confine.json): un'area mancante, un effetto su una zona che non esiste, una fonte
//    che non è tra i documenti della scheda, una stima senza motivo, una lista di effetti vuota senza nota;
//  - un nome di azienda o di persona nei file pubblici (elenco qui sotto e forme tipiche: «S.r.l.»,
//    «S.p.A.», «arch. Nome», «R. Cognome», «impresa Nome», «Commissario Nome»);
//  - una copia grezza del sito nella cartella (pagine, script, documenti scaricati);
//  - uno stato, un tipo di inquinamento o una natura del dato non previsti;
//  - un collegamento ufficiale che contiene un nome.
// AVVISI (elencati, il controllo passa): dati senza fonte, cioè fasi, soldi o durate senza il numero di un
// documento; fonti citate che non sono nell'elenco dei documenti della scheda; sigle in maiuscolo che non
// sono tra quelle note (potrebbero essere aziende: vanno guardate a mano).

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = dirname(fileURLToPath(import.meta.url));
const errori = [];
const avvisi = [];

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
    } else if (c === '\n') {
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = '';
    } else if (c !== '\r') campo += c;
  }
  if (campo !== '' || riga.length) righe.push([...riga, campo]);
  const [testa, ...dati] = righe.filter((r) => r.length > 1);
  return dati.map((r) => Object.fromEntries(testa.map((k, j) => [k, r[j]])));
}

const testi = {};
for (const f of ['aree.csv', 'schede.json', 'durate.csv', 'confine.json', 'README.md', 'RAPPORTO.md', 'RAPPORTO-2.md', 'FONTI-UTILI.md', 'brt.json'])
  try {
    testi[f] = readFileSync(join(qui, f), 'utf8');
  } catch {
    errori.push(`manca il file ${f}`);
  }
const aree = leggiCsv(testi['aree.csv'] ?? '');
const dati = JSON.parse(testi['schede.json'] ?? '{"schede":[]}');
const durate = leggiCsv(testi['durate.csv'] ?? '');
const approvati = JSON.parse(readFileSync(join(qui, '..', 'quartieri', 'quartieri.json'), 'utf8')).quartieri;
const ammessi = new Set(approvati.filter((q) => q.tipo !== 'senza-luogo').map((q) => q.id));

// 1. Copie grezze: nella cartella stanno solo i file elaborati.
const consentiti = /\.(csv|json|md|py|mjs)$/;
for (const f of readdirSync(qui, { withFileTypes: true })) {
  if (f.isDirectory()) errori.push(`cartella inattesa: ${f.name} (le copie grezze stanno in dati-originali)`);
  else if (!consentiti.test(f.name)) errori.push(`file inatteso: ${f.name} (le copie grezze stanno in dati-originali)`);
}
for (const [f, t] of Object.entries(testi))
  if (/const DATA\s*=|<html|<!DOCTYPE/i.test(t)) errori.push(`${f} sembra una copia grezza del sito`);

// 2. Nomi di aziende e persone (nei file pubblici escono solo i ruoli).
const NOMI = [
  'Ilva', 'Italsider', 'Acciaierie', 'ArcelorMittal', 'Mittal', 'Eni Rewind', 'Cementir', 'Cemitaly', 'Sogesid',
  'Engea', 'Apogeo', 'Castiglia', 'Ecosud', 'Theolab', 'INGEO', 'Eurocogen', 'Fintecna', 'Sanac', 'Sidercomit',
  'Innse', 'Riva', 'Corbelli', 'Martino', 'Pini', 'Uricchio', 'Nicastro', 'Strambaci', 'Deledda', 'Carolis',
  'Aquino', 'Moscati', 'Tommaselli', 'Biffino', 'Abele', 'Techgea', 'Belleli', 'Riccoboni', 'Onofrio',
  'CISA', 'COGEA', 'CO.GE.A', 'SIRAM', 'SNAM', 'Sanification', 'Sviluppo Italia', 'Ambienthesis', 'Econova',
  'Gabelli', 'Giusti',
];
const PAROLA_INTERA = new Set([
  'Riva', 'Corbelli', 'Martino', 'Pini', 'Uricchio', 'Nicastro', 'Strambaci', 'Deledda', 'Carolis', 'Aquino',
  'Moscati', 'Tommaselli', 'Biffino', 'Abele', 'Gabelli', 'Giusti', 'Riccoboni', 'Onofrio', 'CISA', 'Apogeo',
]);
// Sigle in maiuscolo ammesse: enti pubblici, uffici, programmi, sostanze, codici. Ogni altra sigla è un avviso,
// perché potrebbe essere un'azienda (per esempio un raggruppamento di imprese scritto in maiuscolo).
const SIGLE = new Set(('ARPA ISPRA MASE SIN CIS TAR INAIL PIP DAP ASL MISE DPCM MATTM ID GEO PSC PDF UO IPA ISS SP IVA ' +
  'CIPESS DIR MIMIT RPCT TA SUAP TUL TNA CCO UA ANAC II III IV VII XVII XVIII XX XXIII DD AIA DVA RIA MISP GAB DEC CIPE CIG ' +
  'FILES FESR FOIA ST UP ECB ASI SNPA GENIODIFE CUP FSC IRSA CNR PAC MIT CC BY PZ SOT ACC AS RED GRAY BLUE CN ALBO JTF SS V ' +
  'P NOE GIP USSRI CSR SGD DNA DT ICRAM TED MIC MUR R RUP LL VMC PEC AV HVAC AFO COMMTA REGISTRO UFFICIALEU INTERO PUBBLICO ' +
  'COM IT OSM ODbL MIT CO ISTAT UE CE BURP GURI ONU OMS IGRUE MEF MASE.REGISTRO DGR DGRC ATO ENEA PCB PFAS ' +
  'ADR MSE MIUR MATT CEE CIPESS PNRR NOP POR PON APQ CdS CdM TUA ABC IGRUE FILE NEW HTML RAPPORTO README DECISIONI WFS CANDIDATE FONTI UTILI GSE BRT EPSG GABINETTO DUP XII').split(' '));
const FORME = [
  [/S\.p\.A|S\.r\.l|\bSrl\b|\bSpA\b|S\.c\.a\.r\.l|\bs\.r\.l\b/g, 'forma societaria'],
  [/\b(?:[Aa]rch|[Ii]ng|[Dd]ott|[Gg]eol|[Aa]vv|[Pp]rof)\.\s+[A-Z]/g, 'titolo seguito da un nome'],
  [/(?<![A-Z]\.)\b[A-Z]\.\s?(?!Lgs|Lg\b|Lgt)[A-Z][a-zà-ù]{2,}/g, 'iniziale e cognome'],
  [/\b(?:impresa|ditta) (?!incaricata)[A-Z][a-zà-ù]+/g, 'impresa con il nome'],
  [/Commissari[oa] (?!di allora|straordinari)[A-Z][a-zà-ù]+/g, 'Commissario con il nome'],
];
// L'unica eccezione: il titolo del sito, che la licenza CC BY 4.0 chiede di citare.
const CITAZIONE = /«Bonifiche Ilva»|"Bonifiche Ilva"/g;
for (const [f, t] of Object.entries(testi)) {
  // «Postilva» è il nome dell'associazione, la fonte da citare sempre: non è un'azienda
  // e «via Grazia Deledda» è una strada (fermate del bus rapido): ammessa solo per intero
  const pulito = t.replace(CITAZIONE, '«titolo del sito»').replace(/postilva/gi, 'associazione').replace(/via grazia deledda/gi, 'via');
  for (const n of NOMI) {
    // aziende anche dentro una parola (per esempio in un indirizzo), cognomi e sigle brevi solo come parola intera
    const re = PAROLA_INTERA.has(n) ? `\\b${n.replace('.', '\\.')}\\b` : n.replace('.', '\\.');
    const trovati = pulito.match(new RegExp(re, 'gi'));
    if (trovati) errori.push(`${f}: compare «${n}» ${trovati.length} volte`);
  }
  for (const sigla of new Set(pulito.match(/\b[A-Z][A-Z]{2,}\b/g) ?? []))
    if (!SIGLE.has(sigla)) avvisi.push(`${f}: sigla «${sigla}» da controllare (ente, codice o azienda?)`);
  for (const [re, cosa] of FORME) {
    const trovati = pulito.match(re);
    if (trovati) errori.push(`${f}: ${cosa} (${[...new Set(trovati)].slice(0, 3).join(', ')})`);
  }
}

// 3. Aree: quartieri, comuni, classi.
const MATRICI = new Set(['suoli', 'falda', 'fondali', 'discarica', 'rifiuti', 'amianto']);
const SOTTOZONE = new Set(['stabilimento', 'falda', 'discariche', 'aree-verdi']);
const stati = new Set(Object.keys(dati.stati ?? {}));
const codici = new Set();
for (const a of aree) {
  if (codici.has(a.codice)) errori.push(`area ${a.codice} ripetuta`);
  codici.add(a.codice);
  if (a.comune === 'Taranto') {
    if (!ammessi.has(a.quartiere_o_zona))
      errori.push(`area ${a.codice}: quartiere o zona «${a.quartiere_o_zona}» inesistente tra gli 11 quartieri e le 5 zone`);
  } else if (a.quartiere_o_zona !== 'zona-di-confine')
    errori.push(`area ${a.codice}: fuori dal Comune di Taranto (${a.comune}) ma non nella zona di confine`);
  if (a.quartiere_o_zona === 'area-industriale' && !SOTTOZONE.has(a.sottozona))
    errori.push(`area ${a.codice}: nell'area industriale senza una sottozona valida («${a.sottozona}»)`);
  if (a.quartiere_o_zona !== 'area-industriale' && a.sottozona) errori.push(`area ${a.codice}: sottozona fuori dall'area industriale`);
  for (const z of a.effetti_su ? a.effetti_su.split(';') : [])
    if (!ammessi.has(z)) errori.push(`area ${a.codice}: effetti su «${z}», che non è un quartiere o una zona di Taranto`);
  if (!a.comune) errori.push(`area ${a.codice}: manca il comune`);
  for (const m of a.matrici.split(';')) if (!MATRICI.has(m)) errori.push(`area ${a.codice}: tipo «${m}» non previsto`);
  if (!stati.has(a.stato)) errori.push(`area ${a.codice}: stato «${a.stato}» non previsto`);
  if (!['ufficiale', 'indicativa'].includes(a.posizione)) errori.push(`area ${a.codice}: posizione «${a.posizione}»`);
  if (!a.pagina_postilva?.startsWith('https://bonifiche.postilva.it/')) errori.push(`area ${a.codice}: manca la pagina di Postilva`);
  if (!a.scheda.split('+').includes(a.codice)) errori.push(`area ${a.codice}: scheda «${a.scheda}» incoerente`);
  for (const k of ['costo_stimato_eur', 'disponibili_eur', 'spesi_eur'])
    if (a[k] && !Number.isFinite(Number(a[k]))) errori.push(`area ${a.codice}: ${k} non è un numero`);
}

// 4. Schede: fonti di fasi, soldi e documenti.
const NATURE = new Set([
  'fatto documentato',
  'previsione',
  'calcolo o valutazione di Postilva',
  'dichiarazione di un soggetto coinvolto, non verificata da un ente di controllo',
]);
const schede = new Set();
let fasi = 0;
let documenti = 0;
let conCollegamento = 0;
for (const s of dati.schede) {
  schede.add(s.scheda);
  const numeri = new Set(s.documenti.map((d) => d.n));
  for (const d of s.documenti) {
    documenti++;
    if (d.collegamento) {
      conCollegamento++;
      if (!/^https?:\/\//.test(d.collegamento)) errori.push(`scheda ${s.scheda}, documento ${d.n}: collegamento non valido`);
    } else if (!d.nota) errori.push(`scheda ${s.scheda}, documento ${d.n}: senza collegamento e senza nota`);
    if (!d.titolo && !d.ente) avvisi.push(`scheda ${s.scheda}, documento ${d.n}: né titolo né ente`);
  }
  const verifica = (dove, fonti, natura) => {
    if (!NATURE.has(natura)) errori.push(`${dove}: natura del dato «${natura}» non prevista`);
    if (!fonti.length) avvisi.push(`${dove}: senza fonte`);
    for (const n of fonti) if (!numeri.has(n)) avvisi.push(`${dove}: cita la fonte ${n}, che non è tra i documenti`);
  };
  s.fasi.forEach((f, i) => {
    fasi++;
    verifica(`scheda ${s.scheda}, fase ${i + 1} (${f.quando})`, f.fonti, f.natura);
  });
  s.soldi.forEach((x) => {
    if (x.valore_eur !== null) verifica(`scheda ${s.scheda}, soldi «${x.tipo}» (${x.valore_eur} €)`, x.fonti, x.natura);
  });
}
for (const a of aree) if (!schede.has(a.scheda)) errori.push(`area ${a.codice}: la scheda ${a.scheda} non c'è`);

// 5. Zona di confine (D38): una voce per ogni area fuori dal Comune, con effetti verificabili.
const confine = JSON.parse(testi['confine.json'] ?? '{"aree":[]}');
const numeriDi = Object.fromEntries(dati.schede.map((s) => [s.scheda, new Set(s.documenti.map((d) => d.n))]));
const fuori = aree.filter((a) => a.quartiere_o_zona === 'zona-di-confine').map((a) => a.codice);
const inConfine = confine.aree.map((a) => a.codice);
for (const c of fuori) if (!inConfine.includes(c)) errori.push(`zona di confine: manca l'area ${c}`);
for (const c of inConfine) if (!fuori.includes(c)) errori.push(`zona di confine: l'area ${c} non è fuori dal Comune`);
for (const a of confine.aree) {
  const dove = `zona di confine, area ${a.codice}`;
  if (!a.nome || !a.matrici?.length || !stati.has(a.stato)) errori.push(`${dove}: mancano nome, tipo o stato`);
  if (!Array.isArray(a.fasi) || !a.fasi.length) errori.push(`${dove}: nessuna fase`);
  if (!Array.isArray(a.durate)) errori.push(`${dove}: manca l'elenco delle durate`);
  if (!Array.isArray(a.effetti_su)) errori.push(`${dove}: manca effetti_su`);
  else if (!a.effetti_su.length && !a.nota_effetti) errori.push(`${dove}: nessun effetto e nessuna nota che spieghi perché`);
  for (const e of a.effetti_su ?? []) {
    if (!ammessi.has(e.zona)) errori.push(`${dove}: effetto su «${e.zona}», che non è un quartiere o una zona di Taranto`);
    if (!['fonte', 'stima dichiarata'].includes(e.natura)) errori.push(`${dove}: natura dell'effetto «${e.natura}»`);
    if (e.natura === 'fonte' && !e.fonti?.length) errori.push(`${dove}: effetto «da fonte» senza fonti`);
    if (e.natura === 'stima dichiarata' && !e.motivo) errori.push(`${dove}: stima dichiarata senza motivo`);
    for (const f of e.fonti ?? [])
      if (!numeriDi[f.scheda]?.has(f.documento)) errori.push(`${dove}: cita il documento ${f.documento} della scheda ${f.scheda}, che non c'è`);
  }
}
durate.forEach((d, i) => {
  if (!schede.has(d.scheda)) errori.push(`durata ${i + 1}: scheda ${d.scheda} inesistente`);
  if (!Number.isFinite(Number(d.anni)) || Number(d.anni) < 0) errori.push(`durata ${i + 1}: anni «${d.anni}»`);
  if (!d.fonti) avvisi.push(`durata ${i + 1} (${d.scheda}, ${d.durata}): senza fonte`);
});

console.log(
  `Postilva: ${aree.length} aree, ${dati.schede.length} schede, ${fasi} fasi, ${documenti} documenti ` +
    `(${conCollegamento} con il collegamento ufficiale), ${durate.length} durate.`,
);
if (avvisi.length) {
  console.log(`\nAvvisi (${avvisi.length}): dati senza fonte, fonti che non risultano, sigle da controllare.`);
  for (const a of avvisi) console.log(' -', a);
}
if (errori.length) {
  console.error(`\nERRORI (${errori.length}):`);
  for (const e of errori) console.error(' -', e);
  process.exit(1);
}
console.log('\nNessun errore.');
