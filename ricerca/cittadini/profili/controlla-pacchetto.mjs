// Controlla che un pacchetto di dati dei quartieri rispetti il formato di CAMPI.md.
//
//   node controlla-pacchetto.mjs <cartella-del-pacchetto>
//
// Una zona senza gruppi (area industriale, porto…) ha "zona": true: servono solo id, nome e confini.
// Errori: il pacchetto non si può usare. Avvisi: campi mancanti o somme strane, da spiegare.
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) { console.log("Uso: node controlla-pacchetto.mjs <cartella-del-pacchetto>"); process.exit(1); }

const errori = [], avvisi = [];
const leggi = (f) => {
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { errori.push(`${path.relative(dir, f) || f}: non si legge (${e.message})`); return null; }
};

const LIVELLI = ["quartiere", "comune", "provincia", "regione", "sud", "italia"];
const CLASSI = {
  eta: ["0-14", "15-24", "25-34", "35-44", "45-54", "55-64", "65-74", "75+"],
  studi: ["nessuno_elementare", "media", "diploma", "laurea"],
  condizione: ["occupati", "in_cerca", "pensionati", "studenti", "casalinghe", "altro"],
  settori: ["industria", "costruzioni", "commercio", "servizi_pubblici", "altri_servizi", "agricoltura_pesca"],
};
const ETA_STUDI = ["25-44", "45-64", "65+"];
const ETA_COND = ["15-24", "25-34", "35-54", "55-64", "65+"];
const CAMPI_B = ["famiglie", "anziani_soli", "case_proprieta", "reddito_medio", "salute", "distanza_area_industriale",
  "partenze", "nati_nel_comune", "informazione", "affluenza", "associazioni", "settori", "incrocio"];

// ---------- fonti ----------
const fonti = leggi(path.join(dir, "fonti.json")) ?? [];
const idFonti = new Set();
if (!Array.isArray(fonti)) errori.push("fonti.json: deve essere un elenco");
else for (const [i, f] of fonti.entries()) {
  for (const k of ["id", "titolo", "ente", "anno", "link"]) if (!f[k]) errori.push(`fonti.json, voce ${i + 1}: manca «${k}»`);
  if (f.id) { if (idFonti.has(f.id)) errori.push(`fonti.json: id ripetuto «${f.id}»`); idFonti.add(f.id); }
  if (f.link && !/^https?:\/\//.test(f.link)) errori.push(`fonti.json, «${f.id}»: il link deve cominciare con http`);
}

// ---------- valori ----------
const eValore = (v) => v && typeof v === "object" && !Array.isArray(v) && "valore" in v;
function controllaValore(dove, v) {
  if (!eValore(v)) { errori.push(`${dove}: deve essere un valore { valore, fonte, anno, livello, tipo }`); return; }
  if (v.valore === null) { if (!v.nota) errori.push(`${dove}: valore nullo senza nota (per esempio "soppresso")`); }
  else if (typeof v.valore !== "number" || !Number.isFinite(v.valore)) errori.push(`${dove}: «valore» deve essere un numero`);
  if (!idFonti.has(v.fonte)) errori.push(`${dove}: fonte «${v.fonte}» non presente in fonti.json`);
  if (!LIVELLI.includes(v.livello)) errori.push(`${dove}: livello «${v.livello}» non ammesso (${LIVELLI.join(", ")})`);
  if (!["dato", "stima"].includes(v.tipo)) errori.push(`${dove}: tipo deve essere «dato» o «stima»`);
  if (v.tipo === "stima" && !v.metodo) errori.push(`${dove}: una stima deve avere il «metodo»`);
  if (!/^\d{4}(-\d{2}-\d{2})?$/.test(String(v.anno ?? ""))) errori.push(`${dove}: «anno» mancante o non nella forma AAAA`);
  if (v.intervallo && !(Array.isArray(v.intervallo) && v.intervallo.length === 2)) errori.push(`${dove}: «intervallo» deve essere [basso, alto]`);
}
// controlla ogni valore annidato in un oggetto
function visita(dove, o) {
  if (eValore(o)) return controllaValore(dove, o);
  if (Array.isArray(o)) return o.forEach((x, i) => visita(`${dove}[${i}]`, x));
  if (o && typeof o === "object") for (const [k, x] of Object.entries(o)) visita(`${dove}.${k}`, x);
}
// quote che devono sommare a circa 100
function quote(dove, o, classi, obbligatorio) {
  if (!o) { (obbligatorio ? errori : avvisi).push(`${dove}: manca`); return; }
  const mancano = classi.filter((c) => !(c in o));
  if (mancano.length) errori.push(`${dove}: mancano le classi ${mancano.join(", ")}`);
  const nums = classi.map((c) => o[c]?.valore).filter((x) => typeof x === "number");
  for (const c of classi) if (typeof o[c]?.valore === "number" && (o[c].valore < 0 || o[c].valore > 100)) errori.push(`${dove}.${c}: una percentuale deve stare tra 0 e 100`);
  if (nums.length === classi.length) {
    const s = nums.reduce((a, b) => a + b, 0);
    if (Math.abs(s - 100) > 2) avvisi.push(`${dove}: le quote sommano a ${s.toFixed(1)} invece di 100`);
  }
}

// ---------- comune e quartieri ----------
const comune = leggi(path.join(dir, "comune.json"));
const qdir = path.join(dir, "quartieri");
const file = fs.existsSync(qdir) ? fs.readdirSync(qdir).filter((f) => f.endsWith(".json")) : [];
if (!file.length) errori.push("quartieri/: nessun file");
let sommaPop = 0, zone = 0;

if (comune) {
  if (!comune.nome) errori.push("comune.json: manca «nome»");
  visita("comune.popolazione", comune.popolazione);
  if (!Array.isArray(comune.quartieri) || !comune.quartieri.length) errori.push("comune.json: manca l'elenco «quartieri»");
  else {
    for (const id of comune.quartieri) if (!file.includes(id + ".json")) errori.push(`comune.json: il quartiere «${id}» non ha il suo file`);
    for (const f of file) if (!comune.quartieri.includes(f.replace(/\.json$/, ""))) errori.push(`quartieri/${f}: non è nell'elenco di comune.json`);
  }
}

for (const f of file) {
  const q = leggi(path.join(qdir, f)); if (!q) continue;
  const d = `quartieri/${f}`;
  if (q.id !== f.replace(/\.json$/, "")) errori.push(`${d}: «id» deve essere uguale al nome del file`);
  if (q.zona !== undefined && q.zona !== true) errori.push(`${d}: «zona» può valere solo true`);
  if (q.id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(q.id)) errori.push(`${d}: «id» solo minuscole, cifre e trattini`);
  for (const k of ["nome", "confini", ...(q.zona ? [] : ["circoscrizione"])]) if (!q[k]) errori.push(`${d}: manca «${k}»`);
  if (q.popolazione && typeof q.popolazione.valore === "number") sommaPop += q.popolazione.valore;
  if (q.zona) { zone++; } else {
  if (!q.popolazione) errori.push(`${d}: manca «popolazione»`);
  quote(`${d} eta`, q.eta, CLASSI.eta, true);
  quote(`${d} studi`, q.studi, CLASSI.studi, true);
  quote(`${d} condizione`, q.condizione, CLASSI.condizione, true);
  if (q.settori) quote(`${d} settori`, q.settori, CLASSI.settori, false);
  if (q.studi_per_eta) for (const e of ETA_STUDI) quote(`${d} studi_per_eta.${e}`, q.studi_per_eta[e], CLASSI.studi, true);
  if (q.condizione_per_eta) for (const e of ETA_COND) quote(`${d} condizione_per_eta.${e}`, q.condizione_per_eta[e], CLASSI.condizione, true);
  if (q.incrocio) {
    if (!Array.isArray(q.incrocio.righe)) errori.push(`${d} incrocio: deve avere «righe»`);
    else for (const [i, r] of q.incrocio.righe.entries()) {
      if (!CLASSI.studi.includes(r.studi) || !CLASSI.condizione.includes(r.condizione) || !r.eta) errori.push(`${d} incrocio, riga ${i + 1}: classi non riconosciute`);
      if (!Number.isInteger(r.persone) || r.persone < 0) errori.push(`${d} incrocio, riga ${i + 1}: «persone» deve essere un intero`);
    }
    for (const k of ["fonte", "anno", "livello", "tipo"]) if (!q.incrocio[k]) errori.push(`${d} incrocio: manca «${k}»`);
    if (q.incrocio.fonte && !idFonti.has(q.incrocio.fonte)) errori.push(`${d} incrocio: fonte «${q.incrocio.fonte}» non presente in fonti.json`);
    if (q.incrocio.tipo === "stima" && !q.incrocio.metodo) errori.push(`${d} incrocio: una stima deve avere il «metodo»`);
  }
  for (const k of CAMPI_B) if (!(k in q)) avvisi.push(`${d}: manca «${k}» (priorità B)`);
  }
  for (const [k, v] of Object.entries(q)) {
    if (["id", "nome", "circoscrizione", "confini", "sezioni_censimento", "cap", "incrocio", "luoghi", "fatti", "esempio", "zona"].includes(k)) continue;
    visita(`${d} ${k}`, v);
  }
  for (const [i, l] of (q.luoghi ?? []).entries()) {
    if (!l.nome || !l.tipo) errori.push(`${d} luoghi, voce ${i + 1}: servono «nome» e «tipo»`);
    if (!idFonti.has(l.fonte)) errori.push(`${d} luoghi, voce ${i + 1}: fonte «${l.fonte}» non presente`);
  }
  for (const [i, x] of (q.fatti ?? []).entries()) {
    if (!x.testo || !x.anno) errori.push(`${d} fatti, voce ${i + 1}: servono «testo» e «anno»`);
    if (!idFonti.has(x.fonte)) errori.push(`${d} fatti, voce ${i + 1}: fonte «${x.fonte}» non presente`);
  }
}

if (comune && typeof comune.popolazione?.valore === "number" && sommaPop) {
  const scarto = Math.abs(sommaPop - comune.popolazione.valore) / comune.popolazione.valore;
  if (scarto > 0.01) errori.push(`la popolazione dei quartieri (${sommaPop}) si scosta di ${(scarto * 100).toFixed(1)}% da quella della città (${comune.popolazione.valore}): massimo 1%`);
}

console.log(`Quartieri: ${file.length - zone}, zone senza gruppi: ${zone}. Fonti: ${idFonti.size}.`);
console.log(errori.length ? `\nERRORI (${errori.length}):\n` + errori.map((e) => "- " + e).join("\n") : "\nNessun errore.");
if (avvisi.length) console.log(`\nAvvisi (${avvisi.length}):\n` + avvisi.map((e) => "- " + e).join("\n"));
process.exit(errori.length ? 1 : 0);
