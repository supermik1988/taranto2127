# Pacchetto dati per quartiere

Compito 3 della scheda dell'analista dei dati. 30 novembre 2026. Formato: `CAMPI.md`
dell'istruttore dei cittadini (ramo `ricerca/cervello-cittadini`).

## In breve

- Ci sono **11 quartieri e 5 zone**. La somma è 187.025 residenti, il totale ufficiale del Comune
  al 31 dicembre 2023.
- I campi di priorità A ci sono tutti. Popolazione, età, donne e stranieri sono **dati** contati.
  Studi e condizione lavorativa sono **stime** che rispettano i totali ufficiali.
- Molti campi B valgono solo per la città, la regione o l'Italia: in quei casi **il numero è uguale
  in tutti i quartieri**, e `livello` lo dice. Non va usato per distinguere un quartiere dall'altro.
- In tutto ci sono 480 dati, 570 stime e 79 valori `null` spiegati (24 di salute, 55 di settori).

## Da dove viene ogni campo

| Campo | Come è fatto | Tipo e livello |
|---|---|---|
| `popolazione`, `eta`, `donne`, `stranieri`, `famiglie` | somma delle sezioni di censimento 2023 | dato, quartiere |
| `componenti_medi` | residenti divisi per famiglie; appena più alto del vero, perché conta anche chi vive in convivenza | stima, quartiere |
| `studi`, `studi_per_eta_istat` | vedi «Come sono stimati studi e lavoro» | stima, quartiere |
| `condizione`, `condizione_per_eta_istat` | vedi sotto | stima, quartiere |
| `settori` | tavola comunale 2021 | dato, **comune** |
| `anziani_soli` | tavola comunale 2021 | dato, **comune** |
| `case_proprieta` | sezioni del censimento **2011** | dato, quartiere, vecchio di 12 anni rispetto agli altri |
| `case_vuote` | sezioni 2023 (catasto) | dato, quartiere; vedi i limiti |
| `reddito_medio`, `redditi_bassi`, `cap` | 3 codici postali, pesati con gli indirizzi di OpenStreetMap | stima debole, quartiere |
| `salute` | studio di coorte 2016, solo 5 quartieri su 11 | vedi i limiti |
| `distanza_area_industriale` | in linea d'aria, dal centro pesato sui residenti al confine della zona (per le zone quasi disabitate, dal centro geometrico) | stima, quartiere |
| `partenze.tasso` | bilancio demografico 2023: 2.770 persone verso altri comuni e 240 verso l'estero | dato, **comune** |
| `informazione_uso` | AGCOM, 2023 | dato, **Italia** |
| `internet_famiglie` | ISTAT, 2024 | dato, **regione** |

## Come sono stimati studi e lavoro

Il metodo è il riadattamento iterativo dei totali: si parte da una tabella e la si corregge più
volte, finché tutte le somme conosciute tornano.

- **Studi.** Per sezione l'ISTAT conta i titoli dai 9 anni in su, mentre il formato chiede dai 25.
  Si usano l'età e i titoli contati nel quartiere e l'incrocio tra età e titolo del Comune (2023).
  Poi si tengono le persone dai 25 anni.
- **Condizione.** Si usano l'età e gli occupati tra 15 e 64 anni contati nel quartiere (2023) e
  l'incrocio tra età e condizione del Comune (2023). Per gli altri stati (in cerca, pensionati,
  studenti, casalinghe, altro) le differenze tra quartieri **partono dal censimento 2011**: se
  da allora sono cambiate, la stima non lo vede.
- `pensionati` comprende anche chi vive di redditi da capitale: è la definizione dell'ISTAT.
- **Che cosa non si può controllare:** le somme tornano, ma per la singola casella di un quartiere
  non esiste un dato vero con cui confrontarla. Lido Azzurro (600 residenti) è il più incerto.

## Limiti da conoscere prima di usare i numeri

1. **Salute: il confronto non è con la media della città.** È con gli altri quartieri di Taranto
   **e il comune di Massafra** insieme, a parità di età, sesso e condizione sociale. È scritto
   nella nota di ogni indice. `mortalita_generale` è la mortalità per **cause naturali**.
2. **Salute: sei quartieri non hanno un indice** (Italia-Montegranaro, Salinella, San
   Vito-Lama-Carelli, Solito-Corvisea, Talsano, Tre Carrare-Battisti). Fanno parte del gruppo di
   confronto. Il valore è `null`, che **non vuol dire 1** né «nessun problema».
3. **Salute: il Borgo dello studio è più piccolo di quello di oggi.** Dopo la decisione su via
   Magnaghi, 10.663 residenti su 32.153 (2023) abitano in una zona che lo studio metteva nel gruppo
   di confronto. L'indice del Borgo è quindi una stima.
4. **Salute: un indice solo per tre quartieri.** Lo studio tratta insieme Tamburi, Città Vecchia,
   Porta Napoli e Lido Azzurro. Le differenze tra loro non si conoscono, quindi è una stima.
   Solo Paolo VI ha un indice usato così com'è. Gli indici coprono il periodo 1998-2014: non
   descrivono la situazione di oggi.
5. **Case vuote: non confrontare il 2011 con il 2023.** Nel 2011 si contava porta a porta, nel 2023
   le abitazioni vengono dal catasto. Alla Città Vecchia si passa dal 26,6% al 71,4%, ma la
   differenza non misura uno svuotamento. Nella nota di ogni quartiere c'è anche il valore 2011.
   Il dato comprende le seconde case.
6. **Redditi: differenze appiattite.** Tre codici postali coprono tutta la città: Tamburi, Paolo VI,
   Città Vecchia e Lido Azzurro hanno lo stesso valore perché hanno lo stesso codice, non perché i
   redditi siano uguali. Per Lido Azzurro c'è **un solo indirizzo**.
7. **Settori: le classi dell'ISTAT non sono quelle chieste.** Industria e costruzioni sono insieme,
   e così commercio, alberghi e ristoranti. Le cinque classi non separabili sono `null`. I gruppi
   veri dell'ISTAT sono in campi aggiunti (`industria_e_costruzioni` e gli altri). I valori aggiunti
   e `agricoltura_pesca` sommano a 100.
8. **Informazione: non è la fonte principale.** AGCOM conta **tutti** i mezzi usati per informarsi,
   quindi le quote non sommano a 100. Per non confondere le due cose, i numeri sono in
   `informazione_uso`, con le classi d'età di AGCOM, e `informazione` manca.

## Campi non trovati

Michele ha deciso (30 novembre 2026) di non fare per ora richieste a Comune, ASL o agenzia per la
casa: si faranno quando il progetto avrà un partner istituzionale.

| Campo | Priorità | Perché manca |
|---|---|---|
| `incrocio` | B | Nelle tavole comunali scaricate non c'è il legame tra titolo di studio e lavoro. Stimarlo senza vorrebbe dire trattare laureati e non laureati come se avessero lo stesso lavoro. Come prevede `CAMPI.md`, la stima resta all'istruttore: può partire da `studi_per_eta_istat` e `condizione_per_eta_istat` |
| `studi_per_eta`, `condizione_per_eta` | B | L'ISTAT usa altre fasce d'età (25-49, 50-64, 65 e più; per il lavoro anche 15-24). Le tabelle ci sono, ma con le fasce vere e il nome che finisce in `_istat` |
| `settori.di_cui_siderurgia` | B | non c'è nella tavola comunale |
| `famiglie_con_minori` | B | le tavole scaricate contano le famiglie con figli di qualsiasi età, non con minori |
| `case_popolari` | B | serve una richiesta, rimandata |
| `salute` per 6 quartieri | B | un articolo del 2014 li copre (*International Journal of Public Health* 59(4): 645-653), ma è su una rivista a pagamento e non l'ho aperto. Nessuna spesa fatta |
| `partenze.per_eta`, `partenze.laureati_25_34` | B | non trovati per il comune; per il quartiere serve una richiesta, rimandata |
| `nati_nel_comune` | B | la tavola comunale distingue solo tra nati in Italia e nati all'estero |
| `informazione`, `informazione_per_studi` | B | AGCOM non misura la fonte principale (limite 8) |
| `affluenza` | B | serve l'elenco dei seggi con le vie: richiesta rimandata |
| `associazioni` | B | non ho trovato un elenco scaricabile con le sedi |
| `parrocchie` | B | non ho trovato un elenco ufficiale; le chiese su OpenStreetMap non sono tutte parrocchie |
| `luoghi`, `fatti` | C | non raccolti: vanno scelti uno per uno, controllando fonte, licenza e nomi di persone |

Nelle **zone** ci sono i confini, le sezioni, la popolazione (se ci sono residenti) e la distanza
dall'area industriale. Non ci sono altri dati, perché i residenti sono pochissimi.

## Avvisi del controllo dell'istruttore

`controlla-pacchetto.mjs` dà **0 errori e 55 avvisi**: sono gli stessi 5 campi mancanti
(`incrocio`, `nati_nel_comune`, `informazione`, `affluenza`, `associazioni`) in 11 quartieri. Sono
tutti spiegati nella tabella qui sopra.

## Come si rifà e come si controlla

```
python ricerca/dati/strumenti/quartieri.py "<originali>/istat"
python ricerca/dati/strumenti/pacchetto.py "<originali>"
node ricerca/dati/controlli/controlla-quartieri.mjs
node ricerca/dati/controlli/controlla-totali.mjs
node controlla-pacchetto.mjs ricerca/dati/pacchetto      # dal ramo dell'istruttore
```

`controlla-totali.mjs` fa 832 confronti:

- la somma di quartieri e zone contro le tavole comunali dell'ISTAT, che sono diverse dai file per
  sezione;
- le tabelle stimate contro i conteggi di ogni quartiere;
- ogni percentuale di età, studi, condizione, donne, stranieri e case vuote contro i suoi conteggi;
- popolazione e sezioni contro i quartieri approvati.

Non controlla redditi, salute, distanze, case di proprietà e i campi uguali per tutta la città.
I conteggi sono in `../pacchetto-controllo/conteggi.json`.

## Licenze

I dati ISTAT (CC BY 4.0) e MEF (CC BY 3.0 IT) sono **elaborati**: sommati, trasformati in percentuali
e, dove è scritto, stimati. Di OpenStreetMap (ODbL 1.0, © OpenStreetMap contributors) ci sono solo i
conteggi degli indirizzi per codice postale, nessun elenco. Dello studio di coorte e di AGCOM si
citano pochi valori con la fonte; la licenza di AGCOM è ancora da verificare. La licenza di ogni
fonte è in `fonti.json`.
