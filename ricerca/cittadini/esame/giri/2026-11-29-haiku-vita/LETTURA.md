# Lettura del giro «2026-11-29-haiku-vita»

29 novembre 2026. Cittadini: Haiku 5.5, con la regola nuova «la frase parla della vita del
gruppo, non riassume la notizia» (`prototipo-3/istruzioni.md`). Giudici: Haiku 5.5 e Sonnet 5.5,
con gli esempi di voto 1 e 2 (`istruzioni-giudice.md`). Tutto tramite agenti di Claude Code,
nessuna spesa a consumo. Numeri completi in `RIEPILOGO.md`.

## 1. Le frasi che ripetevano la situazione

Confronto con il primo giro (`2026-11-29-haiku`), stesse 12 situazioni e stessi 20 gruppi.

| | primo giro | questo giro |
|---|---|---|
| Frasi con un numero preso dalla situazione | 76 | 0 |
| Frasi con una sequenza di 4 parole presa dalla situazione | 53 | 11 |
| Inizi ripetuti nella stessa situazione | 77 | 48 |
| Note di Sonnet che dicono «riassume / ripete la notizia» | 110 | 41 |
| Voti 2 di Sonnet sulla lingua | 140 | 98 |
| Frasi con i due punti | 3 | 22 |
| Domande | 13 | 16 |

Le cifre sono sparite e le frasi copiate dal testo sono scese molto. **Non è risolto del tutto:**
molte frasi raccontano ancora la notizia, solo con parole proprie. Per esempio, in E03 più di
dieci frasi seguono lo schema «promettevano lavoro, poi contratti corti, le cooperative non le
hanno chiamate». Le frasi migliori portano un dettaglio della propria vita: «Mio genero era in
lista e ancora aspetta, a casa». Effetto collaterale: le frasi con i due punti salgono da 3 a 22,
appena sotto il limite di una su dieci.

## 2. Le decisioni non cambiano

La condotta conta più della strada:

| | primo giro | questo giro |
|---|---|---|
| Effetto della condotta | 1,77 | 1,74 |
| Effetto più grande della strada | 0,95 | 0,90 |

Restano a zero gli errori di formato e di `sa`, le partenze di chi non può partire e la parte
nascosta detta da chi non la sa. In piazza si va solo nelle situazioni in cui il Comune viola una
dimensione.

## 3. I giudici

Gli esempi di voto 1 e 2 funzionano. Sulle **stesse 240 risposte del primo giro**:

| Voti 2 sulla lingua | primo giro |
|---|---|
| Haiku con le istruzioni vecchie | 20 |
| Haiku con gli esempi | 110 |
| Sonnet con gli esempi | 140 |

**Sonnet è il giudice più utile.** Le sue note sono precise: per esempio «riassume la notizia»,
«il rumore di Paolo VI non tocca gli studenti del Borgo», «"meglio dell'industria" giudica la
strada in sé». Sulla coerenza dà più voti 2 di Haiku: 46 contro 13 in questo giro. Haiku resta
più indulgente.

**Haiku ha frainteso una regola che avevo scritto male.** La regola diceva: varietà 1 se più di
un terzo delle frasi ripete «le stesse parole» della situazione. Haiku ha dato 1 a 11 situazioni
su 12 perché parole come «mare» e «scuola» tornavano spesso. Ho riscritto la regola: le parole
dell'argomento è normale che tornino, conta se le frasi sono costruite allo stesso modo. Poi ho
fatto rifare a Haiku il voto di varietà di questo giro: dà ancora 1 a 10 situazioni su 12, ma
adesso per la ragione giusta. Per esempio, per E03 scrive: «Metà delle frasi ripete "promettevano
lavoro a chi lo aveva perso, poi contratti corti"», e indica i gruppi uno per uno. Con Sonnet
concorda su 7 situazioni su 12. Sonnet è meno duro: media 1,67 contro 1,17. Tutti e due dicono la
stessa cosa: la varietà dentro la stessa situazione è ancora il punto debole.

**I giudici vanno poco d'accordo tra loro.** Haiku e Sonnet danno lo stesso voto sull'81% delle
risposte per la coerenza e sul 74% per la lingua. La kappa però è bassa: 0,17 per la coerenza e
0,41 per la lingua. La kappa è bassa anche quando la percentuale è alta perché quasi tutti i
voti sono 3: concordare sul 3 vale poco, e quello che conta è se concordano sui 2. Su quelli no.

**Chi ha ragione lo diranno i voti di Michele.** Il foglio che sta compilando contiene risposte
del primo giro, e su quelle risposte adesso ci sono tre giudici: Haiku con le istruzioni vecchie,
Haiku con gli esempi, Sonnet con gli esempi. Quando arriva il foglio, il riepilogo calcola da
solo l'accordo di Michele con ognuno.

## 4. Che cosa farei dopo

1. Un altro giro dei cittadini con un esempio in più nelle istruzioni: la stessa notizia
   raccontata in tre modi diversi da tre gruppi diversi, per spezzare lo schema comune.
2. Tenere Sonnet come giudice per lo sviluppo, se i voti di Michele lo confermano.
