# Tutti i quartieri di Taranto

Compito 1 della scheda dell'analista dei dati. Aggiornato al 29 novembre 2026.

## In breve

- Il Comune è diviso ufficialmente in **6 circoscrizioni** (ISTAT, basi territoriali 2021). Sono
  troppo grandi per il gioco: per esempio la Città Vecchia sta insieme al Borgo.
- Lo **studio di coorte** del 2016 divide la città in **9 quartieri**, ciascuno con l'elenco delle
  sezioni di censimento. Sono più vicini ai nomi che si usano davvero, e la salute per quartiere è
  calcolata proprio su questi.
- **Proposta: 11 quartieri abitati più 5 zone** (più la sezione fittizia dei senza fissa dimora,
  che non è un luogo) (area industriale, porto, Mar Piccolo e saline,
  isole Cheradi, isole amministrative). Sono i 9 quartieri dello studio di coorte, con la Città
  Vecchia e Lido Azzurro separati dai Tamburi. Ogni sezione di censimento sta in un solo quartiere,
  e la somma fa esattamente il totale del Comune: **189.461 residenti nel 2021, 187.025 nel 2023**.
- **Confini dubbi:** circa 16.100 persone (8,5%) abitano in sezioni dove circoscrizione e studio di
  coorte non sono d'accordo. Quasi tutte sono tra Borgo, Tre Carrare e Montegranaro. Le elenco sotto
  perché le controlli qualcuno che conosce la città.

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

## La regola della proposta

1. Il quartiere di ogni sezione 2021 è quello dello studio di coorte. Le sezioni del 2001 dello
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

Perché questa e non le circoscrizioni: i nomi corrispondono a come la gente chiama i posti, la
Città Vecchia è separata, e i dati di salute dello studio di coorte si possono attaccare ai
quartieri senza ricalcoli.

## Quartieri e zone proposti

Residenti: censimento permanente ISTAT, dati veri, non stime. Superficie: calcolata dai poligoni
ISTAT (è una misura approssimata, segnata come stima nel file).

| Quartiere | Circoscrizioni toccate | Residenti 2021 | Residenti 2023 | Sezioni | Residenti in sezioni dubbie |
|---|---|---:|---:|---:|---:|
| Tre Carrare-Battisti | Tre Carrare-Solito, Città Vecchia-Borgo | 26.412 | 26.235 | 129 | 10.626 |
| Talsano | Talsano-San Vito-Lama, Montegranaro-Salinella | 25.693 | 24.910 | 139 | 496 |
| Italia-Montegranaro | Montegranaro-Salinella, Città Vecchia-Borgo, Tre Carrare-Solito | 24.894 | 24.670 | 97 | 4.901 |
| Borgo | Città Vecchia-Borgo | 21.825 | 21.490 | 137 | 0 |
| Solito-Corvisea | Tre Carrare-Solito, Talsano-San Vito-Lama | 19.748 | 19.355 | 129 | 32 |
| Salinella | Montegranaro-Salinella | 19.567 | 18.782 | 114 | 43 |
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
(2 sezioni, circa 20,6 km²).

## Confini dubbi, da far controllare

In ordine di peso. Per ognuno c'è una via di esempio, trovata sulla mappa di OpenStreetMap.

1. **Tra Borgo e Tre Carrare** — 51 sezioni, 10.626 residenti (2021), zona di via Magnaghi. La
   circoscrizione le mette nel Borgo, lo studio di coorte in Tre Carrare-Battisti. Proposta: Tre
   Carrare-Battisti.
2. **Tra Borgo e Italia-Montegranaro** — 13 sezioni, 4.288 residenti, zona di via Lupo. Circoscrizione:
   Borgo; studio: Italia-Montegranaro. Proposta: Italia-Montegranaro.
3. **Tra Tre Carrare e Montegranaro** — 3 sezioni, 613 residenti, zona di via Tirrenia. Circoscrizione:
   Tre Carrare-Solito; studio: Italia-Montegranaro. Proposta: Italia-Montegranaro.
4. **Tra Salinella e Talsano** — 1 sezione, 496 residenti, zona di via Boiardo. Circoscrizione:
   Montegranaro-Salinella; studio: Talsano. Proposta: Talsano.
5. **Lido Azzurro come quartiere a sé** (689 residenti): è una località ISTAT staccata dai Tamburi.
   Va bene da sola o va unita ai Tamburi?
6. **Porta Napoli** resta dentro Tamburi: nessuna fonte ne dà i confini.
7. **Tramontone, Carelli e gli altri nomi che non hanno una sezione propria**: ricadono dentro
   Talsano o San Vito-Lama-Carelli. Chi conosce la città dica se qualcuno merita un quartiere.
8. **Paolo VI e Tamburi comprendono molta campagna** (circa 55 e 22 km²): il quartiere abitato è
   una piccola parte. Per la mappa del gioco si può separare una zona «campagna».
9. **Area industriale**: è solo la località produttiva ISTAT «Agip Petroli-Ilva» (raffineria e
   stabilimento siderurgico, circa 12,8 km²). Altre zone produttive (zona PIP, piccole imprese,
   fonderie) restano dentro i quartieri.
10. **Porto**: comprende la base navale sul Mar Grande vicino alla Salinella, dove risultano 156
    residenti nel 2021 e 396 nel 2023 (personale in caserma, verosimilmente).
11. Una decina di sezioni con pochi residenti (in tutto circa 100) cadono a metà tra due quartieri
    dello studio: sono segnate nel file con la percentuale.

## I file

- `sezioni_2021.csv` — una riga per ognuna delle 1.322 sezioni del Comune: circoscrizione,
  quartiere dello studio di coorte, quanto dell'area ci cade, quartiere proposto, motivo del dubbio,
  tipo di sezione e di località ISTAT, residenti 2021 e 2023, famiglie 2021.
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
- Totali del Comune per il controllo: serie ISTAT della popolazione censita, ripresa da
  [Tuttitalia](https://www.tuttitalia.it/puglia/64-taranto/statistiche/popolazione-andamento-demografico/).
  Coincidono con la somma delle sezioni di due prodotti ISTAT diversi.

Gli originali scaricati sono in `D:\NEW FILE\TARANTO2127\dati-originali\` (fuori da Git).
