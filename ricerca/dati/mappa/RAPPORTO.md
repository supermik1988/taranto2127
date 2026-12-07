# Mappa realistica: che cosa c'è nei dati (C3b)

Rapporto dell'analista dei dati per Michele e l'architetto, 7 dicembre 2026. Dettagli tecnici e note di
licenza in [README.md](README.md).

## In breve

- **Il riquadro** comprende Taranto, Statte, Crispiano, le isole Cheradi e la costa da Lido Azzurro a
  Lama, più 3 km di campagna o di mare. Misura **31 × 30 km**.
- **Ci sono tutti e tre i dati, allineati tra loro:**
  - che cosa c'è sul suolo, da OpenStreetMap;
  - il rilievo ogni 30 m;
  - il colore del terreno dal satellite, ogni 10 m, scena del 30 maggio 2026 senza nuvole.
- **Pesano 25 MB, 8,4 MB compressi.** Il limite era 40 MB.
- **OpenStreetMap è molto povero proprio dove serve per riconoscere Taranto:**
  - **la campagna:** i campi disegnati coprono l'1,1% della terraferma;
  - **le altezze:** solo lo 0,6% degli edifici ha i piani.

  Per i campi il colore del satellite può sostituire il disegno; per le altezze no.
- **Edifici della Regione Puglia** (punto 4): dal servizio pubblico **le altezze non si ricavano**.
  Ci sono i simboli di «quota gronda» e «quota piede», ma senza i numeri.

## 1. Che cosa c'è sul suolo (OpenStreetMap)

![Anteprima degli strati di OpenStreetMap](osm/anteprima.png)

Nel disegno: azzurro il mare e le acque, grigio scuro gli edifici, colori diversi per gli usi del suolo.
Le grandi zone chiare sono terra **senza nessun uso del suolo disegnato**.

| Strato | Oggetti | Peso | Compresso |
|---|---:|---:|---:|
| edifici | 82.801 | 15,6 MB | 2,9 MB |
| strade | 15.354 | 2,8 MB | 0,5 MB |
| uso del suolo | 3.471 | 1,6 MB | 0,5 MB |
| acque (con il mare) | 1.113 | 0,3 MB | 0,1 MB |
| impianti | 1.151 | 0,2 MB | 0,03 MB |
| muretti e siepi | 787 | 0,1 MB | 0,02 MB |
| ferrovie | 711 | 0,1 MB | 0,02 MB |
| luoghi (gli unici nomi) | 40 | — | — |

**Dove OpenStreetMap è povero:**

- **Campi.** Sui 727 km² di terraferma, un uso del suolo qualsiasi copre il 27%. I campi coltivati
  (seminativi, uliveti, vigneti, frutteti, serre) ne coprono **l'1,1%**: per esempio, gli uliveti
  disegnati sono solo 17, per 0,8 km². Il resto della campagna è vuoto, eppure sul satellite si vede
  che è quasi tutta campi e ulivi.
- **Altezze degli edifici.** Hanno i piani 472 edifici su 82.801 (0,6%); l'altezza in metri 151
  (0,2%).
- **Tipo degli edifici.**
  - Il 54% dice solo «edificio» (`building=yes`).
  - Il 40% sono **tettoie e baracche** (18.272 tettoie e 15.232 baracche), soprattutto in campagna:
    19.776 edifici hanno meno di 20 m².
  - Case e palazzine distinte come tali sono poche: 332 e 789.
- **Muretti a secco:** 738 in tutto il riquadro. Sono pochissimi per la campagna pugliese.
- **Le aree protette** sono un caso a parte. Il parco delle Gravine, 106 km², è un perimetro di tutela,
  non una copertura del suolo: è nella classe `aree_protette` e non va disegnato come prato o bosco.

**Che cosa c'è bene:**

- strade, con la classe di ognuna;
- ferrovie e raccordi dello stabilimento;
- costa e moli;
- serbatoi e silos (853), ciminiere (38), nastri trasportatori;
- boschi e macchia delle gravine.

## 2. Il rilievo

![Anteprima del rilievo ombreggiato](rilievo/anteprima.jpg)

- **Valori:** da 0 a 471 m, con una griglia di 1.044 × 1.014 celle. Pesa 0,66 MB.
- **Che cosa si vede:** si leggono le gravine, la scarpata verso le Murge a nord di Crispiano e i
  terrazzi sopra la città.
- **Che cosa sapere:**
  - è un modello della **superficie**: case e alberi alti sono compresi nella quota;
  - sul Mar Piccolo il modello oscilla fino a −6,5 m: è rumore sull'acqua, non fondale;
  - spiagge e saline sono a quota quasi zero, come il mare.

## 3. Il colore del terreno

![Anteprima della scena Sentinel-2](satellite/anteprima.jpg)

- **La scena** è del 30 maggio 2026, quattro tessere dello stesso passaggio. Le nuvole nel riquadro
  sono lo **0,003%**. Pesa 2,9 MB, in JPEG a 10 m.
- **La correzione** è leggera: un allungamento uguale per i tre colori, così le tinte non cambiano.
- **Che cosa si vede:** campi a mosaico, uliveti scuri, serre bianche a est e lo stabilimento.
- **Che cosa sapere:**
  - a 10 m per pixel un edificio è un punto: il satellite serve per il suolo, non per le case;
  - a fine maggio molti campi di grano sono già dorati: è il colore di quel giorno, non di tutto
    l'anno.

## 4. Edifici della Regione Puglia

- **Che cos'è:** la Carta Tecnica Regionale, scala 1:5.000, **del 2006** (il servizio in rete si
  chiama «CTR2008»).
- **Licenza: non verificata alla fonte.**
  - Il wiki di OpenStreetMap indica CC BY 4.0.
  - I metadati regionali, secondo un motore di ricerca, indicano IODL 2.0. La scheda del catalogo
    europeo non era raggiungibile (il nome del server non risolveva), quindi non l'ho letta.
  - Il portale della Regione per scaricare i fogli oggi chiede un accesso.
- **Altezze: non ci sono nei dati aperti.**
  - Il servizio pubblico della Regione ha piante e punti, tra cui «quota gronda edificio» e «quota
    piede fabbricato».
  - **Ai punti manca il valore numerico.**
  - In un quadratino dei Tamburi ho trovato 45 punti di gronda e piede: nessuno ha un numero vicino,
    e i numeri presenti sono quote del terreno.
  - I valori forse stavano nelle annotazioni dei fogli scaricabili, oggi dietro l'accesso; non l'ho
    potuto verificare.

Come chiedevi, mi sono fermato qui.

## Peso totale

| Dato | Non compresso | Compresso |
|---|---:|---:|
| OpenStreetMap (8 strati) | 20,6 MB | 4,0 MB |
| Rilievo (PNG) | 0,7 MB | 0,7 MB |
| Satellite (JPEG) | 2,9 MB | 2,9 MB |
| Anteprime | 0,9 MB | 0,9 MB |
| **Totale** | **25,0 MB** | **8,4 MB** |

## Domande per l'architetto

1. **Campi.** OpenStreetMap non li ha. Si può ricavare una carta grezza delle colture dalla stessa scena
   Sentinel-2 (verde e suolo nudo, uliveti scuri, serre chiare): servono le bande non visibili, dallo
   stesso archivio e senza costi. La preparo?
2. **Altezze degli edifici.** Le strade possibili:
   - altezze stimate per tipo e per zona, dichiarate come stime;
   - chiedere a Michele di registrarsi sul portale della Regione, per verificare se i fogli contengono
     le quote di gronda (licenza da confermare).

   Il modello del rilievo, a 30 m, è troppo grossolano per ricavarle.
3. **Peso nel repository.** 25 MB entrano nel ramo `ricerca/dati-citta`, con gli edifici da soli a
   15,6 MB. Va bene così, o preferisci che gli strati grandi restino fuori da Git (per esempio
   compressi, o in un archivio a parte)?
4. **Licenze nel gioco.** Tre obblighi da rispettare nei crediti del gioco:
   - **OpenStreetMap:** i dati derivati restano sotto ODbL e richiedono la citazione;
   - **rilievo:** oltre alla nota chiesta, la licenza obbliga a una **frase di esclusione di
     responsabilità** (articolo 6(c)), riportata nel README;
   - **satellite:** «Contains modified Copernicus Sentinel data 2026».
5. **Oltre il riquadro.** La telecamera arriva fino all'orizzonte, ma i dati finiscono a 31 km. Fuori
   dal riquadro serve uno sfondo (mare e campagna generici), o un secondo rilievo più largo e meno
   fitto?
6. **Quota zero.** Il rilievo mette spiagge e saline a quota zero, come il mare: per distinguere terra e
   mare conviene usare il mare di OpenStreetMap, non la quota.
