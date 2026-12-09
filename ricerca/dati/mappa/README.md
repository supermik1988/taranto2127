# Dati per la mappa realistica (C3b)

Lavoro dell'analista dei dati, 7 dicembre 2026, su richiesta dell'architetto (C3b, approvata da Michele);
aggiornato il 9 dicembre 2026 con le risposte dell'architetto al rapporto.
Cinque dati sullo **stesso riquadro e con le stesse coordinate**:

- **cosa c'è sul suolo** (OpenStreetMap, cartella `osm/`);
- **le altezze stimate degli edifici** (`osm/altezze.json`);
- **il rilievo** (Copernicus DEM, cartella `rilievo/`);
- **il colore del terreno** (Sentinel-2, cartella `satellite/`);
- **la carta grezza delle colture** (Sentinel-2, cartella `colture/`).

**Decisioni dell'architetto (9 dicembre 2026):** carta delle colture sì; altezze stimate per tipo e per
zona, dichiarate come stime, senza registrazione al portale della Regione; il peso va bene nel ramo, ma
alle rigenerazioni gli strati grandi non si ricaricano se non cambiano; confermate le tre note di
licenza per i crediti; fuori dal riquadro uno sfondo generico, nessun secondo rilievo; **terra e mare si
distinguono con il mare di OpenStreetMap**, non con la quota.

Che cosa dicono, che cosa manca e le domande per l'architetto sono in [RAPPORTO.md](RAPPORTO.md).

## Riquadro e coordinate

- **Riquadro:** sud 40,37, ovest 17,06, nord 40,645, est 17,43 (gradi, WGS84). Misura **31.316 × 30.399 m**.
- **Coordinate:** metri dal centro del riquadro (lat0 40,5075, lon0 17,245), **x verso est e y verso nord**,
  con la stessa formula di `apps/game/scripts/geo-utili.ts`:

  ```
  x = (lon − 17,245) × 84.638,928      y = (lat − 40,5075) × 110.540
  ```

  Tutti i parametri sono nel campo `proiezione` di ogni file di metadati (`osm/osm.json`,
  `rilievo/rilievo.json`, `satellite/satellite.json`, `colture/colture.json`, `osm/altezze.json`).
- **Perché questo riquadro:**
  - **i confini veri:** il Comune di Taranto, isole amministrative escluse, arriva a est fino a
    17,39 (Talsano e San Vito) e a sud fino a 40,39; il centro di Crispiano arriva a nord fino a 40,62
    (confini ISTAT 2021);
  - **il margine:** intorno ci sono circa 3 km di campagna o di mare. Il riquadro indicativo della
    richiesta (17,36 a est) avrebbe tagliato Talsano e la costa fino a Lama;
  - **il peso:** 25 MB con i primi tre dati, sotto i 40 MB; 29,8 MB con colture e altezze.
- **Programma comune:** il codice che calcola riquadro e coordinate è `riquadro.py`, usato da tutti gli
  altri programmi.

## 1. OpenStreetMap (`osm/`)

Fonte: estratto Geofabrik «Italia Sud» del 6 dicembre 2026 (`sud-261206.osm.pbf`, impronta MD5
controllata). I server Overpass erano fuori servizio o pieni, così l'estratto è stato letto per intero
con `osm.py`. Lo script di riserva `scarica_osm.py`, che usa Overpass, resta per quando i server
tornano.

| File | Contenuto | Campi |
|---|---|---|
| `edifici.json` | piante degli edifici | `id` (OpenStreetMap), `tipo` (casa, palazzina, industriale, impianto, commerciale, chiesa, scuola, pubblico, agricolo, serra, basso, in_costruzione, rovina, altro), `building`, `piani`, `altezza` (m), `pianta` |
| `suolo.json` | usi e coperture del suolo | `classe` (seminativi, uliveti, vigneti, frutteti, serre, prati, incolti, macchia, boschi, cave, cantieri, aree industriali, portuali, ferroviarie, militari, commerciali, residenziali, cimiteri, parchi, aree protette, sport, parcheggi, spiagge, scogli, zone umide, saline…), `pianta` |
| `muretti.json` | muretti e siepi, come linee | `tipo` (muretto, siepe), `a_secco`, `punti` |
| `strade.json` | strade | `classe` (valore di `highway`), `corsie`, `larghezza` (m), `ponte`, `galleria`, `fondo`, `punti` |
| `ferrovie.json` | binari | `tipo`, `raccordo` (binari di servizio, scali, raccordi), `servizio`, `punti` |
| `acque.json` | acque | `tipo` (mare, costa, specchi e vasche secondo il valore `water`, fiumi, canali, fossi…), `forma` (area o linea) |
| `impianti.json` | serbatoi, silos, ciminiere, torri, gru, antenne, nastri trasportatori, tubazioni, pontili, moli, centrali e sottostazioni | `tipo`, `forma` (punto, linea, area), `altezza` |
| `luoghi.json` | **gli unici nomi**: località, quartieri, isole | `tipo`, `nome`, `x`, `y` |
| `altezze.json` | altezza stimata di ogni edificio, vedi sotto | `altezze`: identificativo → [metri, metodo] |
| `osm.json` | fonte, licenza, conteggi e pesi di ogni strato | |
| `anteprima.png` | disegno di tutti gli strati, 1 pixel = 20 m | |

**Come sono fatti i dati:**

- **Forme:** una `pianta` è un elenco di anelli, prima il contorno e poi i buchi; un anello è un elenco
  di punti `[x, y]` in metri interi. Le linee sono semplificate con una tolleranza di 1 m e ritagliate
  sul riquadro.
- **Il mare** non è disegnato in OpenStreetMap: l'ho ricostruito dalla linea di costa, che ha la terra
  a sinistra. Comprende golfo e Mar Grande. Il **Mar Piccolo** in OpenStreetMap è un'area d'acqua
  dentro la costa: `osm.py` unisce al mare ogni area d'acqua di oltre 5 km² che lo tocca (entro 50 m).
  Nel riquadro ce n'è una sola, il Mar Piccolo. Il mare così misura 245,8 km².
- **Nomi:** negli strati non ci sono nomi né altre etichette. Il controllo ammette solo le chiavi
  elencate sopra.

**Licenza.** © OpenStreetMap contributors, dati con licenza Open Database License (ODbL) 1.0:
https://www.openstreetmap.org/copyright. Gli strati sono un **database derivato**: restano sotto ODbL e
chi li usa deve citare «© OpenStreetMap contributors».

### Altezze degli edifici (`osm/altezze.json`)

**Sono stime**, come ha deciso l'architetto. Una per ogni identificativo di `edifici.json` (82.791: gli
edifici fatti di più parti hanno una sola altezza). Ogni valore ha il suo metodo, in quest'ordine:

| Metodo | Edifici | Come |
|---|---:|---|
| `osm_altezza` | 151 | altezza scritta in OpenStreetMap |
| `osm_piani` | 468 | piani scritti in OpenStreetMap × 3,2 m |
| `censimento_2011` | 33.522 | abitazioni (casa, palazzina o edificio generico di almeno 30 m²): nella sezione di censimento ISTAT 2011 si sa quanti edifici residenziali hanno 1, 2, 3, 4 o più piani (variabili E17-E20). Gli edifici della sezione, in ordine di superficie, ricevono i piani in quelle proporzioni: i più grandi i più alti. «4 o più» diventa 5 piani, 7 sopra i 400 m² di pianta (stima dichiarata) |
| `tipo` | 48.650 | valore fisso per tipo, stima dichiarata senza fonte: tettoie e baracche 3 m, case ed edifici generici 6,4 m, palazzine 16 m, capannoni 10 m (15 m oltre 2.000 m²), impianti e chiese 15 m, scuole ed edifici pubblici 10 m, negozi 7 m, rustici 5 m, serre e rovine 4 m, cantieri 6 m |

- **Valori:** da 2,5 a 64 m (i valori estremi vengono da OpenStreetMap). Nel Borgo prevalgono i 7 piani (22,4 m), in periferia 1-2 piani.
- **Limiti:** il censimento è del 2011 e conta gli edifici residenziali, non le loro piante: l'ordine per
  superficie è un'ipotesi. Gli edifici non residenziali senza dati hanno solo il valore per tipo.
- **Fonti:** © OpenStreetMap contributors (ODbL 1.0); ISTAT, Censimento 2011, dati per sezione di
  censimento e basi territoriali 2011, CC BY 4.0
  (https://www.istat.it/storage/cartografia/variabili-censuarie/dati-cpa_2011.zip). Il file è derivato
  anche da OpenStreetMap, quindi resta sotto ODbL.

## 2. Rilievo (`rilievo/`)

- `rilievo.png`: PNG in scala di grigi a **16 bit**, 1.044 colonne × 1.014 righe, una cella ogni
  **30 m**. La riga 0 è il bordo nord, la colonna 0 il bordo ovest. Il centro della cella (riga r,
  colonna c) è x = −15.643,202 + 30·c, y = 15.184,25 − 30·r (in `rilievo.json`, campo `griglia`).
- **Lettura:** `quota in metri = valore / 10 − 50`, cioè decimetri con 50 m di scarto, così anche le
  quote sotto zero stanno nel PNG.
- **Che cosa misura:** quote in metri sul livello del mare (geoide EGM2008). È un modello della
  **superficie**: comprende edifici e alberi alti, non è il terreno nudo. Il mare vale 0. Sul Mar
  Piccolo il modello ha piccole oscillazioni fino a −6,5 m: sono rumore sull'acqua, non fondali.
- **Valori nel riquadro:** da 0 a 471 m; le quote più alte sono a nord di Crispiano, dove comincia
  l'altopiano.
- **Fonte:** Copernicus DEM GLO-30, tessera N40 E017, dall'archivio pubblico su AWS
  (https://registry.opendata.aws/copernicus-dem/). È portata sulla griglia con l'interpolazione
  bilineare (`rilievo.py`).
- **Nota obbligatoria** (articolo 6(b) della licenza, dati modificati):

  > produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

- **Avvertenza obbligatoria** (articolo 6(c)), da mettere in una licenza o nota legale per chi
  distribuisce i dati:

  > The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30

  La licenza chiede anche di non far credere che il progetto sia approvato dai fornitori (articolo
  6(d)). Testo completo:
  https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf

## 3. Satellite (`satellite/`)

- `satellite.jpg`: JPEG a colori naturali, 3.132 × 3.040 pixel, un pixel ogni **10 m**, stesso
  riquadro e stessa disposizione del rilievo (riga 0 a nord).
- **Scena:** Sentinel-2 livello 2A del **30 maggio 2026**, tarda primavera. Le quattro tessere 33TXE,
  33TXF, 33TYE e 33TYF sono dello stesso passaggio, quindi non ci sono cuciture tra giorni diversi.
  - **Nuvole per tessera** (dal catalogo): 0,001-0,11%.
  - **Nuvole nel riquadro**, misurate con lo strato di classificazione della scena: **0,003%**.
- **Fonte:** archivio pubblico su AWS (Element 84, catalogo STAC), senza account. È stata letta solo
  la parte del riquadro dell'immagine a colori naturali (TCI, 10 m).
- **Correzione del colore:** un allungamento lineare uguale per i tre canali tra i percentili 0,5 e
  99,5 della terraferma, poi una curva di luminosità con gamma 0,9. Non cambia le tinte, schiarisce
  appena. I valori sono in `satellite.json`.
- **Ricampionamento:** pixel più vicino, dalla proiezione UTM 33 N alla griglia del riquadro
  (`satellite.py`).
- **Licenza:** dati Copernicus Sentinel, accesso libero, completo e aperto (Regolamento delegato UE
  1159/2013). Non sono usati i mosaici «cloudless» di EOX.
- **Nota obbligatoria:**

  > Contains modified Copernicus Sentinel data 2026

## 4. Carta grezza delle colture (`colture/`)

- `colture.png`: PNG a **8 bit**, un canale, **stessa griglia del satellite** (3.132 × 3.040, un pixel
  ogni 10 m, riga 0 a nord). Il valore del pixel è il codice della classe:

  | Codice | Classe | Terraferma |
  |---:|---|---:|
  | 0 | mare (da OpenStreetMap) | — |
  | 1 | seminativi | 23,8% |
  | 2 | uliveti (con vigneti e frutteti, vedi sotto) | 26,3% |
  | 3 | serre | 0,1% |
  | 4 | suolo nudo | 4,2% |
  | 5 | verde perenne (boschi, macchia folta, colture irrigue, giardini) | 18,2% |
  | 6 | costruito e non agricolo (da OpenStreetMap) | 10,5% |
  | 7 | acque interne | 0,3% |
  | 8 | non classificato | 16,6% |

- **È una stima.** Le classi vengono da regole sull'indice di verde (NDVI) in tre date, 8 aprile,
  30 maggio e 1 agosto 2026, e sulla luminosità nel visibile. Le regole e le soglie sono in
  `colture.json`, campo `regole`; il programma è `colture.py`.
- **Uliveti, vigneti e frutteti** a 10 m con queste regole non si separano: la classe «uliveti» li
  comprende tutti.
- **Confronto con OpenStreetMap** (i pochi campi disegnati, in `colture.json`): il 53,7% dei seminativi
  di OSM è seminativo nella carta, il 48,2% degli uliveti è uliveto, l'83,1% dei boschi è verde
  perenne. Le soglie sono state tarate proprio su quei campi, quindi il confronto è ottimista.
- **Le serre non tornano:** le 630 celle di serre disegnate in OSM nella carta sono uliveti o non
  classificate. La classe «serre» prende superfici chiare e poco verdi; va presa come indicazione.
- **Fonti:** Copernicus Sentinel-2 livello 2A, bande B02, B03, B04, B08 e classificazione della scena,
  dall'archivio pubblico su AWS; le scene sono elencate in `colture.json`. Maschere di mare, acque e
  costruito da OpenStreetMap.
- **Note:** «Contains modified Copernicus Sentinel data 2026» e «© OpenStreetMap contributors».
- `anteprima.png`: la carta a colori, con i colori elencati in `colture.json`.

## Allineamento verificato

- **Metadati:** stesso riquadro, stessa proiezione, griglie che partono dall'angolo nord-ovest e
  immagini con le dimensioni dichiarate.
- **Contenuto:** il mare di OpenStreetMap coincide con le celle a quota zero del rilievo. Lo stesso
  vale per l'acqua riconosciuta nella scena Sentinel-2 (99,7% delle celle, contro il 98,1-98,5% con i
  dati spostati di 300 m). Il controllo rifà ogni volta il confronto tra OSM e rilievo: con il Mar
  Piccolo nel mare coincidono nel 99,8% delle celle (98,6% con i dati spostati di 300 m).
- **Colture:** stessa griglia del satellite; il mare della carta (246,1 km²) è quello di OpenStreetMap.

## Come si rifà e come si controlla

Gli originali sono in `D:\NEW FILE\TARANTO2127\dati-originali\`, nelle cartelle `osm-c3b\`,
`copernicus-dem\` e `sentinel-2\`.

```
python ricerca/dati/mappa/osm.py        "<originali>/osm-c3b/sud-261206.osm.pbf"
python ricerca/dati/mappa/rilievo.py    "<originali>/copernicus-dem/Copernicus_DSM_COG_10_N40_00_E017_00_DEM.tif"
python ricerca/dati/mappa/satellite.py  "<originali>/sentinel-2" S2A_33TYF_20260530_1_L2A S2A_33TXF_20260530_0_L2A S2A_33TYE_20260530_1_L2A S2A_33TXE_20260530_0_L2A
python ricerca/dati/mappa/anteprima_osm.py
python ricerca/dati/mappa/altezze.py    "<originali>/istat"
python ricerca/dati/mappa/colture.py    "<originali>/sentinel-2"
node   ricerca/dati/mappa/controlla.mjs
```

Librerie Python: osmium, shapely, pyproj, rasterio, numpy, pillow, pyshp.

**Rigenerazioni:** gli strati grandi (`edifici.json`, `satellite.jpg`, `rilievo.png`) si ricaricano nel
repository solo se cambiano. Dopo una nuova esecuzione, `git status` mostra quali file sono davvero
diversi.
