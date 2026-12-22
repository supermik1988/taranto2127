# TARANTO2127 — regole per gli agenti

Prima di toccare qualsiasi cosa leggi questo file, la tabella di `docs/DECISIONI.md` e la scheda del
tuo task in `docs/TASKS.md`. Per il nuovo gioco leggi anche
`docs/superpowers/specs/2026-11-30-nuovo-gioco-design.md` (il **documento di progetto**), approvato
da Michele il 30 novembre 2026. Lo stato dei lavori è in `docs/ARCHITETTO.md`. Se due documenti si
contraddicono, vale la decisione più recente di `docs/DECISIONI.md`.

Le regole valgono per tutto il progetto. L'unica eccezione è `apps/game`, il gioco online: finché
Michele non approva la sostituzione, schermo (regola 9) e ritmo dell'orologio (regola 10) restano
quelli di oggi.

## Cos'è

Costruttore di città civico, nel browser, desktop e mobile. Il giocatore trasforma
sulla mappa intere aree della città. È la
coscienza di Taranto e accompagna la città per 100 anni (2027-2127) dopo la
chiusura dello stabilimento siderurgico ILSIDER (nome inventato). Un contatore
morale Red/Blu misura *come* il giocatore governa, mai *quale* futuro sceglie.
Pubblico: la cittadinanza e le scuole, dalle medie all'università (D45). Scopo: far nascere
dibattito.

## Moduli e confini

| Cartella | Contenuto | Chi ci lavora |
| --- | --- | --- |
| `packages/sim` | stato, turno, regole, popolazione, proteste, effetti ritardati, morale | architetto; parti definite all'esecutore |
| `packages/city-map` | le mappe 3D, da importare per sottopercorsi: `gioco/` è la città nuova, `iso/` quella del gioco attuale | architetto |
| `packages/web-compat` | browser minimi e sostituti delle funzioni recenti, comuni ai due giochi | architetto |
| `packages/agents` | cervello di riserva a regole, chi sa le notizie, ricambio dei gruppi, consiglio | architetto |
| `packages/content` | quartieri, aree, progetti, dilemmi, gruppi, coefficienti, con fonti | esecutore; i testi li approva Michele |
| `packages/voices` | formato, istruzioni e controllo delle risposte del modello | architetto |
| `apps/server` (da creare, tappa 4) | passaggio verso il modello linguistico, tetto di spesa | architetto |
| `apps/citta` | il nuovo gioco (React + three.js); online è l'anteprima | architetto per lo scheletro; parti definite all'esecutore |
| `apps/game` | gioco online attuale (React + three.js) | solo correzioni urgenti, con una scheda |
| `tools/balance` | bot che giocano partite senza grafica | esecutore |
| `tools/play` | partita dal terminale | esecutore |
| `tools/geo` | prepara i dati geografici della città per `packages/content/geo/citta` | architetto |
| `ricerca/dati` (ramo `ricerca/dati-citta`) | dati reali della città | analista dei dati |
| `ricerca/cittadini` (ramo `ricerca/cervello-cittadini`) | profili, istruzioni ed esame dei cittadini | istruttore |

Un agente modifica solo le proprie cartelle. Se serve altro, apre una richiesta.

## Regole che non si discutono

1. **Solo `packages/sim` modifica lo stato della città.** Interfaccia e voci lo leggono.
2. **Il modello linguistico decide solo tra valori ammessi.** Per i gruppi di cittadini sceglie
   le decisioni previste dal formato e scrive le frasi. Numeri ed esiti li calcola il motore. Non
   tocca mai il contatore morale. Se non risponde, o la risposta non è valida, decide la riserva
   a regole.
3. **Determinismo.** Stesso seme, stesse azioni e stesse reazioni registrate, con le stesse
   versioni delle regole, danno la stessa partita. Vietati
   il caso e l'orologio (`Math.random()`, `Date.now()`, `new Date()`, `performance.now()`) in `sim` e
   `agents`: usa il generatore in `sim/rng`.
4. **I numeri di gioco e di stile stanno nei dati.** Coefficienti, soglie, durate, costi, colori e
   misure della città in `packages/content`. I dettagli tecnici del disegno (tolleranze, passi di
   calcolo, valori degli shader) possono stare nel codice, con un nome che li spiega.
5. **Il contatore morale non giudica le strade di riconversione.** Nessuna leva
   (acciaio, bonifica, energia, mare) ha un peso morale in sé. Lo hanno solo le
   cinque dimensioni: verità, parola, cura, legalità, ascolto.
6. **Tutto inventato tranne i luoghi.** Quartieri e geografia reali; persone,
   sigle, aziende e stabilimento inventati. Mai nominare persone reali.
7. **Ogni dato reale ha una fonte** annotata nel campo `fonte` del file di dati.
8. **Tono.** Il tema tocca malattie e lutti veri: sobrio, mai morti "a punteggio".
9. **Prima il PC, poi il telefono in orizzontale** (D44). Si progetta per mouse, rotellina e
   tastiera; ogni schermata deve funzionare anche sul telefono in orizzontale da 640 × 300 px. Sul
   telefono, in verticale, appare «Gira il telefono». **Fluidità minima: 30 immagini al secondo**
   mentre si sposta la mappa, sul telefono di Michele e su un PC con grafica integrata (D48).
10. **Tempi realistici, orologio veloce.** Un turno è un anno e dura 36 secondi (valore di
    partenza, nei dati). Ogni progetto attraversa fasi con durate prese dai dati, con una fonte
    o come stima dichiarata. Pagare per accelerare non scende sotto la durata minima; saltare
    fasi o ascolto pesa verso Red. Gli effetti di un progetto arrivano solo con l'esercizio,
    tranne i posti di lavoro del cantiere. Le persone possono reagire prima.
11. **Il contratto** tra motore e interfaccia è `packages/sim/src/state.ts`. Si
    cambia solo con l'approvazione dell'architetto.
12. **Spesa.** Il cervello dei cittadini costa al massimo 30 € al mese, poi decide la riserva. Il
    gioco pubblico non usa mai l'abbonamento di Michele. Ogni altra spesa richiede prima il suo
    sì. Nel gioco non ci sono mai soldi veri.
13. **Ispirazione, non copia.** Nessun nome, personaggio, immagine, livello o schermata di
    altri giochi.
14. **Nessuna raccolta di partite** finché non esistono il consenso e l'archivio anonimo.

## Lavorare

- **Prima si prova se diverte** (D47). La grafica aspetta, tranne ciò che serve alla scheda aperta.
- Ogni task ha una scheda in `docs/TASKS.md`, con i file che può toccare: non uscire da quelli. Una
  scelta fuori scheda si scrive nella scheda prima di eseguirla.
- Un ramo per task. Si lavora in una copia dentro `lavoro/`, mai nella cartella principale.
- **Chi scrive non approva il proprio lavoro.** Il codice dell'architetto lo rivede Sonnet 5.6, quello
  dell'esecutore l'architetto (D46). I soli documenti non hanno bisogno di revisione.
- Si unisce in `main`, e si pubblica, solo con i test verdi su un clone pulito e con il sì di Michele.
- **Un difetto corretto porta un test** che con il codice vecchio fallisce.
- **Si riferisce ciò che si è misurato.** Le misure sul PC dicono quale scheda video ha disegnato. Una
  spiegazione non provata si chiama ipotesi.
- Comandi, con `corepack` davanti: `pnpm install`, `pnpm test` (sotto il minuto a computer libero),
  `pnpm test:lungo` (prove lunghe, eseguite anche da GitHub), `pnpm typecheck`,
  `pnpm balance -- --partite 1000`. Verifica nel browser: `pnpm --filter @taranto2127/citta verifica`.
- Testi di gioco e documentazione in italiano; nomi nel codice in inglese (`iso/` resta com'è).
- Le chiavi stanno solo in `.env`, che Git ignora. Mai una chiave, un voto o una nota di una persona
  nel codice o in un commit.
- Le schermate delle verifiche non entrano nel repository, tranne quelle citate in
  `docs/grafica-elementi.json` e quelle del nuovo gioco in `docs/schermate/tappa1/`.
- A fine task: cosa hai fatto, cosa hai verificato, cosa resta aperto.
