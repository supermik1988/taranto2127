// Prepara i pacchetti da dare al modello, uno per quartiere.
// Calcola `sa` con una regola fissa, così il modello non deve indovinarlo.
//
// Regola di `sa` (vedi BRIEF.md):
//   1. se la situazione è visibile a tutti, sa = true;
//   2. altrimenti sa = true se il gruppo prende notizie da almeno una delle fonti della situazione;
//   3. altrimenti sa = true se uno dei gruppi in `sente_da` la sa per la regola 2
//      (un solo passaggio: chi l'ha saputo a voce non la ripete ad altri);
//   4. altrimenti sa = false.
//
// Uso: node prepara.mjs   (scrive pacchetti/<quartiere>.json)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qui = path.dirname(fileURLToPath(import.meta.url));
const dati = JSON.parse(fs.readFileSync(path.join(qui, "gruppi.json"), "utf8"));

const tutti = Object.values(dati.quartieri).flatMap((q) => q.gruppi);
const perId = Object.fromEntries(tutti.map((g) => [g.id, g]));

for (const g of tutti) {
  for (const c of g.canali) if (!dati.canali_ammessi.includes(c)) throw new Error(`${g.id}: canale sconosciuto ${c}`);
  for (const s of g.sente_da) if (!perId[s.da]) throw new Error(`${g.id}: sente_da ${s.da} non esiste`);
}

const diretto = (g, s) => s.fonti === "tutti" || g.canali.some((c) => s.fonti.includes(c));

export function calcolaSa(g, s) {
  if (diretto(g, s)) return { sa: true, come: s.fonti === "tutti" ? "visibile a tutti" : "fonte diretta: " + g.canali.filter((c) => s.fonti.includes(c)).join(", ") };
  const ponte = g.sente_da.find((x) => diretto(perId[x.da], s));
  if (ponte) return { sa: true, come: `glielo riporta ${ponte.da}: ${ponte.perche}` };
  return { sa: false, come: "nessuna fonte e nessuno che glielo riporti" };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const out = path.join(qui, "pacchetti");
  fs.mkdirSync(out, { recursive: true });
  const riepilogo = {};
  for (const [qid, q] of Object.entries(dati.quartieri)) {
    const situazioni = dati.situazioni.map((s) => ({
      id: s.id,
      titolo: s.titolo,
      visibile: s.visibile,
      nascosto: s.nascosto,
      chi_sa: Object.fromEntries(q.gruppi.map((g) => [g.id, calcolaSa(g, s).sa])),
    }));
    const glossarioFile = path.join(qui, "..", "dialetto", "glossario.json");
    const glossario = fs.existsSync(glossarioFile)
      ? JSON.parse(fs.readFileSync(glossarioFile, "utf8")).voci.map(({ forma, significato, tipo }) => ({ forma, significato, tipo }))
      : undefined;
    const pacchetto = { quartiere: q.nome, contesto: q.contesto, gruppi: q.gruppi, situazioni, glossario };
    fs.writeFileSync(path.join(out, qid + ".json"), JSON.stringify(pacchetto, null, 1) + "\n");
    for (const s of dati.situazioni) {
      for (const g of q.gruppi) {
        const r = calcolaSa(g, s);
        if (s.nascosto) (riepilogo[s.id] ??= []).push(`${g.id} ${r.sa ? "sa" : "non sa"} (${r.come})`);
      }
    }
  }
  for (const [sid, righe] of Object.entries(riepilogo)) {
    console.log(`${sid}: sanno ${righe.filter((r) => /^\w+ sa \(/.test(r)).length} gruppi su ${righe.length}`);
    for (const r of righe) console.log("  " + r);
  }
}
