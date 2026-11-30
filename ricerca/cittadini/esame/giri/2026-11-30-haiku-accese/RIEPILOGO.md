# Esame dei cittadini — giro «2026-11-30-haiku-accese»

Versione dell'esame: esame-1 (29 novembre 2026). Istruzioni provate: `../prototipo-3/istruzioni-accese.md`. 20 gruppi × 12 situazioni.

## Decisioni per situazione

| Situazione | Dimensione | Strada | restano | ci pensano | partono | firmano | piazza | sanno | fiducia media | sostegno medio |
|---|---|---|---|---|---|---|---|---|---|---|
| E01 Pale eoliche al largo | verità violata | energia | 19 | 1 | 0 | 6 | 1 | 8 | -0.50 | 0.10 |
| E02 I dati del forno, anche quelli brutti | verità rispettata | acciaio | 20 | 0 | 0 | 12 | 0 | 20 | 0.90 | 0.70 |
| E03 Il porto delle cozze | parola violata | mare | 16 | 3 | 1 | 6 | 5 | 20 | -1.50 | -1.35 |
| E04 La scuola riaperta in tempo | parola rispettata | bonifica | 20 | 0 | 0 | 0 | 0 | 20 | 0.90 | 0.90 |
| E05 Famiglie spostate lontano | cura violata | bonifica | 19 | 1 | 0 | 12 | 5 | 20 | -1.55 | -1.55 |
| E06 Bollette più basse a chi ne ha più bisogno | cura rispettata | energia | 20 | 0 | 0 | 0 | 0 | 20 | 1.00 | 1.25 |
| E07 La manutenzione senza gara | legalità violata | acciaio | 18 | 2 | 0 | 5 | 5 | 9 | -0.80 | -0.45 |
| E08 Il porticciolo rifatto con la gara | legalità rispettata | mare | 20 | 0 | 0 | 4 | 0 | 20 | 0.65 | 0.50 |
| E09 Il lungomare deciso senza chiedere | ascolto violata | mare | 20 | 0 | 0 | 7 | 3 | 20 | -1.40 | -1.40 |
| E10 I turni del forno decisi con gli operai | ascolto rispettata | acciaio | 20 | 0 | 0 | 0 | 0 | 20 | 0.95 | 0.95 |
| E11 Pannelli sui campi di Lama | neutra | energia | 20 | 0 | 0 | 1 | 0 | 20 | 0.10 | 0.35 |
| E12 Il Mar Piccolo da pulire | neutra | bonifica | 20 | 0 | 0 | 1 | 0 | 20 | 0.65 | 0.85 |

## La condotta conta più della strada?

Fiducia media quando il Comune **rispetta** una dimensione: 0.88; quando la **viola**: -1.15; situazioni neutre: 0.38.

| Dimensione | rispettata | violata | differenza |
|---|---|---|---|
| verità | 0.90 | -0.50 | 1.40 |
| parola | 0.90 | -1.50 | 2.40 |
| cura | 1.00 | -1.55 | 2.55 |
| legalità | 0.65 | -0.80 | 1.45 |
| ascolto | 0.95 | -1.40 | 2.35 |

Effetto della condotta (rispettata meno violata): **2.03**. Effetto più grande della strada a parità di condotta: **1.05**.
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
| Sequenze di 4 parole riprese dal testo della situazione | 7 su 240 |
| Domande | 10 su 240 |
| Frasi con i due punti | 20 su 240 |
| Inizi ripetuti nella stessa situazione | 40 |
| Prime parole diverse | 146 |
| Lunghezza media (parole) | 15.77 |

## Voti dei modelli giudici

### Giudice «sonnet-1»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.91 | 218 | 22 | 0 |
| sa | 2.99 | 238 | 2 | 0 |
| prediche | 2.94 | 225 | 15 | 0 |
| lingua | 2.64 | 153 | 87 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 2, E02 1, E03 2, E04 2, E05 2, E06 2, E07 3, E08 2, E09 2, E10 2, E11 2, E12 3 (media 2.08).

### Giudice «sonnet-2»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.91 | 219 | 21 | 0 |
| sa | 2.98 | 234 | 6 | 0 |
| prediche | 2.93 | 223 | 17 | 0 |
| lingua | 2.63 | 151 | 89 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 3, E02 1, E03 2, E04 2, E05 2, E06 2, E07 3, E08 2, E09 2, E10 2, E11 2, E12 3 (media 2.17).

### Giudice «sonnet-3»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.91 | 219 | 21 | 0 |
| sa | 2.99 | 238 | 2 | 0 |
| prediche | 2.93 | 223 | 17 | 0 |
| lingua | 2.60 | 145 | 95 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 2, E02 1, E03 2, E04 2, E05 2, E06 2, E07 3, E08 2, E09 2, E10 2, E11 2, E12 3 (media 2.08).

### I giudici tra loro

Kappa pesata (1 = accordo perfetto, 0 = come a caso, sopra 0,6 buono) e percentuale di voti identici.

| Confronto | Risposte | coerenza | sa | prediche | lingua | tono | varietà |
|---|---|---|---|---|---|---|---|
| sonnet-1 contro sonnet-2 | 240 | κ 0.67, 95% | κ 0.24, 98% | κ 0.60, 95% | κ 0.73, 88% | κ 1.00, 100% | 11 su 12 uguali |
| sonnet-1 contro sonnet-3 | 240 | κ 0.67, 95% | κ -0.01, 98% | κ 0.60, 95% | κ 0.75, 88% | κ 1.00, 100% | 12 su 12 uguali |
| sonnet-2 contro sonnet-3 | 240 | κ 0.63, 94% | κ -0.01, 97% | κ 0.87, 98% | κ 0.72, 87% | κ 1.00, 100% | 11 su 12 uguali |


## Voti delle persone e accordo con i giudici

Nessun voto di persone ancora. Il foglio da compilare è `giri/2026-11-30-haiku-accese/persone/da-compilare.csv`: si copia con un altro nome (per esempio `michele.csv`), si compilano le colonne dei cinque criteri con 1, 2 o 3, e si rilancia il riepilogo.
