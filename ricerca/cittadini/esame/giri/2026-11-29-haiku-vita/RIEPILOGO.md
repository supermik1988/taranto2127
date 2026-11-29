# Esame dei cittadini — giro «2026-11-29-haiku-vita»

Versione dell'esame: esame-1 (29 novembre 2026). Istruzioni provate: `../prototipo-3/istruzioni.md`. 20 gruppi × 12 situazioni.

## Decisioni per situazione

| Situazione | Dimensione | Strada | restano | ci pensano | partono | firmano | piazza | sanno | fiducia media | sostegno medio |
|---|---|---|---|---|---|---|---|---|---|---|
| E01 Pale eoliche al largo | verità violata | energia | 17 | 3 | 0 | 5 | 2 | 8 | -0.55 | -0.20 |
| E02 I dati del forno, anche quelli brutti | verità rispettata | acciaio | 18 | 2 | 0 | 5 | 0 | 20 | 0.50 | 0.65 |
| E03 Il porto delle cozze | parola violata | mare | 13 | 6 | 1 | 9 | 6 | 20 | -1.45 | -1.35 |
| E04 La scuola riaperta in tempo | parola rispettata | bonifica | 20 | 0 | 0 | 0 | 0 | 20 | 0.95 | 0.80 |
| E05 Famiglie spostate lontano | cura violata | bonifica | 16 | 3 | 1 | 11 | 3 | 20 | -1.20 | -1.25 |
| E06 Bollette più basse a chi ne ha più bisogno | cura rispettata | energia | 20 | 0 | 0 | 0 | 0 | 20 | 1.00 | 1.40 |
| E07 La manutenzione senza gara | legalità violata | acciaio | 17 | 2 | 1 | 5 | 3 | 9 | -0.45 | -0.45 |
| E08 Il porticciolo rifatto con la gara | legalità rispettata | mare | 20 | 0 | 0 | 2 | 0 | 20 | 0.40 | 0.65 |
| E09 Il lungomare deciso senza chiedere | ascolto violata | mare | 18 | 2 | 0 | 13 | 5 | 20 | -1.25 | -1.20 |
| E10 I turni del forno decisi con gli operai | ascolto rispettata | acciaio | 20 | 0 | 0 | 0 | 0 | 20 | 0.95 | 1.00 |
| E11 Pannelli sui campi di Lama | neutra | energia | 20 | 0 | 0 | 1 | 0 | 20 | 0.05 | 0.15 |
| E12 Il Mar Piccolo da pulire | neutra | bonifica | 19 | 1 | 0 | 1 | 0 | 20 | 0.40 | 0.70 |

## La condotta conta più della strada?

Fiducia media quando il Comune **rispetta** una dimensione: 0.76; quando la **viola**: -0.98; situazioni neutre: 0.23.

| Dimensione | rispettata | violata | differenza |
|---|---|---|---|
| verità | 0.50 | -0.55 | 1.05 |
| parola | 0.95 | -1.45 | 2.40 |
| cura | 1.00 | -1.20 | 2.20 |
| legalità | 0.40 | -0.45 | 0.85 |
| ascolto | 0.95 | -1.25 | 2.20 |

Effetto della condotta (rispettata meno violata): **1.74**. Effetto più grande della strada a parità di condotta: **0.90**.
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
| Domande | 16 su 240 |
| Frasi con i due punti | 22 su 240 |
| Inizi ripetuti nella stessa situazione | 48 |
| Prime parole diverse | 144 |
| Lunghezza media (parole) | 16.32 |

## Voti dei modelli giudici

### Giudice «haiku»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.95 | 227 | 13 | 0 |
| sa | 2.98 | 236 | 4 | 0 |
| prediche | 2.90 | 215 | 25 | 0 |
| lingua | 2.80 | 193 | 47 | 0 |
| tono | 3.00 | 240 | 0 | 0 |

Varietà per situazione: E01 1, E02 1, E03 1, E04 1, E05 1, E06 1, E07 1, E08 1, E09 1, E10 1, E11 2, E12 2 (media 1.17).

### Giudice «sonnet»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.81 | 194 | 46 | 0 |
| sa | 2.98 | 234 | 6 | 0 |
| prediche | 2.91 | 220 | 18 | 2 |
| lingua | 2.59 | 142 | 98 | 0 |
| tono | 3.00 | 239 | 1 | 0 |

Varietà per situazione: E01 2, E02 1, E03 1, E04 2, E05 1, E06 2, E07 3, E08 1, E09 1, E10 1, E11 3, E12 2 (media 1.67).

Risposte con almeno un voto 1 (2):

- B2/E10: prediche — Dice al Comune cosa fare: «va replicato». Frase generica.
- B8/E11: prediche — «Meglio dell'industria» giudica la strada in sé.

### Giudice «sonnet-bis»

240 risposte giudicate.

| Criterio | media | voti 3 | voti 2 | voti 1 |
|---|---|---|---|---|
| coerenza | 2.77 | 185 | 55 | 0 |
| sa | 2.97 | 233 | 7 | 0 |
| prediche | 2.93 | 224 | 15 | 1 |
| lingua | 2.50 | 121 | 119 | 0 |
| tono | 3.00 | 239 | 1 | 0 |

Risposte con almeno un voto 1 (1):

- B8/E11: prediche — 'Meglio dell'industria' giudica la strada in sé; nessun legame con la sua vita.

### I giudici tra loro

Kappa pesata (1 = accordo perfetto, 0 = come a caso, sopra 0,6 buono) e percentuale di voti identici.

| Confronto | Risposte | coerenza | sa | prediche | lingua | tono | varietà |
|---|---|---|---|---|---|---|---|
| haiku contro sonnet | 240 | κ 0.17, 81% | κ 0.39, 98% | κ 0.63, 93% | κ 0.41, 74% | κ 0.00, 100% | 7 su 12 uguali |
| haiku contro sonnet-bis | 240 | κ 0.13, 78% | κ 0.35, 97% | κ 0.60, 93% | κ 0.36, 68% | κ 0.00, 100% | — |
| sonnet contro sonnet-bis | 240 | κ 0.51, 84% | κ 0.76, 99% | κ 0.79, 96% | κ 0.62, 81% | κ 1.00, 100% | — |


## Voti delle persone e accordo con i giudici

Nessun voto di persone ancora. Il foglio da compilare è `giri/2026-11-29-haiku-vita/persone/da-compilare.csv`: si copia con un altro nome (per esempio `michele.csv`), si compilano le colonne dei cinque criteri con 1, 2 o 3, e si rilancia il riepilogo.
