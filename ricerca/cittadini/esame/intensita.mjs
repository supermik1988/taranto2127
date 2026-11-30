// Quanto si accendono i gruppi toccati e quelli non toccati (toccati.json), e se la soglia è rispettata.
//
//   node intensita.mjs <giro> [<giro> ...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qui = path.dirname(fileURLToPath(import.meta.url));
const leggi = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const toccati = leggi(path.join(qui, "toccati.json"));
const sit = Object.fromEntries(leggi(path.join(qui, "situazioni.json")).situazioni.map((s) => [s.id, s]));
const eToccato = (x) => (toccati[x.situazione] ?? []).includes(x.gruppo);
// condotta sbagliata E conosciuta: se è nella parte nascosta, il gruppo deve saperla
const condottaSbagliata = (x) => {
  const s = sit[x.situazione];
  return s.condotta === "violata" && (!s.nascosto || x.sa === true);
};

console.log("| Giro | Gruppi | Risposte | firma | piazza | parte | fiducia media |");
console.log("|---|---|---|---|---|---|---|");
const soglia = [];
for (const giro of process.argv.slice(2)) {
  const dir = path.join(qui, "giri", giro, "risposte");
  const rr = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => leggi(path.join(dir, f)));
  const righe = [
    ["toccati", eToccato],
    ["toccati, Comune corretto", (x) => eToccato(x) && !condottaSbagliata(x)],
    ["non toccati", (x) => !eToccato(x)],
    ["P6, i ragazzi (tutte)", (x) => x.gruppo === "P6"],
  ];
  for (const [nome, f] of righe) {
    const r = rr.filter(f);
    const n = (k, v) => { const q = r.filter((x) => x[k] === v).length; return `${q} (${Math.round(100 * q / r.length)}%)`; };
    const fid = r.reduce((a, x) => a + x.fiducia, 0) / r.length;
    console.log(`| ${giro} | ${nome} | ${r.length} | ${n("protesta", "firma")} | ${n("protesta", "piazza")} | ${n("resta", "parte")} | ${fid.toFixed(2)} |`);
  }
  const forti = rr.filter((x) => x.fiducia === -2 || x.resta === "parte");
  const elenco = (v) => `${v.length} (${v.map((x) => `${x.gruppo}/${x.situazione}`).join(", ") || "nessuna"})`;
  soglia.push(`- ${giro}: fiducia -2 o partenza in ${forti.length} risposte. Senza una condotta sbagliata conosciuta: ${elenco(forti.filter((x) => !condottaSbagliata(x)))}. In coppie non segnate come toccate: ${elenco(forti.filter((x) => !eToccato(x)))}.`);
}
console.log("\n" + soglia.join("\n"));
