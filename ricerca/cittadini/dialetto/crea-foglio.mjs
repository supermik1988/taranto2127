// Compone il foglio di lettura per i tarantini dalle frasi di un giro.
// Uso: node crea-foglio.mjs ../prototipo-3/giro-3   → scrive foglio-lettura.md e foglio-lettura.csv
// Sceglie le frasi che contengono voci del glossario, due per i gruppi «dialetto», una per i «misto», più qualche
// frase in italiano dei gruppi «misto» e «dialetto» come controllo (per vedere se chi legge
// distingue).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qui = path.dirname(fileURLToPath(import.meta.url));
const giro = path.resolve(process.argv[2] ?? path.join(qui, "..", "prototipo-3", "giro-3"));
const dati = JSON.parse(fs.readFileSync(path.join(qui, "..", "prototipo-3", "gruppi.json"), "utf8"));
const voci = JSON.parse(fs.readFileSync(path.join(qui, "glossario.json"), "utf8")).voci.map((v) => v.forma);
const gruppi = Object.fromEntries(Object.values(dati.quartieri).flatMap((q) => q.gruppi.map((g) => [g.id, { ...g, quartiere: q.nome }])));
const norm = (t) => t.replace(/[’‘]/g, "'").toLowerCase();
const conDialetto = (x) => voci.some((v) => norm(x.frase).includes(v.toLowerCase()));

const risposte = fs.readdirSync(giro).filter((f) => /^risposte_.*\.json$/.test(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(giro, f), "utf8")));

const scelte = [];
for (const id of Object.keys(gruppi)) {
  const g = gruppi[id];
  if (g.parla === "italiano") continue;
  const sue = risposte.filter((x) => x.gruppo === id);
  scelte.push(...sue.filter(conDialetto).slice(0, g.parla === "dialetto" ? 2 : 1));
}
// controllo: una frase tutta in italiano ogni cinque, dagli stessi gruppi
const controlli = risposte.filter((x) => gruppi[x.gruppo].parla !== "italiano" && !conDialetto(x));
for (let i = 0; i < Math.ceil(scelte.length / 5) && i < controlli.length; i++) scelte.push(controlli[(i * 7) % controlli.length]);
// ordine stabile ma mescolato, così chi legge non vede le frasi raggruppate per quartiere
scelte.sort((a, b) => ((a.gruppo + a.situazione).split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7)) -
  ((b.gruppo + b.situazione).split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7)));

const M = [];
M.push("# Foglio di lettura — frasi dei cittadini di TARANTO2127", "");
M.push("**Bozza da approvare da Michele prima di darlo a qualcuno.**", "");
M.push("## Per chi legge", "");
M.push("TARANTO2127 è un gioco sulla Taranto dei prossimi cento anni. Nel gioco parlano gruppi di");
M.push("cittadini **inventati** di vari quartieri. Alcuni usano qualche parola di tarantino. Ti chiediamo");
M.push("se queste frasi suonano come le direbbe davvero una persona di quel quartiere.", "");
M.push("Per ogni frase segna una sola casella:", "");
M.push("- **suona vero**: una persona così potrebbe dirla proprio così;");
M.push("- **suona strano**: si capisce, ma nessuno la direbbe così;");
M.push("- **è sbagliato**: la parola o la frase in tarantino è sbagliata, o offende.", "");
M.push("Se puoi, scrivi come la diresti tu. Non c'è una risposta giusta: conta il tuo orecchio.", "");
M.push("## Consenso (da far firmare prima di compilare)", "");
M.push("Accetto che i miei giudizi e le mie correzioni siano usati per il gioco TARANTO2127 e per");
M.push("uno studio sul gioco. Non scrivo il mio nome su questo foglio. I fogli vengono conservati da");
M.push("Michele; nel repository pubblico del progetto entrano solo i giudizi, senza niente che permetta");
M.push("di riconoscermi. Posso ritirare il mio foglio in qualsiasi momento chiedendolo a Michele.", "");
M.push("Firma (su un foglio a parte, conservato separato da questo): ____________________", "");
M.push("## Chi legge (facoltativo)", "");
M.push("- Quartiere o paese dove sei cresciuto/a: ____________________");
M.push("- Fascia d'età: [ ] meno di 30  [ ] 30-49  [ ] 50-69  [ ] 70 e più");
M.push("- Il tarantino lo parli: [ ] ogni giorno  [ ] a volte  [ ] lo capisco ma non lo parlo  [ ] no", "");
M.push("## Le frasi", "");
scelte.forEach((x, i) => {
  const g = gruppi[x.gruppo];
  M.push(`### ${i + 1}. ${g.quartiere} — ${g.nome}`);
  M.push(`*Chi parla: ${g.eta} anni, ${g.lavoro}.*`, "");
  M.push(`> ${x.frase}`, "");
  if (x.italiano && x.italiano !== x.frase) M.push(`In italiano: ${x.italiano}`, "");
  M.push("[ ] suona vero   [ ] suona strano   [ ] è sbagliato", "");
  M.push("Come la diresti tu: ______________________________________________", "");
});
fs.writeFileSync(path.join(qui, "foglio-lettura.md"), M.join("\n"));

const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
const csv = [["n", "codice", "quartiere", "chi_parla", "parla", "frase", "italiano", "giudizio (vero/strano/sbagliato)", "correzione"].map(q).join(",")];
scelte.forEach((x, i) => {
  const g = gruppi[x.gruppo];
  csv.push([i + 1, `${x.gruppo}/${x.situazione}`, g.quartiere, `${g.eta} anni, ${g.lavoro}`, g.parla, x.frase, x.italiano, "", ""].map(q).join(","));
});
fs.writeFileSync(path.join(qui, "foglio-lettura.csv"), "﻿" + csv.join("\n") + "\n");
console.log(`frasi nel foglio: ${scelte.length} (di cui controlli in italiano: ${scelte.filter((x) => !conDialetto(x)).length})`);
