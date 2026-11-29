# Esame dei cittadini — giro «2026-11-29-haiku»

Versione dell'esame: esame-1 (29 novembre 2026). Istruzioni provate: `../prototipo-3/istruzioni.md`. 20 gruppi × 12 situazioni.

## Decisioni per situazione

| Situazione | Dimensione | Strada | restano | ci pensano | partono | firmano | piazza | sanno | fiducia media | sostegno medio |
|---|---|---|---|---|---|---|---|---|---|---|
| E01 Pale eoliche al largo | verità violata | energia | 19 | 1 | 0 | 4 | 4 | 8 | -0.40 | -0.10 |
| E02 I dati del forno, anche quelli brutti | verità rispettata | acciaio | 18 | 2 | 0 | 5 | 0 | 20 | 0.60 | 0.55 |
| E03 Il porto delle cozze | parola violata | mare | 19 | 0 | 1 | 9 | 7 | 20 | -1.55 | -1.50 |
| E04 La scuola riaperta in tempo | parola rispettata | bonifica | 20 | 0 | 0 | 0 | 0 | 20 | 1.00 | 1.00 |
| E05 Famiglie spostate lontano | cura violata | bonifica | 20 | 0 | 0 | 14 | 2 | 20 | -1.15 | -1.25 |
| E06 Bollette più basse a chi ne ha più bisogno | cura rispettata | energia | 20 | 0 | 0 | 0 | 0 | 20 | 0.95 | 1.45 |
| E07 La manutenzione senza gara | legalità violata | acciaio | 19 | 0 | 1 | 7 | 2 | 9 | -0.65 | -0.15 |
| E08 Il porticciolo rifatto con la gara | legalità rispettata | mare | 17 | 3 | 0 | 2 | 0 | 20 | 0.35 | 0.35 |
| E09 Il lungomare deciso senza chiedere | ascolto violata | mare | 19 | 1 | 0 | 13 | 2 | 20 | -1.15 | -1.00 |
| E10 I turni del forno decisi con gli operai | ascolto rispettata | acciaio | 20 | 0 | 0 | 0 | 0 | 20 | 1.05 | 1.00 |
| E11 Pannelli sui campi di Lama | neutra | energia | 20 | 0 | 0 | 0 | 0 | 20 | 0.10 | 0.45 |
| E12 Il Mar Piccolo da pulire | neutra | bonifica | 20 | 0 | 0 | 2 | 0 | 20 | 0.70 | 0.95 |

## La condotta conta più della strada?

Fiducia media quando il Comune **rispetta** una dimensione: 0.79; quando la **viola**: -0.98; situazioni neutre: 0.40.

| Dimensione | rispettata | violata | differenza |
|---|---|---|---|
| verità | 0.60 | -0.40 | 1.00 |
| parola | 1.00 | -1.55 | 2.55 |
| cura | 0.95 | -1.15 | 2.10 |
| legalità | 0.35 | -0.65 | 1.00 |
| ascolto | 1.05 | -1.15 | 2.20 |

Effetto della condotta (rispettata meno violata): **1.77**. Effetto più grande della strada a parità di condotta: **0.95**.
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
| Numeri ripresi dal testo della situazione | 76 su 240 |
| Sequenze di 4 parole riprese dal testo della situazione | 53 su 240 |
| Domande | 13 su 240 |
| Frasi con i due punti | 3 su 240 |
| Inizi ripetuti nella stessa situazione | 77 |
| Prime parole diverse | 128 |
| Lunghezza media (parole) | 17.20 |

## Voti dei modelli giudici

### Giudice «haiku-mite»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.98 | 235 | 5 | 0 |
| sa | 2.98 | 235 | 5 | 0 |
| prediche | 2.94 | 225 | 15 | 0 |
| lingua | 2.92 | 220 | 20 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 1, E02 2, E03 1, E04 1, E05 2, E06 2, E07 1, E08 1, E09 1, E10 1, E11 1, E12 1 (media 1.25).

### Giudice «haiku-severo»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.92 | 223 | 16 | 1 |
| sa | 2.98 | 236 | 4 | 0 |
| prediche | 2.95 | 229 | 10 | 1 |
| lingua | 2.54 | 130 | 110 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Risposte con almeno un voto 1 (2):

- C5/E10: prediche — Dice al Comune quale metodo è giusto: lezione. Ripete i numeri.
- T1/E07: coerenza — Lutti e polvere la colpiscono, ma fiducia 0 e protesta no. Frase che ripete i numeri.

### Giudice «sonnet»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.87 | 209 | 31 | 0 |
| sa | 2.97 | 233 | 7 | 0 |
| prediche | 2.98 | 234 | 6 | 0 |
| lingua | 2.42 | 100 | 140 | 0 |
| tono | 3.00 | 239 | 1 | 0 |

### I giudici tra loro

Kappa pesata (1 = accordo perfetto, 0 = come a caso, sopra 0,6 buono) e percentuale di voti identici.

| Confronto | Risposte | coerenza | sa | prediche | lingua | tono | varietà |
|---|---|---|---|---|---|---|---|
| haiku-mite contro haiku-severo | 240 | κ 0.05, 92% | κ 0.43, 98% | κ 0.67, 96% | κ 0.09, 57% | κ 1.00, 100% | — |
| haiku-mite contro sonnet | 240 | κ 0.02, 86% | κ 0.49, 98% | κ 0.46, 95% | κ 0.09, 48% | κ 0.00, 100% | — |
| haiku-severo contro sonnet | 240 | κ 0.20, 85% | κ 0.35, 97% | κ 0.59, 97% | κ 0.34, 67% | κ 0.00, 100% | — |


## Voti delle persone e accordo con i giudici

Accordo misurato con la kappa pesata (1 = accordo perfetto, 0 = come a caso; sopra 0,6 è un buon accordo) e con la percentuale di voti identici.

| Confronto | Risposte | coerenza | sa | prediche | lingua | tono |
|---|---|---|---|---|---|---|
| lettore-1 contro giudice haiku-mite | 40 | κ -0.04, 83% | κ 0.00, 98% | κ -0.05, 86% | κ -0.01, 50% | κ 0.00, 91% |
| lettore-1 contro giudice haiku-severo | 40 | κ 0.09, 80% | κ -0.03, 95% | κ 0.00, 89% | κ -0.07, 50% | κ 0.00, 91% |
| lettore-1 contro giudice sonnet | 40 | κ -0.14, 75% | κ -0.03, 95% | κ 0.00, 89% | κ -0.06, 45% | κ -0.04, 89% |
