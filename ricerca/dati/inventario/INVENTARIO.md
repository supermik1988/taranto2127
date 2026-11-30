# Inventario dei dati su Taranto

Compito 2 della scheda dell'analista dei dati. Aggiornato al 30 novembre 2026, dopo il compito 3:
i campi del pacchetto, le stime e quello che manca sono in `../pacchetto/README.md`.

**Correzione del 30/11/2026:** nella prima versione c'era scritto che lo studio del 2012 (H2) dava gli
indici di salute degli altri 6 quartieri. Non l'avevo aperto, ed era sbagliato: secondo H1, lo studio
su tutti i quartieri è un altro (H2b).

## In breve

- **Per le persone (età, sesso, studi, lavoro, cittadinanza, famiglie, case) i dati ci sono per
  ogni sezione di censimento**, quindi per ogni quartiere: censimento ISTAT 2021 e 2023, più il 2011
  per quello che il censimento recente non dà sezione per sezione (condizione professionale completa,
  case di proprietà, pendolari, età degli edifici).
- **Reddito:** solo per codice postale, e Taranto ne ha tre. Ogni zona di reddito copre più
  quartieri.
- **Salute per quartiere:** lo studio di coorte dà indici solo per Tamburi (con Città Vecchia),
  Borgo e Paolo VI, confrontati con gli altri quartieri e il comune di Massafra insieme. Per gli
  altri 6 quartieri c'è un articolo del 2014, su una rivista a pagamento, che non ho aperto.
- **Partenze, informazione, internet:** esistono solo per il comune, la provincia, la regione o
  l'Italia. Nel pacchetto entreranno come stime, applicate alla composizione di ogni quartiere.
- **Voto, associazioni, parrocchie, trasporti:** per arrivare al quartiere servono dati che il
  Comune non pubblica (per esempio quali vie votano in quale seggio). Le richieste agli enti sono
  rimandate (vedi in fondo).
- **File caricati da Michele:** nessuno, al 29 novembre la cartella degli originali era vuota.
  Tutto quello che c'è l'ho scaricato io.

## Legenda dello stato

- **controllato**: l'ho aperto, ho trovato e letto i numeri di Taranto;
- **scaricato**: è nella cartella degli originali, ho controllato che cosa contiene, ma non ho ancora
  elaborato i numeri;
- **trovato**: so dove sta e che cosa dovrebbe contenere, ma non l'ho aperto (o il sito rifiuta lo
  scarico automatico: allora lo dico);
- **manca**: non l'ho trovato in forma pubblica; serve una richiesta.

Livello: il territorio più piccolo per cui la fonte dà i numeri.

## Territorio e confini

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| T1 | [Basi territoriali 2021, Puglia](https://www.istat.it/storage/cartografia/basi_territoriali/2021/R16_21.zip) | ISTAT, 2021 | sezione | confini delle 1.322 sezioni del Comune, circoscrizioni, località, tipo di sezione (porto, area produttiva, acque…), residenti e famiglie 2021 | CC BY 4.0 | controllato | confini dei quartieri e delle zone (compito 1), mappa |
| T2 | [Basi territoriali 2011, Puglia](https://www.istat.it/storage/cartografia/basi_territoriali/WGS_84_UTM/2011/R16_11_WGS84.zip) | ISTAT, 2011 | sezione | confini delle 1.000 sezioni 2011, con circoscrizioni e aree di censimento 2011 | CC BY 4.0 | controllato | portare i dati del censimento 2011 sui quartieri di oggi |
| T3 | [Basi territoriali 2001, Puglia](https://www.istat.it/storage/cartografia/basi_territoriali/WGS_84_UTM/2001/R16_01_WGS84.zip) | ISTAT, 2001 | sezione | confini delle 984 sezioni 2001: sono quelle usate dallo studio di coorte | CC BY 4.0 | controllato | riportare i quartieri dello studio sulle sezioni di oggi |
| T4 | [OpenStreetMap](https://www.openstreetmap.org) | comunità OpenStreetMap, consultato 2026 | punto | nomi dei quartieri (solo come punti), vie, luoghi, fermate | ODbL | controllato (nomi dei quartieri) | verificare i nomi; possibile fonte per luoghi e fermate, citando la licenza |
| T5 | Carta dell'uso del suolo della Regione (1:5.000), [scheda nel catalogo europeo](https://inspire-geoportal.ec.europa.eu/srv/api/records/r_puglia:e63efee0-6c02-414b-873e-7b61b981f80b) | Regione Puglia, 2006 (aggiornamenti successivi da verificare) | area | uso di ogni pezzo di territorio: abitato, industria, agricoltura, verde, acque | IODL 2.0 per altri dataset regionali; da verificare per questo | trovato | usi del suolo per quartiere, campagna, verde (mappa del gioco) |
| T6 | [Carta della Natura della Puglia](https://www.isprambiente.gov.it/it/servizi/sistema-carta-della-natura/carta-della-natura-alla-scala-1-50.000/puglia) | ISPRA, 2025 | area | habitat e valore naturale (1:50.000) | da verificare; il file si chiede con un modulo | trovato | Mar Piccolo, saline, aree naturali nella mappa |

## Persone, famiglie, case

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| P1 | [Censimento permanente, dati per sezione 2021](https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2021.zip) | ISTAT, 2021 | sezione | età in classi di 5 anni per sesso; titolo di studio (dai 9 anni); occupati 15-64; stranieri per età e sesso; famiglie per numero di componenti; abitazioni occupate e vuote. 984 sezioni abitate, 189.461 residenti | CC BY 4.0 | controllato | campi A del pacchetto: popolazione, età, donne, stranieri, studi; famiglie |
| P2 | [Censimento permanente, dati per sezione 2023](https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2023.zip) | ISTAT, 2023 | sezione | come P1, più luogo di nascita (Italia o estero), automobili, cittadinanze principali. 992 sezioni, 187.025 residenti | CC BY 4.0 | controllato | dato più recente per i campi A. Nota dell'ISTAT: le differenze 2021-2023 per sezione non sono tutte demografiche, perché nel 2023 è cambiato il modo di collocare le famiglie negli edifici |
| P3 | [Censimento 2011, dati per sezione](https://www.istat.it/storage/cartografia/variabili-censuarie/dati-cpa_2011.zip) | ISTAT, 2011 | sezione | condizione professionale (occupati, in cerca, casalinghe, studenti, altro; pensionati, insieme a chi vive di redditi da capitale); famiglie in casa di proprietà o in affitto; abitazioni vuote; pendolari; edifici per epoca di costruzione e stato di conservazione. 962 sezioni | CC BY 4.0 | controllato | condizione, case_proprieta (con l'anno 2011 dichiarato); età e stato degli edifici per la mappa |
| P4 | Censimento permanente, tavole comunali ([IstatData](https://esploradati.istat.it/databrowser/)) | ISTAT, 2021-2024 | comune | titolo di studio per età, condizione per età, occupati per settore, anziani soli, titolo di godimento della casa, età per sesso | CC BY 4.0 | controllato: per il 2023 età, sesso, studi e occupati 15-64 coincidono con la somma delle sezioni | studi, condizione, settori, anziani_soli; controllo dei totali |
| P5 | [Focus Puglia, censimento permanente 2021](https://www.istat.it/it/files//2023/09/Puglia_focus-2021_Censimento-permanente.pdf) | ISTAT, 2023 | provincia | andamento della popolazione, età, stranieri, studi per provincia | CC BY 4.0 | controllato | contesto; nel 2021 il Comune ha perso 1.256 residenti |

## Reddito

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| R1 | [Redditi e variabili IRPEF su base sub-comunale](https://www1.finanze.gov.it/finanze/analisi_stat/public/index.php?opendata=yes) | MEF, Dipartimento delle Finanze; anno d'imposta 2024 | codice postale | contribuenti, reddito complessivo, redditi da lavoro e pensione, contribuenti per classe di reddito | CC BY 3.0 IT | controllato | reddito_medio, redditi_bassi, cap |

Numeri controllati (anno d'imposta 2024, reddito complessivo medio per chi ne dichiara uno; «fino a
10.000» = contribuenti con reddito tra 0 e 10.000 euro sul totale):

| Codice postale | Contribuenti | Reddito medio | Fino a 10.000 euro |
|---|---:|---:|---:|
| 74121 | 62.520 | 23.950 € | 24,5% |
| 74122 | 27.950 | 24.064 € | 24,4% |
| 74123 | 29.785 | 21.671 € | 30,6% |

Limite: non esiste una mappa ufficiale e aperta dei confini dei codici postali. Per assegnarli ai
quartieri userò gli indirizzi con codice postale (per esempio quelli delle scuole, S1) e dirò che è
una stima.

## Salute (solo indici, solo aggregati)

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| H1 | [Studio di coorte sui residenti di Taranto, rapporto conclusivo](https://www.peacelink.it/ecologia/docs/5078.pdf) | ARPA Puglia, ASL Taranto, AReS Puglia, DEP Lazio, 2016 | quartiere (9) | quartieri come elenco di sezioni; indici di mortalità (1998-2013) e di ricovero (1998-2014, anche bambini 0-14) **solo per Tamburi-Isola-Porta Napoli-Lido Azzurro, Borgo, Paolo VI**, confrontati con gli altri quartieri e il comune di Massafra insieme, a parità di età, sesso e condizione sociale | documento pubblico; si citano solo gli indici | controllato | salute.* per quei tre quartieri; confini (compito 1) |
| H2 | «Studio di coorte sulla mortalità e morbosità nell'area di Taranto», Epidemiologia & Prevenzione 2012; 36(5): 237-252 (riferimento 23 di H1) | rivista scientifica, 2012 | quartiere | confronta Tamburi, Borgo, Paolo VI e Statte con il resto dell'area (dal riassunto, non dal testo) | da verificare | trovato; il PDF che avevo trovato non si scarica più (404) | non aggiunge quartieri rispetto a H1 |
| H2b | «Mortality analysis by neighbourhood in a city with high levels of industrial air pollution», International Journal of Public Health 2014; 59(4): 645-653 (riferimento 25 di H1) | rivista scientifica, 2014 | quartiere | rischi in tutti i quartieri di Taranto, secondo H1 | rivista a pagamento | trovato, non aperto: nessuna spesa senza il sì di Michele | salute.* per gli altri 6 quartieri |
| H3 | [Rapporto «Ambiente e salute a Taranto»](https://www.camera.it/temiap/temi16/Rapporto_Ambiente_e_Salute_Taranto2012.pdf) | depositato alla Camera dei deputati, 2012 | comune e quartiere | sintesi delle evidenze su ambiente e salute | documento pubblico | trovato | contesto, fatti |
| H4 | SENTIERI, sesto rapporto ([capitoli in archivio CNR](https://iris.cnr.it/handle/20.500.14243/8717)) | Istituto Superiore di Sanità e altri, 2023 | sito contaminato (comuni di Taranto e Statte) | mortalità, ricoveri, tumori rispetto alla regione | da verificare | trovato | confronto città-regione |
| H5 | Indicatori socio-demografici dell'ASL di Taranto, 2016-2023 ([2023](https://sanita.puglia.it/documents/36057/232376019/2023+Indicatori_socio_demografici_ASL_TA_2023/343f14f9-dfb3-4da3-9ce0-6b8d9f7b6789)) | ASL Taranto | comune e distretto | popolazione, natalità, invecchiamento per comune | da verificare | trovato; il sito rifiuta lo scarico automatico (errore 404): **da scaricare più avanti** dal browser (decisione di Michele) | contesto e controllo dei totali |

Il Registro tumori della provincia non l'ho ancora cercato.

## Partenze

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| M1 | [Report «Migrazioni interne e internazionali», 2021](https://www.istat.it/it/files/2023/02/REPORT_MIGRAZIONI_2021.pdf) | ISTAT, 2023 | regione e provincia | trasferimenti e espatri per età, studi, regione; la provincia di Taranto ha uno dei tassi di espatrio degli italiani più bassi (1,1 ogni 1.000) | CC BY 4.0 | controllato | partenze.laureati_25_34 (regione), contesto |
| M2 | Bilancio demografico comunale (IstatData, tavola 22_315) | ISTAT, 2021-2025 (2025 provvisorio) | comune | nati, morti, arrivi e partenze, senza l'età. Nel 2023 sono partite 2.770 persone per altri comuni e 240 per l'estero | CC BY 4.0 | controllato | partenze.tasso; totali del Comune |
| M3 | Anagrafe comunale: cancellazioni per quartiere, età, studi | Comune di Taranto | indirizzo | non pubblico | — | manca | partenze per quartiere: serve una richiesta |

Per `nati_nel_comune`: P2 dice chi è nato in Italia o all'estero, non chi è nato a Taranto. Il dato
per comune di nascita va cercato nelle tavole comunali (P4).

## Come ci si informa

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| I1 | [Il consumo di informazione](https://www.agcom.it/sites/default/files/media/allegato/2025/1.%20IL%20CONSUMO%20DI%20INFORMAZIONE.pdf) | AGCOM, 2025 (dati 2019-2023) | Italia | uso di TV, radio, quotidiani, internet nel giorno medio per fascia d'età: 14-24, 25-34, 35-49, 50-64, 65+ | da verificare; si citano poche percentuali con la fonte | controllato | informazione (stima applicata all'età del quartiere) |
| I2 | [Chi non si informa e perché](https://www.agcom.it/sites/default/files/media/allegato/2026/3.%20CHI%20NON%20SI%20INFORMA%20E%20PERCHE%27.pdf) | AGCOM, 2026 | Italia, con qualche dato per il Sud | chi non si informa, per età, studi, area | da verificare | scaricato | quota di chi non segue le notizie |
| I3 | [Cittadini e ICT, 2024](https://www.istat.it/wp-content/uploads/2025/04/REPORT_CITTADINI-E-ICT_2024.pdf) | ISTAT, 2025 | regione | famiglie con accesso a internet: Puglia 82,6%, Italia 86,2% (prospetto a p. 2) | CC BY 4.0 | controllato | internet_famiglie (livello regione) |

## Partecipazione

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| V1 | Risultati elettorali per sezione elettorale ([Eligendo](https://elezioni.interno.gov.it), archivio storico del Ministero) | Ministero dell'Interno; comunali 2025, politiche 2022, europee 2024 | sezione elettorale | elettori e votanti per seggio | da verificare | trovato | affluenza. Le notizie danno il 47% circa al primo turno delle comunali 2025, ma non l'ho verificato sulla fonte ufficiale |
| V2 | Elenco dei seggi con le vie assegnate a ciascuno | Comune di Taranto | via | non trovato online | — | manca | senza questo non si sa in quale quartiere sta un seggio: serve una richiesta |
| V3 | Registro unico nazionale del Terzo settore ([pagina del Ministero](https://www.lavoro.gov.it/temi-e-priorita/terzo-settore-e-responsabilita-sociale-imprese/focus-on/riforma-terzo-settore/pagine/registro-unico-nazionale-terzo-settore)) | Ministero del Lavoro | indirizzo della sede | ricerca per comune sul portale; non ho trovato un file scaricabile | da verificare | trovato | associazioni (si conta solo quante, mai i nomi) |
| V4 | Parrocchie | ente ecclesiastico locale, oppure OpenStreetMap | indirizzo | elenco con indirizzo | da verificare | manca (da cercare) | parrocchie (solo il numero) |

## Servizi

| # | Fonte | Ente, anno | Livello | Che cosa contiene | Licenza | Stato | A che cosa serve |
|---|---|---|---|---|---|---|---|
| S1 | [Anagrafe delle scuole statali, 2026/27](https://dati.istruzione.it/opendata/opendata/catalogo/elements1/?area=Scuole) | Ministero dell'Istruzione e del Merito, 2026 | indirizzo | 137 sedi scolastiche statali nel Comune, con indirizzo e codice postale, senza coordinate | IODL 2.0 | controllato | scuole per quartiere (dopo aver collocato gli indirizzi), luoghi |
| S2 | Linee e fermate degli autobus urbani (formato GTFS), [scheda su Transitland](https://www.transit.land/feeds/f-taranto~amat~it) | azienda comunale dei trasporti | fermata | fermate, linee, orari | da verificare | trovato; il sito del produttore non rispondeva il 29/11: **da scaricare più avanti** (decisione di Michele) | trasporti per quartiere |
| S3 | Farmacie, ambulatori, consultori | Ministero della Salute, ASL | indirizzo | — | — | manca (da cercare) | servizi sanitari per quartiere |
| S4 | Qualità dell'aria, centraline | ARPA Puglia | centralina | — | — | manca (da cercare) | non è un campo del pacchetto, ma serve al gioco (aria per quartiere) |

## Che cosa copre il pacchetto del compito 3

La previsione fatta con il compito 2 è superata: il quadro vero, campo per campo, con le stime e i
campi non trovati, è in [`../pacchetto/README.md`](../pacchetto/README.md).

## Richieste agli enti: rimandate

Decisione di Michele del 30 novembre 2026: nessuna richiesta per ora. Si faranno quando il progetto
avrà un partner istituzionale. Quelle previste sono:

1. **Comune, ufficio elettorale:** i seggi con le vie assegnate, per l'affluenza per quartiere.
2. **Comune, anagrafe e statistica:** residenti e partenze per quartiere ed età, solo aggregati.
3. **Agenzia regionale per la casa:** gli alloggi popolari per quartiere.
4. **ASL Taranto o AReS Puglia:** indici di salute aggiornati per tutti i quartieri.

## Dove sono gli originali

Tutti i file scaricati sono in `D:\NEW FILE\TARANTO2127\dati-originali\` (fuori da Git), divisi in
`istat/`, `studi/`, `mef/`, `agcom/`, `servizi/`, `osm/`. Nel repository entrano solo dati elaborati e
aggregati, con la fonte.
