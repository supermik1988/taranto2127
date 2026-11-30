# Tutti i quartieri di Taranto

Compito 1 della scheda dell'analista dei dati. Approvato da Michele il 29 novembre 2026, con due
decisioni sui confini (vedi «Confini decisi da Michele»). Aggiornato al 30 novembre 2026.

## In breve

- Il Comune è diviso ufficialmente in **6 circoscrizioni** (ISTAT, basi territoriali 2021). Sono
  troppo grandi per il gioco: per esempio la Città Vecchia sta insieme al Borgo.
- Lo **studio di coorte** del 2016 divide la città in **9 quartieri**, ciascuno con l'elenco delle
  sezioni di censimento. Sono più vicini ai nomi che si usano davvero, e la salute per quartiere è
  calcolata proprio su questi.
- **Suddivisione approvata: 11 quartieri abitati più 5 zone** (area industriale, porto, Mar Piccolo
  e saline, isole Cheradi, isole amministrative), più la sezione fittizia dei senza fissa dimora, che
  non è un luogo. Sono i 9 quartieri dello studio di coorte, con la Città Vecchia e Lido Azzurro
  separati dai Tamburi e con la zona di via Magnaghi nel Borgo, per decisione di Michele. Ogni sezione di censimento sta in un solo quartiere,
  e la somma fa esattamente il totale del Comune: **189.461 residenti nel 2021, 187.025 nel 2023**.
- **Confini:** i due casi più grandi (via Magnaghi, circa 10.600 persone; via Lupo, circa 4.300) li
  ha decisi Michele il 29 novembre 2026. Restano segnate come dubbie sezioni con 1.192 residenti
  (0,6%), più i casi senza numeri (Lido Azzurro, Porta Napoli, Tramontone, campagna), che restano
  come proposti.

## Le suddivisioni a confronto

| Suddivisione | Quante zone | Confini | Fonte |
|---|---|---|---|
| Circoscrizioni | 6: Paolo VI; Tamburi-Lido Azzurro; Città Vecchia-Borgo; Tre Carrare-Solito; Montegranaro-Salinella; Talsano-San Vito-Lama | ufficiali, sezione per sezione | ISTAT, basi territoriali 2021 (campo `COM_ASC1`) |
| Studio di coorte | 9: Borgo; Tamburi-Isola-Porta Napoli-Lido Azzurro; Italia-Montegranaro; San Vito-Lama-Carelli; Paolo VI; Salinella; Solito-Corvisea; Talsano e isole amministrative; Tre Carrare-Battisti | elenco di sezioni del censimento 2001 | Rapporto conclusivo 2016, Appendice C |
| Uso comune (OpenStreetMap) | nomi senza confini: Tamburi, Borgo Umbertino, Borgo Antico, Tre Carrare, Italia, Montegranaro, Solito-Corvisea, Salinella, Paolo VI, Lama, San Vito, Lido Azzurro, più piccoli nuclei | solo un punto per nome (il confine c'è solo per la Città Vecchia) | openstreetmap.org, consultato il 29/11/2026 |
| Vecchio prototipo del gioco | 5 più l'area industriale | nessuno | `packages/content/data/quartieri.json` |

Due cose che saltano fuori dal confronto:

- Nello studio di coorte la **Città Vecchia non è un quartiere a sé**: è l'«Isola», unita a
  Tamburi, Porta Napoli e Lido Azzurro.
- La **circoscrizione «Città Vecchia-Borgo»** è molto più ampia del Borgo dello studio: ingloba
  zone che lo studio, e i nomi su OpenStreetMap, assegnano a Tre Carrare e a Italia-Montegranaro.

## La regola

1. Il quartiere di ogni sezione 2021 è quello dello studio di coorte, tranne la zona di via
   Magnaghi (decisione di Michele, punto 5). Le sezioni del 2001 dello
   studio sono state sovrapposte sulla mappa a quelle del 2021: per il **98%** dei residenti la
   sezione 2021 cade per almeno il 95% della sua area in un solo quartiere dello studio, per il
   **99,9%** per almeno l'80%.
2. Il gruppo «Tamburi, Isola, Porta Napoli, Lido Azzurro» si divide in tre: la parte nella
   circoscrizione Città Vecchia-Borgo è la **Città Vecchia** (l'isola); la località ISTAT «Lido
   Azzurro» è **Lido Azzurro**; il resto è **Tamburi** (con Porta Napoli).
3. Le **zone** si riconoscono dai codici ISTAT della sezione: località produttiva «Agip
   Petroli-Ilva» = area industriale; sezioni di tipo «porto»; acque; isole marittime; isole
   amministrative (pezzi di territorio comunale staccati, dentro altri comuni).
4. Ogni sezione porta anche la sua **circoscrizione ufficiale**, così si possono usare anche i dati
   che il Comune pubblica per circoscrizione.
5. **Confini decisi da Michele** (29 novembre 2026): le sezioni della circoscrizione Città
   Vecchia-Borgo che lo studio metteva in Tre Carrare-Battisti (zona di via Magnaghi) vanno nel
   **Borgo**; quelle che lo studio metteva in Italia-Montegranaro (zona di via Lupo) restano in
   **Italia-Montegranaro**. Nel file `sezioni_2021.csv` queste sezioni hanno la colonna
   `decisione` compilata e non sono più segnate come dubbie.

Perché questa e non le circoscrizioni: i nomi corrispondono a come la gente chiama i posti, la
Città Vecchia è separata, e i dati di salute dello studio di coorte si possono attaccare ai
quartieri. *Correzione del 30/11/2026:* non sempre «senza ricalcoli», come scritto prima. Gli
indici esistono solo per tre quartieri dello studio, e dopo la decisione su via Magnaghi il Borgo
di oggi è più grande di quello dello studio (vedi `../pacchetto/README.md`).

## Quartieri e zone

Residenti: censimento permanente ISTAT, dati veri, non stime. Superficie: calcolata dai poligoni
ISTAT (è una misura approssimata, segnata come stima nel file). *Correzione del 30/11/2026:* le
prime superfici erano più grandi dell'1,1%, perché calcolate nel fuso 32 invece che nel 33.

| Quartiere | Circoscrizioni toccate | Residenti 2021 | Residenti 2023 | Sezioni | Residenti in sezioni dubbie |
|---|---|---:|---:|---:|---:|
| Borgo | Città Vecchia-Borgo | 32.451 | 32.153 | 194 | 0 (10.626 decisi da Michele) |
| Talsano | Talsano-San Vito-Lama, Montegranaro-Salinella | 25.693 | 24.910 | 139 | 496 |
| Italia-Montegranaro | Montegranaro-Salinella, Città Vecchia-Borgo, Tre Carrare-Solito | 24.894 | 24.670 | 97 | 613 (4.288 decisi da Michele) |
| Solito-Corvisea | Tre Carrare-Solito, Talsano-San Vito-Lama | 19.748 | 19.355 | 129 | 32 |
| Salinella | Montegranaro-Salinella | 19.567 | 18.782 | 114 | 43 |
| Tre Carrare-Battisti | Tre Carrare-Solito | 15.786 | 15.572 | 72 | 0 |
| San Vito-Lama-Carelli | Talsano-San Vito-Lama, Montegranaro-Salinella (solo sezioni disabitate) | 18.067 | 18.595 | 67 | 0 |
| Tamburi | Tamburi-Lido Azzurro, Paolo VI (solo sezioni disabitate) | 14.765 | 14.451 | 170 | 0 |
| Paolo VI | Paolo VI, Tamburi-Lido Azzurro (solo sezioni disabitate) | 14.338 | 14.431 | 120 | 0 |
| Città Vecchia | Città Vecchia-Borgo | 3.059 | 2.959 | 101 | 8 |
| Lido Azzurro | Tamburi-Lido Azzurro | 689 | 600 | 31 | 0 |
| *Zona:* Porto | varie | 184 | 417 | 8 | — |
| *Zona:* Isole amministrative | Paolo VI, Talsano-San Vito-Lama | 131 | 121 | 57 | — |
| *Zona:* Area industriale | Tamburi-Lido Azzurro | 9 | 9 | 16 | — |
| *Zona:* Acque (Mar Piccolo e saline) | Paolo VI | 0 | 0 | 2 | — |
| *Zona:* Isole Cheradi | Città Vecchia-Borgo | 0 | 0 | 4 | — |
| *Senza luogo:* senza fissa dimora (sezione fittizia ISTAT) | — | 80 | 0 | 1 | — |
| **Comune** | | **189.461** | **187.025** | **1.322** | |

La riga «senza fissa dimora» è la sezione fittizia 8888888 in cui l'ISTAT registra le persone
senza tetto o senza fissa dimora iscritte all'anagrafe: non corrisponde a un luogo, quindi non ha un
confine sulla mappa e non va attribuita a nessun quartiere. Nel 2023 la sezione non compare.
*Correzione del 29/11/2026:* nella prima versione queste 80 persone erano finite per errore nella
Città Vecchia (3.139 invece di 3.059).

Il Mar Grande non è territorio comunale (è mare): non ha sezioni di censimento. Il Mar Piccolo sì
(2 sezioni, circa 20,4 km²).

## Confini decisi da Michele il 29 novembre 2026

1. **Zona di via Magnaghi** — 57 sezioni, 10.626 residenti nel 2021. La circoscrizione la metteva nel
   Borgo, lo studio di coorte in Tre Carrare-Battisti. **Decisione: Borgo.**
2. **Zona di via Lupo** — 14 sezioni, 4.288 residenti nel 2021. La circoscrizione la metteva nel Borgo,
   lo studio in Italia-Montegranaro. **Decisione: Italia-Montegranaro.**

Nella prima proposta (compito 1, 29 novembre) le due zone seguivano entrambe lo studio di coorte:
il Borgo aveva 21.825 residenti e Tre Carrare-Battisti 26.412.

## Casi restati come proposti

Michele ha deciso di lasciarli come nella proposta. Per ognuno c'è una via di esempio, trovata
sulla mappa di OpenStreetMap.

1. **Tra Tre Carrare e Montegranaro** — 3 sezioni, 613 residenti, zona di via Tirrenia. Circoscrizione:
   Tre Carrare-Solito; studio: Italia-Montegranaro. Assegnate a Italia-Montegranaro.
2. **Tra Salinella e Talsano** — 1 sezione, 496 residenti, zona di via Boiardo. Circoscrizione:
   Montegranaro-Salinella; studio: Talsano. Assegnata a Talsano.
3. **Lido Azzurro** (689 residenti) è un quartiere a sé: è una località ISTAT staccata dai Tamburi.
4. **Porta Napoli** resta dentro Tamburi: nessuna fonte ne dà i confini.
5. **Tramontone, Carelli e gli altri nomi senza sezione propria** ricadono dentro Talsano o San
   Vito-Lama-Carelli.
6. **Paolo VI e Tamburi comprendono molta campagna** (circa 54 e 22 km²): nessuna zona «campagna»
   separata.
7. **Area industriale**: è solo la località produttiva ISTAT «Agip Petroli-Ilva» (raffineria e
   stabilimento siderurgico, circa 12,7 km²). Altre zone produttive (zona PIP, piccole imprese,
   fonderie) restano dentro i quartieri.
8. **Porto**: comprende la base navale sul Mar Grande vicino alla Salinella, dove risultano 156
   residenti nel 2021 e 396 nel 2023 (personale in caserma, verosimilmente).
9. Una decina di sezioni con pochi residenti (in tutto circa 100) cadono a metà tra due quartieri
   dello studio: sono segnate nel file con la percentuale.

## I file

- `sezioni_2021.csv` — una riga per ognuna delle 1.322 sezioni del Comune: circoscrizione,
  quartiere dello studio di coorte, quanto dell'area ci cade, quartiere proposto, motivo del dubbio,
  decisione presa (se c'è), tipo di sezione e di località ISTAT, residenti 2021 e 2023, famiglie 2021.
- `quartieri.json` — quartieri e zone con residenti, famiglie, sezioni, superficie; ogni numero ha la
  sua fonte e dice se è una stima.
- `quartieri.geojson` — i confini, in gradi. Su GitHub si apre come una mappa.
- `../strumenti/quartieri.py` — rifà tutto dagli originali ISTAT:
  `python ricerca/dati/strumenti/quartieri.py "D:/NEW FILE/TARANTO2127/dati-originali/istat"`
  (librerie in `../strumenti/requirements.txt`).
- `../controlli/controlla-quartieri.mjs` — il controllo:
  `node ricerca/dati/controlli/controlla-quartieri.mjs`. Verifica che ogni sezione stia in un solo
  quartiere, che ci siano tutte, che i residenti dei quartieri sommino al totale del Comune preso da
  una fonte separata, che ogni numero abbia una fonte.

## Fonti e licenze

- ISTAT, basi territoriali 2021 e 2001; censimento permanente, dati per sezione 2021 e 2023.
  Licenza CC BY 4.0 ([note legali ISTAT](https://www.istat.it/note-legali/)). I dati qui sono
  **elaborati**: sezioni sommate per quartiere, poligoni uniti e semplificati.
- Studio di coorte (ARPA Puglia, ASL Taranto, AReS Puglia, DEP Lazio), rapporto conclusivo 2016,
  [PDF](https://www.peacelink.it/ecologia/docs/5078.pdf). Si usa solo l'elenco delle sezioni per
  quartiere (Appendice C), non tabelle o testi.
- OpenStreetMap: consultato solo per leggere i nomi delle vie e dei quartieri nei punti dubbi. Nessun
  dato OpenStreetMap è copiato nei file.
- Totali del Comune per il controllo: bilancio demografico comunale dell'ISTAT (tavola 22_315 di
  [IstatData](https://esploradati.istat.it/databrowser/)) per i residenti, tavola delle famiglie
  (DF_DCSS_POPHH_PHH_4_COM) per le famiglie. Coincidono con la somma delle sezioni.

Gli originali scaricati sono in `D:\NEW FILE\TARANTO2127\dati-originali\` (fuori da Git).
