// Confronta due giri di risposte.
// Uso: node misura.mjs [cartella-prima] [cartella-dopo]   → stampa un riepilogo in Markdown.
// Esempio: node misura.mjs giro-1 giro-2. Senza argomenti: giro-1 contro la cartella del prototipo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { calcolaSa } from "./prepara.mjs";

const qui = path.dirname(fileURLToPath(import.meta.url));
const prima = path.resolve(process.argv[2] ?? path.join(qui, "giro-1"));
const dopo = path.resolve(process.argv[3] ?? qui);
const nomeDi = (d) => path.relative(path.join(qui, ".."), d).split(path.sep).join("/") || ".";

const carica = (dir) =>
  fs.readdirSync(dir).filter((f) => /^risposte_.*\.json$/.test(f))
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).map((r) => ({ ...r, file: f })));

const dati3 = JSON.parse(fs.readFileSync(path.join(qui, "gruppi.json"), "utf8"));
const gruppi = Object.fromEntries(Object.entries(dati3.quartieri).flatMap(([q, v]) => v.gruppi.map((g) => [g.id, { ...g, quartiere: q }])));
const situazioni = Object.fromEntries(dati3.situazioni.map((s) => [s.id, s]));

const parole = (t) => t.trim().split(/\s+/).filter(Boolean);
const primaParola = (t) => parole(t)[0].toLowerCase().replace(/[^a-zàèéìòù']/g, "");
// concessione seguita da «ma»: «…, ma» oppure una frase che inizia con «Ma» dopo una prima frase
const concessione = (t) => /(^|\s)ma\s/i.test(t);
const pero = (t) => /(^|\s)però(\s|,|$)/i.test(t);
// schema fisso vietato: apertura con una concessione seguita da «ma»
const schema = (t) => /^[^.?!]{0,40}\b(va bene|è giusto|giusto|è bello|bello|bene|ok)\b[^.?!]{0,25},\s*ma\s/i.test(t);
const ufficio = /cronoprogramm|criticit|tempistic|monitoragg|\biter\b|valutazione d.impatto|governance|stakeholder|implementa|interlocuzion|sinergi/i;
const fatte = ["va bene, ma", "è giusto, ma", "è bello, ma", "speriamo bene", "sulla carta", "passo avanti", "piano serio", "vanno ascoltati"];
const nascostoParole = /autorizzazion|inchiesta|permess|non ho sentito|non so niente|non ne so/i;
// le misure di lingua si fanno sulla versione italiana (uguale alla frase se non c'è dialetto)
const T = (x) => x.italiano || x.frase;
const glossarioFile = path.join(qui, "..", "dialetto", "glossario.json");
const voci = fs.existsSync(glossarioFile) ? JSON.parse(fs.readFileSync(glossarioFile, "utf8")).voci.map((v) => v.forma) : [];
const norm = (t) => t.replace(/[’‘]/g, "'");
const vociIn = (t) => voci.filter((v) => norm(t).toLowerCase().includes(v.toLowerCase()));
// parole che sembrano dialetto ma non vengono dal glossario: accenti acuti su a/i/u, «gghi», articoli con apostrofo iniziale
const sospette = (t) => {
  let r = norm(t);
  for (const v of vociIn(r)) { const i = r.toLowerCase().indexOf(v.toLowerCase()); if (i >= 0) r = r.slice(0, i) + " " + r.slice(i + v.length); }
  return r.split(/[\s,.;:!?«»"]+/).filter((w) => /[áíú]|gghi|^'(u|a|nu|na|mbr)/i.test(w) && !/^(po'|d'|l'|un'|all'|dell')/i.test(w));
};
const nonPuo = (g) => /^(no\b|quasi impossibile)/i.test(g.puo_partire);

function misura(nome, risposte, controllaSa) {
  const out = { nome, n: risposte.length, per: {}, errori: [] };
  for (const s of ["S1", "S2", "S3", "S4"]) {
    const r = risposte.filter((x) => x.situazione === s);
    const conta = (k, v) => r.filter((x) => x[k] === v).length;
    out.per[s] = {
      resta: conta("resta", "resta"), ci_pensa: conta("resta", "ci pensa"), parte: conta("resta", "parte"),
      no: conta("protesta", "no"), firma: conta("protesta", "firma"), piazza: conta("protesta", "piazza"),
      sa: r.filter((x) => x.sa).length,
      fiducia: (r.reduce((a, x) => a + x.fiducia, 0) / r.length).toFixed(2),
      fiducia_m2: conta("fiducia", -2),
    };
  }
  const lung = risposte.map((x) => parole(T(x)).length);
  const media = lung.reduce((a, b) => a + b, 0) / lung.length;
  out.lunghezza = { media: media.toFixed(1), min: Math.min(...lung), max: Math.max(...lung),
    scarto: Math.sqrt(lung.reduce((a, b) => a + (b - media) ** 2, 0) / lung.length).toFixed(1) };
  out.concessione = risposte.filter((x) => concessione(T(x))).length;
  out.pero = risposte.filter((x) => pero(T(x))).length;
  out.contrasto = risposte.filter((x) => concessione(T(x)) || pero(T(x))).length;
  out.schema = risposte.filter((x) => schema(T(x))).length;
  out.duepunti = risposte.filter((x) => T(x).includes(":")).length;
  out.ufficio = risposte.filter((x) => !gruppi[x.gruppo].lessico_tecnico && ufficio.test(T(x))).map((x) => `${x.gruppo}/${x.situazione}`);
  out.fatte = risposte.filter((x) => fatte.some((f) => T(x).toLowerCase().includes(f))).length;
  out.domande = risposte.filter((x) => T(x).includes("?")).length;
  out.primeParoleDiverse = new Set(risposte.map((x) => primaParola(T(x)))).size;
  // inizi ripetuti dentro lo stesso quartiere
  let ripetuti = 0;
  for (const f of new Set(risposte.map((x) => x.file))) {
    const conta = {};
    for (const x of risposte.filter((y) => y.file === f)) conta[primaParola(T(x))] = (conta[primaParola(T(x))] || 0) + 1;
    ripetuti += Object.values(conta).filter((c) => c > 1).reduce((a, c) => a + c - 1, 0);
  }
  out.iniziRipetuti = ripetuti;
  out.troppoLunghe = lung.filter((l) => l > 25).length;
  out.parlaNascostoSenzaSaperlo = risposte.filter((x) => x.situazione === "S2" && !x.sa && nascostoParole.test(T(x))).length;
  out.parteSenzaPoterlo = risposte.filter((x) => x.resta === "parte" && nonPuo(gruppi[x.gruppo])).map((x) => `${x.gruppo}/${x.situazione}`);

  // dialetto
  if (risposte.some((x) => "italiano" in x)) {
    const d = { italiano: { n: 0, con: 0 }, misto: { n: 0, con: 0 }, dialetto: { n: 0, con: 0 } };
    out.dialetto = { per: d, fuoriRegola: [], sospette: [], senzaItaliano: [], italianoConDialetto: [], usate: {} };
    for (const x of risposte) {
      const p = gruppi[x.gruppo].parla; if (!p) continue;
      const v = vociIn(x.frase);
      d[p].n++; if (v.length) d[p].con++;
      for (const w of v) out.dialetto.usate[w] = (out.dialetto.usate[w] || 0) + 1;
      if ((p === "italiano" && v.length) || (p === "misto" && v.length > 1)) out.dialetto.fuoriRegola.push(`${x.gruppo}/${x.situazione} (${p}: ${v.join(", ")})`);
      for (const w of sospette(x.frase)) out.dialetto.sospette.push(`${x.gruppo}/${x.situazione} «${w}»`);
      if (typeof x.italiano !== "string" || !x.italiano) out.dialetto.senzaItaliano.push(`${x.gruppo}/${x.situazione}`);
      else if (vociIn(x.italiano).length) out.dialetto.italianoConDialetto.push(`${x.gruppo}/${x.situazione}`);
    }
  }

  // validità
  const valori = { resta: ["resta", "ci pensa", "parte"], protesta: ["no", "firma", "piazza"] };
  for (const x of risposte) {
    if (!gruppi[x.gruppo] || !situazioni[x.situazione]) out.errori.push(`${x.gruppo}/${x.situazione}: gruppo o situazione sconosciuti`);
    for (const [k, v] of Object.entries(valori)) if (!v.includes(x[k])) out.errori.push(`${x.gruppo}/${x.situazione}: ${k}=${x[k]}`);
    for (const k of ["fiducia", "sostegno"]) if (!Number.isInteger(x[k]) || x[k] < -2 || x[k] > 2) out.errori.push(`${x.gruppo}/${x.situazione}: ${k}=${x[k]}`);
    if (typeof x.frase !== "string" || !x.frase) out.errori.push(`${x.gruppo}/${x.situazione}: frase mancante`);
    if (controllaSa) {
      if (x.sa !== calcolaSa(gruppi[x.gruppo], situazioni[x.situazione]).sa) out.errori.push(`${x.gruppo}/${x.situazione}: sa diverso dalla regola`);
      if (typeof x.motivo !== "string" || !x.motivo) out.errori.push(`${x.gruppo}/${x.situazione}: motivo mancante`);
    }
  }
  const coppie = new Set(risposte.map((x) => x.gruppo + x.situazione));
  if (coppie.size !== 200) out.errori.push(`coppie gruppo/situazione distinte: ${coppie.size} invece di 200`);
  return out;
}

const a = misura(nomeDi(prima), carica(prima), false);
const b = misura(nomeDi(dopo), carica(dopo), true);

const L = [];
L.push(`Prima: \`${a.nome}\`. Dopo: \`${b.nome}\`.`, "", "## Decisioni per situazione (50 gruppi)", "");
L.push("| Situazione | | restano | ci pensano | partono | nessuna protesta | firmano | in piazza | sanno | fiducia media | fiducia -2 |");
L.push("|---|---|---|---|---|---|---|---|---|---|---|");
for (const s of ["S1", "S2", "S3", "S4"]) {
  for (const [et, m] of [["prima", a], ["dopo", b]]) {
    const p = m.per[s];
    L.push(`| ${s} ${situazioni[s].titolo} | ${et} | ${p.resta} | ${p.ci_pensa} | ${p.parte} | ${p.no} | ${p.firma} | ${p.piazza} | ${p.sa} | ${p.fiducia} | ${p.fiducia_m2} |`);
  }
}
L.push("", "## Lingua e regole (200 risposte)", "");
L.push("| Misura | Prima | Dopo |", "|---|---|---|");
const riga = (t, k) => L.push(`| ${t} | ${k(a)} | ${k(b)} |`);
riga("Frasi con «ma» (permesso se naturale)", (m) => m.concessione);
riga("Frasi con «però»", (m) => m.pero);
riga("Frasi con un contrasto («ma» o «però»)", (m) => m.contrasto);
riga("Schema fisso «X va bene / è giusto, ma…» (vietato)", (m) => m.schema);
riga("Frasi con i due punti", (m) => m.duepunti);
riga("Parole da ufficio dette da chi non è esperto", (m) => m.ufficio.length ? `${m.ufficio.length} (${m.ufficio.join(", ")})` : 0);
riga("Frasi fatte vietate («va bene, ma», «speriamo bene», «sulla carta»…)", (m) => m.fatte);
riga("Frasi che sono una domanda", (m) => m.domande);
riga("Prime parole diverse", (m) => m.primeParoleDiverse);
riga("Inizi ripetuti nello stesso quartiere", (m) => m.iniziRipetuti);
riga("Lunghezza in parole: media (scarto)", (m) => `${m.lunghezza.media} (${m.lunghezza.scarto})`);
riga("Lunghezza minima / massima", (m) => `${m.lunghezza.min} / ${m.lunghezza.max}`);
riga("Frasi oltre 25 parole", (m) => m.troppoLunghe);
riga("S2: chi non sa parla della parte nascosta", (m) => m.parlaNascostoSenzaSaperlo);
riga("Partenze di chi non può partire", (m) => m.parteSenzaPoterlo.length ? m.parteSenzaPoterlo.join(", ") : 0);
riga("Errori di formato o di `sa`", (m) => m.errori.length);
console.log(L.join("\n"));
if (b.errori.length) console.error("\nErrori dopo:\n" + b.errori.join("\n"));

if (b.dialetto) {
  const D = b.dialetto, P = [];
  P.push("", "## Dialetto (solo «dopo»)", "", "| Come parla il gruppo | Frasi | Con almeno una voce del glossario |", "|---|---|---|");
  for (const [p, v] of Object.entries(D.per)) P.push(`| ${p} | ${v.n} | ${v.con} |`);
  const elenco = (l) => (l.length ? `${l.length}: ${l.join("; ")}` : "0");
  P.push("", `- Voci usate: ${Object.entries(D.usate).sort((x, y) => y[1] - x[1]).map(([w, c]) => `«${w}» ${c}`).join(", ") || "nessuna"}`);
  P.push(`- Fuori regola (voci in bocca a chi parla italiano, o più di una per chi parla misto): ${elenco(D.fuoriRegola)}`);
  P.push(`- Parole che sembrano dialetto e non stanno nel glossario: ${elenco(D.sospette)}`);
  P.push(`- Frasi senza traduzione: ${elenco(D.senzaItaliano)}`);
  P.push(`- Traduzioni che contengono ancora dialetto: ${elenco(D.italianoConDialetto)}`);
  console.log(P.join("\n"));
}
