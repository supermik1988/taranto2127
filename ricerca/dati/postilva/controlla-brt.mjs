// Controllo di brt.json: fonti, date, riquadro di Taranto, capolinea nei quartieri giusti, fermate vicine al percorso ufficiale e con la loro licenza.
import { readFileSync } from 'node:fs';

const leggi = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const dati = leggi('./brt.json');
const quartieri = leggi('../quartieri/quartieri.geojson').features;
const errori = [];
const fonti = new Set(dati.fonti.map((f) => f.id));

const dentro = ([x, y], anelli) => {
  let si = false;
  for (const a of anelli)
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i];
      const [xj, yj] = a[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si;
    }
  return si;
};
const quartiereDi = (p) =>
  quartieri.find((q) =>
    (q.geometry.type === 'Polygon' ? [q.geometry.coordinates] : q.geometry.coordinates).some((g) => dentro(p, g)),
  )?.properties.quartiere;

for (const gruppo of ['costi', 'numeri', 'tappe', 'durate'])
  dati[gruppo].forEach((v, i) => {
    if (!v.fonti?.length) errori.push(`${gruppo} ${i + 1}: senza fonte`);
    for (const n of v.fonti ?? []) if (!fonti.has(n)) errori.push(`${gruppo} ${i + 1}: fonte ${n} inesistente`);
  });
for (const f of dati.fonti) if (!f.link && !f.nota) errori.push(`fonte ${f.id}: senza collegamento e senza spiegazione`);
const giorno = (d) => Date.parse(d.length === 4 ? `${d}-01-01` : d.length === 7 ? `${d}-15` : d);
dati.tappe.forEach((t, i) => {
  if (i && giorno(t.data) < giorno(dati.tappe[i - 1].data)) errori.push(`tappa ${t.data}: fuori ordine`);
});
for (const d of dati.durate) {
  const anni = (giorno(d.a) - giorno(d.da)) / 31557600000;
  if (Math.abs(anni - d.anni) > 0.1) errori.push(`durata «${d.fase}»: dichiarati ${d.anni} anni, le date ne danno ${anni.toFixed(2)}`);
}
// Due capolinea della Blu cadono a meno di 20 metri dal confine con Talsano e con la Salinella, dall'altra parte.
const ATTESI = {
  rossa: ['Paolo VI', 'Solito-Corvisea'],
  'blu-talsano': ['Tamburi', 'San Vito-Lama-Carelli'],
  'blu-lago-di-levico': ['Tamburi', 'Solito-Corvisea'],
};
const metri = ([a, b], [c, d]) => Math.hypot((a - c) * 111195 * Math.cos((40.47 * Math.PI) / 180), (b - d) * 111195);
for (const l of dati.linee) {
  for (const p of [l.asse, ...l.altro_senso_su_altre_vie].flat())
    if (p[0] < 17.2 || p[0] > 17.32 || p[1] < 40.38 || p[1] > 40.55) errori.push(`${l.id}: punto fuori da Taranto ${p}`);
  const capi = [quartiereDi(l.asse[0]), quartiereDi(l.asse.at(-1))];
  if (String(capi) !== String(ATTESI[l.id])) errori.push(`${l.id}: capolinea in ${capi}, attesi ${ATTESI[l.id]}`);
  const km = l.asse.reduce((s, p, i) => (i ? s + metri(l.asse[i - 1], p) : 0), 0) / 1000;
  if (Math.abs(km - l.lunghezza_asse_km) > 0.2) errori.push(`${l.id}: ${km.toFixed(1)} km misurati, ${l.lunghezza_asse_km} dichiarati`);
}
const F = dati.fermate;
if (!F.fonte?.includes('Postilva') || !F.licenza?.includes('permesso')) errori.push('fermate: mancano la fonte o il permesso');
const visti = new Set();
for (const f of F.elenco) {
  if (visti.has(f.id)) errori.push(`fermata ${f.id} ripetuta`);
  visti.add(f.id);
  if (!Object.keys(f.linee).length || Object.keys(f.linee).some((l) => !['rossa', 'blu'].includes(l))) errori.push(`fermata ${f.id}: linee non valide`);
  if (quartiereDi(f.posizione) !== f.quartiere) errori.push(`fermata ${f.id}: è in ${quartiereDi(f.posizione)}, non in ${f.quartiere}`);
  // quelle segnalate dai lettori possono essere lontane: sono già marcate da verificare
  if (f.vista_sul_posto && f.metri_dal_percorso_ufficiale > 80) errori.push(`fermata ${f.id}: a ${f.metri_dal_percorso_ufficiale} m dal percorso`);
  if (!f.vista_sul_posto && !f.posizione_stimata) errori.push(`fermata ${f.id}: non vista, ma la posizione non è segnata come stimata`);
}

console.log(`Bus rapido: ${dati.linee.length} linee, ${dati.fermate.elenco.length} fermate, ${dati.tappe.length} tappe, ${dati.costi.length} costi, ${dati.fonti.length} fonti.`);
for (const e of errori) console.error(' -', e);
if (errori.length) process.exit(1);
console.log('Nessun errore.');
