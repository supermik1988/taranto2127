# Bonifiche: i dati di Postilva

Lavoro dell'analista dei dati, 5 dicembre 2026. Fonte: **Postilva, «Bonifiche Ilva»,
https://bonifiche.postilva.it/**, con i dati aggiornati dall'associazione al 21 dicembre 2026 (seconda lettura,
22 dicembre; che cosa è cambiato è in [RAPPORTO-2.md](RAPPORTO-2.md)).
L'associazione ha dato il permesso di usarli: me l'ha riferito Michele, non l'ho visto per iscritto.

Che cosa serve al gioco, e perché, è in [RAPPORTO.md](RAPPORTO.md).

## Condizioni d'uso (dalla pagina privacy.html di Postilva, aggiornata al 23 novembre 2026)

- **Licenza dei contenuti di Postilva.** Testi, report, tabelle e disegni sono in **CC BY 4.0**: si
  possono copiare e modificare, anche per scopi commerciali, citando «Bonifiche Ilva» con il link al
  sito e dicendo se sono stati modificati. **Qui sono modificati:** estratti, con nomi di aziende e
  persone sostituiti dal ruolo, e con classificazioni aggiunte da me. Il codice del sito è in MIT.
- **Che cosa la licenza non copre.** Documenti degli enti, foto, mappe e caratteri hanno le loro
  licenze. Il contorno dello stabilimento e alcuni punti della mappa vengono da OpenStreetMap (ODbL).
  Dei documenti degli enti qui ci sono solo titolo, ente, anno, numero e collegamento, non il testo.
- **Persone.** Postilva cita le persone solo per il ruolo che hanno negli atti. Qui i nomi non ci
  sono proprio.
- **Metodo dichiarato da Postilva.** Ogni frase viene da un documento ufficiale (Ministero, Regione,
  ARPA, ISPRA, Commissario…), citato con il suo numero. I giornali non sono fonte. Un'area è
  «bonificata» solo con il certificato.
- **Citazione.** Postilva va sempre citata come fonte: è in ogni file (`schede.json`, campo `fonte`)
  e in ogni riga (pagina della scheda).

## Come ho letto il sito

- **Il file robots.txt permette tutto.** La sitemap elenca 35 pagine: la home, mappa.html,
  soldi.html e 32 schede in /r/.
- **Le richieste sono state 7**, ognuna una volta sola, il 5 dicembre 2026: robots.txt, sitemap.xml,
  la home, privacy.html e i due file di dati della home (`dati.js` e `comune.js`). C'erano almeno 3,5
  secondi tra una richiesta e l'altra, con un identificativo generico, senza nomi né contatti.
- **Non ho scaricato le 32 schede in HTML.** Esiste già un file di dati pronto: `dati.js`, che
  l'associazione genera dalle schede approvate e che le contiene tutte. La nota sulle fonti è nella
  home e in privacy.html.
- **Le copie grezze** e il registro delle richieste (ora, esito, impronta di ogni file) sono in
  `D:\NEW FILE\TARANTO2127\dati-originali\postilva\`, fuori da Git.

## I file

| File | Che cosa contiene |
|---|---|
| `aree.csv` | una riga per area (37, con i codici di Postilva): comune, quartiere o zona, sottozona dell'area industriale, effetti su Taranto delle aree di confine, posizione, tipo di inquinamento, stato, sintesi, costi, prima e ultima data, pagina di Postilva |
| `confine.json` | le 14 aree della «zona di confine» (decisione D38): nome, tipo di inquinamento, stato, fasi con date e fonti, durate valide, `effetti_su` |
| `schede.json` | per scheda (32): esito, soggetti, fondi, fasi con data, soldi e documenti citati. Ogni fase e ogni cifra ha i numeri dei documenti e la sua natura |
| `durate.csv` | durate tra due tappe della stessa pratica, ricavate dalle date, con la mia revisione (`valida` o `scartata`) |
| `estrai.py` | rifà tutto dalle copie grezze: `python ricerca/dati/postilva/estrai.py "<originali>"` |
| `controlla.mjs` | il controllo: `node ricerca/dati/postilva/controlla.mjs` |
| `brt.json`, `brt.py`, `controlla-brt.mjs` | bus rapido: dati, generatore e controllo |
| `FONTI-UTILI.md` | altre fonti ufficiali, per tema |

## Ruoli al posto dei nomi

| Ruolo | Chi è |
|---|---|
| gestore storico | la società che ha gestito lo stabilimento fino al 2018, oggi in amministrazione straordinaria; comprende anche il gestore pubblico precedente |
| gestore attuale | la società che gestisce lo stabilimento dal 2018, in amministrazione straordinaria dal 2024 |
| Commissario | il Commissario straordinario per la bonifica di Taranto, nominato dal Governo; «di allora» quando Postilva ne cita uno per nome |
| impresa incaricata | ditte, studi tecnici e raggruppamenti di imprese che hanno fatto analisi o lavori |
| società di ingegneria del Ministero | la società pubblica che progetta per il Ministero dell'Ambiente |
| cementificio, raffineria | gli impianti vicini allo stabilimento |
| patrimonio destinato del gestore storico | il fondo per bonifiche e risanamento formato con le somme degli ex proprietari |

Enti pubblici, tribunali e luoghi restano con il loro nome. Le scuole, l'ospedale e le vie che portano
il nome di una persona sono scritti come «scuole del quartiere», «Ospedale Nord», «una via del quartiere».

## Che cosa ho aggiunto io (e quanto fidarsi)

- **Quartiere o zona.** Il punto dell'area è confrontato con gli 11 quartieri e le 5 zone approvati
  (compito 1) e con i confini comunali ISTAT 2021.
  - **Posizioni:** 26 aree hanno coordinate da un documento ufficiale. 11 hanno un punto indicativo
    messo da Postilva, con l'errore che dichiara; per le tre schede su tutto lo stabilimento il punto
    non conta e la zona è l'area industriale.
  - **Fuori dal Comune:** 14 aree sono a Statte o a Crispiano. Per la decisione D38 dell'architetto
    stanno nella `zona-di-confine`, sul bordo della mappa, con il campo `effetti_su` (vedi sotto).
  - **Area industriale in quattro parti** (D38), colonna `sottozona`:
    - **stabilimento:** suoli e amianto (C1, C35);
    - **falda:** C2;
    - **discariche:** la discarica del cementificio (A4);
    - **aree verdi:** A12, A13, A16.
  - **Attenzione ai Tamburi:** nella nostra divisione il quartiere comprende la campagna intorno allo
    stabilimento. Per questo ci cadono anche aree vicine alla fabbrica, come Land A, Land C e Pozzo 25.
- **Effetti delle aree di confine su Taranto** (`effetti_su` in `confine.json`). Ogni effetto indica la
  zona di Taranto, come ci arrivano le conseguenze e la natura:
  - **fonte**, se la conseguenza è scritta in un documento citato da Postilva: succede per 2 aree, la zona
    PIP (la falda «scorre verso il mare» e l'area confina con lo stabilimento) e la discarica Nuove Vasche
    (l'acqua passa dall'impianto di trattamento dello stabilimento);
  - **stima dichiarata**, con il motivo, per 9 aree: per lo più la falda che scende verso il mare
    attraverso la zona industriale.

  Per 3 aree la lista è vuota, con una nota: l'area vasta di Statte (le conseguenze, cioè i divieti sul
  cibo, restano a Statte, e la causa va dall'area industriale verso Statte), l'area verde Nord (accanto
  alle case di Statte) e la cava di Crispiano.
- **Tipo di inquinamento** (suoli, falda, fondali, discarica, rifiuti, amianto). È una mia lettura
  della sintesi e della scheda di Postilva.
- **Stato, in sei classi**, dalla più avanzata alla più ferma:
  1. bonifica certificata;
  2. dichiarata non contaminata;
  3. coperta senza certificato;
  4. interventi parziali;
  5. solo analisi o progetto;
  6. nessun intervento.

  È una mia classificazione. Le scelte discutibili hanno una nota (`nota_stato`); l'esito di Postilva
  resta accanto, adattato.
- **Natura di ogni fase e di ogni cifra.** È riconosciuta da parole del testo di Postilva, quindi può
  sbagliare in qualche caso:
  - **fatto documentato:** c'è un documento citato, che può anche essere del gestore;
  - **dichiarazione di un soggetto coinvolto, non verificata:** per esempio «secondo il gestore» o
    un'autocertificazione;
  - **calcolo o valutazione di Postilva:** per esempio «calcolo nostro»;
  - **previsione.**

  Le cifre spese dal patrimonio destinato vengono dai rendiconti del gestore storico, fermi a febbraio
  2023: sono dichiarazioni.
- **Durate.** Le tappe (piano, analisi, analisi di rischio, progetto, gara, lavori, certificazione)
  sono riconosciute da parole chiave, poi **riviste a mano una per una**: 48 valide, 42 scartate con il
  motivo. Dieci delle valide (quartiere Tamburi) sono legate a mano in `estrai.py`, elenco `DURATE_A_MANO`. In più, per ogni scheda c'è l'arco della cronologia, che può partire dall'origine
  dell'inquinamento e quindi non è una durata amministrativa.

## Collegamenti e nomi: le scelte da confermare

- **I collegamenti.** Su 786 documenti citati, 536 hanno un collegamento ufficiale e qui ne restano
  393. **143 sono omessi perché l'indirizzo contiene il nome di un'azienda**: per esempio una cartella
  con quel nome, o il dominio dell'osservatorio del Ministero sullo stabilimento, che porta il nome
  dell'azienda attaccato. Il documento si trova nella scheda di Postilva con lo stesso numero. 250
  documenti non hanno un collegamento nemmeno in Postilva. I cognomi si cercano solo come parola
  intera, perché un cognome può essere anche un pezzo di parola (per esempio «giustizia»).
- **Le pagine.** Tre pagine di Postilva hanno il nome di un'azienda nell'indirizzo (aree A4, C1, C2):
  qui rimandano alla mappa del sito con il codice dell'area.
- **Il titolo del sito.** «Bonifiche Ilva» resta, perché la licenza chiede di citarlo. È l'unica
  eccezione, e `controlla.mjs` la ammette solo tra virgolette.

## Il controllo

`controlla.mjs` **fallisce** in questi casi:

- quartieri o zone inesistenti, o aree di Taranto senza quartiere;
- aree fuori dal Comune non nella zona di confine, e aree industriali senza sottozona;
- nella zona di confine: aree mancanti, effetti su zone inesistenti, fonti che non risultano, stime
  senza motivo, liste di effetti vuote senza nota;
- nomi di aziende o persone, comprese le forme tipiche: una forma societaria, un titolo professionale
  seguito da un nome, un'iniziale seguita da un cognome, «impresa» o «Commissario» seguiti da un nome;
- copie grezze nella cartella, stati o tipi non previsti, collegamenti con nomi.

**Segnala invece** come avvisi i dati senza fonte e le fonti citate che non risultano tra i documenti.
Oggi: 0 errori e 0 avvisi. Ogni fase e ogni cifra di Postilva cita almeno un documento.

## Luoghi candidati alla trasformazione (22 dicembre 2026)

`aree-candidate.csv` propone i luoghi trasformabili di ogni quartiere; [CANDIDATE.md](CANDIDATE.md) è la
stessa lista da leggere. Fonte principale: **Postilva, «Patrimonio comune», https://patrimonio.postilva.it/**
(dati del 21 dicembre 2026), modificata: scelta, giudizi e frasi sono miei.

| Sito | robots.txt | Licenza | Richieste |
|---|---|---|---|
| patrimonio.postilva.it | permette tutto | testi e schede CC BY 4.0, da citare come «Patrimonio comune – Postilva»; esclusi documenti degli enti, foto, mappe e caratteri | circa 9; c'è un unico file con tutte le 194 schede, quindi le pagine non sono state scaricate |
| Comune, sito della trasparenza | permette le pagine usate | nessuna licenza trovata: qui ci sono solo dati e collegamento, non il documento | circa 6 |
| Catasto (servizio WFS dell'Agenzia delle Entrate) | il server nega l'accesso al file (errore 403), quindi non so che cosa permette; il servizio dati invece risponde ed è pubblico | CC BY 4.0, dichiarata dal servizio | 12 riquadri piccoli; 3 richieste respinte come non valide e ripetute una volta |

Sempre almeno 3 secondi tra due richieste, identificativo generico, nessuna foto.

- **Quartiere.** È ricavato dal punto con i nostri confini, non da quelli di Postilva.
- **Posizione.** `particella` = centro del lotto (da Postilva o dal Catasto; con più lotti, il primo).
  `indicativa` = punto messo da me su una via o una piazza di OpenStreetMap (ODbL), da correggere prima di
  disegnare.
- **Superficie.** `area_particelle_m2` è il **lotto**, non l'edificio. `superficie_dichiarata_m2` è quella
  scritta nel piano delle alienazioni del Comune.
- **Verificato.** `sopralluogo` = Postilva ci è andata di persona. Lo ha fatto solo ai Tamburi, a Paolo VI e in
  Città Vecchia. Tutto il resto viene da documenti, catasto o stampa.
- **Importi.** Vengono dalle tabelle del Comune, lette sull'immagine della pagina perché il testo estratto dal
  PDF è disallineato. Sono valori di vendita o importi in programma, non soldi già spesi.
- **Esclusi.** Case e alloggi; i negozi singoli; le scuole attive; gli edifici con molte abitazioni.
- **Lido Azzurro ha un solo luogo.** L'elenco comunale 2024 registra dentro il quartiere solo strade; il piano
  delle alienazioni non ha nulla. I due luoghi più vicini sono oltre il fiume, sulla SS 106: per i nostri confini
  stanno nei Tamburi. Cinque terreni del foglio 167 non sono stati trovati nei riquadri scaricati.

Si rifà con `python ricerca/dati/postilva/candidati.py "<originali>"` e si controlla con
`node ricerca/dati/postilva/controlla-candidate.mjs`.

## Bus rapido (22 dicembre 2026)

`brt.json` contiene l'asse delle due linee, i tratti in cui l'altro senso di marcia passa per altre vie, costi,
tappe, durate e fonti, da documenti ufficiali. Le 103 fermate vengono da **Postilva, osservatorio sul BRT di Taranto,
https://brt.postilva.it/**.

| Sito | robots.txt | Licenza | Uso |
|---|---|---|---|
| brt.postilva.it | permette tutto | **tutti i diritti riservati**: niente copia o riuso di fermate, mappa, testi e foto senza autorizzazione | solo le fermate, con il permesso dell'associazione riferito da Michele il 22 dicembre 2026 (non l'ho visto per iscritto) |
| cantieretrasparentebrt-taranto.it (Comune) | permette tutto tranne /wp-admin/ | non indicata | percorso e date dei cantieri |
| Decreti del Ministero, Gazzetta europea, sito del Comune | permettono le pagine usate | atti ufficiali; riuso libero per la Gazzetta europea | costi, scadenze, tappe |
| postilva.it | permette tutto | non riutilizzato | solo letto, cinque pagine |

- **Le fermate non hanno una licenza aperta.** Il permesso riguarda il nostro progetto: la CC BY-SA dei contenuti di
  TARANTO2127 non le copre. Se entrano nel gioco, va scritto anche in `docs/FONTI.md` (lo decide l'architetto).
- **Tracciato del Comune:** non ha una licenza scritta; Michele ha deciso di tenerlo, citando il Comune. La legge italiana considera aperti i dati che
  un ente pubblica senza licenza (Codice dell'amministrazione digitale, articolo 52, comma 2), ma è una mia lettura,
  non un parere legale.
- **Asse:** cammino più breve tra i due capolinea lungo il disegno ufficiale, semplificato con uno scarto massimo di 4 metri.
- **Una fonte senza collegamento:** l'indirizzo del comunicato dell'azienda dei trasporti contiene il suo nome.

Si rifà con `python ricerca/dati/postilva/brt.py "<originali>"` e si controlla con
`node ricerca/dati/postilva/controlla-brt.mjs`.
