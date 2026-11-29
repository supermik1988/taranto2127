# Prototipo 3 — Reazioni proporzionate e frasi varie

QUESTION:   Con profili più ricchi, una regola fissa per `sa` e istruzioni nuove, Haiku 5.5 corregge
            le debolezze del prototipo 2 (reazioni tiepide, frasi ripetitive, `sa` discutibili)
            senza perdere misura, rispetto dei profili e assenza di prediche?
STESSE COSE DEL PROTOTIPO 2: 5 quartieri, 50 gruppi, 4 situazioni, Haiku 5.5 lanciato da agenti di
            Claude Code, un agente per quartiere. Ancora usa e getta.
TIMEBOX:    una sessione.
RESULT:     2026-11-29, in attesa del giudizio di Michele. Numeri in `RISULTATI.md`.

## Che cosa è cambiato

**1. Cinque campi nuovi nei profili** (`gruppi.json`):

| Campo         | A che serve                                                                 |
| ------------- | --------------------------------------------------------------------------- |
| `ferita`      | che cosa ha già colpito il gruppo: un figlio malato, un lavoro perso, una promessa tradita |
| `puo_partire` | quanto il gruppo è davvero libero di andarsene, e perché                     |
| `voce`        | come parla: ritmo, lessico, di che cosa parla di solito                       |
| `canali`      | da dove prende le notizie, da un elenco fisso (`canali_ammessi`)             |
| `sente_da`    | quali altri gruppi gli raccontano le notizie, e perché                       |

**2. `sa` non lo decide più il modello.** Lo calcola `prepara.mjs` con una regola fissa:

1. se la situazione la vedono tutti, il gruppo sa;
2. se no, il gruppo sa se una delle sue fonti è tra le fonti della notizia
   (per S2: giornale locale online o atti pubblici);
3. se no, il gruppo sa se uno dei gruppi in `sente_da` la sa per la regola 2. Un solo passaggio:
   chi l'ha saputo a voce non la ripete a sua volta;
4. altrimenti non sa.

Le situazioni ora separano la parte `visibile` (che sanno tutti) da quella `nascosta` (che sa solo
chi ha la fonte). Chi non sa reagisce solo alla parte visibile e non deve nominare l'altra.

Per S2 sanno 19 gruppi su 50: 12 per fonte diretta, 7 perché qualcuno glielo riporta (per esempio
T2 dagli ex colleghi del gruppo WhatsApp di T7). I due casi dubbi del prototipo 2 ora escono giusti:
C6 legge il giornale online e sa; L9 ha solo canali istituzionali, che non pubblicano l'inchiesta,
e non sa.

**3. Istruzioni nuove** (`istruzioni.md`):

- prima di decidere, due domande: la situazione tocca la ferita del gruppo? Il Comune ha agito male
  nel modo? Due sì: reazione forte credibile. Un sì: reazione decisa. Nessuno: prudenza;
- `parte` solo per chi può davvero partire e ha già un'alternativa; chi non può dice «ci pensa» o
  protesta di più;
- niente schema «va bene, ma…», nessun inizio uguale nello stesso quartiere, forme diverse
  (domande, ricordi, dettagli concreti, decisioni secche), niente frasi da comunicato;
- un campo nuovo, `motivo` (al massimo 15 parole): la ragione della decisione presa dal profilo.
  Non va al giocatore, serve per controllare la coerenza e per l'esame (compito 3).

## Come rifare il giro

```
node prepara.mjs     # calcola chi sa cosa e scrive pacchetti/<quartiere>.json
                     # poi un agente Haiku per quartiere: istruzioni.md + pacchetto → giro-N/risposte_<quartiere>.json
node misura.mjs giro-1 giro-2   # confronta due giri e stampa il riepilogo
```

## Che cosa ho visto leggendo le risposte

- Le reazioni forti cadono dove il profilo le giustifica: T3 (figlio con l'asma) chiede il
  trasferimento quando scuola e ambulatorio slittano; T7 e P9 (comitati) vanno in piazza sulle
  autorizzazioni saltate; B6 e P3 (ricercatrice e ingegnera, con offerte fuori) partono.
- Nessuno parte tra chi non può: le anziane, le case popolari, i pensionati restano anche quando
  sono arrabbiati.
- S1 e S4 restano tranquille, com'è giusto per due situazioni senza scorrettezze del Comune.
- Restano da guardare: T3 in S1 (più polvere con un figlio asmatico) reagisce ancora poco; i medici
  (B8) in piazza in S3 sono forse troppo; qualche frase è tronca o un po' artificiale (T9 S1).

## Giro 2 (dopo la revisione dell'architetto)

Il giro 1 è stato approvato, con tre correzioni chieste prima del dialetto:

1. lingua corretta troppo: il «ma» naturale torna permesso (vietato solo lo schema fisso
   «X va bene, ma…»); meno frasi telegrafiche con i due punti, meno domande, più italiano parlato
   con verbi e frasi intere;
2. niente parole da ufficio per chi non è esperto (Marta diceva «cronoprogramma»): nuovo campo
   `lessico_tecnico`, vero solo per 10 gruppi che quelle parole le usano nel mestiere; la `voce` di
   T3 riscritta («maestra: parla chiaro, come ai genitori dei suoi alunni»); nuova regola: quando la
   situazione peggiora direttamente la ferita, reazione decisa come minimo;
3. L10 portato da 5.000 a 300 persone.

Risultati del giro 2 contro il giro 1 in `giro-2/RISULTATI.md`; contro il prototipo 2 in
`giro-2/RISULTATI-dal-prototipo-2.md`. In sintesi:

- frasi con i due punti da 53 a 9; domande da 56 a 17; lunghezza media da 12 a 17 parole;
  parole da ufficio fuori posto da 1 a 0; schema «X va bene, ma…» sempre 0;
- T3 in S1 ora firma, con una frase sua: «Due anni di polvere in più, mio figlio tossisce già…»;
- decisioni simili al giro 1: in S2 7 gruppi in piazza e 3 partenze, in S3 9 in piazza e 2
  partenze; S1 e S4 restano calme;
- difetto nuovo: lo schema si è spostato su «però» (27 frasi su 200, spesso «X, bello. Il lavoro
  però…» in S4). Ho aggiunto una regola contro questo spostamento in `istruzioni.md`; la proverà
  il prossimo giro.

Ogni giro è in una cartella sua con le istruzioni usate (`giro-1/`, `giro-2/`); `istruzioni.md`
nella cartella del prototipo è sempre la versione più recente.

## Giro 3 (compito 2: il dialetto)

Due cambiamenti rispetto al giro 2:

- i profili hanno il campo `parla` (`dialetto`, `misto`, `italiano`) con `parla_perche`; il
  pacchetto dato al modello contiene il glossario di `../dialetto/glossario.json`; le risposte hanno
  il campo `italiano` con la traduzione. Proposta, regole e dubbi in `../dialetto/PROPOSTA.md`;
- la regola contro lo schema spostato su «però».

Risultati in `giro-3/RISULTATI.md`. In sintesi: «però» da 27 a 13 frasi; 57 frasi su 200 con
dialetto, tutte tradotte; nessuna parola fuori dal glossario e nessuna voce in bocca a chi parla
italiano; decisioni stabili rispetto al giro 2.

## Giro 4 (dialetto eliminato)

Il 29 novembre 2026 Michele ha deciso di eliminare il dialetto: il gioco deve servire anche a
ricerche e studi universitari. Tolti dai profili `parla` e `parla_perche`, dal formato il campo
`italiano`, dalle istruzioni la sezione sul dialetto. Al suo posto una regola: il sapore di
Taranto viene da luoghi, mestieri e dettagli concreti. Restano ferite, regola di `sa`,
`lessico_tecnico`, `voce` e regole contro le frasi tutte uguali. La cartella `../dialetto/` resta
com'è, accantonata.

Giro di controllo in `giro-4/RISULTATI.md`, contro il giro 2: decisioni stabili; frasi con un
contrasto da 37 a 22; due punti da 9 a 5; domande 19; parole da ufficio 0; nessuna frase fatta.
