/** Tutti i testi visibili del nuovo gioco. Li approva Michele. */
import type { Notice, SaveStatus } from './session.js';
import type { GameState } from '@taranto2127/sim';

const notices: Record<Notice, string> = {
  'save-failed': 'Non riesco a salvare in questo browser. Puoi continuare a giocare e salvare la partita in un file dalle Opzioni.',
  'damaged-aside': "Non riesco ad aprire la partita salvata. L'ho messa da parte: puoi scaricarla dalle Opzioni.",
  'recovered-previous': "L'ultimo salvataggio era rovinato: ho ripreso quello precedente.",
  'turn-failed': "Non sono riuscito a chiudere l'anno. Il gioco è in pausa e non hai perso niente.",
};

const saveStatus: Record<SaveStatus, string> = {
  saved: 'Partita salvata',
  failed: 'Partita non salvata',
  off: 'Salvataggio spento',
};

const endReasons: Record<Exclude<GameState['status'], 'running'>, string> = {
  'ended-2127': 'Sei arrivato in fondo al secolo.',
  'ended-bankrupt': 'Il Comune è in dissesto: i conti sono rimasti in rosso troppo a lungo.',
  'ended-abandoned': 'La città ha voltato le spalle al Comune: la fiducia è rimasta troppo bassa per troppi anni.',
};

export const T = {
  title: 'TARANTO2127',
  /** Il nome del gioco come appare nel logo: la parola, poi l'anno sull'etichetta d'oro. */
  logo: { word: 'TARANTO', year: '2127' },
  preview: 'Anteprima',
  close: 'Chiudi',
  cancel: 'Annulla',
  openMenu: 'Apri le opzioni: salvataggi, schermo intero, crediti, nuova partita',
  openPlaces: 'Apri l’elenco dei luoghi',
  /** Le scritte sotto i due pulsanti rotondi in alto a destra. */
  tools: { menu: 'Opzioni', places: 'Luoghi' },
  mapLabel: 'Mappa di Taranto: la zona dei Tamburi e dello stabilimento',
  /** All'avvio, piccolo: la forma corta che le regole di OpenStreetMap ammettono. Per esteso nei crediti. */
  loading: {
    bar: 'Caricamento',
    start: 'Inizia',
    resume: (year: number) => `Continua dal ${year}`,
  },
  mapFailure: {
    title: 'Non riesco a mostrare la mappa',
    body: 'Controlla la connessione e riprova. Se hai già una partita salvata, la ritrovi.',
    reason: 'Motivo:',
    retry: 'Riprova',
    lost: 'il browser ha sospeso la grafica e non l’ha riattivata',
  },
  places: {
    title: 'Luoghi',
    lots: 'Lo stabilimento',
    districts: 'I quartieri',
  },
  failure: {
    title: 'Il gioco non è riuscito a partire',
    body: 'Qualcosa si è rotto in questo browser. Non è colpa tua: puoi riprovare, oppure ripartire da zero cancellando la partita salvata in questo browser.',
    error: 'Errore:',
    retry: 'Riprova',
    startOver: 'Riparti da zero',
    confirm: 'Vuoi davvero cancellare la partita salvata in questo browser? Non si può annullare.',
  },
  portrait: {
    title: 'Gira il telefono',
    body: 'Il gioco si vede in orizzontale. La partita è in pausa e riprende da qui.',
  },
  top: {
    yearProgress: (year: number) => `Quanto è passato del ${year}`,
    funds: 'Fondi propri',
    millions: 'M€',
    save: saveStatus,
  },
  time: 'Velocità del tempo',
  /** Nell'ordine: pausa, velocità normale, velocità doppia. */
  speed: ['Pausa', 'Velocità normale', 'Velocità doppia'],
  menu: {
    title: 'Opzioni',
    export: 'Salva la partita in un file',
    import: 'Apri una partita da un file',
    asideNewer: 'Scarica la partita più nuova messa da parte',
    asideDamaged: 'Scarica la partita rovinata messa da parte',
    newGame: 'Nuova partita',
    fullscreen: 'Schermo intero',
    credits: 'Crediti',
    fileDamaged: 'Non riesco ad aprire questo file. La tua partita non è cambiata.',
    fileNewer: 'Questo file viene da una versione più nuova del gioco. La tua partita non è cambiata.',
  },
  credits: {
    title: 'Crediti',
    map: 'Mappa: dati © OpenStreetMap contributors, licenza ODbL 1.0',
    images: 'Immagine di caricamento e icona: create con Higgsfield a partire da una veduta del Ponte Girevole.',
    fonts: 'Caratteri: Fredoka, Nunito e Inter, licenza SIL Open Font License 1.1.',
  },
  confirmNew: {
    title: 'Vuoi iniziare una nuova partita?',
    body: 'La nuova partita prende il posto di quella di adesso. Se vuoi tenerla, prima salvala in un file dalle Opzioni.',
    yes: 'Inizia una nuova partita',
  },
  confirmImport: {
    title: 'Vuoi aprire questa partita?',
    body: 'La partita del file prende il posto di quella di adesso. Se vuoi tenerla, prima salvala in un file dalle Opzioni.',
    yes: 'Apri la partita',
  },
  newer: {
    title: 'Partita di una versione più nuova',
    body: 'Questa partita viene da una versione più nuova del gioco. Ricarica la pagina per aggiornarlo. La partita resta salvata.',
    reload: 'Ricarica',
    confirm: 'La partita più nuova resta salvata a parte: potrai scaricarla dalle Opzioni.',
    failed: 'Non riesco a mettere da parte la partita più nuova. Per non perderla, non ne inizio un’altra.',
  },
  otherTab: {
    title: 'Partita aperta altrove',
    body: "La partita è aperta in un'altra scheda. Qui è in pausa, per non cancellare i progressi.",
    here: 'Continua qui',
  },
  dilemma: {
    kicker: (year: number) => `Dilemma · ${year}`,
    confirm: 'Conferma la scelta',
    failed: 'Non sono riuscito a registrare la scelta. Riprova.',
  },
  end: {
    title: (year: number) => `Taranto, ${year}`,
    reasons: endReasons,
  },
  notices,
} as const;
