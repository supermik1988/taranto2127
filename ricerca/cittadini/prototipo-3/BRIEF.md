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
                     # poi un agente Haiku per quartiere: istruzioni.md + pacchetto → risposte_<quartiere>.json
node misura.mjs      # confronta prima e dopo, scrive il riepilogo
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
