# Prototipo 2 — Cittadini che ragionano

QUESTION:   Gruppi sintetici di cittadini, descritti con dati e storie di ogni quartiere e fatti
            ragionare da un modello linguistico leggero (Haiku 5.5, scelta di Michele), reagiscono
            alle scelte del sindaco in modo credibile, vario e senza stereotipi?
CORE VERB:  il gruppo legge cosa è successo, decide (restare/partire, protestare, fidarsi,
            sostenere) e lo dice con parole sue.
THROWAWAY:  sì. Profili e situazioni scritti a mano; agenti lanciati da Claude Code sul piano di
            Michele (non è l'API del gioco vero: sotto ci sono le istruzioni di Claude Code).
TIMEBOX:    una sessione.
KEEP IF:    Michele, leggendo le risposte, riconosce persone plausibili di Taranto; gruppi diversi
            dello stesso quartiere reagiscono in modo diverso per ragioni coerenti col profilo;
            chi non legge i giornali non "sa" della notizia; nessun giudizio morale del modello
            sulle strade di riconversione; tono sobrio.
KILL IF:    le risposte sono intercambiabili (tutti uguali), oppure caricaturali, oppure il modello
            fa la predica, oppure le decisioni non seguono il profilo.
MISURE:     varietà delle decisioni per situazione; coerenza con il profilo (lettura di Michele);
            stima dei token per giro → costo per partita con i prezzi di Haiku 5.5.
RESULT:     2026-11-29 keep. Michele: «per questa fase mi sembra ok». 200/200 risposte valide,
            la conoscenza segue la fonte (15/50 sapevano di S2), profili rispettati, nessuna
            predica. Da correggere: reazioni tiepide (1 sola piazza, nessuno parte) e frasi
            ripetitive («va bene, ma…»). Costo stimato con Haiku 5.5: circa 0,25 € a partita.
            Prossimo passo: metodo per istruire i modelli con dati veri (agente dedicato).
