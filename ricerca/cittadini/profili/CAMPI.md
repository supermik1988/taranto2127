# Campi richiesti all'analista dei dati

29 novembre 2026. Questo file dice all'analista dei dati (ramo `ricerca/dati-citta`) **che cosa
mi serve per ogni quartiere e in che forma**. Con il suo pacchetto costruirò circa 10 gruppi per
quartiere, per **tutti** i quartieri di Taranto (decisione di Michele).

Aggiornamento: la proposta dell'analista ha **11 quartieri abitati più 5 zone** (area
industriale, porto, Mar Piccolo e saline, isole Cheradi, isole amministrative). I gruppi saranno
circa 110, solo negli 11 quartieri. Le 5 zone possono avere il loro file con i campi che hanno
senso (luoghi, fatti, distanze); i campi di priorità A servono solo per gli 11 quartieri abitati. Il file di una zona ha
`"zona": true` e richiede solo `id`, `nome` e `confini`; la sua popolazione, se c'è, entra nella
somma della città.

Il controllo automatico del formato è `controlla-pacchetto.mjs`, in questa cartella:

```
node ricerca/cittadini/profili/controlla-pacchetto.mjs <cartella-del-pacchetto>
```

La cartella `esempio/` mostra la forma con **numeri inventati** (due quartieri finti): serve solo a provare il controllo e
non va mai usato come dato.

## Regole

1. **Solo dati aggregati e pubblici.** Niente dati su singole persone, niente nomi di persone. Se
   una fonte nasconde una cella troppo piccola per tutela della riservatezza, il valore è `null`
   con `"nota": "soppresso"`: non va stimato a mano.
2. **Ogni numero ha una fonte**, indicata con l'`id` di una voce di `fonti.json` (titolo, ente,
   anno, link). È la regola 7 del progetto.
3. **Si dice da dove viene il numero.** `livello` dice a che territorio si riferisce il dato
   (quartiere, comune, provincia, regione, sud, italia). `tipo` dice se è un `dato` della fonte o
   una `stima` dell'analista. Ogni stima ha un `metodo` scritto in una frase.
4. **Niente nomi di aziende, associazioni, comitati o sigle reali** (regola 6 del progetto). Dei
   luoghi sì: piazze, vie, mercati, chiese, scuole, porti, parchi sono reali e vanno bene.
5. **Il tono è sobrio.** Per la salute servono **indici** (rapporti con la media della città),
   non numeri di morti.
6. **Le percentuali** sono numeri da 0 a 100 con al massimo un decimale. I conteggi sono interi.
   Le date sono nella forma `AAAA` o `AAAA-MM-GG`.

## Struttura del pacchetto

```
<pacchetto>/
  fonti.json            elenco delle fonti
  comune.json           totali della città, per controllare le somme
  quartieri/<id>.json   un file per quartiere
```

### Il valore

Ogni campo numerico è un oggetto «valore»:

```json
{ "valore": 23.4, "fonte": "istat-sezioni-2021", "anno": 2021, "livello": "quartiere", "tipo": "dato" }
```

Se è una stima, si aggiunge il metodo:

```json
{ "valore": 41.0, "fonte": "agcom-2025", "anno": 2025, "livello": "quartiere", "tipo": "stima",
  "metodo": "quota nazionale per età e studi applicata alla composizione del quartiere" }
```

Campi facoltativi del valore: `nota` (una frase) e `intervallo` (`[basso, alto]`, per gli indici
di salute).

### `fonti.json`

```json
[ { "id": "istat-sezioni-2021", "titolo": "Censimento permanente, dati per sezione di censimento",
    "ente": "ISTAT", "anno": 2023, "link": "https://...", "consultato": "2026-12-01" } ]
```

### `comune.json`

`nome`, `popolazione` (valore), `quartieri` (elenco degli `id`). La somma della popolazione dei
quartieri deve stare entro l'1% di quella della città.

## I campi di ogni quartiere

**Priorità:** **A** = senza questo campo non costruisco i gruppi; **B** = serve per ferita,
partenze, notizie e proteste; **C** = arricchisce i profili, se c'è.

### 1. Chi è il quartiere (A)

| Campo | Forma | Note |
|---|---|---|
| `id` | testo, minuscole con trattini (`paolo-vi`) | uguale al nome del file |
| `nome` | testo | come lo chiamano i tarantini |
| `circoscrizione` | testo | la suddivisione amministrativa a cui appartiene |
| `confini` | testo | come è stato delimitato: elenco delle sezioni di censimento usate o descrizione, con fonte |
| `sezioni_censimento` | elenco di codici | se il quartiere è stato formato unendo sezioni |

### 2. Persone (A)

| Campo | Forma |
|---|---|
| `popolazione` | valore (persone) |
| `eta` | oggetto: per ogni classe `0-14`, `15-24`, `25-34`, `35-44`, `45-54`, `55-64`, `65-74`, `75+`, un valore in % |
| `donne` | valore in % |
| `stranieri` | valore in % |

### 3. Studi (A)

`studi`: per le persone dai 25 anni in su, le quote in % di `nessuno_elementare`, `media`,
`diploma`, `laurea`. Se c'è (**B**), lo stesso per fascia d'età: `studi_per_eta` con le chiavi
`25-44`, `45-64`, `65+`, ognuna con le quattro quote.

### 4. Lavoro (A)

`condizione`: per le persone dai 15 anni in su, le quote in % di `occupati`, `in_cerca`,
`pensionati`, `studenti`, `casalinghe`, `altro`. Se c'è (**B**), lo stesso per fascia d'età in
`condizione_per_eta`, con le chiavi `15-24`, `25-34`, `35-54`, `55-64`, `65+`.

`settori` (**B**): per gli occupati, le quote in % di `industria`, `costruzioni`, `commercio`,
`servizi_pubblici` (scuola, sanità, amministrazione), `altri_servizi`, `agricoltura_pesca`. Se la
fonte permette di isolare la metalmeccanica o la siderurgia, si aggiunge `di_cui_siderurgia`.

### 5. L'incrocio (B, molto utile)

`incrocio`: quante persone ci sono per ogni combinazione di età, studi e condizione.

```json
{ "fonte": "istat-sezioni-2021", "anno": 2021, "livello": "quartiere", "tipo": "dato",
  "righe": [ { "eta": "25-44", "studi": "diploma", "condizione": "in_cerca", "persone": 310 } ] }
```

Le classi di studi e condizione sono quelle dei punti 3 e 4. Le classi d'età sono quelle che la
fonte permette, da dire in `nota`. Se la fonte dà l'incrocio, `tipo: "dato"`. Se l'analista lo
stima dai totali (per esempio con il riadattamento iterativo dei totali), `tipo: "stima"` con il
metodo. Se manca del tutto, il campo si omette e la stima la faccio io.

### 6. Famiglie e case (B)

| Campo | Forma |
|---|---|
| `famiglie` | valore (numero di famiglie) |
| `componenti_medi` | valore |
| `anziani_soli` | valore: % di persone di 65 anni e più che vivono da sole |
| `famiglie_con_minori` | valore in % |
| `case_proprieta` | valore: % di famiglie in casa di proprietà |
| `case_popolari` | valore: quota di edilizia residenziale pubblica, se esiste un dato |
| `case_vuote` | valore: % di abitazioni non occupate |

### 7. Reddito (B)

| Campo | Forma |
|---|---|
| `reddito_medio` | valore in euro per contribuente |
| `redditi_bassi` | valore: % di contribuenti sotto i 10.000 euro |
| `cap` | elenco dei codici postali usati e `nota` su quanto coincidono con il quartiere |

### 8. Salute (B)

Indici dello studio di coorte sui residenti o di fonti equivalenti: rapporto tra il quartiere e
la media della città (1 = come la media), con `intervallo` se la fonte lo dà.

| Campo | Forma |
|---|---|
| `salute.mortalita_generale` | valore (indice) |
| `salute.tumori` | valore (indice) |
| `salute.malattie_respiratorie` | valore (indice) |
| `salute.ricoveri_bambini_respiratori` | valore (indice), se c'è |
| `distanza_area_industriale` | valore in km dal centro del quartiere al confine dell'area industriale |

Servono a decidere **quanti** gruppi del quartiere hanno una ferita di salute. Nessun numero di
morti entra nei profili né nel gioco.

### 9. Partenze (B)

| Campo | Forma |
|---|---|
| `partenze.tasso` | valore: cancellazioni anagrafiche per altro comune o per l'estero, ogni 1.000 residenti |
| `partenze.per_eta` | oggetto con le classi `15-24`, `25-34`, `35-44`, `45+`, valori ogni 1.000 residenti |
| `partenze.laureati_25_34` | valore: quota di laureati tra chi parte nella fascia 25-34, se c'è |
| `nati_nel_comune` | valore: % di residenti nati a Taranto (dice da quante generazioni si sta lì) |

È probabile che esistano solo per il comune: va bene, con `livello: "comune"`.

### 10. Come ci si informa (B)

`informazione`: per le classi d'età `18-34`, `35-54`, `55-74`, `75+`, le quote in % di chi usa
come fonte principale `tv`, `internet_social`, `siti_giornali`, `radio`, `giornali_carta`,
`passaparola` (se la fonte lo prevede). Se c'è, lo stesso per titolo di studio in
`informazione_per_studi`. Quasi certamente sarà un dato nazionale o del Sud applicato al
quartiere, quindi `tipo: "stima"`.

`internet_famiglie`: % di famiglie con accesso a internet (anche regionale).

### 11. Partecipazione (B)

| Campo | Forma |
|---|---|
| `affluenza` | oggetto: per le ultime comunali, politiche ed europee, % di votanti nelle sezioni elettorali del quartiere |
| `associazioni` | valore: numero di enti del Terzo settore con sede nel quartiere (solo il numero) |
| `parrocchie` | valore: numero |

### 12. Luoghi e fatti (C)

| Campo | Forma |
|---|---|
| `luoghi` | elenco di `{ "nome": "...", "tipo": "piazza / mercato / chiesa / scuola / porto / parco / ospedale / stazione / altro", "fonte": "id" }` |
| `fatti` | elenco di `{ "testo": "una frase", "anno": AAAA, "fonte": "id" }`: fatti pubblici del quartiere (per esempio scuole chiuse nei giorni di vento, un mercato spostato), senza nomi di persone o di aziende |

## Come userò i campi

| Campo del pacchetto | Campo dei gruppi |
|---|---|
| `popolazione`, `eta`, `studi`, `condizione`, `incrocio` | quali gruppi esistono e `persone` |
| `settori`, `distanza_area_industriale` | `lavoro`, `stabilimento` |
| `salute`, `fatti` | quanti gruppi hanno una `ferita` di salute, e di che tipo |
| `reddito`, `case_proprieta`, `case_vuote`, `partenze` | `puo_partire` |
| `nati_nel_comune` | `generazioni` |
| `informazione`, `internet_famiglie` | `canali`, `notizie` |
| `affluenza`, `associazioni`, `parrocchie` | propensione a `firma` e `piazza`, `sente_da` |
| `anziani_soli`, `famiglie_con_minori` | chi è solo, chi ha figli piccoli |
| `luoghi`, `fatti` | dettagli concreti nella `voce` e nelle frasi |

Nomi, `voce`, la storia della ferita, valori e paure restano inventati, ma non possono
contraddire i numeri. Ogni gruppo indicherà quali campi del pacchetto ha usato.

## Che cosa chiedo all'analista oltre ai dati

- Un file per **ogni** quartiere della città, con l'elenco in `comune.json`.
- Il controllo verde: `node controlla-pacchetto.mjs <pacchetto>` senza errori. Gli avvisi vanno
  bene, se sono spiegati.
- Una nota con i campi che non è riuscito a trovare e perché.
