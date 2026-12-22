# Il nuovo TARANTO2127 — documento di progetto

30 novembre 2026. **Approvato da Michele il 30 novembre 2026**, compreso il ricambio delle
generazioni. Le regole che cambiano (sezione 12) sono in `CLAUDE.md` e `docs/DECISIONI.md`.

Ogni scelta dice di chi è:

- **[Michele]**: l'ha decisa lui;
- **[accettata]**: proposta dell'architetto che Michele ha accettato;
- **[architetto]**: scelta dell'architetto, approvata con il documento. Si può cambiare come dice
  la sezione 13.

## 1. Che cosa costruiamo e perché

Il gioco di oggi funziona, ma si legge molto e si tocca poco. Sul telefono la mappa occupa una
parte piccola dello schermo, e Michele, provandolo, l'ha trovato ingiocabile. La meccanica si rifà.

**Il nuovo gioco:** Taranto è una mappa viva a tutto schermo. Il giocatore trasforma intere aree
della città, a partire da quella dello stabilimento ILSIDER, mentre gli anni scorrono dal 2027 al
2127. I cittadini, divisi per quartiere, ragionano con un modello linguistico: restano o partono,
protestano, si fidano o no, e dicono perché. [Michele]

**Lo scopo non cambia:** far discutere la cittadinanza sul futuro di Taranto dopo lo stabilimento.
Il gioco mostra le conseguenze e non insegna quale strada sia giusta. Il contatore Red/Blu misura
come si governa, mai quale futuro si sceglie. Il gioco deve poter servire anche a ricerche e studi
universitari. [Michele]

La cosa che a Michele piace di più del genere: **la città cresce e cambia in base alle scelte**.
Se una parte del progetto non serve a questo, o al dibattito, viene dopo.

## 2. Obiettivi, limiti e che cosa sarebbe un fallimento

### Obiettivi

1. Chi gioca per la prima volta avvia il primo cantiere entro 30 secondi, senza aiuto esterno.
2. Una partita intera dura circa un'ora [Michele] e si può interrompere e riprendere.
3. Ogni scelta importante cambia qualcosa che **si vede sulla mappa**, e i cittadini coinvolti
   reagiscono con motivi legati alla loro vita.
4. Alla fine chi gioca sa dire com'è diventata la sua Taranto e perché, e può condividerla.
5. Il cervello dei cittadini costa al massimo 30 € al mese [Michele]. Finiti i soldi, il gioco
   continua.

### Fuori da questo progetto

- Soldi veri, acquisti e pubblicità nel gioco. Le casse sono solo quelle della città. [Michele]
- Più giocatori insieme, account, classifiche. [architetto]
- App negli store: prima la versione web installabile, poi si valuta l'app (Capacitor). [accettata]
- Il dialetto. [Michele]
- Aggiornamenti dalle notizie, addestramento di un modello aperto, raccolta di partite per la
  ricerca: ognuno avrà un suo documento. La sezione 10 dice solo come lasciare loro spazio.

### Sarebbe un fallimento, anche se tutto funzionasse

- Un costruttore di città qualsiasi, con il nome di Taranto sopra.
- Una strada (acciaio, bonifica, energia, mare) che vince sempre o che il gioco premia come giusta.
- Cittadini tutti uguali, caricature dei quartieri o frasi che mancano di rispetto a chi è malato
  o in lutto.
- Elementi copiati da un altro gioco: nomi, personaggi, immagini, schermate, livelli.
- Una spesa fuori controllo, o un gioco che si ferma quando il modello non risponde.

## 3. Come si gioca

### La partita in breve

1. **Caricamento.** Immagine della città, logo e barra che avanza con il caricamento vero. [Michele]
2. **Primi minuti guidati.** Un personaggio dice una frase alla volta e chiede un gesto sulla
   mappa. [accettata] Sarà uno dei consiglieri, con il nome che Michele approverà. [architetto]
3. **Il giro del gioco.** Guardi la mappa e le nuvolette, tocchi un'area, confronti i progetti,
   vedi l'anteprima, confermi. Il cantiere si anima, gli anni passano, la città cambia, i
   cittadini reagiscono e arrivano nuove possibilità.
4. **Cinque epoche da 20 anni.** A ogni cambio d'epoca arrivano un breve ritratto della città, un
   nuovo Consiglio e nuovi sblocchi.
5. **2127.** Il ritratto finale si può condividere, poi si può continuare in modalità libera.
   [accettata]

### Il tempo

- **Un anno dura 36 secondi** [accettata]. È un valore di partenza e sta nei dati.
- Comandi: pausa, velocità normale, velocità doppia. L'orologio si ferma da solo durante dilemmi,
  conferme, guida e ritratti, e quando la pagina non è visibile. [architetto]
- Senza pause 100 anni durano 60 minuti esatti, quindi con le pause si va oltre. Nelle prove si
  accorcia l'anno finché la durata mediana, pause comprese, sta **tra 55 e 70 minuti**.
  [architetto]
- **Il motore resta a turni di un anno.** [architetto] Le azioni valgono subito (`applyAction`);
  allo scadere dell'anno si calcola il turno (`advanceTurn`). Nel mezzo la mappa anima
  l'avanzamento, ma non inventa valori. Passare ai mesi vorrebbe dire rifare regole, prove e
  bilanciamento senza un vantaggio chiaro.

### Cantieri, soldi e scorciatoie

- **Le durate restano quelle vere, è l'orologio che corre.** [accettata] Ogni progetto attraversa
  progettazione, autorizzazioni, gara, lavori ed esercizio. Le durate vengono dai dati, con una
  fonte o come stima dichiarata. Quelle di oggi sono stime: l'analista dei dati le verificherà.
- Con i minimi di oggi un campo per l'energia richiede 5 anni (3 minuti) e una bonifica 9 (circa
  5 minuti e mezzo). Per dare ritmo si aggiungono **interventi rapidi** di 1-2 anni in tutto, per
  esempio alberi, illuminazione, una piazza. Anche le loro durate vanno documentate. [architetto]
- **Accelerare con le casse della città** accorcia i **lavori** e toglie soldi al resto. [accettata]
  Non sposta il contatore morale e non scende mai sotto la durata minima documentata. [architetto]
- **Saltare una fase o l'ascolto del quartiere** fa andare più in fretta, ma sposta verso Red
  (legalità o ascolto) e può diventare uno scandalo. [accettata] Per le fasi si usa l'azione
  `shortcut-phase` che c'è già. Saltare l'ascolto richiede un'azione nuova.
- Prima di ogni conferma si vedono costo, durata, vantaggi e svantaggi per quartiere. Il rischio
  che una scorciatoia venga scoperta non si mostra: si dice solo che cosa si sta saltando.
  [architetto]

### Le aree da trasformare

- **Il cuore del gioco è l'area dello stabilimento**, con i 6 lotti di oggi: parchi minerali,
  cokerie, altoforni, acciaieria, laminatoi e banchine. Usare un lotto per una cosa lo toglie alle
  altre.
- **Ogni quartiere ha da 2 a 4 aree trasformabili**, per un totale di 25-40. [architetto] I luoghi
  sono veri, i progetti sono inventati. Non si dice chi possiede un'area e non si fanno accuse.
  L'elenco completo, con una fonte per ogni luogo, lo approva Michele prima che entri nel gioco.
- Tutte le aree usano gli stessi fondi e la stessa capacità degli uffici. Così anche un parco a
  Talsano è una scelta che riguarda lo stabilimento.
- Le aree non si collegano con strade o tubi: non si ricostruisce la città da zero. [architetto]

### Traguardi e sblocchi

- **Due motori**: il tempo (le epoche) e ciò che si è fatto (per esempio, il porto turistico
  richiede prima la bonifica della costa). Gli edifici bloccati si vedono con un lucchetto e con
  la condizione per sbloccarli. [accettata]
- **Capitoli con tre traguardi ciascuno**, dal punto di vista della città: per esempio «riporta
  famiglie ai Tamburi» o «dai lavoro agli ex operai». Ogni traguardo si raggiunge con **almeno due
  strade diverse**: lo controllano i bot. [architetto]
- I premi sono sblocchi e momenti sulla mappa, mai punti morali. Malattie e morti non sono mai
  traguardi.
- **Niente tecnologie miracolose.** Per le epoche avanzate avevo accennato a «tecnologie che oggi
  non esistono». Propongo invece di mantenere la regola di `DECISIONI.md`: versioni più mature di
  tecnologie già note. È più credibile per la ricerca. [architetto]

### Dilemmi, Consiglio e Cronaca

I dilemmi, i sei consiglieri a regole, le promesse e la Cronaca restano. Cambia il modo di
mostrarli [architetto]:

- un dilemma compare come segnale sulla mappa, nel luogo che riguarda. Toccandolo si apre. Se non
  viene aperto, a fine anno si apre da solo, perché il turno non avanza senza risposta;
- i consiglieri danno pareri brevi nelle anteprime e nei dilemmi. I loro testi restano scritti da
  noi: il modello linguistico parla solo per i cittadini;
- la Cronaca diventa una striscia di notizie, con la pagina intera nei momenti importanti.

### La fine

La partita può finire anche prima del 2127, come oggi: per dissesto del Comune o se la fiducia resta
troppo bassa per anni. Prima di entrambi i casi arrivano avvisi chiari, e il ritratto finale
racconta perché. La modalità libera si apre solo arrivando al 2127. [architetto]

Il ritratto del 2127 mostra la città, chi ci vive, aria, lavoro, quartieri cambiati, Red/Blu nelle
cinque dimensioni e le frasi dei cittadini che hanno segnato la partita. Si condivide come
immagine, creata sul telefono e senza dati personali. [architetto] Il confronto anonimo con le
altre partite è raccolta di dati: si fa solo con il consenso (sezione 10).

Nella modalità libera non ci sono più capitoli e i cittadini usano il cervello di riserva, così
non consuma il tetto mensile. [architetto]

## 4. Interfaccia

- **Telefono solo in orizzontale.** [Michele] Lo schermo più piccolo da sostenere, al netto delle
  barre del browser, è **640 × 300 px**. [architetto] In verticale appare «Gira il telefono», la
  partita va in pausa e non si perde niente. Dove il browser lo permette, la versione installata
  blocca l'orientamento. Su iPhone questo non è garantito, quindi l'avviso serve sempre.
- **La mappa è lo schermo.** I comandi stanno ai bordi, dentro l'area sicura, e in partita non
  coprono più del 25% dello schermo più piccolo. [architetto] Se ne apre uno solo alla volta. Si
  chiude con la X, toccando fuori, con Esc o con il tasto Indietro.
- **Il gesto principale è toccare un'area e scegliere il progetto.** In alternativa si trascina la
  carta sull'area, oppure si tocca prima la carta e poi l'area. Un dito sposta la mappa, due dita
  ingrandiscono; con il mouse si usano trascinamento e rotella. È la lezione del prototipo 1.
- **Nessun tocco spende soldi da solo.** Serve sempre una conferma con anteprima. Il tocco che apre
  una finestra non può premere un pulsante al suo interno (nel prototipo bastava un blocco di
  450 ms).
- Le zone toccabili misurano almeno 44 × 44 px, i testi almeno 14 px con contrasto 4,5:1. Il colore
  non è mai l'unico segnale. Suono e animazioni si possono spegnere, e senza suono non si perde
  nessuna informazione. Al computer tutto si può fare anche da tastiera. [architetto]
- L'interfaccia si aggiorna quando cambia lo stato, non a ogni fotogramma. Le finestre sono una
  pila: riceve i tocchi solo quella in cima.
- **La città è viva**: auto, giorno e notte, luci, fumo e persone. Case e luci mostrano chi arriva
  e chi parte. Suoni d'ambiente ed effetti sono originali o con una licenza compatibile, annotata.

Lo stile è quello di D43 (11 dicembre 2026): 3D «giocattolo» sulla geografia vera di Taranto,
telecamera libera, zona giocabile tratteggiata. È originale e ispirato al genere, senza copiare
nessun gioco. Si progetta prima per il PC (D44) e anche per le scuole (D45). Ogni generazione a
pagamento richiede prima il sì di Michele sul costo.

## 5. La città e i dati

- **11 quartieri abitati e 5 zone** [Michele], dal ramo `ricerca/dati-citta`:
  - quartieri: Tamburi, Paolo VI, Città Vecchia, Borgo, Tre Carrare-Battisti,
    Italia-Montegranaro, Solito-Corvisea, Salinella, Talsano, San Vito-Lama-Carelli, Lido Azzurro;
  - zone senza gruppi di cittadini: area industriale, porto, Mar Piccolo e saline, isole Cheradi,
    isole amministrative.
- Via Magnaghi sta nel Borgo, via Lupo in Italia-Montegranaro. [Michele]
- Il motore ha oggi 6 quartieri scritti nel codice (`DistrictId`). **L'elenco passa nei dati** e il
  motore lo controlla all'avvio. [architetto] Quartieri e zone diventano tipi diversi: le zone non
  hanno fiducia, gruppi o proteste. I pochi residenti delle zone contano solo nel totale cittadino.
- I numeri dei quartieri vengono dal pacchetto dell'analista. Ogni numero ha una fonte oppure è
  segnato come stima, con il metodo. Poi si **rifà il bilanciamento da capo**: quello attuale vale
  solo per i 6 quartieri di prima.
- I confini della mappa usano gli stessi identificativi dei dati. Una prova automatica lo verifica.
- Il dettaglio 3D completo si concentra sull'area dello stabilimento, sulle aree trasformabili e
  sulla parte inquadrata. Le altre case diventano volumi semplici. Così la città intera può girare
  su un telefono normale.

**Limiti da rispettare sul telefono Android di Michele** [architetto, da confermare alla tappa 1]:
almeno 30 fotogrammi al secondo durante lo spostamento, al livello di dettaglio scelto dal gioco;
prima schermata utilizzabile entro 10 secondi e al massimo 15 MB scaricati al primo avvio, su una
rete 4G. Sui dispositivi lenti il dettaglio si riduce da solo. La pagina non resta mai bianca: se
la mappa 3D non parte, un messaggio chiaro dice che cosa fare.

**Misure della tappa 1** (6 dicembre 2026, pannello `?misura=1` sul telefono Android di Michele,
Chrome 158, schermo 814 × 322 a densità 3): 90 immagini al secondo spostando la mappa, 95°
percentile 12,6 ms, dettaglio alto scelto dal gioco; pronta in 3,8 s. La misura è stata fatta con
il gioco già in memoria del browser (0,01 MB scaricati): il primo avvio scarica al massimo il gioco
costruito, 2,9 MB senza compressione, meno con la compressione di GitHub Pages. **I tre limiti sono
confermati.** La prova decisiva con la città intera resta all'inizio della tappa 5.

## 6. I cittadini

### Chi sono

- Circa **10 gruppi per quartiere, 110 in tutto** [Michele], costruiti dall'istruttore con i dati
  dell'analista. Nomi e storie sono inventati.
- Tutti usano lo stesso modello. Le differenze vengono da cultura, esperienze, notizie che
  ricevono, ferite, possibilità di partire e modo di parlare. [accettata] Parlano italiano.
- **In cento anni le persone cambiano, i gruppi restano.** [accettata] Un gruppo
  è una posizione sociale: per esempio «chi lavora in officina ai Tamburi». A ogni epoca le persone
  al suo interno si rinnovano:
  - nome e voce vengono da varianti scritte e controllate prima, non inventate dal modello;
  - una parte della memoria passa ai figli, soprattutto promesse mantenute o tradite;
  - la ferita iniziale si attenua, mentre quelle nate durante la partita diventano più importanti.

### Quando ragionano

Reagiscono solo i quartieri toccati, non tutta la città ogni anno. [accettata] Le occasioni sono:
avvio e fine di un progetto, dilemmi, promesse mantenute o tradite, scorciatoie o scandali venuti
alla luce e cambi d'epoca. A ogni cambio d'epoca reagiscono tutti i quartieri.

**Una chiamata riguarda un quartiere**, con tutti i suoi gruppi. Se una parte della notizia è
nascosta, si fanno **due chiamate separate**: una per chi la sa e una per chi non la sa. Chi non la
sa non la riceve nemmeno nel testo inviato al modello. [architetto]

**Se la notizia viene fuori** lo decide il motore, con le regole sugli scandali di oggi. **Chi la
viene a sapere** lo decide la regola fissa dell'istruttore su fonti e passaparola. Il modello non
decide nessuna delle due cose. [architetto]

### Che cosa decidono

Per ogni gruppo il modello sceglie solo tra valori ammessi e scrive una frase:

| Campo | Valori |
| --- | --- |
| `resta` | resta, ci pensa, parte |
| `protesta` | no, firma, piazza |
| `fiducia` | da −2 a +2 |
| `sostegno` alla scelta | da −2 a +2 |
| `motivo` | al massimo 15 parole, non mostrato al giocatore |
| `frase` | al massimo 25 parole, italiano parlato |

`sa` lo aggiunge il programma. Le istruzioni sono quelle approvate con l'esame, comprese rabbia
proporzionata alla ferita e fiducia legata al comportamento del Comune. Rabbia sì, insulti,
caricature e prediche sulle strade no.

### Dalle decisioni ai numeri

- **I numeri li calcola solo il motore**, con coefficienti nei dati, in base al peso del gruppo nel
  quartiere. `fiducia` cambia la fiducia del quartiere, `sostegno` e `protesta` la tensione.
  Le firme e le piazze, oltre una soglia, aprono una protesta che può ritardare un progetto. Al
  giocatore si chiede come rispondere. **Le proteste vanno costruite**: oggi `answer-protest` è
  nel contratto, ma il motore la registra senza effetti.
- **`parte` sposta solo una quota del gruppo**, in base a quanto può davvero andarsene. `ci pensa`
  si accumula: più delusioni di fila portano a partire davvero.
- **Un tetto annuale per quartiere** limita gli effetti delle reazioni, quindi nessuna risposta può
  rompere la partita.
- **Niente conti doppi.** Il motore calcola già fiducia e tensione in `city.ts` e cambia la fiducia
  anche dopo promesse e scandali. Se un evento fa reagire i gruppi, la loro reazione **sostituisce**
  l'effetto automatico di quell'evento. La deriva lenta dovuta a lavoro, salute e servizi resta e si
  ribilancia. Aria, salute, servizi e clima restano com'erano. [architetto]
- **Le reazioni non toccano mai la coscienza** (il contatore Red/Blu vero): quella cambia solo per
  ciò che fa il giocatore. Nella prima versione non toccano direttamente nemmeno la reputazione.
  [architetto]
- Ogni gruppo ricorda fiducia, delusioni consecutive e gli ultimi 5 fatti che l'hanno toccato.
  Sono codici di fatti noti al gioco, non testo libero. [architetto]

### La popolazione che sale e scende

**Oggi nel motore i residenti non cambiano mai**: nessuno nasce, invecchia, arriva o parte. Vederli
cambiare in base alle scelte è centrale per Michele, quindi questa parte è da costruire.
[architetto per il metodo]

- Ogni anno il motore aggiorna i residenti di ogni quartiere per età: nascite, passaggi d'età,
  decessi, arrivi e partenze, con tassi presi dai dati. I decessi sono un calcolo demografico
  d'insieme: non si mostrano come numero, evento o punteggio e non sono legati alle singole scelte.
- **Le partenze di fondo** (studio, lavoro, famiglia) seguono i dati. Le decisioni dei gruppi
  aggiungono o tolgono solo le partenze legate alle scelte. **Gli arrivi** dipendono da lavoro, case
  e servizi, con regole nei dati: non li decide il modello.
- I gruppi pesano come quote dei residenti del quartiere. Quando una quota parte, escono persone
  della sua fascia d'età. Chi si sposta tra quartieri non viene contato due volte.
- Chi arriva, parte o cambia età aggiorna anche occupati e disoccupati: le persone nei quartieri e
  la forza lavoro devono sempre tornare. Una prova lo controlla a ogni anno.
- Sulla mappa case e luci mostrano i cambiamenti. Un numero spiega quanto è cambiato e il motivo
  principale.

### Il cervello di riserva

Un cervello a regole riceve gli stessi dati e restituisce **lo stesso formato**, con frasi scritte
e controllate prima. Così il motore ha un solo modo di usare le reazioni. La riserva subentra senza
rete, se il modello non risponde in tempo, se una risposta non è valida o se i soldi sono finiti.
Un'icona discreta spiega quale cervello sta parlando. [architetto]

### Tempi e partite ripetibili

- La richiesta parte subito e il gioco non aspetta. La reazione vale alla prima chiusura d'anno
  dopo l'arrivo. Se manca ancora alla chiusura dell'anno **successivo** alla scelta, decide la
  riserva. Una risposta arrivata dopo si scarta. [architetto]
- Una richiesta in attesa quando si chiude il gioco non si ripete alla riapertura: decide la
  riserva. Lo stesso vale per quelle ancora in attesa alla fine del 2127.
- Ogni reazione usata si registra nella partita con anno, evento, origine (modello o riserva),
  versione del modello e delle istruzioni. **Stesso seme, stesse azioni e stesse reazioni
  registrate danno la stessa partita.** Rigiocare una partita non chiama mai il modello.
- Con lo stesso seme e le stesse scelte, due partite **nuove** possono invece andare diversamente.
  [accettata]

## 7. Il server e la spesa

Oggi non c'è un server. Serve solo per i cittadini, e il resto del gioco funziona anche senza.

- **Il gioco non manda mai testo libero.** Manda codici di evento, quartiere e memoria e pochi
  indici con limiti fissi. Il server controlla tutto e compone il testo per il modello usando i
  suoi dati. Così nessuno può usarlo come chat gratuita o cambiarne le istruzioni.
- **Le risposte si controllano prima di mostrarle**: formato, gruppi previsti, valori ammessi,
  lunghezza, parole vietate e nomi reali da evitare. Se una risposta non passa, per quel gruppo
  decide la riserva. Nessun secondo tentativo automatico, così il costo resta prevedibile.
- **Modello e fornitore si cambiano dalla configurazione**, senza toccare il gioco. [accettata] Si
  parte da Haiku 5.5. Un modello aperto può sostituirlo solo se supera lo stesso esame. Il gioco
  pubblico non usa mai l'abbonamento di Michele.
- **Le chiavi stanno solo sul server** (in locale, in `.env`). Non si conservano testi dei
  giocatori, perché non esistono. Gli indirizzi di rete servono solo a limitare gli abusi, per poco
  tempo e senza salvarli in chiaro.

### Quanto costa

Stima dal prototipo, **non ancora misurata con il servizio a pagamento**: per un quartiere di 10
gruppi servono circa 2.500 token in entrata e 1.200 in uscita. Con Haiku 5.5 (0,10 $ e 0,50 $ per
milione) sono circa 0,00085 $ a chiamata.

- **Al massimo 300 chiamate per partita**, quindi circa 0,26 $. [architetto] I 5 momenti d'epoca
  (l'inizio della partita e i 4 cambi) ne usano 55. Le altre 245 bastano per circa 80 eventi da 3
  quartieri; le notizie con una parte nascosta ne usano di più. Finite le 300 decide la riserva.
- **Con 30 € al mese si giocano poco più di 100 partite complete.** Avere 11 quartieri invece di 5
  non raddoppia quindi il costo, come avevo ipotizzato: il limite vale per partita, e decide
  *quante* reazioni usano il modello. Le chiamate per partita e il ragionamento interno del
  modello, che si paga come testo in uscita, vanno misurati prima del lancio.
- **Tre protezioni per il tetto:**
  1. prima di ogni chiamata il server **prenota** il costo massimo possibile in un contatore
     comune, poi lo corregge con quello vero. Così anche molte chiamate insieme non superano il
     tetto. A 27 € si passa alla riserva fino al mese dopo;
  2. un limite di spesa impostato anche presso il fornitore, se disponibile;
  3. un interruttore per spegnere subito il modello.
- Ci sono anche limiti per partita e per indirizzo di rete. Il tetto si alza solo se lo decide
  Michele, per esempio con uno sponsor.

### Dove sta

Il gioco resta su GitHub Pages finché non serve il server. [accettata] **Vercel o Cloudflare** si
sceglie alla tappa 4, con prezzi e condizioni di quel momento. I criteri sono: costo fisso vicino a
zero, contatore condiviso affidabile, limiti contro gli abusi, uso ammesso anche con sponsor, dati
in Europa se possibile. Ogni costo fisso va approvato da Michele e si aggiunge ai 30 €.

## 8. Salvataggi

Oggi il salvataggio contiene il seme e la storia delle azioni, e ogni modifica ai dati lo rende
illeggibile. Un gioco che cambia spesso non può funzionare così. [accettata: la partita va ripresa
anche dopo un aggiornamento]

- Il salvataggio contiene **lo stato completo**, un numero di versione, la storia e le reazioni.
  Ogni cambio di formato porta con sé una conversione, che non si cancella mai. Un salvataggio di
  una versione futura viene rifiutato con una spiegazione.
- Dopo un aggiornamento dei soli numeri, la partita continua dallo stato salvato con le regole
  nuove, e il cambio viene registrato. Per rigiocarla esattamente servono le regole di ogni tratto:
  per questo ogni versione pubblicata delle regole resta nel repository. [architetto]
- Si salva a ogni fine anno, dopo ogni azione e quando il gioco va in secondo piano. Si tiene anche
  la copia precedente, usata se l'ultima è rovinata. La partita si può esportare e importare come
  file.
- Una cartella di partite di prova, una per ogni versione pubblicata, verifica le conversioni.
- **Le partite del gioco attuale non si possono portare nel nuovo**: quartieri e regole sono
  diversi. Il nuovo gioco usa un archivio separato e non le cancella. [architetto]

## 9. Struttura tecnica

Scelta la **strada A** [accettata]: tenere la base attuale e rifare
l'interfaccia intorno alla mappa.

| Strada | Vantaggi | Svantaggi |
| --- | --- | --- |
| **A. Base attuale** (TypeScript, React, three.js), **scelta** | Tiene motore, prove, mappa e lavoro degli agenti. Si apre da un link e il codice resta pubblico | Le prestazioni sul telefono vanno curate; per gli store servirà un contenitore |
| B. Motore di gioco (Godot o Unity) | Strumenti pronti per giochi e app | Da rifare quasi tutto; versione web più pesante sul telefono |
| C. App nativa | Prestazioni e store | Niente link da condividere, versioni separate da mantenere, controlli degli store a ogni uscita |

| Cartella | Che cosa cambia | Chi ci lavora |
| --- | --- | --- |
| `packages/sim` | quartieri nei dati, popolazione, proteste, accelerazione, ascolto saltato, gruppi, reazioni, versioni delle regole | architetto; parti definite all'esecutore |
| `packages/agents` | cervello di riserva, regola di `sa`, rinnovo dei gruppi | architetto |
| `packages/content` | quartieri, aree, interventi, capitoli, sblocchi, gruppi, coefficienti, con fonti | esecutore da scheda; testi approvati da Michele |
| `packages/voices` | formato, istruzioni e controllo delle risposte, condivisi da server ed esame | architetto |
| `apps/server` (nuova) | controllo delle richieste, chiamata al modello, tetto di spesa | architetto |
| `apps/citta` (nuova) | il nuovo gioco | architetto per lo scheletro; esecutore per le parti definite |
| `apps/game` | il gioco attuale: solo correzioni urgenti | nessuno, salvo necessità |
| `ricerca/` | dati, profili, esame | analista e istruttore |

- **Il gioco attuale resta online finché Michele non approva il nuovo.** Il nuovo si prova a un
  indirizzo separato, segnalato come anteprima. Poi ne prende il posto. [architetto] Le parti della
  mappa che servono si spostano in un pacchetto comune: non si copiano.
- Solo `packages/sim` modifica lo stato. Vietati `Math.random()` e `Date.now()` in `sim` e
  `agents`. L'orologio in tempo reale sta in `apps/citta`, che dice al motore solo quando chiudere
  l'anno.
- Il contratto `state.ts` si modifica una tappa alla volta, con una spiegazione di ogni modifica.
- **Chi scrive non approva il proprio lavoro.** Il codice dell'architetto lo rivede un agente
  indipendente: Fable, dal 22 dicembre 2026 Sonnet 5.6 (D46). [Michele] Quello dell'esecutore lo rivede l'architetto. Si
  unisce solo dopo le prove su un clone pulito e con il sì di Michele.

### Come si prova

- **Motore:** prove a ogni regola; partite rigiocate identiche con reazioni registrate; totali di
  residenti e forza lavoro che tornano sempre.
- **Equilibrio:** i bot giocano con la riserva e con cervelli estremi (tutti arrabbiati, tutti
  contenti, tutti in partenza). La partita deve reggere, nessuna strada deve vincere sempre e la
  condotta deve contare più della strada.
- **Cittadini:** ogni cambio di modello o istruzioni passa dall'esame. Servono zero fughe di
  notizie nascoste, la condotta che pesa più della strada e il sì di Michele su un campione. I
  giudici automatici aiutano, ma **il riferimento è Michele**, finché non andranno d'accordo con
  lui.
- **Server:** prove con un modello finto per risposte sbagliate, lente o assenti, molte richieste
  insieme, tetto raggiunto e richieste manomesse. Nelle prove automatiche non si spende niente.
- **Schermo:** prove automatiche a 640 × 300, 915 × 412 e 1280 × 720, con tocco e mouse. Poi la
  prova che conta: Michele sul suo telefono.

## 10. Lasciare spazio a ciò che verrà

- **Ricerca e partite donate.** Il consenso e l'archivio anonimo, previsti a novembre, **non sono
  mai stati costruiti**. Finché non ci sono, nessuna partita viene raccolta: niente confronto
  anonimo e nessuna statistica sul comportamento dei giocatori. Il contatore tecnico della spesa
  non contiene dati di partita. Prima di raccogliere serviranno un documento, un consenso libero e
  un partner accademico.
- **Notizie.** Gli aggiornamenti saranno nuove versioni dei contenuti, con fonti e persone reali
  tolte. Escono solo dopo l'approvazione di una persona. [accettata] Una partita già iniziata non
  riceve nuovi eventi a metà. [architetto]
- **Modelli aperti e nuovi dati** si potranno aggiungere grazie al formato comune, all'esame e alle
  versioni registrate nelle partite.

## 11. Le tappe

Sono più progetti, non uno solo. **Ogni tappa avrà un piano suo**, finisce con qualcosa che Michele
può vedere o provare, e la successiva parte solo con il suo sì. Le tappe 2 e 3 possono procedere in
parallelo solo su cartelle diverse.

| # | Tappa | Finisce quando |
| --- | --- | --- |
| 0 | **Regole**: aggiornare `CLAUDE.md`, `DECISIONI.md`, `ARCHITETTO.md` e `TASKS.md` (sezione 12) | Michele approva il documento e le regole sono in `main` |
| 1 | **Fondamenta**: `apps/citta`, orizzontale, caricamento, orologio, mappa attuale, nuovi salvataggi, indirizzo di anteprima | sul telefono di Michele si apre, si muove bene e riprende dopo la chiusura e dopo un aggiornamento di prova; i limiti della sezione 5 sono confermati o corretti |
| 2 | **Cuore giocabile**: stabilimento, Tamburi e Mar Piccolo con i dati di oggi; gesti, anteprime, cantieri, accelerazioni, scorciatoie, guida, primo capitolo, popolazione che cambia, cittadini a regole in forma semplice | Michele gioca 15 minuti e vuole continuare. **Altrimenti ci si ferma e si corregge qui**, prima di costruire il resto |
| 3 | **Tutti i quartieri nel motore**: 11 quartieri e 5 zone dal pacchetto dell'analista, popolazione con i dati veri, nuovo bilanciamento | totali verificati, bot in equilibrio, nessuna strada sempre vincente |
| 4 | **Cittadini che ragionano**: 110 gruppi, memoria, riserva completa, proteste, server, tetto e modello | esame superato, sì di Michele su un campione, costo vero misurato (con spesa approvata prima), tetto provato |
| 5 | **Tutta la città**: mappa intera, aree, epoche, capitoli, dilemmi nella nuova forma, ricambio dei gruppi | una partita arriva al 2127 in 55-70 minuti e regge sul telefono |
| 6 | **Finale e cura**: ritratto, modalità libera, suoni, grafica premium | tutto approvato da Michele, con licenze e costi registrati |
| 7 | **Lancio**: prove con persone esterne, accessibilità, informativa sulla privacy, sicurezza; il nuovo gioco sostituisce il vecchio | almeno 4 persone su 5 avviano un cantiere entro 30 secondi senza aiuto; nessun difetto grave aperto; sì di Michele |

L'istruttore serve per la tappa 4. L'analista serve per la 3, per le fonti delle durate e per
l'elenco dei luoghi. Le tappe 1 e 2 non dipendono da loro.

**Rischi da controllare presto:**

1. prestazioni della città intera sul telefono (prima misura alla tappa 1, prova decisiva
   all'inizio della 5);
2. ritmo: attese troppo lunghe con le durate vere (tappa 2);
3. costo vero e tempi di risposta del modello (inizio della tappa 4);
4. qualità delle reazioni, che oggi Michele trova ancora troppo moderate (in corso con
   l'istruttore);
5. durate e quartieri con troppe stime (analista, prima della tappa 3).

## 12. Le regole che cambiano

Michele le ha approvate con questo documento: sono decisioni sue, registrate nella tappa 0.

| Oggi | Diventa |
| --- | --- |
| `CLAUDE.md`, regola 2: il modello linguistico produce solo testo e non decide esiti | Il modello sceglie le decisioni dei gruppi **tra valori ammessi** e scrive le frasi. Numeri ed esiti li calcola il motore. Non tocca mai il contatore morale |
| `CLAUDE.md`, regola 3: stesso seme e stesse azioni danno la stessa partita | Stesso seme, stesse azioni **e stesse reazioni registrate**, con le stesse versioni delle regole, danno la stessa partita. Restano vietati `Math.random()` e `Date.now()` in `sim` e `agents` |
| `CLAUDE.md`, regola 9: ogni schermata funziona a 360 px, in verticale | Telefono **solo in orizzontale**, da 640 × 300 px |
| `CLAUDE.md`, regola 10: tempi realistici | **Resta**. L'orologio corre (36 secondi per anno all'inizio); accelerare non scende sotto la durata minima documentata, saltare le fasi va verso Red. Gli effetti dei progetti arrivano ancora solo con l'esercizio; le persone possono reagire prima |
| `CLAUDE.md`, tabella dei moduli | Si aggiungono `apps/citta`, `ricerca/` e i ruoli della sezione 9 |
| D8 e «Desktop e mobile»: telefono in verticale, un quartiere per volta | Mappa intera in orizzontale, dito o mouse (D25) |
| D10, D11 e «Struttura del tempo»: sessione di almeno un'ora, partita di 2-3 ore | Partita intera di circa un'ora, che si può riprendere (D26). Restano 100 turni e 5 epoche |
| D9 e «Costi»: modello solo nei momenti chiave | Modello nelle reazioni dei quartieri toccati, al massimo 300 chiamate per partita e 30 € al mese, poi riserva (D27) |
| D13, «Cervello dei cittadini»: regole nel gioco pubblico, modello solo per lo studio | Modello linguistico nel gioco pubblico, regole come riserva (D28) |
| D23 e T13: interfaccia gestionale | Superate dalla nuova interfaccia (sezione 4) |
| `ARCHITETTO.md`, sezione 1: l'architetto non scrive il codice dei task | Ruoli della sezione 9, con Fable come revisore (D29) |
| — | Nuove: mappa come meccanica centrale (D30); 11 quartieri e 5 zone (D31); solo casse della città, mai soldi veri (D32); niente dialetto (D33); notizie solo con approvazione (D34); finale e modalità libera (D35); sblocchi per epoche e traguardi (D36); ricambio delle generazioni (D37) |

**Restano:** Red/Blu e le cinque dimensioni (e nessun peso morale alle strade), i nomi inventati, i
luoghi veri, i numeri nei dati con una fonte, il tono sobrio, il codice aperto, D21 e D41 (che dal 6 dicembre
sostituisce D22) per i consiglieri e D24 per la grafica. T14 e T15 si riscrivono nelle tappe 5 e 6.

## 13. Che cosa decide chi costruisce

Nomi di file e funzioni interne, animazioni, tecnica per alleggerire la mappa, struttura interna
del server e valori iniziali dei coefficienti, dichiarati come stime e poi provati con i bot.

**Non decide**: testi visibili, nomi dei personaggi, luoghi delle aree, costi, cambi al contratto e
tutto ciò che è segnato [Michele]. Le scelte [architetto], una volta approvato il documento, si
cambiano solo chiedendo all'architetto. Se tocca contenuti, aspetto o costi, l'architetto chiede a
Michele.

## Fonti interne

- Prototipo 1 (cantiere): tenuto il 28 novembre, con i difetti trovati sul telefono da Michele.
- Prototipo 2 (cittadini): tenuto il 29 novembre. Prove successive in `ricerca/cittadini/`, ramo
  `ricerca/cervello-cittadini`.
- Quartieri e inventario dei dati: `ricerca/dati/`, ramo `ricerca/dati-citta`.
- Indicazioni generali usate dalle skill `game-ui-ux` (area sicura, pila di finestre, interfaccia a
  eventi, contrasto), `save-systems` (versioni, conversioni e copia di riserva) e `prototype-fast`
  (dai prototipi si riportano le lezioni, non il codice).
