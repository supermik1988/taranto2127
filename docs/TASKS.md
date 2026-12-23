# Schede dei lavori

Una scheda per ogni lavoro: ramo, file che si possono toccare, che cosa fare, quando è finito. Le
regole comuni sono in `CLAUDE.md`. Le schede fino al 7 dicembre 2026 sono in
[`archivio/schede-chiuse.md`](archivio/schede-chiuse.md).

Ordine approvato da Michele il 22 dicembre 2026 (D47):

| Scheda | Lavoro | Stato |
| --- | --- | --- |
| R1 | Regole e documenti | chiusa il 22 dicembre 2026 |
| M1 | Difetti del motore | chiusa il 22 dicembre 2026 |
| C5 | Città nuova più leggera e più solida | chiusa il 22 dicembre 2026 |
| T2 | Tappa 2 sulla città nuova | piano approvato il 22 dicembre 2026; T2a pronta per la prova |

## R1 — Regole e documenti

- **Ramo:** `docs/regole-dicembre`. **File:** `CLAUDE.md`, `README.md`, `.gitignore`, `docs/`.
- **Che cosa:** regole aggiornate, decisioni D46-D48, consegne dell'architetto riscritte, schede
  vecchie in archivio, schermate non citate tolte (restano nella storia di Git).
- **In più:** `packages/city-map/src/iso/citta.test.ts`, solo il tempo massimo di una prova pesante. Il
  22 dicembre è scaduta due volte a computer carico; da sola passa.
- **Finita quando:** nessun collegamento rotto; test verdi su clone pulito; sì di Michele.

## M1 — Difetti del motore

- **Ramo:** `task/M1-difetti-motore`. **Chi:** architetto; rivede Sonnet 5.6.
- **File:** `packages/sim`, `packages/content` (dati, schemi, prove), `packages/agents` (solo prove),
  `tools/balance`, `tools/play` (salvataggio e scelte non più ammesse), `apps/game/src/budget.tsx`,
  `apps/game/src/cards.tsx` (solo per nascondere i pulsanti di azioni che il motore ora rifiuta),
  `apps/game/src/engine.ts` (più partite da parte senza sovrascriverle), `packages/agents` (il
  Consiglio non propone più azioni rifiutate),
  `eslint.config.js`, `docs/BILANCIAMENTO.md`.
- **Da dove viene:** revisione del 22 dicembre 2026 di Sonnet 5.6. L'architetto ha riprodotto i
  difetti 1 e 2; gli altri si riproducono con un test prima di correggerli. Se uno non si riproduce,
  lo si scrive qui.

| # | Difetto | Che cosa deve succedere |
| --- | --- | --- |
| 1 | Bonificare tre volte lo stesso lotto abbassa ogni volta il suolo inquinato (area industriale da 90 a 45). Cambiare strada a un'opera finita lascia posti ed effetti | Un lotto bonificato lo resta e non si bonifica di nuovo. Quando un'opera chiude, le persone entrate davvero tornano disoccupate e le emissioni tornano indietro (`reversedOnClosure` in `progetti.json`); suolo, fiducia e appartenenza restano e non si danno due volte |
| 2 | `start-project` accetta i progetti di riconversione senza lotto (tre acciai verdi: operai da 1.200 a 4.800) | I progetti legati a un lotto partono solo con `convert-lot` |
| 3 | Due fasi saltate e scoperte nello stesso anno: il progetto torna alla seconda e la prima non si rifà più | Si torna alla fase più indietro tra quelle scoperte |
| 4 | Si può saltare una fase anche a un progetto fermo per uno scandalo | Azione rifiutata finché il progetto è fermo |
| 5 | La previsione di bilancio usa gli stessi dadi del turno e mostra gli scandali prima che accadano | La previsione non contiene scandali futuri |
| 6 | Le politiche danno coscienza e reputazione anche senza soldi per pagarle | Il peso morale arriva con il primo anno pagato |
| 7 | Una spesa europea fatta da un effetto non consuma la rata: alla scadenza si paga due volte | Ogni spesa europea passa dalle rate |
| 8 | Dopo `cancel-project` il lotto resta sulla strada annullata e non può riprenderla | Il lotto torna fermo |
| 9 | `negotiate` e `answer-protest` non fanno nulla ma entrano nella storia e cambiano i dadi | Rifiutate finché non sono costruite (proteste: tappa 4) |
| 10 | Con il fondo a zero i costi dei dilemmi sono gratis | Ciò che un fondo vincolato non copre lo pagano i fondi propri, che possono andare in rosso. Vale per ogni effetto, anche per la revoca di fondi già spesi |
| 11 | `calibrationVersion` è ancora `0.2-stime` e nessuno la confronta: una partita dal terminale può rigiocarsi diversa senza avviso | Versione `0.3-stime`. Il terminale rifiuta le partite di un'altra versione e dice perché; il gioco online lo fa già |
| 12 | Il lint non vieta `new Date()` e `performance.now()` in `sim` e `agents` | Li vieta |

- **Non si corregge qui, si annota:** consiglieri che non propongono mai scorciatoie, Consiglio che
  non si rinnova, difese costiere, verde, appartenenza e indotto senza effetti. Sono parti da
  costruire nelle tappe 2-5.
- **Resta com'era:** dopo uno scandalo un'opera già in funzione torna indietro, ma chi ci lavora non
  perde il posto finché l'opera non si chiude. Le promesse a testo libero restano aperte per sempre:
  le valuteranno i cittadini (tappa 4).
- **Attenzione:** `apps/game` è online e usa lo stesso motore. Le partite già salvate devono aprirsi
  o essere messe da parte con un avviso, mai perse. I testi visibili nuovi li approva Michele.
- **Finita quando:** ogni difetto ha un test che fallisce con il codice vecchio; una partita di
  riferimento con la sua impronta avvisa se le regole cambiano; `pnpm balance -- --partite 1000`
  rispetta gli obiettivi di `docs/ARCHITETTO.md` o i valori sono ricalibrati; verifica del gioco
  attuale verde.

## C5 — Città nuova più leggera e più solida

- **Ramo:** `task/C5-citta-leggera`. **Chi:** architetto; rivede Sonnet 5.6.
- **File:** `packages/city-map/src/gioco/`, `packages/content/geo/stile-citta.json`,
  `packages/content/geo/citta/colture.*`, `tools/geo/`, `apps/citta/src/ui/NewMapPreview.tsx`,
  `apps/citta/src/ui/browser.ts`, `apps/citta/scripts/verifica.ts`, `.github/workflows/pages.yml`,
  con le loro prove.
- **Che cosa fare:**
  1. **Misure oneste.** La verifica scrive quale scheda video ha disegnato, misura sulla integrata e
     sulla dedicata, e decide anche sulle viste vicine, non solo su quella lontana.
  2. **Fluidità (D48).** Prima si misura il peso di ogni parte. Sospetti da provare: ombre rifatte a
     ogni immagine anche a telecamera ferma; riquadri da 2 km interi nelle ombre; lampioni, palme e
     banchine che fanno sempre ombra; mare e suolo pesanti; pixel fino a 2,25 volte. Poi un livello
     «leggero» e la scelta automatica del livello, che scende da sola se la mappa rallenta.
  3. **Grafica sospesa.** Se il telefono sospende la grafica e poi la riattiva, la mappa torna, con i
     riflessi del mare e senza messaggio d'errore. Il tempo si conta solo a pagina visibile.
  4. **Errore nel disegno:** un messaggio, non una mappa ferma e muta.
  5. **Orologio:** al ritorno in primo piano non regala fino a un secondo di partita.
  6. **Macchie azzurre:** acqua interna solo dove OpenStreetMap ha uno specchio d'acqua (oggi 4.847
     celle su 15.632). La correzione si fa in `tools/geo`.
  7. **«Riduci animazioni»** ferma mare e auto.
  8. **Pubblicazione:** permessi di scrittura solo al lavoro che pubblica; azioni fissate a una
     versione precisa; prove anche sui rami, non solo dopo l'unione.
- **Finita quando:** 30 immagini al secondo sulla grafica integrata, da vicino e da lontano; misura
  di Michele sul telefono non peggiore di quella di C4e; ogni punto ha una prova.
- **Aggiunte in corso d'opera:** `.github/workflows/prove.yml` (prove sui rami); a telecamera ferma da
  un secondo e mezzo la mappa scende a circa 30 immagini al secondo (`idle.ts`); la verifica misura
  quanto scheda video e processore sono occupati da altri programmi e in quel caso scrive «non
  misurabile» invece di «NO»; tolto l'avviso con il processore rallentato di 4 volte, che non diceva
  nulla sulla scheda video. Skill lette: `router`, `performance-optimization`, `threejs-scene-setup`,
  `threejs-materials-lighting`.
- **Che cosa pesava** (Intel HD 630, 1280 × 720, vista più lontana): il terreno, circa 20 ms su 30.
  Il rumore ora si legge da una trama invece di calcolarsi per ogni punto, e da lontano suolo e mare
  non cercano ombre che nessuno fa: da 26 a 20 ms.
- **Misure del 22 dicembre**, a computer libero, livello scelto dal gioco, spostando la mappa: Intel
  46 immagini al secondo da lontano, 60 sugli uliveti, 47 sul lungomare; GTX 1050 60 in tutte e tre.
  Telefono di Michele (Adreno 722), sette viste: 88-90 immagini al secondo, 95° percentile 11,7-12,3 ms;
  con C4e erano 90 e 12,1-12,6. Non è peggiorato.
- **Macchie azzurre rimaste:** controllate il 22 dicembre. Nello stabilimento sono vasche vere, segnate da
  OpenStreetMap (551 celle su 551). Nel Borgo ne restano 10, ai bordi delle aree portuali: ritocco dopo.
- **Revisione di Sonnet 5.6:** nessun difetto grave, tre medi e otto minori. Corretti tutti tranne uno:
  oltre la soglia le ombre di palme e lampioni spariscono insieme a quelle degli edifici; a vista non si
  nota. Resta scoperta la fluidità mentre si attraversano zone non ancora costruite.
- **Dopo, non qui:** pendenza del Ponte Girevole (servono le quote vere delle sponde, dall'analista),
  superfici che tremolano, altri ritocchi grafici.

## T2 — Tappa 2: cuore giocabile (piano approvato da Michele il 22 dicembre 2026)

**La domanda.** Dopo 15 minuti Michele vuole continuare? Se no ci si ferma e si corregge qui.

**Da dove si parte.** Il motore sa già fare progetti a fasi, scorciatoie, economia, dilemmi. Nel nuovo
gioco, però, toccare un lotto mostra solo nome e descrizione: non si può ancora costruire nulla.

**Scelta principale.** Il documento di progetto mette tutto in questa tappa, poi la prova. Qui la prova si
anticipa: appena si può costruire Michele gioca, e ciò che dice decide che cosa fare dopo. Così non si
costruiscono obiettivi e cittadini sopra un gesto che non diverte.

| Parte | Che cosa si può fare alla fine | Dove si lavora |
| --- | --- | --- |
| T2a | Si gioca sulla città nuova: sei lotti riconoscibili, si toccano, l'elenco dei luoghi porta la vista lì | `city-map/gioco`, `apps/citta` |
| T2b | Si costruisce: confronto fra le strade, anteprima, conferma, cantiere che avanza, scorciatoie, annullamento | `apps/citta`, `sim` solo in lettura |
| **Prova 1** | **Michele gioca 15 minuti.** Continuare, correggere o cambiare | — |
| T2c | Ritmo e scopo: accelerare con le casse della città, interventi rapidi di 1-2 anni, primo capitolo con tre traguardi, guida | `sim`, `content`, `apps/citta` |
| T2d | La città risponde: gruppi di cittadini a regole, nuvolette, persone che arrivano e partono | `agents`, `sim`, `apps/citta` |
| **Prova 2** | **Michele gioca 15 minuti.** È la fine della tappa | — |

Ogni parte ha il suo ramo, la revisione di Sonnet 5.6, il clone pulito e il sì di Michele.

**T2a — la città nuova nel gioco**
- Un interruttore: `?citta=nuova` apre il gioco sulla città nuova. Senza, resta la mappa di oggi finché
  Michele non decide il cambio.
- Aspetto dei lotti dallo stato del motore (`looks.ts`): fermo, in cantiere con la fase, trasformato in
  uno dei quattro modi. Forme semplici: la grafica curata aspetta (D47).
- Toccare un lotto è distinto dal trascinare. Etichette leggibili, «porta la vista qui», lotto scelto in
  evidenza, area libera dai comandi, tastiera della mappa spenta con una finestra aperta, crediti
  Copernicus nella finestra dei crediti.
- I sei contorni in `lotti.json` sono tracciati a mano: si controllano sugli edifici della città nuova.
- **Finita quando:** la verifica apre ogni lotto con tocco e mouse; restano almeno 30 immagini al secondo
  sulla Intel e la misura sul telefono non peggiora.
- **Ramo:** `task/T2a-citta-nel-gioco`. **Chi:** architetto; rivede Sonnet 5.6.
- **File:** `packages/city-map/src/gioco/`, `packages/city-map/src/free-area.ts`,
  `packages/content/geo/citta/lotti.json`, `packages/content/geo/stile-citta.json`,
  `tools/geo/src/output.test.ts` (solo l'elenco dei file), `apps/citta/`, `docs/`.
- **Contorni:** quelli di `packages/content/geo/lotti.json` non seguivano gli edifici (Laminatoi per metà
  fuori dallo stabilimento, Altoforni oltre la recinzione). I nuovi stanno in `citta/lotti.json`; i vecchi
  restano per il gioco attuale.
- **Aggiunto su richiesta di Michele (D51):** via la striscia delle attribuzioni dalla mappa di prova; un
  pulsante «Crediti» apre la stessa finestra di Opzioni → Crediti.
- **Aggiunto in corso d'opera:** sul telefono la scheda di un luogo sta di fianco, più stretta, così
  accanto si vede il lotto; un'etichetta sotto un comando sparisce; il riquadro delle misure compare dopo
  «Inizia» e lascia passare i tocchi.
- **Testi nuovi, da approvare:** «Porta la vista qui»; sulle etichette «Fermo», «In cantiere», «Acciaio,
  forni nuovi», «Bonificato», «Energia», «Mare e cultura», «In progettazione», «In autorizzazione», «In
  gara»; nei crediti le righe su immagini satellitari e rilievo.
- **Skill lette:** `router`, `camera-systems`, `game-ui-ux`, `threejs-scene-setup`,
  `threejs-materials-lighting`, `performance-optimization`.
- **Misure del 22 dicembre**, Intel HD 630, 1280 × 720, tre giri a computer libero: 54-58 immagini al
  secondo con i lotti fermi, 41-44 con i lotti trasformati. In fondo alla verifica completa erano 31 e 32,
  con scatti: l'ipotesi del browser aperto da undici minuti è stata smentita (vedi T2b).
- **Misura di Michele sul telefono, 22 dicembre** (Adreno 722, versione `5f713b3`, lotti fermi): 89 immagini
  al secondo, 95° percentile 12,4 ms, 0,94 milioni di triangoli, pronto in 4,1 s. Come prima (88-90): **T2a
  chiusa**.
- **Revisione di Sonnet 5.6:** nessun difetto grave, due medi, quattro minori, tutti corretti. I medi: Esc
  non chiudeva i crediti sulla mappa di prova; la verifica dei lotti toccava l'etichetta e non la mappa.

**T2b — si costruisce**
- Scheda del lotto: che cosa c'è, che cosa si può fare, a che punto è il cantiere.
- Prima della conferma: durata minima e massima, costo per fondo, vantaggi e svantaggi per quartiere. I
  conti li fa il motore; quelli di `tools/play/src/describe.ts` si spostano dove li usano entrambi.
- Se un'azione non è possibile si dice perché. Nessun tocco spende da solo. Le scorciatoie dicono che
  cosa si salta, mai quanto si rischia.
- I testi nuovi li approva Michele prima della pubblicazione.
- **Finita quando:** una partita automatica trasforma un lotto dall'inizio all'esercizio usando solo
  l'interfaccia, a 640 × 300 e 1280 × 720, anche da tastiera.
- **Ramo:** `task/T2b-costruire`. **Chi:** architetto; rivede Sonnet 5.6.
- **File:** `apps/citta/`, `tools/play/src/describe.ts` (resta lì: `apps/citta` lo importa già; si aggiunge
  il costo per fondo), `docs/`. `packages/sim` solo in lettura.
- **Scelte:**
  - Solo con `?citta=nuova`, come T2a.
  - Quattro gesti: lotto, «Trasforma il lotto», strada, «Avvia il cantiere». Spende solo l'ultimo. Con
    queste finestre aperte il tempo è fermo.
  - Nel confronto ogni strada ha gli stessi quattro dati (durata, costo, posti stabili, aria nel quartiere
    più vicino), nell'ordine dei dati: nessuna è presentata come migliore (regola 5).
  - Vantaggio o svantaggio lo decide il motore (`scaleBeneficial`), non un elenco nell'interfaccia.
  - L'aria è la differenza a cui il quartiere arriva con gli anni, calcolata con le regole del motore: cambia
    da lotto a lotto. Un test la confronta con 60 anni di partita.
  - Motivi, attese e posti persi vengono provando l'azione su una copia della partita.
- **Testi nuovi:** il blocco `build` di `apps/citta/src/texts.ts`. Michele ha dato il sì alla pubblicazione il
  22 dicembre dopo aver ricevuto le schermate.
- **Skill lette:** `router`, `game-ui-ux`, `prototype-fast`.
- **Verifica:** `checkBuild` in `apps/citta/scripts/verifica.ts` gioca quattro partite solo con i comandi:
  tocco, mouse, tastiera a 1280 × 720 e a 640 × 300. Il tempo vi corre 30 volte più in fretta.
- **Revisione di Sonnet 5.6:** un difetto grave, tre medi, cinque minori, corretti. Il grave: cambiando strada
  a un'opera in funzione, o chiudendola, non si diceva che cosa finisce (per una bonifica, il calo
  dell'esposizione ai Tamburi). I medi: finestre vuote a partita finita; aria prevista falsata dalla polvere
  del cantiere; segno delle fasi assente sui browser più vecchi. Resta così: a 640 × 300 la tabella degli
  effetti si scorre, le prime righe si vedono.
- **Misure del 22 dicembre**, Intel HD 630, 1280 × 720, verifica completa verde: 52 immagini al secondo con i
  lotti fermi, 46 trasformati. Manca la misura sul telefono con un cantiere aperto.
- **Il calo in fondo alla verifica (26-32 immagini al secondo, scatti da 220 ms) è spiegato.** L'ipotesi del
  browser aperto da molto era sbagliata. Provati uno alla volta: altre prove prima, browser fermo 75 s, una
  sola scheda video: nessun calo (37-59). Subito dopo la prova che usa Intel e poi NVIDIA: calo, anche con un
  browser nuovo. Con un minuto di attesa sparisce (60 e 39). La misura della partita ora viene prima; la
  soglia non cambia. Perché il PC rallenti in quel minuto non è stato accertato.
- **Fuori scheda:** `packages/city-map/src/gioco/lots.test.ts`, solo il test sugli aspetti dei lotti. Durava
  2,3-3,5 s da solo su un limite di 5 e a computer occupato cadeva: ora è una prova per aspetto, con gli stessi controlli.

**Prova 1 — come si giudica.** Michele gioca senza istruzioni. Si guarda: se avvia un cantiere entro 30
secondi, quando si annoia, se capisce perché la città cambia. **Si continua** se vuole vedere che cosa
succede dopo. **Si corregge** se un solo punto dà fastidio, per esempio le attese. **Ci si ferma** se
costruire non interessa nemmeno dopo la correzione.

**T2c e T2d** si scrivono in dettaglio dopo la prova 1. Cambiano il contratto (`state.ts`) e l'equilibrio,
che è fragile: dopo ognuna si rifà `pnpm balance -- --partite 1000`.

**Non qui:** nuovi quartieri e luoghi dell'analista, autobus rapidi (tappa 3), modello linguistico (tappa
4), ritocchi grafici, ponte.

## Dopo — Ponte Girevole alla quota giusta

Piano stradale a circa 10 m sul mare (tra 9 e 12, stima dichiarata: vedi D50), quasi piano e alla stessa
quota sulle due sponde; sotto, muri quasi verticali e una banchina bassa sui due lati. Il nostro terreno
dà circa 8 m sul lato del Borgo: la strada va raccordata. Si fa dopo la prova 1 (D47).

---

## C4 — La città in stile «gioco» nel nuovo gioco (chiusa il 16 dicembre 2026)

- **Decisioni di Michele:** D43 (stile «gioco», telecamera libera, zona giocabile allargata), D44
  (prima il PC), D45 (scuole). Riferimenti suoi, fuori dal repository:
  `reference_grafica_sitoweb/images.jfif` e `Video_gameplay.mp4`. Ispirazione, non copia
  (regola 13).
- **Base:** le due prove usa e getta in `lavoro/prototipi/stile-realistico/`, fuori dal
  repository. Ci sono le regole scritte (`CATALOGO.md`) e il giro di controllo (`CONTROLLO.md`).
  Dalla prova si prendono **le scelte e le misure, non il codice**: il codice si riscrive qui con
  test e dati nei file giusti (regola 4).
- **Skill usate:** `router`, `threejs-scene-setup`, `threejs-materials-lighting`,
  `camera-systems` (si limita il punto guardato, non la vista; nessun salto ai bordi),
  `performance-optimization` (riquadri e livelli di dettaglio, misure su PC e telefono),
  `game-ui-ux` (comandi da tastiera e da tocco).
- **Si divide in cinque parti, ognuna con il suo ramo, la sua revisione del codice e il sì di
  Michele:**
  1. **C4a — Dati della città.** Uno script in `tools/geo/` riduce i dati dell'analista (ramo
     `ricerca/dati-citta`) per tutta la città, da Paolo VI a Lama e San Vito, e scrive in
     `packages/content/geo/`:
     - quote del terreno nudo in PNG a 16 bit su due canali;
     - mare;
     - edifici con cortili, altezze (censimento o stima dichiarata) e tipo;
     - strade e ferrovie;
     - carta delle colture;
     - pontili e frangiflutti;
     - luoghi simbolo, con le coordinate e la loro fonte.

     Ogni file ha il campo `fonte` e la licenza: ODbL, Copernicus, ISTAT CC BY 4.0. Il plastico di
     oggi resta, perché lo usa il gioco attuale. **Tetto:** 8 MB compressi in tutto.
  2. **C4b — Scena e telecamera.** Un modulo nuovo, `packages/city-map/src/gioco/`, usato solo
     da `apps/citta`. Il gioco attuale continua a usare `iso/`.
     - terreno a maglie di 30, 60 e 150 m;
     - fondale e mare piatto a quota zero;
     - cielo, luce calda e resa dei colori che li tiene saturi;
     - telecamera libera: trascinare, rotellina, tasto destro, W A S D, Q E, R F, uno e due dita;
     - linea tratteggiata della zona giocabile;
     - livello di dettaglio «PC» e «telefono».
  3. **C4c — Edifici e strade.**
     - edifici a riquadri di 2 km (erano 1 km: meno disegni per immagine), con lo stile per zona di `CATALOGO.md`: cornicioni, terrazzi,
       vetri, tende, tetti di coppi, isolati a corte, capannoni;
     - strade con marciapiedi, strisce pedonali e lampioni;
     - banchine, balaustra e palme lungo il mare di città.

     I numeri stanno in `packages/content` (regola 4).
  4. **C4d — Vita e paesaggio.**
     - alberi in istanze (uliveti a filari dalla carta delle colture, boschi, viali, cortili);
     - auto;
     - porticcioli con le barche, frangiflutti, pali delle cozze.

     Tutto a regole fisse dal punto: stesso aspetto a ogni apertura.

     Misure (15 dicembre): alberi, auto e pali delle cozze pesano di più con la telecamera bassa.
     La verifica li misura anche da vicino, sopra gli uliveti e sul lungomare. Sul PC è solo un avviso,
     perché lì il 95° percentile oscilla tra 25 e 60 ms da una misura all'altra; conta anche i
     triangoli del livello «telefono». Il giudice è la misura di Michele sul telefono, anche su
     queste due viste vicine.

     Chiusa il 16 dicembre con la misura di Michele sul telefono: da 84 a 90 immagini al secondo,
     95° percentile da 12,1 a 13,0 ms, al più 1,04 milioni di triangoli (da vicino sul lungomare).
     C4c era chiusa il 15 dicembre: 90 e 99 immagini al secondo, 12,4 e 16,8 ms.
  5. **C4e — Luoghi simbolo**, rifatti nello stile gioco: Castello, Ponte Girevole, Duomo, Palazzo
     del Governo, Concattedrale, Monumento ai Marinai (due marinai stilizzati: sagome sottili di
     metallo scuro, braccia aperte, su una base scura sul lungomare; foto di riferimento di Michele).

     Come si fa (16 dicembre): un modulo `packages/city-map/src/gioco/landmarks.ts` (numeri) e
     `landmark-mesh.ts` (three.js), un oggetto solo sempre acceso. Posizioni e sagome da C4a
     (`simboli.json`, `edifici.json`); i quattro edifici veri escono dagli edifici normali. Misure,
     raggi delle torri e colori in `stile-citta.json` (`simboli`), stime dichiarate dalle foto di
     Michele, che restano fuori dal repository e non vanno ai generatori (D24). Il ponte segue la
     strada su ponte di C4a: travata scura ad arco ribassato, ringhiera, torrette chiare ai capi.
     La verifica fotografa ogni luogo da vicino. File: `landmarks.ts`, `landmark-mesh.ts`,
     `landmarks.test.ts`, `data.ts`, `scene.ts`, `waterfront.ts` (solo la regola della quota delle
     banchine, ora in una funzione che usa anche il belvedere), `stile-citta.json`,
     `apps/citta/src/texts.ts` (etichetta della mappa, da approvare), `apps/citta/scripts/verifica.ts`.

     Scelte di Michele (16 dicembre): la balaustra del lungomare resta dove attraversa il belvedere
     del Palazzo del Governo; il campanile del Duomo sta a sinistra di chi guarda la facciata.
     Resta aperto: la strada sul Ponte Girevole sale di 5 m da un capo all'altro perché lo dicono le
     quote del terreno di C4a (il ponte vero è in piano).

     Misura di Michele sul telefono (16 dicembre): 90 immagini al secondo in tutte e cinque le viste,
     95° percentile da 12,1 a 12,6 ms, al più 1,03 milioni di triangoli (da vicino sul ponte).
- **Non cambia:** motore, contratto, regole, testi già approvati e gioco attuale (`apps/game`,
  `packages/city-map/src/iso/`). La verifica del gioco attuale deve restare verde.
- **Prove di ogni parte:**
  - test, controllo dei tipi e verifica del nuovo gioco verdi su clone pulito;
  - nella verifica: nessun errore in console; il punto guardato non esce dalla zona più 1,5 km;
    i tasti muovono la telecamera; sul PC al livello «PC» almeno 30 immagini al secondo a velocità
    normale. Dal 15 dicembre (scelta di Michele durante C4c) la misura con il processore rallentato
    4× resta nella verifica solo come avviso: con edifici e strade non regge, e su un PC già
    carico oscilla troppo per decidere. Il giudice finale è la misura sul telefono;
  - il giro di controllo dall'alto sulla zona giocabile, con i fogli da guardare;
  - schermate delle stesse inquadrature della prova, da mostrare a Michele;
  - misura di Michele sul telefono prima del sì.
