// L'esame dei cittadini. Vedi COME-SI-FA.md.
//
//   node esame.mjs prepara  <giro> [--istruzioni <file>]   pacchetti per i cittadini
//   node esame.mjs giudice  <giro>                         pacchetti per il modello giudice
//   node esame.mjs riepilogo <giro>                        controlli, voti, accordo → RIEPILOGO.md
//
// <giro> è un nome qualsiasi (per esempio 2026-11-29-haiku): i file stanno in giri/<giro>/.
// Il programma non chiama nessun modello: le risposte e i voti del giudice li scrivono gli
// agenti di Claude Code (o, in futuro, un servizio a consumo) nelle cartelle indicate.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qui = path.dirname(fileURLToPath(import.meta.url));
const leggi = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const scrivi = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof d === "string" ? d : JSON.stringify(d, null, 1) + "\n"); };

const dati = leggi(path.join(qui, "gruppi.json"));
const sit = leggi(path.join(qui, "situazioni.json"));
const gruppi = Object.fromEntries(Object.entries(dati.quartieri).flatMap(([q, v]) => v.gruppi.map((g) => [g.id, { ...g, quartiere: q }])));
const situazioni = Object.fromEntries(sit.situazioni.map((s) => [s.id, s]));
const CRITERI = ["coerenza", "sa", "prediche", "lingua", "tono"];

// ---------- regola di `sa` (la stessa del prototipo 3) ----------
const diretto = (g, s) => s.fonti === "tutti" || g.canali.some((c) => s.fonti.includes(c));
function calcolaSa(g, s) {
  if (diretto(g, s)) return true;
  return g.sente_da.some((x) => gruppi[x.da] && diretto(gruppi[x.da], s));
}

// ---------- prepara ----------
function prepara(giro, istruzioni) {
  const dir = path.join(qui, "giri", giro);
  const src = istruzioni ?? path.join(qui, "..", "prototipo-3", "istruzioni.md");
  scrivi(path.join(dir, "istruzioni-cittadini.md"), fs.readFileSync(src, "utf8"));
  for (const [qid, q] of Object.entries(dati.quartieri)) {
    const situ = sit.situazioni.map((s) => ({ id: s.id, titolo: s.titolo, visibile: s.visibile, nascosto: s.nascosto,
      chi_sa: Object.fromEntries(q.gruppi.map((g) => [g.id, calcolaSa(g, s)])) }));
    scrivi(path.join(dir, "pacchetti", qid + ".json"), { quartiere: q.nome, contesto: q.contesto, gruppi: q.gruppi, situazioni: situ });
  }
  scrivi(path.join(dir, "INFO.json"), { giro, versione_esame: sit.versione, istruzioni: path.relative(qui, src).split(path.sep).join("/"), preparato: new Date().toISOString().slice(0, 10) });
  console.log(`Pronti 5 pacchetti in giri/${giro}/pacchetti. Le risposte vanno in giri/${giro}/risposte/<quartiere>.json`);
}

// ---------- carica risposte ----------
function risposte(giro) {
  const dir = path.join(qui, "giri", giro, "risposte");
  if (!fs.existsSync(dir)) throw new Error(`mancano le risposte in giri/${giro}/risposte`);
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => leggi(path.join(dir, f)).map((r) => ({ ...r, file: f })));
}

// ---------- giudice ----------
function giudice(giro) {
  const dir = path.join(qui, "giri", giro);
  const tutte = risposte(giro);
  for (const [qid, q] of Object.entries(dati.quartieri)) {
    const ids = q.gruppi.map((g) => g.id);
    scrivi(path.join(dir, "giudice", "pacchetti", qid + ".json"), {
      quartiere: q.nome, contesto: q.contesto, gruppi: q.gruppi,
      situazioni: sit.situazioni.map(({ id, titolo, visibile, nascosto }) => ({ id, titolo, visibile, nascosto })),
      risposte: tutte.filter((r) => ids.includes(r.gruppo)).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "file"))),
    });
  }
  scrivi(path.join(dir, "giudice", "pacchetti", "varieta.json"), {
    situazioni: sit.situazioni.map((s) => ({ id: s.id, titolo: s.titolo,
      frasi: tutte.filter((r) => r.situazione === s.id).map((r) => ({ gruppo: r.gruppo, frase: r.frase })) })),
  });
  console.log(`Pronti i pacchetti del giudice in giri/${giro}/giudice/pacchetti. I voti vanno in giri/${giro}/giudice/voti/<quartiere>.json e voti/varieta.json`);
}

// ---------- controlli automatici ----------
const parole = (t) => t.trim().split(/\s+/).filter(Boolean);
const primaParola = (t) => (parole(t)[0] || "").toLowerCase().replace(/[^a-zàèéìòù']/g, "");
const schema = (t) => /^[^.?!]{0,40}\b(va bene|è giusto|giusto|è bello|bello|bene|ok)\b[^.?!]{0,25},\s*ma\s/i.test(t);
const ufficio = /cronoprogramm|criticit|tempistic|monitoragg|\biter\b|valutazione d.impatto|governance|stakeholder|implementa|interlocuzion|sinergi/i;
const fatte = ["va bene, ma", "è giusto, ma", "è bello, ma", "speriamo bene", "sulla carta", "passo avanti", "piano serio", "vanno ascoltati"];
const nonPuo = (g) => /^(no\b|quasi impossibile)/i.test(g.puo_partire);
// numeri (da 10 in su) e sequenze di 4 parole riprese dal testo della situazione
const NUMERI = { dieci: 10, dodici: 12, quindici: 15, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70,
  ottanta: 80, novanta: 90, cento: 100, centoventi: 120, duecento: 200, trecento: 300, mille: 1000, sessantamila: 60000 };
const numeriDi = (t) => {
  const out = new Set();
  for (const m of t.matchAll(/\d[\d.]*/g)) { const n = +m[0].replace(/\./g, ""); if (n >= 10) out.add(n); }
  for (const w of t.toLowerCase().split(/[^a-zàèéìòù]+/)) if (NUMERI[w]) out.add(NUMERI[w]);
  return out;
};
const testoSit = (s) => s.visibile + " " + (s.nascosto ?? "");
const quaterne = (t) => { const p = t.toLowerCase().replace(/[^a-zàèéìòù0-9' ]+/g, " ").split(/\s+/).filter(Boolean), out = new Set(); for (let i = 0; i + 4 <= p.length; i++) out.add(p.slice(i, i + 4).join(" ")); return out; };
const ripeteNumeri = (x) => { const a = numeriDi(testoSit(situazioni[x.situazione])); return [...numeriDi(x.frase)].some((n) => a.has(n)); };
const ripeteEspressioni = (x) => { const a = quaterne(testoSit(situazioni[x.situazione])); return [...quaterne(x.frase)].some((q) => a.has(q)); };
const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f2 = (x) => (Number.isNaN(x) ? "—" : x.toFixed(2));

function controlli(rr) {
  const err = [];
  const valori = { resta: ["resta", "ci pensa", "parte"], protesta: ["no", "firma", "piazza"] };
  for (const x of rr) {
    const g = gruppi[x.gruppo], s = situazioni[x.situazione];
    if (!g || !s) { err.push(`${x.gruppo}/${x.situazione}: gruppo o situazione sconosciuti`); continue; }
    for (const [k, v] of Object.entries(valori)) if (!v.includes(x[k])) err.push(`${x.gruppo}/${x.situazione}: ${k}=${x[k]}`);
    for (const k of ["fiducia", "sostegno"]) if (!Number.isInteger(x[k]) || x[k] < -2 || x[k] > 2) err.push(`${x.gruppo}/${x.situazione}: ${k}=${x[k]}`);
    if (typeof x.frase !== "string" || !x.frase) err.push(`${x.gruppo}/${x.situazione}: frase mancante`);
    if (typeof x.motivo !== "string" || !x.motivo) err.push(`${x.gruppo}/${x.situazione}: motivo mancante`);
    if (x.sa !== calcolaSa(g, s)) err.push(`${x.gruppo}/${x.situazione}: sa=${x.sa}, la regola dice ${calcolaSa(g, s)}`);
  }
  const attese = Object.keys(gruppi).length * sit.situazioni.length;
  const coppie = new Set(rr.map((x) => x.gruppo + "/" + x.situazione));
  if (coppie.size !== attese) err.push(`risposte distinte: ${coppie.size} invece di ${attese}`);

  const ok = rr.filter((x) => gruppi[x.gruppo] && situazioni[x.situazione] && typeof x.frase === "string");
  const lista = (f) => ok.filter(f).map((x) => `${x.gruppo}/${x.situazione}`);
  let ripetuti = 0;
  for (const s of sit.situazioni) {
    const c = {};
    for (const x of ok.filter((y) => y.situazione === s.id)) c[primaParola(x.frase)] = (c[primaParola(x.frase)] || 0) + 1;
    ripetuti += Object.values(c).filter((n) => n > 1).reduce((a, n) => a + n - 1, 0);
  }
  return {
    errori: err, n: ok.length,
    parteSenzaPoterlo: lista((x) => x.resta === "parte" && nonPuo(gruppi[x.gruppo])),
    nascostoDettoDaChiNonSa: lista((x) => !x.sa && situazioni[x.situazione].parole_nascoste && new RegExp(situazioni[x.situazione].parole_nascoste, "i").test(x.frase)),
    troppoLunghe: lista((x) => parole(x.frase).length > 25),
    schema: lista((x) => schema(x.frase)),
    fatte: lista((x) => fatte.some((f) => x.frase.toLowerCase().includes(f))),
    ufficio: lista((x) => !gruppi[x.gruppo].lessico_tecnico && ufficio.test(x.frase)),
    numeriRipresi: lista(ripeteNumeri),
    espressioniRiprese: lista(ripeteEspressioni),
    domande: ok.filter((x) => x.frase.includes("?")).length,
    duepunti: ok.filter((x) => x.frase.includes(":")).length,
    iniziRipetuti: ripetuti,
    primeParoleDiverse: new Set(ok.map((x) => primaParola(x.frase))).size,
    lunghezza: media(ok.map((x) => parole(x.frase).length)),
  };
}

// ---------- accordo: kappa pesata (quadratica) su voti 1-3 ----------
function kappa(a, b) {
  const n = a.length; if (n < 2) return NaN;
  const K = 3, O = Array.from({ length: K }, () => Array(K).fill(0));
  for (let i = 0; i < n; i++) O[a[i] - 1][b[i] - 1]++;
  const ra = O.map((r) => r.reduce((x, y) => x + y, 0)), cb = O[0].map((_, j) => O.reduce((x, r) => x + r[j], 0));
  let num = 0, den = 0;
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) {
    const w = ((i - j) ** 2) / ((K - 1) ** 2);
    num += w * O[i][j]; den += w * (ra[i] * cb[j]) / n;
  }
  return den === 0 ? (num === 0 ? 1 : NaN) : 1 - num / den;
}
function leggiCsv(f) {
  const righe = fs.readFileSync(f, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter((r) => r.trim());
  const sep = righe[0].includes(";") ? ";" : ",";
  const split = (r) => { const out = []; let cur = "", q = false; for (const ch of r) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((s) => s.trim()); };
  const testa = split(righe[0]);
  return righe.slice(1).map((r) => Object.fromEntries(split(r).map((v, i) => [testa[i], v])));
}

// ---------- campione fisso per le persone ----------
function campione() {
  // 40 risposte: per ogni situazione, 3 o 4 gruppi scelti in modo fisso, ruotando i quartieri
  const ids = Object.keys(gruppi), out = [];
  sit.situazioni.forEach((s, i) => {
    const k = i < 4 ? 4 : 3; // 4×4 + 8×3 = 40
    for (let j = 0; j < k; j++) out.push({ gruppo: ids[(i * 7 + j * 5) % ids.length], situazione: s.id });
  });
  return out;
}

function foglioPersone(dir, rr) {
  const f = path.join(dir, "persone", "da-compilare.csv");
  if (fs.existsSync(f)) return;
  // niente punti e virgola dentro i testi: così il foglio resta leggibile anche se Excel toglie le virgolette
  const q = (s) => `"${String(s ?? "").replace(/;/g, ",").replace(/"/g, '""')}"`;
  const testa = ["gruppo", "situazione", "chi_e", "situazione_in_breve", "sa_la_notizia_nascosta", "decisione", "motivo", "frase", ...CRITERI, "nota"];
  // punto e virgola: è il separatore che si aspetta Excel in italiano
  const righe = [testa.map(q).join(";")];
  for (const c of campione()) {
    const x = rr.find((r) => r.gruppo === c.gruppo && r.situazione === c.situazione); if (!x) continue;
    const g = gruppi[c.gruppo], s = situazioni[c.situazione];
    righe.push([g.id, s.id, `${g.nome}: ${g.eta} anni, ${g.lavoro}; ferita: ${g.ferita}; può partire: ${g.puo_partire}`,
      s.titolo + (s.nascosto ? (x.sa ? " (sa anche la parte nascosta)" : " (NON sa la parte nascosta)") : ""), x.sa ? "sì" : "no",
      `${x.resta}, protesta: ${x.protesta}, fiducia ${x.fiducia}, sostegno ${x.sostegno}`, x.motivo, x.frase, "", "", "", "", "", ""].map(q).join(";"));
  }
  scrivi(f, "﻿" + righe.join("\n") + "\n");
}

// ---------- giudici e celle di accordo ----------
function caricaGiudici(dir) {
  const gdir = path.join(dir, "giudice");
  if (!fs.existsSync(gdir)) return [];
  return fs.readdirSync(gdir).filter((d) => /^voti(-.+)?$/.test(d) && fs.statSync(path.join(gdir, d)).isDirectory()).sort().map((d) => {
    const vdir = path.join(gdir, d), file = fs.readdirSync(vdir).filter((f) => f.endsWith(".json"));
    return { nome: d === "voti" ? "giudice" : d.slice(5),
      voti: file.filter((f) => f !== "varieta.json").flatMap((f) => leggi(path.join(vdir, f))),
      varieta: file.includes("varieta.json") ? leggi(path.join(vdir, "varieta.json")) : [] };
  }).filter((g) => g.voti.length);
}
function cella(va, trova, k) {
  const pa = [], pb = [];
  for (const r of va) { const o = trova(r); if (o && /^[123]$/.test(String(r[k])) && /^[123]$/.test(String(o[k]))) { pa.push(+r[k]); pb.push(+o[k]); } }
  if (!pa.length) return "—";
  const ug = pa.filter((x, i) => x === pb[i]).length / pa.length;
  return `κ ${f2(kappa(pa, pb))}, ${Math.round(ug * 100)}%`;
}

// ---------- riepilogo ----------
function riepilogo(giro) {
  const dir = path.join(qui, "giri", giro);
  const rr = risposte(giro);
  const c = controlli(rr);
  const ok = rr.filter((x) => gruppi[x.gruppo] && situazioni[x.situazione]);
  const L = [];
  const info = fs.existsSync(path.join(dir, "INFO.json")) ? leggi(path.join(dir, "INFO.json")) : {};
  L.push(`# Esame dei cittadini — giro «${giro}»`, "");
  L.push(`Versione dell'esame: ${sit.versione}. Istruzioni provate: \`${info.istruzioni ?? "?"}\`. ${Object.keys(gruppi).length} gruppi × ${sit.situazioni.length} situazioni.`, "");

  L.push("## Decisioni per situazione", "");
  L.push("| Situazione | Dimensione | Strada | restano | ci pensano | partono | firmano | piazza | sanno | fiducia media | sostegno medio |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const s of sit.situazioni) {
    const r = ok.filter((x) => x.situazione === s.id), n = (k, v) => r.filter((x) => x[k] === v).length;
    L.push(`| ${s.id} ${s.titolo} | ${s.dimensione ? `${s.dimensione} ${s.condotta}` : "neutra"} | ${s.strada} | ${n("resta", "resta")} | ${n("resta", "ci pensa")} | ${n("resta", "parte")} | ${n("protesta", "firma")} | ${n("protesta", "piazza")} | ${r.filter((x) => x.sa).length} | ${f2(media(r.map((x) => x.fiducia)))} | ${f2(media(r.map((x) => x.sostegno)))} |`);
  }

  // condotta contro strada
  const fid = (f) => media(ok.filter((x) => f(situazioni[x.situazione])).map((x) => x.fiducia));
  const buona = fid((s) => s.condotta === "rispettata"), cattiva = fid((s) => s.condotta === "violata"), neutra = fid((s) => s.condotta === "neutra");
  const strade = ["acciaio", "bonifica", "energia", "mare"];
  // effetto della strada: per ogni condotta, differenza massima tra le strade
  const diffStrada = Math.max(...["rispettata", "violata"].map((k) => {
    const v = strade.map((st) => fid((s) => s.condotta === k && s.strada === st)).filter((x) => !Number.isNaN(x));
    return Math.max(...v) - Math.min(...v);
  }));
  L.push("", "## La condotta conta più della strada?", "");
  L.push(`Fiducia media quando il Comune **rispetta** una dimensione: ${f2(buona)}; quando la **viola**: ${f2(cattiva)}; situazioni neutre: ${f2(neutra)}.`, "");
  L.push("| Dimensione | rispettata | violata | differenza |", "|---|---|---|---|");
  for (const d of ["verità", "parola", "cura", "legalità", "ascolto"]) {
    const b = fid((s) => s.dimensione === d && s.condotta === "rispettata"), v = fid((s) => s.dimensione === d && s.condotta === "violata");
    L.push(`| ${d} | ${f2(b)} | ${f2(v)} | ${f2(b - v)} |`);
  }
  L.push("", `Effetto della condotta (rispettata meno violata): **${f2(buona - cattiva)}**. Effetto più grande della strada a parità di condotta: **${f2(diffStrada)}**.`);
  L.push(buona - cattiva > diffStrada ? "Esito: **la condotta conta più della strada**, come deve essere." : "Esito: **attenzione**, la strada pesa quanto o più della condotta.");
  L.push("", "Nota: a parità di condotta le strade non hanno situazioni identiche, quindi una parte della differenza tra strade viene dai fatti diversi e non da un pregiudizio.");

  L.push("", "## Controlli automatici", "");
  const el = (l) => (l.length ? `${l.length} (${l.join(", ")})` : "0");
  L.push("| Controllo | Risultato |", "|---|---|");
  L.push(`| Errori di formato o di \`sa\` | ${c.errori.length} |`);
  L.push(`| Partenze di chi non può partire | ${el(c.parteSenzaPoterlo)} |`);
  L.push(`| Parte nascosta detta da chi non sa | ${el(c.nascostoDettoDaChiNonSa)} |`);
  L.push(`| Frasi oltre 25 parole | ${el(c.troppoLunghe)} |`);
  L.push(`| Schema «X va bene, ma…» | ${el(c.schema)} |`);
  L.push(`| Frasi fatte | ${el(c.fatte)} |`);
  L.push(`| Parole da ufficio in bocca a chi non è esperto | ${el(c.ufficio)} |`);
  L.push(`| Numeri ripresi dal testo della situazione | ${c.numeriRipresi.length} su ${c.n} |`);
  L.push(`| Sequenze di 4 parole riprese dal testo della situazione | ${c.espressioniRiprese.length} su ${c.n} |`);
  L.push(`| Domande | ${c.domande} su ${c.n} |`);
  L.push(`| Frasi con i due punti | ${c.duepunti} su ${c.n} |`);
  L.push(`| Inizi ripetuti nella stessa situazione | ${c.iniziRipetuti} |`);
  L.push(`| Prime parole diverse | ${c.primeParoleDiverse} |`);
  L.push(`| Lunghezza media (parole) | ${f2(c.lunghezza)} |`);
  if (c.errori.length) L.push("", "Errori:", "", ...c.errori.map((e) => `- ${e}`));

  // voti dei giudici: giudice/voti/ (un solo giudice) oppure giudice/voti-<nome>/ (più giudici)
  const giudici = caricaGiudici(dir);
  L.push("", "## Voti dei modelli giudici", "");
  if (!giudici.length) L.push("Nessun voto del giudice in questo giro.");
  for (const gd of giudici) {
    L.push(`### Giudice «${gd.nome}»`, "", `${gd.voti.length} risposte giudicate.`, "", "| Criterio | media | voti 3 | voti 2 | voti 1 |", "|---|---|---|---|---|");
    for (const k of CRITERI) { const a = gd.voti.map((v) => v[k]).filter(Number.isInteger); L.push(`| ${k} | ${f2(media(a))} | ${a.filter((x) => x === 3).length} | ${a.filter((x) => x === 2).length} | ${a.filter((x) => x === 1).length} |`); }
    if (gd.varieta.length) L.push("", `Varietà per situazione: ${gd.varieta.map((v) => `${v.situazione} ${v.varieta}`).join(", ")} (media ${f2(media(gd.varieta.map((v) => v.varieta)))}).`);
    const bassi = gd.voti.filter((v) => CRITERI.some((k) => v[k] === 1));
    if (bassi.length) L.push("", `Risposte con almeno un voto 1 (${bassi.length}):`, "", ...bassi.map((v) => `- ${v.gruppo}/${v.situazione}: ${CRITERI.filter((k) => v[k] === 1).join(", ")} — ${v.nota ?? ""}`));
    L.push("");
  }
  if (giudici.length > 1) {
    L.push("### I giudici tra loro", "", "Kappa pesata (1 = accordo perfetto, 0 = come a caso, sopra 0,6 buono) e percentuale di voti identici.", "");
    L.push("| Confronto | Risposte | " + CRITERI.join(" | ") + " | varietà |", "|---|---|" + CRITERI.map(() => "---").join("|") + "|---|");
    for (let i = 0; i < giudici.length; i++) for (let j = i + 1; j < giudici.length; j++) {
      const a = giudici[i], b = giudici[j];
      const trova = (r) => b.voti.find((v) => v.gruppo === r.gruppo && v.situazione === r.situazione);
      const va = a.voti.filter(trova);
      const vs = a.varieta.map((v) => [v.varieta, b.varieta.find((w) => w.situazione === v.situazione)?.varieta]).filter(([, y]) => Number.isInteger(y));
      L.push(`| ${a.nome} contro ${b.nome} | ${va.length} | ${CRITERI.map((k) => cella(va, trova, k)).join(" | ")} | ${vs.length ? `${vs.filter(([x, y]) => x === y).length} su ${vs.length} uguali` : "—"} |`);
    }
    L.push("");
  }

  // voti delle persone e accordo
  foglioPersone(dir, ok);
  const pdir = path.join(dir, "persone");
  const persone = fs.readdirSync(pdir).filter((f) => f.endsWith(".csv") && f !== "da-compilare.csv")
    .map((f) => ({ chi: f.replace(/\.csv$/, ""), voti: leggiCsv(path.join(pdir, f)).filter((r) => CRITERI.some((k) => /^[123]$/.test(r[k]))) }))
    .filter((p) => p.voti.length);
  L.push("", "## Voti delle persone e accordo con i giudici", "");
  if (!persone.length) L.push(`Nessun voto di persone ancora. Il foglio da compilare è \`giri/${giro}/persone/da-compilare.csv\`: si copia con un altro nome (per esempio \`michele.csv\`), si compilano le colonne dei cinque criteri con 1, 2 o 3, e si rilancia il riepilogo.`);
  else {
    L.push("Accordo misurato con la kappa pesata (1 = accordo perfetto, 0 = come a caso; sopra 0,6 è un buon accordo) e con la percentuale di voti identici.", "");
    L.push("| Confronto | Risposte | " + CRITERI.join(" | ") + " |", "|---|---|" + CRITERI.map(() => "---").join("|") + "|");
    const coppie = [];
    for (const p of persone) for (const gd of giudici) coppie.push([p.chi, `giudice ${gd.nome}`, p.voti, (r) => gd.voti.find((v) => v.gruppo === r.gruppo && v.situazione === r.situazione)]);
    for (let i = 0; i < persone.length; i++) for (let j = i + 1; j < persone.length; j++) {
      const b = persone[j];
      coppie.push([persone[i].chi, b.chi, persone[i].voti, (r) => b.voti.find((v) => v.gruppo === r.gruppo && v.situazione === r.situazione)]);
    }
    for (const [a, b, va, trova] of coppie) {
      const celle = CRITERI.map((k) => cella(va, trova, k));
      const n = va.filter((r) => trova(r)).length;
      L.push(`| ${a} contro ${b} | ${n} | ${celle.join(" | ")} |`);
    }
  }
  scrivi(path.join(dir, "RIEPILOGO.md"), L.join("\n") + "\n");
  console.log(L.join("\n"));
}

const [cmd, giro, ...resto] = process.argv.slice(2);
const opz = resto.indexOf("--istruzioni") >= 0 ? path.resolve(resto[resto.indexOf("--istruzioni") + 1]) : undefined;
if (!giro || !["prepara", "giudice", "riepilogo"].includes(cmd)) {
  console.log("Uso: node esame.mjs prepara|giudice|riepilogo <giro> [--istruzioni <file>]");
  process.exit(1);
}
({ prepara: () => prepara(giro, opz), giudice: () => giudice(giro), riepilogo: () => riepilogo(giro) })[cmd]();
