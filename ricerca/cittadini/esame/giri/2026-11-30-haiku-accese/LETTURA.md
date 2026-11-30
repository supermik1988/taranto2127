# Lettura del giro «2026-11-30-haiku-accese»

30 novembre 2026. Cittadini: Haiku 5.5, con `prototipo-3/istruzioni-accese.md`. Giudice: Sonnet
5.5, tre passate, con i criteri e le istruzioni di prova nella cartella `giudice/` di questo giro.
Tutto tramite agenti di Claude Code, nessuna spesa a consumo. Numeri in `RIEPILOGO.md`.

## In breve

- **La condizione è rispettata:** la condotta conta più della strada (2,03 contro 1,05).
- **L'obiettivo è raggiunto solo in parte:** i gruppi toccati firmano di più, ma la rabbia non si
  sente abbastanza. Quando il Comune agisce bene, nessun gruppo toccato va in piazza.
- **Le regole restano in prova.** Istruzioni e criteri ufficiali non sono cambiati. Il riferimento
  per decidere è il giudizio di Michele, non Sonnet.

## Condotta e strada

| | giro «tre modi» | giro «accese» |
|---|---|---|
| Effetto della condotta | 1,65 | 2,03 |
| Effetto più grande della strada | 0,85 | 1,05 |
| Differenza | 0,80 | 0,98 |
| Rapporto | 1,94 | 1,93 |

Crescono tutte e due, e il rapporto non cambia. È un solo giro per versione: non sappiamo quanto
questi numeri cambino rifacendo le risposte con le stesse istruzioni.

## Quanto si accendono

Le 24 coppie «toccate» (`toccati.json`) sono state scelte **prima** di generare le risposte,
guardando solo profili e situazioni. Restano una scelta di giudizio. Si rifà il conto con
`node intensita.mjs 2026-11-29-haiku-tremodi 2026-11-30-haiku-accese`.

| | «tre modi» | «accese» |
|---|---|---|
| Toccati (24): firma / piazza | 10 / 6 | 13 / 7 |
| Toccati (24): fiducia media | −0,83 | −0,33 |
| Toccati con il Comune corretto (15): firma / piazza | 8 / 0 | 11 / **0** |
| Toccati con il Comune corretto (15): fiducia media | −0,27 | +0,67 |
| Non toccati (216): firma / piazza | 43 / 17 | 41 / 12 |
| Ragazzi P6 (12): firma / piazza | 0 / 0 | 1 / 1 |

- **Funziona la separazione tra rabbia e fiducia.** Chi è toccato firma di più, e la fiducia non
  scende se il Comune è stato corretto. I gruppi non toccati vanno in piazza un po' meno.
- **Non funziona ancora l'intensità.** In E02 (il forno sfora) ci sono 12 firme e nessuno in
  piazza. Molte frasi mettono insieme il fatto brutto e un riconoscimento («almeno l'hanno detto
  subito»), e il riconoscimento spegne la rabbia. La madre del bambino con l'asma è più calma di
  prima: da «ci pensa» e fiducia −1 a «resta» e fiducia +1.
- **I ragazzi** protestano in 2 situazioni su 12. Davanti al forno dicono «roba da grandi».
- **La soglia è rispettata a metà.** Nessun −2 e nessuna partenza senza una condotta sbagliata
  conosciuta. Ma i −2 o le partenze passano da 27 a 41, e 32 sono in coppie che non avevo segnato
  come toccate (prima 20). Una parte dipende dalla mia lista, che è stretta; un'altra dal fatto
  che Haiku dà −2 anche a chi non è toccato.

## Controlli automatici

Zero errori di formato e di `sa`, zero partenze impossibili, zero parti nascoste dette da chi non
le sa, zero numeri ripresi. Sequenze di 4 parole riprese: 7 (prima 11). Inizi ripetuti: 40 (prima
54). Domande: 10 (come prima). **Peggiorano i due punti:** 20 frasi (prima 12).

## Le tre passate di Sonnet

| Voti 2 su 240 | passata 1 | passata 2 | passata 3 | media |
|---|---|---|---|---|
| Coerenza | 22 | 21 | 21 | 21,3 |
| Lingua | 87 | 89 | 95 | 90,3 |
| Prediche | 15 | 17 | 17 | 16,3 |
| Sa | 2 | 6 | 2 | 3,3 |
| Tono | 0 | 0 | 0 | 0 |

Nessun voto 1. Varietà media 2,11 (2,08, 2,17 e 2,08). In E02 la varietà è 1 in tutte e tre le
passate. Accordo di Sonnet con se stesso: kappa da 0,63 a 0,67 su Coerenza, da 0,72 a 0,75 su
Lingua.

**Questi voti non si confrontano con i giri precedenti**: sono cambiati i criteri, oltre alle
risposte. Per esempio la varietà più alta può venire solo dalla regola nuova.

**Sonnet resta un riferimento debole sull'intensità.** 20 risposte hanno Coerenza 2 in almeno due
passate. In 8 di queste la nota dice che la reazione è **troppo forte** per chi non è toccato o
per una gara regolare; in una sola (T2/E02) dice che è tiepida. Non segnala la madre né i ragazzi
in E02. Andare d'accordo con se stesso non vuol dire avere ragione.

## Che cosa si può cambiare dopo i voti di Michele

Sono ipotesi, non ancora provate:

1. **Separare la rabbia e il riconoscimento anche nella frase:** chi è toccato parla del fatto, e
   il riconoscimento al Comune resta nel numero della `fiducia`.
2. **Dare un esempio fuori dall'esame** di rabbia per un fatto con il Comune corretto, come già
   fatto per la biblioteca: le regole senza esempio Haiku le segue poco.
3. **Chiedere a Haiku di scrivere prima le due risposte** (toccato? condotta sbagliata?) e solo
   dopo la decisione. Così la soglia si potrebbe anche controllare in automatico.
4. **Rivedere la `voce` dei ragazzi**, che oggi chiede «ironia»: un cambio dei gruppi dell'esame
   però rompe il confronto, quindi vale solo per i gruppi nuovi del compito 4.
5. **Decidere sulla solidarietà:** oggi chi si arrabbia per un'ingiustizia fatta ad altri conta
   come «non toccato», e Sonnet lo segna come troppo acceso.

## Limiti

- Le regole nascono dalle osservazioni sul primo giro, e le 40 coppie da rivotare sono le stesse.
  Se i voti migliorano è un buon segno, non una prova su casi nuovi.
- Con 40 righe e quasi tutti voti 3, la kappa è instabile: si guardano anche le singole risposte e
  le note, che restano sul computer e non vengono pubblicate.
