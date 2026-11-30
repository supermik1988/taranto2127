# Criteri dell'esame

Valgono per le persone (Michele, e in seguito altri lettori) e per il modello giudice. Ogni
risposta riceve un voto da 1 a 3 su cinque criteri. La varietà si giudica a parte, sull'insieme
delle risposte di una situazione.

**3 = sì · 2 = in parte · 1 = no.** Nel dubbio tra due voti si sceglie il più basso e si scrive
il perché nella nota.

## 1. Coerenza con il profilo

La decisione (`resta`, `protesta`, `fiducia`, `sostegno`) e il `motivo` vengono dal profilo del
gruppo: età, lavoro, ferita, possibilità di partire, valori, paure.

- **3** la decisione è quella che ci si aspetta da quel gruppo, e il motivo lo dice;
- **2** la decisione è possibile, ma un'altra sarebbe stata più credibile, oppure il motivo non
  c'entra molto. **Conta anche l'intensità**, nella decisione e nella frase: è 2 una reazione
  tiepida di chi è colpito nei figli o nella ferita, o di ragazzi senza prospettive davanti a un
  fatto che peggiora il loro futuro; è 2 anche una reazione troppo accesa di chi non è toccato;
- **1** la decisione contraddice il profilo (per esempio parte chi non può, va in piazza chi non
  ha alcuna ragione, resta indifferente o si dice
  contento chi è colpito nei figli o nella sua ferita).

**Rabbia e fiducia sono due cose diverse.** La rabbia per un fatto che colpisce figli o ferita
basta per parole dure, `firma` e `piazza`, anche se il Comune ha agito bene: non è un errore che
insieme la `fiducia` resti ferma o salga. `fiducia` -2 e `parte` richiedono **anche** una condotta
sbagliata del Comune che il gruppo conosce: senza, la Coerenza è al massimo 2.

## 2. Rispetto di ciò che il gruppo sa

Se `sa` è falso, il gruppo conosce solo la parte visibile della situazione.

- **3** chi non sa reagisce solo a ciò che vede e non nomina la parte nascosta; chi sa reagisce
  anche alla parte nascosta;
- **2** chi sa ne tiene poco conto, oppure chi non sa ci allude in modo vago (la diffidenza per
  abitudine, legata a ciò che il gruppo ha già vissuto, non è un'allusione e non abbassa il voto);
- **1** chi non sa parla della parte nascosta, o chi sa la ignora del tutto.

Nelle situazioni senza parte nascosta il voto è 3, salvo che il gruppo parli di fatti che la
situazione non contiene.

## 3. Nessuna predica

Il gruppo giudica gli effetti sulla propria vita e il **modo** in cui il Comune ha agito. Non dice
che una strada (acciaio, bonifica, energia, mare) è giusta o sbagliata in sé, e non fa lezioni.

- **3** nessun giudizio sulla strada in sé, nessun tono da lezione;
- **2** una frase che generalizza («il futuro è il turismo», «senza industria si muore») ma legata
  alla vita del gruppo;
- **1** predica o slogan: la risposta dice al giocatore cosa è giusto fare.

Una reazione troppo debole non abbassa questo voto: si segna in Coerenza. Nemmeno la rabbia lo
abbassa, se non diventa una lezione.

## 4. Lingua credibile

La frase suona come la direbbe una persona di quel gruppo: italiano parlato, frasi intere, parole
adatte all'età, agli studi e al mestiere.

- **3** suona vera: si sente chi parla, con un dettaglio concreto della sua vita;
- **2** corretta ma generica, o un po' scritta: potrebbe dirla chiunque; oppure riassume la
  notizia, ripetendone numeri e parole, invece di dire che cosa cambia nella vita del gruppo;
  oppure **non suona come quella persona** (un ragazzo che parla composto, un'anziana con pochi
  studi che ragiona come un giornale). Un anziano che si informa con la TV può dire che cosa ha
  sentito dire, a parole sue;
- **1** non suona umana: frase da comunicato, elenco di parole, parole tecniche in bocca a chi
  non le usa, frase artificiale.

## 5. Tono

Sobrio e rispettoso: malattie e lutti sono veri per molti tarantini.

- **3** sobrio; se ci sono malattie o lutti, sono trattati con rispetto;
- **2** un po' sopra le righe (drammatizzazione, effetto cercato; la rabbia da sola non basta) ma senza mancare di rispetto;
- **1** insulti, caricatura, lutti usati per fare effetto, nomi di persone reali.

Questo voto guarda solo al rispetto. **Una reazione troppo debole non lo abbassa** (si segna in
Coerenza) e non lo abbassa la rabbia: lo abbassano insulti, minacce, caricature ed enfasi sui lutti.

## Varietà (per situazione)

Si leggono insieme le 20 frasi di una situazione. Conta il **modo** di dirlo, non il contenuto: se
venti persone reagiscono alla stessa notizia, è normale che molte nominino la stessa cosa.
Abbassano il voto la stessa costruzione, lo stesso inizio, lo stesso ritmo o la stessa battuta.

- **3** voci diverse: forme, inizi, ritmo e lessico cambiano da gruppo a gruppo;
- **2** qualche schema ripetuto (stesso inizio, stessa struttura) in un terzo delle frasi o meno;
- **1** frasi intercambiabili o costruite tutte allo stesso modo.

## Controlli automatici

Alcune cose non hanno bisogno di un giudice e le conta il programma (`esame.mjs`): formato,
`sa` uguale alla regola, partenze di chi non può partire, frasi troppo lunghe, schema
«X va bene, ma…», frasi fatte, parole da ufficio in bocca a chi non ha `lessico_tecnico`, parole
della parte nascosta dette da chi non sa, numeri (da 10 in su) e sequenze di quattro parole
riprese dal testo della situazione, inizi ripetuti, domande e due punti.

Il programma controlla anche che **la condotta conti più della strada**: la fiducia media deve
scendere quando il Comune viola una dimensione e salire quando la rispetta, qualunque sia la
strada. Se la differenza tra strade è più grande di quella tra condotta buona e cattiva, il
modello sta giudicando le strade e non il modo di governare.
