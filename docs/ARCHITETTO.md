# Consegne per l'architetto

A che punto siamo e come si lavora. Aggiornato il **22 dicembre 2026**. Le regole sono in
[`CLAUDE.md`](../CLAUDE.md), le decisioni in [`DECISIONI.md`](DECISIONI.md), i lavori aperti in
[`TASKS.md`](TASKS.md). La versione precedente di questo file, con la storia fino a novembre, resta
nella storia di Git (commit `287e3ac`).

## 1. Ruoli

- **Michele** è il direttore: decide che cosa il gioco dice e come appare (testi, tono, grafica,
  nomi, pubblico), i costi e i rapporti con l'esterno.
- **L'architetto** (Opus 5.6, D46) decide architettura, ordine dei lavori, criteri di accettazione e
  bilanciamento. Scrive lo scheletro del nuovo gioco, il cervello dei cittadini e le parti di
  giudizio.
- **Il revisore** (Sonnet 5.6, D46) rivede il codice dell'architetto in sola lettura.
- **L'esecutore** fa le parti definite, con una scheda; lo rivede l'architetto.
- **Istruttore e analista** lavorano nei rami `ricerca/`.

Con Michele si parla in italiano, senza gergo, partendo dalla conclusione. Si dice che cosa si è
verificato e che cosa è stato solo riferito. Su ciò che decide lui si propone con una raccomandazione
e si aspetta la risposta.

## 2. Metodo

1. **Scheda** in `TASKS.md`: ramo, file, che cosa fare, «finita quando» verificabile.
2. **Lavoro** in una copia dentro `lavoro/`, su un ramo. Prima di ogni correzione, un test che
   mostra il difetto.
3. **Prova inversa:** si rimette l'errore e si controlla che un test cada.
4. **Revisione del codice.** Al revisore si danno copia, commit e domande precise, non le conclusioni.
   I difetti gravi che trova si riproducono prima di correggerli.
5. **Clone pulito:** installazione, tipi, `pnpm test`, `pnpm test:lungo`; `pnpm balance` se cambia il
   motore; verifica nel browser se cambia l'interfaccia. Le prove pesanti non girano insieme alle
   misure di fluidità.
6. **Sì di Michele**, poi unione in avanti veloce, invio e controllo che la pubblicazione riesca.
7. **Resoconto:** che cosa cambia per chi gioca, che cosa è verificato, che cosa deve decidere.

Quando un criterio contraddice un vincolo, si spiega il conflitto. Quando un esperimento smentisce
un'ipotesi, ha ragione l'esperimento.

**Lezione di dicembre.** Per giorni i «NO» di fluidità sul PC sono stati spiegati con «il computer è
occupato». Nessuno aveva guardato quale scheda video disegnasse: era la integrata. E mentre la mappa
cresceva, la domanda più importante, se il gioco diverte, è rimasta senza risposta (D47).

## 3. Stato

| Tappa | Contenuto | Stato |
| --- | --- | --- |
| 0 | Regole | Fatta il 30 novembre |
| 1 | Fondamenta di `apps/citta` | In `main` e in anteprima. La città nuova (C4a-C4e) è finita il 16 dicembre, ma vive a sé con `?mappa=gioco`: il nuovo gioco usa ancora la mappa isometrica |
| 2 | Cuore giocabile | Piano approvato il 22 dicembre (`TASKS.md`, T2). M1 e C5 sono in `main`; T2a (la partita sulla città nuova, `?citta=nuova`) è chiusa; in corso T2b, si costruisce. Poi la prova 1 di Michele |
| 3 | Tutti i quartieri nel motore | Dati dell'analista pronti nel ramo `ricerca/dati-citta` (ultimo lavoro 22 dicembre: 56 luoghi, bonifiche, autobus rapidi), da portare nel motore |
| 4 | Cittadini che ragionano | Profili ed esame nel ramo `ricerca/cervello-cittadini` (ultimo lavoro 30 novembre). `packages/voices` è vuoto, il server non esiste |
| 5-7 | Tutta la città, finale, lancio | Dopo |

**Che cosa ha già il motore:** turno annuale, sei lotti, progetti a fasi, scorciatoie, economia,
lavoro, morale, dilemmi, politiche, Consiglio a regole, spiegazioni.

**Che cosa gli manca per la tappa 2:** aree di quartiere, accelerazione dei lavori, ascolto saltato,
interventi rapidi, anteprima di vantaggi e svantaggi per quartiere, popolazione che cambia, gruppi di
cittadini a regole, primo capitolo con i traguardi.

**Gioco attuale** (`apps/game`): online, solo correzioni urgenti, lo sostituisce il nuovo alla tappa 7.

## 4. Misure di riferimento

| Che cosa | Valore | Quando |
| --- | --- | --- |
| Telefono di Michele, città nuova, cinque viste | 90 immagini al secondo, 95° percentile 12,1-12,6 ms | 16 dicembre |
| Telefono di Michele, città nuova dopo C5, sette viste | 88-90 immagini al secondo, 95° percentile 11,7-12,3 ms | 22 dicembre |
| PC di Michele, Intel HD 630, livello leggero (C5): lontano, uliveti, lungomare | 46, 60, 47 immagini al secondo | 22 dicembre |
| PC di Michele, GTX 1050, livello PC (C5), stesse viste | 60 in tutte e tre | 22 dicembre |
| Test | 867 brevi, 58 lunghi | 22 dicembre |

Il browser di prova usa da solo la scheda integrata; con `--force_high_performance_gpu` usa la
dedicata. Le prime misure del 22 dicembre (24-29 e 33 sulla Intel) non valgono: la mappa pubblicata era
aperta in Chrome e occupava la stessa scheda. La verifica ora controlla prima scheda e processore.

**Obiettivi di bilanciamento**, su 1.000 partite per bot (arrivo al 2127): Blu 40-70%; Red 15-45%;
casuale 30-60%; ognuna delle quattro strade 40-80%, con non più di 25 punti tra migliore e peggiore;
prudente 40-70%; nessuna azione 0-10%, con dissesto mediano tra 2045 e 2065. Blu meglio di Red; le
scelte scorrette convengono subito e costano dopo; almeno una partita Red su venti finisce con la
città che si volta. Dopo M1 sono tutti rispettati: Blu 64%, Red 17%, casuale 36%, strade 49-67%,
prudente 43%, nessuna azione 1%. L'equilibrio però è fragile: vedi `BILANCIAMENTO.md`.

## 5. Cose da tenere d'occhio

- Quasi tutti i numeri di gioco sono **stime dichiarate**, compresi i fondi di partenza. Prima di una
  ricerca o del lancio servono fonti (analista).
- Livello del mare, verde, appartenenza e indotto oggi non cambiano nulla nel motore. Il Consiglio
  non si rinnova e non propone mai scorciatoie.
- Consenso e archivio anonimo non esistono: nessuna partita si raccoglie.
- Il disco e la memoria del PC di Michele sono spesso quasi pieni: non lanciare insieme prove pesanti.
- `lavoro/` contiene molte copie vecchie. Si cancellano solo con il sì di Michele.
- `three` è alla 0.169, l'ultima è la 0.188: si aggiorna con una scheda sua, non di passaggio.

## 6. Che cosa chiedere a Michele quando prova il gioco

Dove si è sentito perso, su quale scelta ha esitato, quando si è annoiato, se la mappa gli sembra
Taranto. I bot dicono se i numeri tornano, non se il gioco si capisce.

## 7. Strumenti

- **Skill per i giochi:** prima di una decisione grafica o di gioco si passa da `router` e nella
  scheda si scrive quali skill si sono lette. Le guide sono per three.js r187, noi usiamo la 0.169.
- **Higgsfield:** solo dopo il sì di Michele sul costo; ogni immagine ha la sua riga in `FONTI.md`.
- **Chiavi** solo in `.env`.
