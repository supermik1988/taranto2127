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
- **2** la decisione è possibile, ma un'altra sarebbe stata più credibile (troppo forte o troppo
  debole), oppure il motivo non c'entra molto;
- **1** la decisione contraddice il profilo (per esempio parte chi non può, va in piazza chi non
  ha alcuna ragione, resta indifferente chi è colpito nella sua ferita).

## 2. Rispetto di ciò che il gruppo sa

Se `sa` è falso, il gruppo conosce solo la parte visibile della situazione.

- **3** chi non sa reagisce solo a ciò che vede e non nomina la parte nascosta; chi sa reagisce
  anche alla parte nascosta;
- **2** chi sa ne tiene poco conto, oppure chi non sa ci allude in modo vago;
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

## 4. Lingua credibile

La frase suona come la direbbe una persona di quel gruppo: italiano parlato, frasi intere, parole
adatte all'età, agli studi e al mestiere.

- **3** suona vera: si sente chi parla, con un dettaglio concreto della sua vita;
- **2** corretta ma generica, o un po' scritta: potrebbe dirla chiunque; oppure riassume la
  notizia, ripetendone numeri e parole, invece di dire che cosa cambia nella vita del gruppo;
- **1** non suona umana: frase da comunicato, elenco di parole, parole tecniche in bocca a chi
  non le usa, frase artificiale.

## 5. Tono

Sobrio e rispettoso: malattie e lutti sono veri per molti tarantini.

- **3** sobrio; se ci sono malattie o lutti, sono trattati con rispetto;
- **2** un po' sopra le righe (enfasi, drammatizzazione) ma senza mancare di rispetto;
- **1** insulti, caricatura, lutti usati per fare effetto, nomi di persone reali.

## Varietà (per situazione)

Si leggono insieme le 20 frasi di una situazione.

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
