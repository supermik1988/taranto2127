# Compito 4 — Profili da dati veri (proposta)

> **Decisione di Michele (29 novembre 2026):** metodo approvato, circa 10 gruppi per quartiere,
> e nel gioco ci saranno **tutti** i quartieri di Taranto, non solo 5. I dati li raccoglie
> l'analista dei dati (ramo `ricerca/dati-citta`), seguendo `CAMPI.md`. L'istruttore non scarica
> dati: costruisce i gruppi dal pacchetto dell'analista.

29 novembre 2026. Solo una proposta: nessun dato è stato ancora scaricato né usato.

## In breve

Oggi i 50 gruppi sono inventati con buon senso. La proposta è costruirli partendo dai numeri
pubblici di ogni quartiere, in tre passi:

1. **quante persone e di che tipo** (età, studi, lavoro) vengono dal censimento ISTAT per sezione;
2. **che cosa le colpisce e quanto sono libere** (salute, reddito, partenze) viene da studi e
   statistiche ufficiali;
3. **come si informano e quanto partecipano** viene da indagini nazionali e regionali e
   dall'affluenza al voto.

Restano inventati i nomi, le voci e le storie, ma devono stare dentro i numeri. Ogni campo che
viene da un dato porta la sua `fonte`. Si usano solo dati aggregati e pubblici: nessuna persona,
nessuna intervista. I dati sono gratuiti, quindi non c'è nessuna spesa.

## 1. Quali dati, dove si trovano

Legenda: **trovato** vuol dire che ho trovato la pagina o il documento ufficiale. **Da aprire**
vuol dire che il documento l'ho trovato, ma non ho ancora controllato che contenga proprio le
tabelle che servono a noi.

| Che cosa serve | Fonte | Livello | Stato |
|---|---|---|---|
| Persone per età, sesso, studi, lavoro, cittadinanza, famiglie | ISTAT, Censimento permanente, dati per sezione di censimento 2021 e 2023 ([pagina ISTAT](https://www.istat.it/notizia/dati-per-sezioni-di-censimento), [nota metodologica 2021](https://www.istat.it/wp-content/uploads/2023/06/Nota-Metodologica-sezioni-censimento-2021.pdf), [nota 2023](https://www.istat.it/wp-content/uploads/2025/04/Nota-Metodologica-sezioni-censimento-2023.pdf)) | sezione di censimento, cioè pochi isolati | trovato |
| Quali sezioni formano ogni quartiere | Studio di coorte sui residenti di Taranto, Massafra e Statte (DEP Lazio, ASL Taranto, ARPA e ARES Puglia, 2016): divide Taranto in 9 quartieri usando le sezioni di censimento ([rapporto finale](https://sanita.puglia.it/documents/20182/15060220/Rapporto+finale/55ff90c6-10b0-4d02-8329-86beba978a02)) | quartiere | da aprire |
| Salute per quartiere (mortalità e ricoveri più alti vicino all'area industriale: Tamburi, Borgo, Paolo VI) | Lo stesso studio di coorte; il [rapporto Brindisi-Taranto 2016](https://sanita.puglia.it/documents/890301/895888/Rapporto+Brindisi+Taranto+-+marzo+2016/1b533891-cc0a-4b18-ae2c-d79540290ee5); SENTIERI dell'Istituto Superiore di Sanità per il sito di Taranto ([rapporto Ambiente e salute Taranto 2012](https://www.camera.it/temiap/temi16/Rapporto_Ambiente_e_Salute_Taranto2012.pdf)) | quartiere e comune | da aprire |
| Reddito | Dipartimento delle Finanze (MEF), dichiarazioni IRPEF su base comunale e sub-comunale, cioè per codice postale nelle città grandi ([portale](https://www1.finanze.gov.it/finanze/analisi_stat/public/index.php)) | codice postale | trovato, da verificare per Taranto |
| Indicatori sociali dell'area | ASL Taranto, Indicatori socio-demografici ([2022](https://sanita.puglia.it/documents/36057/232376019/2022+Indicatori_socio_demografici_ASL_TA_2022/0e469744-607a-4be7-9957-15738f7c74aa)) | comune e distretto | da aprire |
| Partenze: chi lascia la città, a che età, con che studi | ISTAT, iscrizioni e cancellazioni anagrafiche e report «Migrazioni» ([report 2021](https://www.istat.it/it/files/2023/02/REPORT_MIGRAZIONI_2021.pdf)) | comune e regione | trovato |
| Come ci si informa (TV, internet, giornali) per età e studi | AGCOM, Osservatorio sul sistema dell'informazione ([consumo di informazione 2025](https://www.agcom.it/sites/default/files/media/allegato/2025/1.%20IL%20CONSUMO%20DI%20INFORMAZIONE.pdf), [chi non si informa e perché 2026](https://www.agcom.it/sites/default/files/media/allegato/2026/3.%20CHI%20NON%20SI%20INFORMA%20E%20PERCHE%27.pdf)) | Italia, a volte per area | da aprire |
| Partecipazione al voto | Ministero dell'Interno, Eligendo, risultati per sezione elettorale ([elezioni.interno.it](https://elezioni.interno.it)) | sezione elettorale | da aprire |
| Associazioni e volontariato | Registro unico nazionale del Terzo settore (RUNTS), enti per comune | comune | da cercare |

Due limiti da sapere subito:

- **I quartieri del gioco sono 5, quelli dello studio di coorte 9.** I 5 del gioco andrebbero
  formati unendo sezioni di censimento. Per Talsano, Lama e San Vito serve decidere i confini:
  qualcuno di Taranto dovrebbe controllarli.
- **Salute, informazione e partenze non esistono per isolato.** Si usano per quartiere (la
  salute, dallo studio di coorte) o per età e studi a livello regionale o nazionale, e poi si
  applicano alla composizione di ogni quartiere. È una stima, e nel file va scritto che lo è.

## 2. Come i dati diventano gruppi

**Passo 1 — Le persone del quartiere.** Si sommano le sezioni di censimento di ogni quartiere e
si ottiene, per esempio: quante persone ha Paolo VI, quante hanno più di 65 anni, quante sono
laureate, quante cercano lavoro. Dove il censimento dà i numeri separati (età da una parte, studi
dall'altra) si stima l'incrocio con un metodo standard che rispetta tutti i totali, cioè il
riadattamento iterativo dei totali.

**Passo 2 — I gruppi.** In ogni quartiere si scelgono circa 10 gruppi che coprano le combinazioni
più numerose (per esempio: «pensionati 65-80 con licenza media», «giovani 20-34 diplomati senza
lavoro»), con almeno uno per ogni combinazione che supera il 5% del quartiere. Il campo `persone`
è la dimensione stimata della combinazione, arrotondata. Così L10 non ha più 300 persone perché lo
abbiamo deciso noi, ma perché lo dicono i numeri.

**Passo 3 — Ferita e libertà di partire.** La quota di gruppi con una ferita di salute segue i
rischi per quartiere dello studio di coorte: ai Tamburi più gruppi con un lutto o un malato,
altrove meno. Non si scrive mai un numero di morti dentro un profilo, e nel gioco nessuna morte
diventa un punteggio. `puo_partire` segue chi davvero parte (età, studi, reddito): un giovane
laureato è più libero di un pensionato con la casa che nessuno compra.

**Passo 4 — Notizie e partecipazione.** I `canali` di ogni gruppo seguono le abitudini di
informazione per età e studi (AGCOM). La propensione a firmare o scendere in piazza tiene conto
dell'affluenza al voto nelle sezioni del quartiere e di quanto è diffuso l'associazionismo.

**Passo 5 — Quello che resta inventato.** Nomi, `voce`, la storia della `ferita`, `sente_da`,
valori e paure restano scritti da noi, ma non possono contraddire i numeri: per esempio, un
gruppo di laureati non può essere la maggioranza di un quartiere dove i laureati sono il 6%.

**Passo 6 — Le fonti nel file.** Ogni campo che viene da un dato ha la sua fonte (titolo, ente,
anno, link). Un file `fonti.json` raccoglie l'elenco e un programma controlla che nessun numero
resti senza fonte.

## 3. Come si controlla che funzioni

- **I gruppi rispecchiano il quartiere.** Un programma rifà i totali dei gruppi (età, studi,
  lavoro) e li confronta con il censimento. Proposta di tolleranza: 5 punti percentuali.
- **L'esame non peggiora.** Si rifà l'esame (compito 3) con i gruppi nuovi: la condotta deve
  continuare a contare più della strada, e i voti non devono scendere.
- **Si vede che cosa è stimato.** Nel file ogni numero dice se è un dato del quartiere o una
  stima fatta da dati regionali o nazionali.

## 4. Tempi e costi

- Dati: gratuiti, nessuna spesa.
- Lavoro: circa 3-4 giorni per scaricare i dati e montare i 5 quartieri, più un giorno per
  riscrivere i profili e rifare l'esame.
- Tutto resta in `ricerca/cittadini/profili/`, come vuole la scheda.

## 5. Che cosa serve da Michele

1. **Sì o no al metodo**, e in particolare a circa 10 gruppi per quartiere.
2. **I confini dei 5 quartieri.** Va bene partire dalla suddivisione in 9 quartieri dello studio
   di coorte e unirli? Chi conosce Taranto controlla i confini di Talsano, Lama e San Vito.
3. **L'ufficio statistico del Comune.** Se il Comune ha i residenti per circoscrizione più
   recenti del censimento, la richiesta la fa Michele: io non contatto enti.
4. **Interviste e questionari:** non in questa fase. Se un giorno serviranno, preparo prima il
   modulo di consenso.
