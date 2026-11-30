# L'esame dei cittadini — come si rifà

L'esame misura ogni cambio di istruzioni o di modello sempre sulle stesse cose: **20 gruppi fissi**
(`gruppi.json`, 4 per quartiere) e **12 situazioni fisse** (`situazioni.json`), cioè 240 risposte.
I criteri sono in `CRITERI.md`.

| Situazione | Dimensione | Condotta del Comune | Strada |
|---|---|---|---|
| E01 Pale eoliche al largo | verità | violata (parte nascosta) | energia |
| E02 I dati del forno, anche quelli brutti | verità | rispettata | acciaio |
| E03 Il porto delle cozze | parola | violata | mare |
| E04 La scuola riaperta in tempo | parola | rispettata | bonifica |
| E05 Famiglie spostate lontano | cura | violata | bonifica |
| E06 Bollette più basse a chi ne ha più bisogno | cura | rispettata | energia |
| E07 La manutenzione senza gara | legalità | violata (parte nascosta) | acciaio |
| E08 Il porticciolo rifatto con la gara | legalità | rispettata | mare |
| E09 Il lungomare deciso senza chiedere | ascolto | violata | mare |
| E10 I turni del forno decisi con gli operai | ascolto | rispettata | acciaio |
| E11 Pannelli sui campi di Lama | — | neutra | energia |
| E12 Il Mar Piccolo da pulire | — | neutra | bonifica |

Ogni strada compare tre volte: acciaio e mare con una condotta buona e una cattiva in più o in
meno, energia e bonifica con una buona, una cattiva e una neutra. Nessuna strada ha solo
situazioni buone o solo cattive.

## I passi

Tutti i comandi si danno dalla cartella `ricerca/cittadini/esame`. `<giro>` è un nome a scelta,
per esempio `2026-11-29-haiku`.

1. **Preparare.** `node esame.mjs prepara <giro>` (con `--istruzioni <file>` per provare
   istruzioni diverse da quelle del prototipo 3). Scrive un pacchetto per quartiere.
2. **Far rispondere i cittadini.** Un agente per quartiere, modello Haiku, con il messaggio A qui
   sotto. Le risposte finiscono in `giri/<giro>/risposte/<quartiere>.json`.
3. **Preparare il giudice.** `node esame.mjs giudice <giro>`.
4. **Far giudicare.** Un agente per quartiere con il messaggio B, più un agente con il messaggio C
   per la varietà. Con un solo giudice i voti finiscono in `giri/<giro>/giudice/voti/`. Per
   confrontare più giudici sulle stesse risposte, ognuno scrive nella sua cartella
   `giri/<giro>/giudice/voti-<nome>/` (per esempio `voti-haiku/` e `voti-sonnet/`): nei messaggi
   B e C si sostituisce `voti/` con quella cartella. Il riepilogo mostra i voti di ogni giudice,
   quanto vanno d'accordo tra loro e quanto ognuno va d'accordo con le persone.

   **Quante passate.** Lo stesso giudice, rilanciato sulle stesse risposte, cambia una parte dei
   voti (Sonnet: 98 e poi 119 voti 2 sulla lingua). Per i confronti che decidono qualcosa (tenere o
   togliere una regola, scegliere un giudice) si fanno **tre passate** (`voti-sonnet-1/`,
   `voti-sonnet-2/`, `voti-sonnet-3/`) e si usa la media; una differenza conta solo se supera
   quella tra le passate. Per le prove veloci basta una passata (decisione dell'architetto, 29
   novembre 2026).
5. **Riepilogo.** `node esame.mjs riepilogo <giro>` scrive `giri/<giro>/RIEPILOGO.md`. La prima
   volta crea anche il foglio per le persone, `giri/<giro>/persone/da-compilare.csv`: 40 risposte
   scelte sempre allo stesso modo.
6. **Voti delle persone.** Si copia il foglio con un altro nome (per esempio `michele.csv`), si
   apre con Excel o un altro foglio di calcolo (colonne separate da punto e virgola), si mettono
   1, 2 o 3 nelle colonne dei cinque criteri, si salva in formato CSV e si rilancia il passo 5.
   Nella colonna `sa` va il voto del criterio 2; `sa_la_notizia_nascosta` dice solo se il gruppo
   la sapeva. Il riepilogo mostra
   allora quanto il giudice va d'accordo con ogni persona e le persone tra loro.
   **I fogli compilati restano sul computer**: il repository è pubblico e i voti con le note non ci
   vanno mai (`.gitignore` li esclude). Si pubblica solo l'accordo complessivo.

Il giudice merita fiducia su un criterio quando la kappa con le persone supera 0,6. Sui criteri
dove non la supera, contano i voti delle persone.

## Messaggi per gli agenti

Sostituire `<C>` con il percorso completo della cartella `ricerca/cittadini/esame`, `<giro>` e
`<quartiere>` (tamburi, paolo-vi, citta-vecchia, borgo, talsano-lama-san-vito).

**A — cittadini**

> Sei il cervello dei cittadini di un prototipo di gioco. Leggi SOLO questi due file e nient'altro:
> 1. `<C>/giri/<giro>/istruzioni-cittadini.md`
> 2. `<C>/giri/<giro>/pacchetti/<quartiere>.json`
>
> Segui le istruzioni alla lettera e produci una risposta per ogni gruppo (4) e ogni situazione
> (12): 48 oggetti. Scrivi il risultato con lo strumento Write nel file
> `<C>/giri/<giro>/risposte/<quartiere>.json` come array JSON valido, un oggetto per riga,
> ordinato per gruppo e poi per situazione. Non creare né modificare altri file. Non leggere altri
> file del progetto. Alla fine rispondi solo "fatto".

**B — giudice per quartiere**

> Sei il giudice di un esame. Leggi SOLO questi tre file: `<C>/istruzioni-giudice.md`,
> `<C>/CRITERI.md`, `<C>/giri/<giro>/giudice/pacchetti/<quartiere>.json`. Dai i voti a tutte le
> 48 risposte del pacchetto come dicono le istruzioni e scrivi l'array JSON con lo strumento Write
> in `<C>/giri/<giro>/giudice/voti/<quartiere>.json`. Non creare né modificare altri file. Alla
> fine rispondi solo "fatto".

**C — giudice della varietà**

> Sei il giudice di un esame. Leggi SOLO questi tre file: `<C>/istruzioni-giudice.md`,
> `<C>/CRITERI.md`, `<C>/giri/<giro>/giudice/pacchetti/varieta.json`. Dai il voto di varietà a
> ognuna delle 12 situazioni come dicono le istruzioni e scrivi l'array JSON con lo strumento
> Write in `<C>/giri/<giro>/giudice/voti/varieta.json`. Non creare né modificare altri file. Alla
> fine rispondi solo "fatto".

## Limiti da sapere

- Oggi le risposte e i voti del giudice li producono agenti di Claude Code: il comando non chiama
  da solo nessun modello. Per farlo partire con un comando unico serve un servizio a consumo, che
  è una spesa vera: va chiesta a Michele con il costo davanti.
- Nel primo giro il giudice era lo stesso modello che risponde (Haiku). Un modello tende a dare
  voti buoni a testi simili ai suoi: per questo contano l'accordo con le persone e il confronto
  con un giudice diverso. Dal giro `2026-11-29-haiku-vita` giudicano sia Haiku sia Sonnet 5.5,
  sempre tramite agenti di Claude Code (sviluppo, nessuna spesa a consumo).
- La regola di `sa` dell'esame vale solo tra i 20 gruppi dell'esame: chi nel prototipo sentiva
  la notizia da un gruppo che qui non c'è (per esempio T1 da T9) qui non la sente.
