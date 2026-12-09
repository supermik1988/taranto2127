// Controlla i dati della mappa realistica (C3b) in ricerca/dati/mappa/.
//
// Uso, dalla radice del repository:   node ricerca/dati/mappa/controlla.mjs
//
// Verifica:
//  1. riquadro e coordinate allineati: osm, rilievo e satellite hanno lo stesso riquadro e la stessa proiezione;
//     le griglie coprono il riquadro; le immagini hanno le dimensioni dichiarate;
//  2. i conteggi per strato: quelli dichiarati in osm.json sono quelli dei file; nessun punto fuori dal riquadro;
//  3. nessun nome di persona o di attività: negli strati ci sono solo le chiavi previste, i nomi stanno solo in
//     luoghi.json e lì non ci sono forme da azienda;
//  4. fonte e note di licenza presenti, con il testo esatto chiesto dalle licenze Copernicus;
//  5. carta delle colture: stessa griglia del satellite, solo codici della legenda, conteggi uguali a quelli
//     dichiarati, mare uguale a quello di OpenStreetMap, dichiarata come stima;
//  6. altezze: una per ogni edificio e nessuna in più, metodo dichiarato, valori plausibili, dichiarate come stime.
// Esce con codice 1 se qualcosa non torna.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const qui = dirname(fileURLToPath(import.meta.url));
const errori = [];
const leggi = (...p) => JSON.parse(readFileSync(join(qui, ...p), 'utf8'));
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const osm = leggi('osm', 'osm.json');
const rilievo = leggi('rilievo', 'rilievo.json');
const satellite = leggi('satellite', 'satellite.json');
const colture = leggi('colture', 'colture.json');

// 1. Allineamento
const { riquadro, proiezione } = osm;
for (const [nome, m] of [['rilievo', rilievo], ['satellite', satellite], ['colture', colture]]) {
  if (!uguali(m.riquadro, riquadro)) errori.push(`${nome}: riquadro diverso da quello di osm`);
  if (!uguali(m.proiezione, proiezione)) errori.push(`${nome}: proiezione diversa da quella di osm`);
  const g = m.griglia;
  const copreX = g.colonne * g.passo_m;
  const copreY = g.righe * g.passo_m;
  if (copreX < proiezione.larghezza - 1 || copreX > proiezione.larghezza + g.passo_m)
    errori.push(`${nome}: la griglia copre ${copreX} m invece di ${proiezione.larghezza}`);
  if (copreY < proiezione.altezza - 1 || copreY > proiezione.altezza + g.passo_m)
    errori.push(`${nome}: la griglia copre ${copreY} m invece di ${proiezione.altezza}`);
  const attesoX = -proiezione.larghezza / 2 + g.passo_m / 2;
  const attesoY = proiezione.altezza / 2 - g.passo_m / 2;
  if (Math.abs(g.primo_centro.x - attesoX) > 1 || Math.abs(g.primo_centro.y - attesoY) > 1)
    errori.push(`${nome}: il primo centro della griglia non è sull'angolo nord-ovest del riquadro`);
}
function dimensioniPng(file) {
  const b = readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20), b[24]];
}
function dimensioniJpeg(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length; ) {
    const marcatore = b[i + 1];
    const lung = b.readUInt16BE(i + 2);
    if (marcatore >= 0xc0 && marcatore <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + lung;
  }
  return [0, 0];
}
const [lp, ap, bit] = dimensioniPng(join(qui, 'rilievo', 'rilievo.png'));
if (lp !== rilievo.griglia.colonne || ap !== rilievo.griglia.righe) errori.push(`rilievo.png: ${lp}×${ap} invece di ${rilievo.griglia.colonne}×${rilievo.griglia.righe}`);
if (bit !== 16) errori.push(`rilievo.png: ${bit} bit invece di 16`);
const [ls, as] = dimensioniJpeg(join(qui, 'satellite', 'satellite.jpg'));
if (ls !== satellite.griglia.colonne || as !== satellite.griglia.righe) errori.push(`satellite.jpg: ${ls}×${as} invece di ${satellite.griglia.colonne}×${satellite.griglia.righe}`);

// 2. Conteggi e coordinate
const CHIAVI = {
  edifici: ['id', 'tipo', 'building', 'piani', 'altezza', 'pianta'],
  suolo: ['classe', 'pianta'],
  muretti: ['tipo', 'a_secco', 'punti'],
  strade: ['classe', 'corsie', 'larghezza', 'ponte', 'galleria', 'fondo', 'punti'],
  ferrovie: ['tipo', 'raccordo', 'servizio', 'punti'],
  acque: ['tipo', 'forma', 'pianta', 'punti'],
  impianti: ['tipo', 'forma', 'altezza', 'pianta', 'punti', 'punto'],
  luoghi: ['tipo', 'nome', 'x', 'y'],
};
const mx = proiezione.larghezza / 2 + 1;
const my = proiezione.altezza / 2 + 1;
let fuori = 0;
const controllaPunto = (p) => {
  if (Math.abs(p[0]) > mx || Math.abs(p[1]) > my) fuori++;
};
const tutti = (o) => {
  if (o.punto) controllaPunto(o.punto);
  if ('x' in o) controllaPunto([o.x, o.y]);
  for (const l of [o.punti ?? [], ...(o.pianta ?? [])]) for (const p of l) controllaPunto(p);
};
const conteggi = {};
for (const [strato, chiavi] of Object.entries(CHIAVI)) {
  const d = leggi('osm', `${strato}.json`);
  if (!d.fonte?.includes('OpenStreetMap') || !d.licenza?.includes('ODbL')) errori.push(`${strato}.json: manca la fonte o la licenza ODbL`);
  if (!uguali(d.riquadro, riquadro)) errori.push(`${strato}.json: riquadro diverso`);
  conteggi[strato] = d.oggetti.length;
  if (osm.strati[strato]?.oggetti !== d.oggetti.length)
    errori.push(`${strato}: ${d.oggetti.length} oggetti nel file, ${osm.strati[strato]?.oggetti} dichiarati`);
  for (const o of d.oggetti) {
    for (const k of Object.keys(o)) if (!chiavi.includes(k)) errori.push(`${strato}: chiave non prevista «${k}» (un nome?)`);
    tutti(o);
  }
}
if (fuori) errori.push(`${fuori} punti fuori dal riquadro`);
if (conteggi.edifici < 1000 || conteggi.strade < 1000) errori.push('troppo pochi edifici o strade: estratto incompleto?');

// 2b. Allineamento sul contenuto: il mare di OpenStreetMap deve coincidere con le celle a quota zero del rilievo.
function leggiPng(file) {
  const b = readFileSync(file);
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  if (b[25] !== 0) throw new Error(`${file}: atteso un PNG a un canale`);
  const parti = [];
  for (let i = 8; i < b.length; ) {
    const n = b.readUInt32BE(i);
    if (b.toString('ascii', i + 4, i + 8) === 'IDAT') parti.push(b.subarray(i + 8, i + 8 + n));
    i += 12 + n;
  }
  const raw = inflateSync(Buffer.concat(parti));
  const bpp = b[24] / 8;
  const riga = w * bpp;
  const out = bpp === 2 ? new Uint16Array(w * h) : new Uint8Array(w * h);
  let prec = Buffer.alloc(riga);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (riga + 1)];
    const cur = Buffer.from(raw.subarray(y * (riga + 1) + 1, (y + 1) * (riga + 1)));
    for (let x = 0; x < riga; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const up = prec[x];
      const c = x >= bpp ? prec[x - bpp] : 0;
      const p = a + up - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - up);
      const pc = Math.abs(p - c);
      const pred = [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f];
      cur[x] = (cur[x] + pred) & 255;
    }
    for (let x = 0; x < w; x++) out[y * w + x] = bpp === 2 ? cur.readUInt16BE(x * 2) : cur[x];
    prec = cur;
  }
  return { w, h, v: out };
}
const demPng = leggiPng(join(qui, 'rilievo', 'rilievo.png'));
const dem = { w: demPng.w, h: demPng.h, q: (c, r) => demPng.v[r * demPng.w + c] / 10 - 50 };
const g = rilievo.griglia;
// Il mare di OSM, riempito riga per riga sulla griglia del rilievo (regola pari-dispari sugli anelli),
// confrontato con le celle del rilievo a quota zero (il DEM mette il mare a 0).
const anelliMare = leggi('osm', 'acque.json')
  .oggetti.filter((o) => o.tipo === 'mare')
  .flatMap((o) => o.pianta);
const mareOsm = new Uint8Array(dem.w * dem.h);
for (let r = 0; r < dem.h; r++) {
  const y = g.primo_centro.y - r * g.passo_m;
  const incroci = [];
  for (const a of anelliMare)
    for (let i = 0; i + 1 < a.length; i++) {
      const [x1, y1] = a[i];
      const [x2, y2] = a[i + 1];
      if (y1 > y !== y2 > y) incroci.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
  incroci.sort((p, q) => p - q);
  for (let k = 0; k + 1 < incroci.length; k += 2) {
    const c0 = Math.ceil((incroci[k] - g.primo_centro.x) / g.passo_m);
    const c1 = Math.floor((incroci[k + 1] - g.primo_centro.x) / g.passo_m);
    for (let c = Math.max(c0, 0); c <= Math.min(c1, dem.w - 1); c++) mareOsm[r * dem.w + c] = 1;
  }
}
const accordo = (dc, dr) => {
  let si = 0;
  let tot = 0;
  for (let r = 20; r < dem.h - 20; r++)
    for (let c = 20; c < dem.w - 20; c++) {
      tot++;
      if (mareOsm[r * dem.w + c] === (Math.abs(dem.q(c + dc, r + dr)) < 0.05 ? 1 : 0)) si++;
    }
  return Math.round((1000 * si) / tot) / 10;
};
const sulPosto = accordo(0, 0);
const spostato = Math.max(accordo(10, 0), accordo(-10, 0), accordo(0, 10), accordo(0, -10));
if (!(sulPosto > 97)) errori.push(`rilievo e OSM: il mare coincide solo nel ${sulPosto}% delle celle`);
if (!(sulPosto > spostato)) errori.push(`rilievo e OSM non allineati: spostando di 300 m l'accordo sale da ${sulPosto}% a ${spostato}%`);

// 3. Nomi: solo in luoghi.json, e senza forme da azienda
const AZIENDA = /S\.p\.A|S\.r\.l|\bSrl\b|\bSpA\b|S\.n\.c|S\.a\.s|\bditta\b|\bimpresa\b|\bhotel\b|\bristorante\b|\bbar\b|\bpizzeria\b|\bsupermercato\b|\bagriturismo\b|\bresort\b|\bcentro commerciale\b|\bfarmacia\b/i;
for (const l of leggi('osm', 'luoghi.json').oggetti) if (AZIENDA.test(l.nome)) errori.push(`luoghi: «${l.nome}» sembra un'attività`);

// 4. Fonti e note di licenza
const NOTA_DEM =
  'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved';
const AVVERTENZA_DEM = 'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30';
if (rilievo.nota_licenza !== NOTA_DEM) errori.push('rilievo: nota di licenza diversa dal testo richiesto');
if (rilievo.avvertenza_licenza !== AVVERTENZA_DEM) errori.push("rilievo: manca l'avvertenza dell'articolo 6(c) della licenza");
const anno = satellite.fonte.scene[0].data.slice(0, 4);
if (satellite.nota_licenza !== `Contains modified Copernicus Sentinel data ${anno}`) errori.push('satellite: nota di licenza diversa da quella richiesta');
if (!osm.fonte.attribuzione.includes('OpenStreetMap contributors')) errori.push('osm: manca l’attribuzione');
const readme = readFileSync(join(qui, 'README.md'), 'utf8');
for (const t of [NOTA_DEM, AVVERTENZA_DEM, `Contains modified Copernicus Sentinel data ${anno}`, '© OpenStreetMap contributors'])
  if (!readme.includes(t)) errori.push(`README.md: manca la nota «${t.slice(0, 50)}…»`);

// 5. Carta delle colture
if (!uguali(colture.griglia, satellite.griglia)) errori.push('colture: griglia diversa da quella del satellite');
if (colture.stima !== true) errori.push('colture: non è dichiarata come stima');
if (colture.nota_licenza !== `Contains modified Copernicus Sentinel data ${anno}`) errori.push('colture: nota di licenza diversa da quella richiesta');
if (!colture.attribuzione_osm?.includes('OpenStreetMap contributors')) errori.push('colture: manca l’attribuzione a OpenStreetMap');
const [lc, ac, bc] = dimensioniPng(join(qui, 'colture', 'colture.png'));
if (lc !== colture.griglia.colonne || ac !== colture.griglia.righe) errori.push(`colture.png: ${lc}×${ac} invece di ${colture.griglia.colonne}×${colture.griglia.righe}`);
if (bc !== 8) errori.push(`colture.png: ${bc} bit invece di 8`);
const legenda = colture.lettura.legenda;
const carta = leggiPng(join(qui, 'colture', 'colture.png'));
const perClasse = {};
let ignoti = 0;
for (const v of carta.v) {
  const nome = legenda[v];
  if (nome === undefined) ignoti++;
  else perClasse[nome] = (perClasse[nome] ?? 0) + 1;
}
if (ignoti) errori.push(`colture.png: ${ignoti} pixel con un codice fuori dalla legenda`);
for (const nome of Object.values(legenda))
  if ((perClasse[nome] ?? 0) !== (colture.conteggi.pixel[nome] ?? 0))
    errori.push(`colture: ${perClasse[nome] ?? 0} pixel «${nome}» nel file, ${colture.conteggi.pixel[nome]} dichiarati`);
const areaMare = anelliMare.reduce((t, a) => {
  let s2 = 0;
  for (let i = 0; i + 1 < a.length; i++) s2 += a[i][0] * a[i + 1][1] - a[i + 1][0] * a[i][1];
  return t + s2 / 2;
}, 0);
const mareColture = ((perClasse.mare ?? 0) * colture.griglia.passo_m ** 2) / 1e6;
if (Math.abs(mareColture - Math.abs(areaMare) / 1e6) > 0.01 * (Math.abs(areaMare) / 1e6))
  errori.push(`colture: mare di ${mareColture.toFixed(1)} km² invece dei ${(Math.abs(areaMare) / 1e6).toFixed(1)} di OpenStreetMap`);

// 6. Altezze degli edifici
const altezze = leggi('osm', 'altezze.json');
if (altezze.stima !== true) errori.push('altezze: non sono dichiarate come stime');
if (!uguali(altezze.riquadro, riquadro)) errori.push('altezze: riquadro diverso');
const idEdifici = new Set(leggi('osm', 'edifici.json').oggetti.map((o) => String(o.id)));
const perMetodo = {};
for (const [id, [m, metodo]] of Object.entries(altezze.altezze)) {
  if (!idEdifici.delete(id)) errori.push(`altezze: l'edificio ${id} non è in edifici.json`);
  if (!(metodo in altezze.metodi)) errori.push(`altezze: metodo non dichiarato «${metodo}»`);
  if (!(m >= 2 && m <= 200)) errori.push(`altezze: ${m} m per l'edificio ${id}`);
  perMetodo[metodo] = (perMetodo[metodo] ?? 0) + 1;
}
if (idEdifici.size) errori.push(`altezze: ${idEdifici.size} edifici senza altezza`);
if (!uguali(Object.keys(perMetodo).sort().map((k) => [k, perMetodo[k]]), Object.keys(altezze.conteggi).sort().map((k) => [k, altezze.conteggi[k]])))
  errori.push('altezze: conteggi per metodo diversi da quelli dichiarati');

if (errori.length) {
  console.error(`Controllo della mappa: ${errori.length} problemi`);
  for (const e of [...new Set(errori)].slice(0, 40)) console.error(' -', e);
  process.exit(1);
}
console.log(
  `Controllo della mappa: tutto torna. Riquadro ${proiezione.larghezza} × ${proiezione.altezza} m; rilievo ` +
    `${rilievo.griglia.colonne}×${rilievo.griglia.righe}, satellite ${satellite.griglia.colonne}×${satellite.griglia.righe}; ` +
    `mare OSM e rilievo coincidono nel ${sulPosto}% delle celle (spostando di 300 m: ${spostato}%); ` +
    `colture ${carta.w}×${carta.h}, mare ${mareColture.toFixed(1)} km²; altezze ${Object.keys(altezze.altezze).length}; ` +
    Object.entries(conteggi)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ') +
    '.',
);
