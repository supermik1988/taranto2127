# Registro delle decisioni

Decisioni prese da Michele dal 13 novembre 2026 in poi. Dove questo file e il vecchio documento
di architettura (GDD) non coincidono, vale questo file.

**Il nuovo gioco (D25-D37)** è descritto nel
[documento di progetto](superpowers/specs/2026-11-30-nuovo-gioco-design.md), approvato da
Michele il 30 novembre 2026. Dove le parti più vecchie di questo file lo contraddicono, vale il
documento di progetto.

| #   | Decisione                | Scelta                                                                                   |
| --- | ------------------------ | ---------------------------------------------------------------------------------------- |
| D1  | Titolo                   | **TARANTO2127** (sostituisce Red&Blue)                                                   |
| D2  | Durata                   | 100 anni, dal 2027 al 2127                                                               |
| D3  | Pubblico                 | La cittadinanza in generale. Il gioco deve creare dibattito                              |
| D4  | Stabilimento             | Nome inventato: **ILSIDER**                                                              |
| D5  | Giocatore                | La coscienza della città: resta mentre sindaci e generazioni passano                     |
| D6  | Contatore morale         | Resta Red/Blu: sono anche i colori della bandiera della città                            |
| D7  | Consiglieri Mare/Ruggine | Eliminati. Al loro posto voci dei cittadini e un Consiglio di consiglieri AI             |
| D8  | Piattaforme              | Desktop e mobile                                                                         |
| D9  | Costi                    | Sviluppo e strumenti a carico di Michele                                                 |
| D10 | Durata di una sessione   | Almeno un'ora                                                                            |
| D11 | Tempi                    | Costruzioni e decisioni hanno tempistiche realistiche                                    |
| D12 | Ambizione                | Esperimento sociale, innovativo, che possa diventare uno studio di ricerca               |
| D13 | Strumenti                | Li sceglie l'architetto: Higgsfield e Jev erano ipotesi, non vincoli                     |
| D14 | Calibrazione             | In due tempi: prima dati pubblici, in seguito interviste e partner accademico            |
| D15 | Open source              | Codice AGPL-3.0, contenuti CC BY-SA 4.0                                                  |
| D16 | Repository               | Pubblico su GitHub: `supermik1988/taranto2127`                                           |
| D17 | Consiglieri              | Indicati per delega, senza nomi di persona                                               |
| D18 | Grafica                  | Plastico 3D della città, effetto modellino, luce morbida, colori pieni. Mappa a tutto schermo che si ingrandisce, comandi ai bordi, finestre al tocco. Sostituisce «Grafica e strumenti creativi» qui sotto per la mappa |
| D19 | Ambiente di sviluppo     | Lo sviluppo prosegue interamente dentro Antigravity, con l'architetto lì. Passaggio di consegne in `docs/ARCHITETTO.md` |
| D20 | Stile della mappa        | (24 novembre 2026) Città isometrica nello stile dei gestionali di città di fine anni '90, ricca di dettagli e a colori pieni, senza effetto modellino né bordi. Ispirata al genere, nessun elemento copiato da giochi esistenti. Vista fissa con rotazione a scatti di 90°; si parte dalla zona già fatta (Tamburi, stabilimento, Mar Piccolo) e poi si estende; dettaglio ricco, ridotto da solo sui dispositivi lenti. Sostituisce l'effetto modellino di D18 |
| D21 | Consiglieri              | (24 novembre 2026) Personaggi inventati con volto, nome, età, mestiere e una storia legata a Taranto. Mai persone reali. Sostituisce D17 |
| D22 | Ritratti                 | **Sostituita da D41.** (24 novembre 2026) Ritratti dei consiglieri illustrati dal codice, nello stile della mappa, con più espressioni. Niente immagini esterne né servizi a pagamento |
| D23 | Interfaccia              | (24 novembre 2026) Interfaccia da gestionale di città (barra di stato, notizie che scorrono, comandi a icone, minimappa), ispirata al genere senza copiare nessun gioco. Si fa dopo la mappa isometrica (T12) |
| D24 | Grafica premium          | (25 novembre 2026) Città in 3D moderno, liscio e pulito, a colori vivi, come i gestionali per telefono di oggi: ispirata al genere, nessun elemento copiato. Gli edifici diventano un catalogo di modelli 3D tipici di Taranto, generati con l'intelligenza artificiale (Higgsfield) e controllati uno per uno, collocati sulle piante vere della mappa. Ogni generazione si fa solo dopo che Michele ha approvato il costo in crediti. Le foto di riferimento dei luoghi servono a descriverli a parole e non si caricano nei generatori. Origine, licenza e uso dell'IA di ogni modello registrati e dichiarati nei crediti. Sostituisce, per la grafica di gioco, «Grafica e strumenti creativi» (D13) e lo stile illustrato di T12c |
| D25 | Piattaforme | (28-30 novembre 2026) Telefono **solo in orizzontale**, dito o mouse con gli stessi gesti. Sostituisce la parte verticale di D8 |
| D26 | Durata e tempi | (28-30 novembre 2026) Partita intera di **circa un'ora**, che si può riprendere. Le durate dei cantieri restano quelle vere: corre l'orologio, 36 secondi per anno come valore di partenza. Sostituisce D10 e i tempi di gioco di D11 |
| D27 | Spesa per i cittadini | (28-30 novembre 2026) Al massimo **30 € al mese**, da alzare solo se lo decide Michele, per esempio con uno sponsor; al massimo 300 chiamate per partita, poi riserva a regole. Sostituisce la parte di D9 sul modello linguistico |
| D28 | Cervello dei cittadini | (28-30 novembre 2026) I gruppi **ragionano e decidono con un modello linguistico**, tra valori ammessi; il motore calcola i numeri; le regole sono la riserva. Si prova con Haiku 5.5 e si valutano modelli aperti. Lo stesso modello per tutti: le differenze vengono dai profili. Sostituisce «Cervello dei cittadini» qui sotto |
| D29 | Ruoli | (28-30 novembre 2026) L'architetto scrive scheletro, cervello dei cittadini e parti di giudizio; l'esecutore le parti definite. Il codice dell'architetto lo rivede un agente indipendente (Fable, dal 22 dicembre Sonnet 5.6: D46). Istruttore e analista lavorano nelle loro cartelle di `ricerca/` |
| D30 | Meccanica | (28-30 novembre 2026) **Costruttore di città sulla mappa**: si trasformano intere aree, prima di tutto quella dello stabilimento, senza cambiare lo scopo (la riconversione e il dibattito). La nuova interfaccia sostituisce D23 |
| D31 | Quartieri | (28-30 novembre 2026) **Tutti i quartieri**: 11 abitati e 5 zone. Via Magnaghi sta nel Borgo, via Lupo in Italia-Montegranaro. Circa 10 gruppi per quartiere, costruiti da dati pubblici e aggregati |
| D32 | Soldi nel gioco | (28-30 novembre 2026) Si può accelerare solo con le casse della città, **mai con soldi veri**. Pagare non pesa sul contatore; saltare fasi o ascolto pesa verso Red |
| D33 | Lingua | (28-30 novembre 2026) **Niente dialetto**: i cittadini parlano italiano. Il gioco deve servire anche a ricerche e studi universitari |
| D34 | Notizie | (28-30 novembre 2026) Gli aggiornamenti ispirati alle notizie escono solo dopo l'approvazione di una persona |
| D35 | Finale | (28-30 novembre 2026) Nel 2127 il ritratto della città da condividere, poi la modalità libera con la riserva a regole. Restano i finali anticipati, con avvisi chiari |
| D36 | Sblocchi | (28-30 novembre 2026) Per epoche e per traguardi. Ogni traguardo si raggiunge con almeno due strade. Niente tecnologie miracolose |
| D37 | Generazioni | (28-30 novembre 2026) I gruppi restano e a ogni epoca cambiano le persone. I figli ereditano parte dei ricordi, soprattutto le promesse mantenute o tradite |
| D38 | Aree fuori dal Comune | (5 dicembre 2026) La mappa resta il Comune di Taranto. Le aree da bonificare di Statte e Crispiano (14 su 37 nei dati di Postilva) stanno in una **zona di confine** sul bordo: si tocca, mostra le sue aree e i loro progetti a fasi, senza edifici disegnati; gli effetti arrivano in città. L'area industriale si divide in parti con stati diversi (stabilimento, falda, discariche, aree verdi). Soluzione valida per ora |
| D39 | Effetti delle aree di confine | (6 dicembre 2026, architetto) Un'area di confine ha effetti sulla città solo dove `effetti_su` li indica, con una fonte o con una stima dichiarata. Le tre aree senza effetti su Taranto (area vasta di Statte, area verde Nord, cava di Crispiano) restano nella zona di confine e si possono bonificare. La loro scheda dice che le conseguenze restano fuori dal Comune; nessun effetto inventato. Il legame tra le aree di Statte e la falda dei Tamburi non ha fonte: non entra nel gioco |
| D40 | Chi pone i dilemmi | (6 dicembre 2026, richiesta di Michele) Ogni dilemma lo pone un consigliere: il suo ritratto a mezzo busto appare accanto alla finestra, come nella reference di Michele. I personaggi arrivano nella tappa 5 (D21) e li approva Michele; fino ad allora il dilemma resta senza ritratto |
| D41 | Ritratti dei consiglieri | (6 dicembre 2026, scelta di Michele) I ritratti dei consiglieri si illustrano con Higgsfield, nello stile dell'immagine di caricamento, con più espressioni per personaggio. Ogni spesa la approva prima Michele; ogni immagine ha la sua riga in `docs/FONTI.md`. Volti inventati, mai somiglianti a persone reali (regola 6). Sostituisce D22 |
| D42 | Zoom e confini della mappa | **Superata da D43.** (7 dicembre 2026, scelta di Michele) Nel nuovo gioco l'ingrandimento va da 0,6 a 3 pixel per metro: non si vede mai la città intera dall'alto, per arrivare lontano c'è «Luoghi». Attorno alla città c'è un paesaggio vero (mare, campagna, uliveti, colline) che si guarda ma non si gioca. La vista si ferma prima della fine dei dati |
| D43 | Stile e vista della mappa | (11 dicembre 2026, scelta di Michele) La città è in **3D «giocattolo»**: colori puliti e saturi, verde ovunque, alberi tondi, mare azzurro, luce calda, edifici leggibili con dettagli semplici (cornicioni, terrazzi, tende, vetri chiari). È ispirata ai gestionali di città 3D per telefono di oggi, senza copiare nomi, personaggi, immagini o schermate (regola 13). È amichevole ma non infantile (regola 8). La geografia è quella vera: rilievo, coste, edifici con le altezze del censimento, colture, porti e luoghi simbolo, dai dati dell'analista. La **telecamera è libera**: si sposta, ruota, si inclina e si avvicina fino a vedere tutta la città. La **zona giocabile** è segnata da una linea tratteggiata e comprende anche Tre Carrare, Montegranaro, Solito e la Concattedrale. Fuori dalla linea la città e il paesaggio continuano, ma non si giocano. È stata scelta dopo due prove usa e getta, una realistica e una «gioco», in `lavoro/prototipi/stile-realistico`. Sostituisce D20, D42 e lo stile di D24; i modelli generati con Higgsfield restano possibili solo con il sì di Michele sul costo |
| D44 | Prima il PC | (9 dicembre 2026, scelta di Michele) Il gioco si ottimizza **prima per il PC**: mouse, rotellina, tastiera (W A S D, frecce, Q E per ruotare, R F per inclinare). Deve funzionare bene anche sul telefono in orizzontale, con un dettaglio più leggero e gli stessi gesti di D25. Cambia la priorità della regola 9 |
| D45 | Scuole | (11 dicembre 2026, scelta di Michele) Oltre alla cittadinanza (D3), il gioco è pensato per **scuole medie, superiori e università**. L'interfaccia potrà mostrare più o meno informazioni a seconda del livello. La grafica deve girare anche sui computer delle scuole |
| D46 | Architetto e revisore | (22 dicembre 2026, scelta di Michele) L'architetto è Opus 5.6. Il codice dell'architetto lo rivede **Sonnet 5.6**, un agente indipendente in sola lettura. Sostituisce Fable in D29; gli altri ruoli di D29 restano. I soli documenti non hanno bisogno di revisione, basta il sì di Michele |
| D47 | Prima il gioco, poi la grafica | (22 dicembre 2026, ordine approvato da Michele) Si correggono regole e documenti, poi il motore, poi la fluidità sui PC deboli; quindi si fa la **tappa 2 sulla città nuova**, partendo dai soli sei lotti dello stabilimento. La mappa nuova entra nel gioco con un interruttore: la vecchia resta finché la nuova non è pronta. La grafica si ferma finché Michele non ha giocato 15 minuti e detto se vuole continuare |
| D48 | Fluidità sui PC deboli | (22 dicembre 2026) Serve un limite per i computer delle scuole (D45). Valore proposto dall'architetto: almeno **30 immagini al secondo** a 1280 × 720 mentre si sposta la mappa, anche da vicino, su grafica integrata Intel HD 630 (quella del PC di Michele, usata come riferimento) al livello di dettaglio scelto dal gioco. Il 22 dicembre se ne misurano 24-29 al livello «PC» e 33 al livello «telefono»; sulla GTX 1050 dello stesso PC sono 57. Nota della sera: le prime misure sulla Intel erano falsate dalla mappa aperta in Chrome sulla stessa scheda; quelle valide sono in `ARCHITETTO.md`, sezione 4 |
| D49 | Autobus rapidi | (22 dicembre 2026, proposta dell'architetto) Le durate del gioco (7-10 anni) tornano con quelle vere (8). Il costo no: 28-38 milioni contro 264,6 di finanziamento per due linee. Non si cambia un solo progetto, perché tutti i costi sono stime sulla stessa scala e l'equilibrio è fragile. Il servizio vero è annunciato per il 1° gennaio 2027, quando comincia la partita: nella tappa 3 diventa **un'opera ereditata**, già quasi finita, e non più una da avviare da zero. Allora si usano i dati dell'analista e si rifà il bilanciamento |
| D50 | Dati dell'analista | (22 dicembre 2026, decisioni di Michele) Approvata la lista dei 56 luoghi, si parte dai 29 forti (tappa 3); Lido Azzurro resta con uno solo. Aree D1, D2 e D4 «certificate», con la nota: solo i primi 30 cm di terreno, non la falda, e per ARPA risultano ancora contaminate. **Ponte Girevole:** circa 10 m sul mare, tra 9 e 12, stima di Michele da una foto; sostituisce i 15 m. **Fermate di Postilva:** diritti riservati, usate con il permesso riferito da Michele. Entrano nel gioco solo in un file a parte, escluso dalla CC BY-SA, con l'associazione citata e la riga in `FONTI.md`, dopo una conferma scritta |
| D51 | Attribuzioni | (22 dicembre 2026, Michele) Le attribuzioni delle fonti non stanno sulla mappa: si leggono in Opzioni → Crediti, tutte, con le note obbligatorie di OpenStreetMap e Copernicus |

## Cosa ne discende

### Struttura del tempo (D2, D10, D11)

> Superata da D26 per la durata della partita. Restano i 100 turni da un anno e le 5 epoche.

- **100 turni da 1 anno.** Il turno annuale è la grana minima per rendere
  credibile un cantiere di quattro anni o una bonifica di quindici.
- 5 epoche da 20 anni (20 turni ciascuna), circa una generazione l'una:
  2027-2046, 2047-2066, 2067-2086, 2087-2106, 2107-2127.
- Durata: un'epoca occupa circa mezz'ora, la partita completa due o tre ore.
  Una sessione tipo copre due epoche, quindi almeno un'ora. Il salvataggio è
  automatico, ma il gioco non è pensato per partite da pochi minuti.
- A ogni cambio d'epoca: ritratto intermedio della città e rinnovo del Consiglio.
- I cittadini nascono, invecchiano, muoiono. I figli ereditano una parte della
  memoria dei genitori (promesse mantenute o tradite).
- Il clima diventa una pressione lenta: livello dei due mari, caldo estivo, acqua.
  Sono scenari dichiarati, non previsioni.
- Oltre il 2050 il gioco non inventa tecnologie miracolose: le leve future sono
  versioni più mature di quelle già note.

### Tempi realistici (D11)

> Restano fasi e durate documentate. D26 e D32 cambiano il ritmo e aggiungono l'accelerazione
> con le casse della città. Le persone possono reagire prima dell'esercizio.

- Ogni costruzione, bonifica o riforma è un **progetto a fasi**: progettazione,
  autorizzazioni, gara, lavori, esercizio. Nessun effetto prima dell'esercizio,
  tranne i posti di lavoro del cantiere durante i lavori.
- Le durate di ogni fase stanno nei dati e vengono da casi reali comparabili,
  con fonte. Le raccoglie `fact-checker`: nessuna durata viene inventata.
- I ritardi sono parte del gioco: ricorsi, fondi che non arrivano, proteste e
  uffici saturi allungano le fasi. Investire nella capacità amministrativa li riduce.
- Anche le decisioni hanno tempi: un'ordinanza vale dall'anno dopo, un accordo
  con una fazione richiede uno o più anni di trattativa, i fondi europei
  arrivano a rate e scadono se non spesi.
- **Saltare una fase è la scorciatoia Red per eccellenza**: affidare senza gara,
  aprire senza autorizzazione. Si guadagnano anni veri e si accumula un rischio vero.
- Poiché quasi nulla si completa in un turno, il giocatore gestisce un
  portafoglio di cantieri aperti. Non ogni anno porta un dilemma: negli anni
  tranquilli il turno dura pochi secondi, in quelli di crisi diversi minuti.

Ordini di grandezza già emersi dalle fonti, da verificare prima dell'uso:
sostituzione degli altiforni con forni elettrici in 4-8 anni; grande bonifica
dell'area in 10-15 anni.

### Il Consiglio (D7)

- 6 consiglieri AI, ognuno con una visione: lavoro e industria, salute e ambiente,
  mare e cultura, conti pubblici, giovani e futuro, quartieri e periferie.
- A ogni turno ciascuno dà un consiglio in base a due cose: l'andamento della
  città e la propria visione. Non sono "il buono" e "il cattivo": chiunque di loro
  può proporre una scorciatoia Red quando la sua causa è alle strette.
- Ogni consigliere ha un livello di fiducia verso il giocatore, che sale se viene
  ascoltato e i fatti gli danno ragione.
- A ogni epoca il Consiglio si rinnova e la sua composizione riflette l'umore dei
  cittadini: una città arrabbiata elegge consiglieri più radicali.
- I dilemmi sono commentati anche dalle voci dei cittadini toccati, da due lati.

### Dibattito pubblico (D3)

- Ritratto finale condivisibile con un link (seme + elenco delle scelte).
- Confronto anonimo con le scelte degli altri giocatori su ogni dilemma.
- Modalità serata pubblica: una sala vota ogni dilemma dal telefono.

### Desktop e mobile (D8)

> Superata da D25 e D30: telefono in orizzontale, mappa intera.

- Applicazione web installabile, pensata prima per il tocco e per lo schermo verticale.
- Telefono: un quartiere per volta, pannelli a scorrimento dal basso.
- Desktop: mappa isometrica intera con pannelli laterali.
- Salvataggio automatico a ogni turno, per riprendere una partita lunga.

### Costi (D9)

> Superata da D27 per il modello linguistico.

- Base gratuita: frasi pregenerate per voci e consiglieri.
- Modello linguistico dal vivo solo nei momenti chiave (cambio d'epoca,
  negoziati, proteste), con tetto di spesa per partita e tetto mensile globale.
- Superato il tetto mensile il gioco passa da solo alla modalità pregenerata.

### Cervello dei cittadini (D13, scelta dell'architetto)

> Superata da D28: il modello linguistico decide nel gioco pubblico e le regole sono la riserva.
> Restano la calibrazione sui dati e la registrazione delle decisioni.

- **Di serie: regole calibrate su dati e interviste reali.** Turni istantanei,
  costo zero per partita, funziona senza rete e su telefono, partita ripetibile.
- **Il realismo viene dalla calibrazione, non dal modello.** I pesi di ogni
  archetipo (quanto conta il lavoro, la salute, il restare) si ricavano da
  questionari e interviste a residenti di Taranto, con consenso.
- **Cervello intercambiabile.** Tutte le decisioni dei cittadini passano da
  un'unica interfaccia `DecisionProvider`. Tre implementazioni: regole (di
  serie), modello decisionale tipo Jev (sperimentale), modello linguistico
  (sperimentale). Le due sperimentali servono allo studio, non al gioco pubblico.
- Ogni decisione presa da un provider non deterministico viene registrata nel
  salvataggio, così la partita resta rigiocabile identica.
- **Parole:** libreria di frasi pregenerate e riviste da una persona; modello
  linguistico dal vivo solo nei momenti chiave.

### Calibrazione in due tempi (D14)

- **Ora:** i pesi degli archetipi si ricavano da dati pubblici (statistiche
  ufficiali, indagini e sondaggi già pubblicati, studi su Taranto). Dove il dato
  manca si usa una stima dichiarata, marcata `"stima": true` con la motivazione.
- **In seguito:** questionari e interviste a residenti, con un partner
  accademico. I nuovi pesi sostituiscono le stime senza toccare il codice,
  perché stanno tutti nei file di dati.
- Ogni file di dati porta una versione di calibrazione, registrata in ogni
  partita: si saprà sempre con quali pesi è stata giocata.
- **Non rinviabile:** consenso e archivio anonimo (scheda T08) si costruiscono
  subito. Una partita raccolta senza consenso valido non potrà mai entrare in uno studio.

### Grafica e strumenti creativi (D13)

> Superato da D24 per la grafica di gioco: i modelli degli edifici possono essere generati
> con l'intelligenza artificiale. Resta valido per bozzetti, trailer e video.

- Mappa e interfaccia disegnate dal codice in stile vettoriale: leggere,
  nitide su ogni schermo, coerenti, modificabili dagli agenti.
- Higgsfield fuori dal gioco: bozzetti, trailer, video di lancio. Non per la
  grafica di gioco.

### Esperienza di gioco (proposte dell'architetto)

- **La Cronaca.** Ogni anno una prima pagina di giornale locale racconta le
  conseguenze delle scelte: è il modo più leggibile di mostrare causa ed effetto.
- **Il secolo in un minuto.** A fine epoca e a fine partita, la città scorre
  accelerata dal 2027 in poi.
- **E se invece.** A fine epoca si può riaprire una scelta passata e vedere il
  ramo alternativo, senza perdere la partita principale.

### Ricerca (D12)

- Tre domande di studio: (1) davanti allo stesso dilemma, cittadini simulati e
  giocatori reali scelgono allo stesso modo? (2) giocare cambia le opinioni
  sulla riconversione? (3) regole, modello decisionale e modello linguistico:
  quale produce dinamiche più credibili, e a quale costo?
- Requisiti da rispettare fin dal primo codice: consenso esplicito e
  facoltativo, nessun dato personale, archivio anonimo delle partite, ipotesi
  dichiarate prima di guardare i dati, codice e dati aperti.
- Serve un partner accademico che firmi il protocollo prima della prova sul campo.

## Ancora da decidere

- Nomi e volti dei sei consiglieri della prima epoca: deciso il principio (D21, D41); i personaggi si propongono nella tappa 5 e li approva Michele, compreso chi guida i primi minuti.
- Elenco delle aree da trasformare in ogni quartiere: lo approva Michele.
- Diritto d'autore sulle opere moderne raffigurate (Concattedrale, Monumento ai Marinai): da chiarire con un esperto prima del lancio.
- Dove sta il server (Vercel o Cloudflare): si sceglie alla tappa 4.
- Chi ospita le prime prove sul campo.
- Quale università o gruppo di ricerca coinvolgere.
