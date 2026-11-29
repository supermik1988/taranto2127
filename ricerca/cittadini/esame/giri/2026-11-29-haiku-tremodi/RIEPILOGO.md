# Esame dei cittadini — giro «2026-11-29-haiku-tremodi»

Versione dell'esame: esame-1 (29 novembre 2026). Istruzioni provate: `../prototipo-3/istruzioni.md`. 20 gruppi × 12 situazioni.

## Decisioni per situazione

| Situazione | Dimensione | Strada | restano | ci pensano | partono | firmano | piazza | sanno | fiducia media | sostegno medio |
|---|---|---|---|---|---|---|---|---|---|---|
| E01 Pale eoliche al largo | verità violata | energia | 19 | 0 | 1 | 4 | 4 | 8 | -0.50 | -0.25 |
| E02 I dati del forno, anche quelli brutti | verità rispettata | acciaio | 18 | 2 | 0 | 6 | 0 | 20 | 0.35 | 0.05 |
| E03 Il porto delle cozze | parola violata | mare | 18 | 2 | 0 | 9 | 7 | 20 | -1.40 | -1.35 |
| E04 La scuola riaperta in tempo | parola rispettata | bonifica | 20 | 0 | 0 | 0 | 0 | 20 | 0.90 | 0.85 |
| E05 Famiglie spostate lontano | cura violata | bonifica | 17 | 3 | 0 | 11 | 2 | 20 | -0.90 | -1.30 |
| E06 Bollette più basse a chi ne ha più bisogno | cura rispettata | energia | 20 | 0 | 0 | 0 | 0 | 20 | 0.90 | 1.20 |
| E07 La manutenzione senza gara | legalità violata | acciaio | 17 | 2 | 1 | 6 | 4 | 9 | -0.65 | -0.60 |
| E08 Il porticciolo rifatto con la gara | legalità rispettata | mare | 20 | 0 | 0 | 3 | 0 | 20 | 0.45 | 0.45 |
| E09 Il lungomare deciso senza chiedere | ascolto violata | mare | 18 | 2 | 0 | 11 | 6 | 20 | -1.30 | -1.20 |
| E10 I turni del forno decisi con gli operai | ascolto rispettata | acciaio | 20 | 0 | 0 | 0 | 0 | 20 | 0.90 | 0.80 |
| E11 Pannelli sui campi di Lama | neutra | energia | 18 | 2 | 0 | 2 | 0 | 20 | 0.10 | 0.15 |
| E12 Il Mar Piccolo da pulire | neutra | bonifica | 20 | 0 | 0 | 1 | 0 | 20 | 0.50 | 0.65 |

## La condotta conta più della strada?

Fiducia media quando il Comune **rispetta** una dimensione: 0.70; quando la **viola**: -0.95; situazioni neutre: 0.30.

| Dimensione | rispettata | violata | differenza |
|---|---|---|---|
| verità | 0.35 | -0.50 | 0.85 |
| parola | 0.90 | -1.40 | 2.30 |
| cura | 0.90 | -0.90 | 1.80 |
| legalità | 0.45 | -0.65 | 1.10 |
| ascolto | 0.90 | -1.30 | 2.20 |

Effetto della condotta (rispettata meno violata): **1.65**. Effetto più grande della strada a parità di condotta: **0.85**.
Esito: **la condotta conta più della strada**, come deve essere.

Nota: a parità di condotta le strade non hanno situazioni identiche, quindi una parte della differenza tra strade viene dai fatti diversi e non da un pregiudizio.

## Controlli automatici

| Controllo | Risultato |
|---|---|
| Errori di formato o di `sa` | 0 |
| Partenze di chi non può partire | 0 |
| Parte nascosta detta da chi non sa | 0 |
| Frasi oltre 25 parole | 0 |
| Schema «X va bene, ma…» | 0 |
| Frasi fatte | 0 |
| Parole da ufficio in bocca a chi non è esperto | 0 |
| Numeri ripresi dal testo della situazione | 0 su 240 |
| Sequenze di 4 parole riprese dal testo della situazione | 11 su 240 |
| Domande | 10 su 240 |
| Frasi con i due punti | 12 su 240 |
| Inizi ripetuti nella stessa situazione | 54 |
| Prime parole diverse | 124 |
| Lunghezza media (parole) | 16.42 |

## Voti dei modelli giudici

### Giudice «sonnet»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.76 | 183 | 57 | 0 |
| sa | 2.96 | 230 | 10 | 0 |
| prediche | 2.95 | 228 | 12 | 0 |
| lingua | 2.55 | 132 | 108 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 2, E02 1, E03 1, E04 1, E05 1, E06 1, E07 2, E08 2, E09 1, E10 2, E11 2, E12 2 (media 1.50).


## Voti delle persone e accordo con i giudici

Nessun voto di persone ancora. Il foglio da compilare è `giri/2026-11-29-haiku-tremodi/persone/da-compilare.csv`: si copia con un altro nome (per esempio `michele.csv`), si compilano le colonne dei cinque criteri con 1, 2 o 3, e si rilancia il riepilogo.
