# Bonifiche reali e gioco: che cosa possono dare i dati di Postilva

Rapporto dell'analista dei dati per Michele e l'architetto, 5 dicembre 2026. Fonte: Postilva,
«Bonifiche Ilva» (https://bonifiche.postilva.it/), dati al 1° dicembre 2026, adattati come spiegato in
[README.md](README.md). **Solo proposte:** le modifiche al gioco le decide l'architetto.

> **Aggiornamento del 22 dicembre 2026.** Questo rapporto descrive i dati al 1° dicembre. Da allora le aree certificate
> sono 4 e non 1 (Tamburi, solo i primi 30 centimetri di terreno) e ci sono due percorsi completi di 8,9 e 10,1 anni:
> vedi [RAPPORTO-2.md](RAPPORTO-2.md).

## In breve

- **37 aree** legate allo stabilimento, nel Comune di Taranto e fuori: suoli, falde, discariche,
  amianto e fondali del Mar Piccolo. **Una sola ha la bonifica certificata**, un sottoperimetro del
  quartiere Tamburi, dopo circa 15 anni. Sulle altre ci sono analisi, progetti, coperture senza
  certificato o interventi parziali.
- **Le fasi brevi esistono, ma sono rare.**
  - **Fasi che si chiudono in mesi:** approvare un piano delle analisi, esaminare un'analisi di
    rischio, aggiudicare una gara.
  - **Fasi che durano anni:** fare e validare le analisi (1-3 anni), passare dal progetto ai lavori
    (2-12 anni, o mai).
  - **Ritardi più frequenti:** ricorsi, mandati che scadono, progetti respinti e rifatti.
- **Per il gioco** i dati danno tre cose:
  - proporzioni credibili tra le fasi, per il compito 5;
  - un elenco di aree reali da trasformare, quasi tutte nell'area industriale, ai Tamburi, nel Mar
    Piccolo e a Statte;
  - fatti veri da cui ricavare dilemmi, purché nel gioco i soggetti restino inventati.

## 1. Che cosa dicono i dati

| Stato (mia classificazione, vedi README) | Aree | Dove |
|---|---:|---|
| bonifica certificata secondo gli enti | 1 | Tamburi (D5, sottoperimetro SP4) |
| dichiarata non contaminata o a rischio accettabile, senza bonifica | 5 | Tamburi 2, area industriale 1, Statte 2 |
| coperta o messa in sicurezza, senza certificato | 3 | discariche: area industriale 1, Statte 2 |
| interventi parziali o provvisori | 10 | Tamburi 5, area industriale 3, Statte 2 |
| solo analisi, progetto o atti | 15 | Tamburi 5, Statte 5, Mar Piccolo 3, area industriale 2 |
| nessuna analisi completa né intervento | 3 | Statte 2, Crispiano 1 |

- **Che cosa c'è da bonificare:** suoli in 22 aree, falda in 11, discariche in 7, rifiuti
  abbandonati in 5, amianto in 3 e fondali in 3.
- **Dichiarato, non verificato.** Molti passi avanti si conoscono solo dalla parola del soggetto
  obbligato. Per esempio: «non contaminato» solo per autocertificazione (D16, D17); copertura finita
  senza certificato (A3, A4); amianto «tolto in gran parte» senza conferma di un ente (C35).
  Nel file ogni fase e ogni cifra dice se è un fatto documentato o una dichiarazione.
- **Soldi.** Le cifre complessive sono **calcoli di Postilva**, nella sua pagina «soldi», non
  dati ufficiali:
  - il fondo lasciato dagli ex proprietari ha 1.157 milioni €, di cui circa 632 usati soprattutto
    per far funzionare la fabbrica;
  - i fondi pubblici assegnati alle aree sono circa 199 milioni, e ne sono stati pagati 4,46,
    circa il 2%.

## 2. Durate reali delle fasi (per il compito 5)

Le durate sono ricavate dalle date di Postilva e **riviste a mano**: in `durate.csv` contano solo
quelle con `revisione` = `valida`. I casi sono pochi e spesso legati tra loro, quindi sono ordini di
grandezza, non medie statistiche.

| Fase | Casi | Durata | Note |
|---|---:|---|---|
| Approvazione del piano delle analisi (dall'invio) | 9 | 3-12 mesi, di solito circa 4 | 8 casi sono decreti del Ministero dello stesso periodo (gennaio-settembre 2021): non sono indipendenti |
| Dal piano approvato all'inizio dei prelievi | 4 | 4-11 mesi | A8, A9, A13, B9 |
| Dal piano approvato alla validazione delle analisi | 8 | 1-3,3 anni (mediana 1,9) | tutto lo stabilimento: 12 anni (C1) |
| Esame dell'analisi di rischio | 4 chiusi, 2 aperti | 2-11 mesi se si chiude; aperti da 1,5-3 anni | A8 e A9 respinte: si ricomincia |
| Approvazione del progetto | 1 | 2,4 anni | discarica Nord-Ovest (A2) |
| Dal progetto approvato alla gara | 1 | 1,6 anni | cimitero (B8) |
| Dal progetto approvato all'inizio dei lavori | 2 chiusi, 1 aperto | 2,3 anni (B8); 7,4 anni, e solo per lavori d'emergenza (B10) | A2: primo progetto del 2015, nessun lavoro dopo 11,9 anni |
| Dalla gara all'aggiudicazione | 1 chiuso, 1 mai | 7 mesi (B8) | Mar Piccolo: gara del 2018 mai aggiudicata (B13) |
| Lavori | 2 (più 1 dalla cronologia) | circa 1-2 anni | copertura di una discarica (A3), rimozione di pneumatici (D16, fine dichiarata dal gestore storico); suoli del Tamburi SP1-SP3: dal contratto al conto finale circa 1 anno |
| Dall'inizio dei lavori alla sospensione | 1 | 4 giorni | ricorso di un'altra impresa (B8); nel 2020 di nuovo sospesi dopo 3 mesi, alla scadenza del mandato del Commissario |
| Dalla prima comunicazione alla certificazione | 1 | circa 15 anni | Tamburi SP4 (D5): procedimenti dal 2005, certificazione nel 2020 |

**Come si legge per il gioco** (proposta per il compito 5):

- **Proporzioni tra le fasi:** analisi 2 anni, progetto 1,5, gara 0,5, lavori 1-2. Se il gioco
  accorcia i tempi, come vuole Michele, conviene accorciare tutto in proporzione.
- **L'attesa è quasi tutta tra una fase e l'altra**, più che dentro le fasi: progetti respinti,
  analisi di rischio rifatte, gare sospese. Nel gioco può diventare un rischio di ritardo che le scelte
  del giocatore aumentano o riducono, invece di un tempo fisso.
- **Rischi reali che si possono trasformare in eventi:**
  - ricorso di un concorrente (lavori fermi per mesi);
  - mandato del responsabile che scade (lavori sospesi);
  - gara con un solo concorrente (A2);
  - fondi europei revocati (B8);
  - analisi di rischio respinta (A8, A9).
- **Coerenza con quanto già deciso.** La «grande bonifica in 10-15 anni» di `docs/DECISIONI.md` è
  compatibile con l'unico caso certificato, circa 15 anni. Per le bonifiche grandi, come falda dello
  stabilimento e Mar Piccolo, **non c'è nessun caso concluso** da cui prendere una durata.

## 3. Aree trasformabili della mappa

Posizione confrontata con i quartieri approvati e con i confini comunali (dettagli in `aree.csv`):

- **Area industriale (7 aree), divisa in quattro parti (decisione D38):**

  | Parte | Aree | Stato |
  |---|---|---|
  | stabilimento | suoli (C1), amianto (C35) | solo analisi; amianto tolto in parte secondo il gestore |
  | falda | C2 | misure provvisorie (barriera di pozzi dal 2018) |
  | discariche | discarica del cementificio (A4) | coperta senza certificato, falda a valle pompata ogni settimana |
  | aree verdi | A12, A13, A16 | rifiuti sepolti in parte tolti; analisi di rischio ferma; una dichiarata non contaminata |
- **Tamburi (13 aree).** Le aree sono:
  - suoli del quartiere in quattro sottoperimetri, uno certificato (D1-D5), e la falda (D6);
  - collinette ecologiche (A15), cimitero San Brunone (B8), campo sportivo (B9), aree verdi delle
    scuole (B2);
  - tre aree nella campagna verso lo stabilimento (A10, A11, A17).

  È il quartiere dove il gioco può mostrare meglio la differenza tra «lavori fatti» e «certificato»
  (D1-D4: lavori fatti secondo il Comune, certificazione mai rilasciata).
- **Mar Piccolo (3 aree, zona «acque»).** Fondali del 1° seno: studi conclusi, una gara mai
  aggiudicata, un'area di 170 ettari davanti all'Arsenale senza progetto approvato. È l'esempio più
  chiaro di bonifica che il gioco può proporre come grande progetto a fasi.
- **Zona di confine (14 aree a Statte e Crispiano, decisione D38).** Comprendono la Gravina di
  Leucaspide con circa 5 milioni di m³ di rifiuti, le discariche, l'area vasta di Statte e la zona PIP.
  Sono in `confine.json`, ciascuna con fasi, durate ed effetti su Taranto:

  | Effetto su | Aree | Natura |
  |---|---|---|
  | area industriale | zona PIP (B10), discarica Nuove Vasche (A7) | fonte |
  | area industriale | Gravina (A1), discariche (A2, A3), fanghi e aree vicine (A5, A6), area verde ovest (A8), depositi di pneumatici e traversine (D16, D17) | stima dichiarata: falda verso il mare attraverso la zona industriale, oppure aree che fanno parte dello stabilimento |
  | Paolo VI | area verde vicino all'Ospedale Nord (A18) | stima dichiarata: quartiere più vicino, a circa 1 km; posizione non verificata da Postilva |
  | nessuna zona di Taranto | area vasta di Statte (D8), area verde Nord (A9), cava di Crispiano (A14) | conseguenze documentate a Statte, o nessuna |

  **Per il gioco:** quasi tutte le conseguenze verso Taranto passano dall'area industriale. Una
  bonifica della zona di confine può quindi pesare sulla falda dell'area industriale. Viceversa,
  l'area vasta di Statte mostra il percorso opposto: le ricadute dall'aria vanno dallo stabilimento
  verso Statte. **Nessuna fonte collega direttamente le aree di Statte alla falda dei Tamburi.** Se
  il gioco vuole questo legame, deve presentarlo come ipotesi.

## 4. Costi (ordini di grandezza)

Le cifre sono di Postilva e vengono dagli atti citati. Molte cifre spese sono dichiarate dal gestore
storico e ferme a febbraio 2023.

| Che cosa | Costo |
|---|---|
| Analisi di un'area piccola (campo sportivo, aree delle scuole) | 0,1-0,2 milioni € |
| Copertura di una discarica | 5-30 milioni € (A3 5,6 spesi; A4 13,6 spesi; A2 29,8 di progetto) |
| Bonifica del cimitero | 17,5 milioni € stimati, 9,4 disponibili |
| Fondali del Mar Piccolo | 32,3 milioni € (gara del 2018); 33,5 milioni € (proposta 2025 per 170 ettari) |
| Zona PIP di Statte | 124,1 milioni €, di cui 89,9 assegnati |
| Amianto dello stabilimento | circa 20 milioni € spesi al 2025 (dichiarati), il resto non stimato |

**Spunto per il gioco:** il divario tra soldi stanziati e soldi spesi. Ci sono aree con decine di
milioni messi da parte e meno del 3% speso (A9, A15, A8), mentre per altre il costo non esiste ancora
perché manca il progetto. È un dato vero e confrontabile.

## 5. Fatti da cui ricavare dilemmi

Sono fatti veri, ciascuno con i documenti in `schede.json`. **Nel gioco vanno trasformati:**
stabilimento, aziende e persone restano inventati (regola 6). Accanto a ogni fatto c'è la dimensione
morale che potrebbe toccare.

1. **Scuole chiuse.** Nel 2019 le scuole vicino alle collinette restano chiuse per circa 6 mesi,
   dopo un sequestro (A15). *Cura.*
2. **Campo sportivo recintato.** Dal 2024 è chiuso per piombo nel terreno, e le analisi complete
   arrivano solo nel 2026 (B9). *Cura, verità.*
3. **Divieti a Statte.** In 19 zone, nel 2017-2018, è vietato arare e coltivare cibo; non risultano
   proroghe (D8). *Cura, ascolto.*
4. **«Non contaminato» sulla parola.** Due aree risultano pulite solo per l'autocertificazione di chi
   le ha usate (D16, D17). *Verità, legalità.*
5. **Coperto, ma senza certificato.** Due discariche coperte, nessun certificato, causa sulle
   garanzie persa (A3, A4). *Parola, legalità.*
6. **Scadenze spostate.** L'amianto andava tolto entro il 2023; poi è stato rinviato «a fine vita»
   degli impianti, e nel 2026 la Cassazione lega la ripartenza alla sua rimozione (C35). *Parola.*
7. **La gara mai aggiudicata.** Gara da 32,3 milioni per il Mar Piccolo, sospesa nel 2020 alla scadenza
   di un mandato, mai aggiudicata (B13). *Parola, ascolto.*
8. **Il cantiere fermo.** Lavori al cimitero sospesi dopo tre mesi, fondi europei revocati, cumuli di
   terra ancora lì nel 2023 (B8). *Parola, cura.*
9. **Soldi fermi.** 18,4 milioni messi da parte per un'area, meno del 3% speso fino a febbraio 2023,
   ultimo dato disponibile (A9).
   *Parola, verità.*
10. **Pratica archiviata.** L'analisi di rischio viene respinta e la pratica archiviata: l'area resta
    contaminata senza bonifica (A9). *Legalità.*
11. **Una su trentasette.** In oltre vent'anni di procedimenti, una sola area certificata (D5).
    *Verità* (come la città racconta i propri progressi).

Nessuno di questi fatti dà un peso morale alle strade di riconversione (regola 5): riguardano il *come*
(trasparenza, promesse mantenute, controlli), non il *che cosa*.

## 6. Limiti da tenere presenti

- **Fonte unica.** Postilva è un'associazione. Riporta atti ufficiali con il loro numero, ma la
  selezione e le valutazioni (per esempio «nessuna fonte dice che i lavori siano partiti») sono sue.
- **Durate.** Poche, spesso legate tra loro, e quasi solo per le fasi iniziali. Mancano durate di
  bonifiche grandi concluse.
- **Classificazioni mie.** Stato, tipo di inquinamento, natura del dato e durate valide sono mie
  letture del testo di Postilva: andrebbero riviste da chi conosce i procedimenti.
- **Aggiornamento.** I dati sono al 1° dicembre 2026, e il sito cambia spesso (23 schede aggiornate
  a novembre). Per aggiornare basta riscaricare `dati.js` e rilanciare `estrai.py`.
