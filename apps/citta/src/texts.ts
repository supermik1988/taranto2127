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
  openMenu: 'Apri le opzioni',
  openPlaces: 'Apri l’elenco dei luoghi',
  /** Le scritte sotto i due pulsanti rotondi in alto a destra. */
  tools: { menu: 'Opzioni', places: 'Luoghi' },
  mapLabel: 'Mappa di Taranto: la zona dei Tamburi e dello stabilimento',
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
    show: 'Porta la vista qui',
  },
  /** Le etichette dei lotti sulla città nuova (T2a): la fase del progetto, o che cosa c'è. */
  lots: {
    looks: { fermo: 'Fermo', lavori: 'In cantiere', acciaio: 'Acciaio, forni nuovi', bosco: 'Bonificato', energia: 'Energia', mare: 'Mare e cultura' },
    phases: { design: 'In progettazione', permitting: 'In autorizzazione', tender: 'In gara', works: 'In cantiere' },
  },
  /** Costruire su un lotto (T2b). */
  build: {
    paths: { 'green-steel': 'Acciaio verde', remediation: 'Bonifica', energy: 'Energia rinnovabile', 'sea-culture': 'Mare e cultura' },
    phases: { design: 'Progetto', permitting: 'Autorizzazioni', tender: 'Gara', works: 'Lavori', operating: 'In funzione' },
    phaseStates: { done: 'fatta', now: 'in corso', todo: 'da fare' },
    funds: { own: 'Fondi propri', state: 'Fondo statale', 'eu-earmarked': 'Fondo europeo', private: 'Fondi privati' },
    transform: 'Trasforma il lotto',
    change: 'Cambia strada',
    // Avanzamento
    left: (years: number) => (years === 1 ? 'Ancora un anno in questa fase' : `Ancora ${years} anni in questa fase`),
    frozen: (years: number) => `Fermo dopo lo scandalo sulla scorciatoia: ancora ${years === 1 ? 'un anno' : `${years} anni`}.`,
    stalled: {
      funds: (fund: string) => `Quest’anno il cantiere non avanza: i soldi non bastano (${fund}).`,
      capacity: 'Quest’anno il cantiere non avanza: gli uffici seguono già troppi lavori.',
    },
    // Confronto
    compare: (lot: string) => `Che cosa facciamo qui? ${lot}`,
    money: 'Nelle casse',
    offices: (free: string, total: string) => `Gli uffici possono seguire ancora ${free} M€ di lavori quest’anno, su ${total}.`,
    years: 'Durata',
    yearRange: (min: number, max: number) => (min === max ? `${min} anni` : `${min}-${max} anni`),
    cost: 'Costo',
    steadyJobs: 'Posti stabili',
    upTo: (count: string) => `fino a ${count}`,
    noJobs: 'nessuno',
    air: (district: string) => `Aria, ${district}`,
    airSame: 'come ora',
    already: 'È la strada di adesso.',
    alreadyClean: 'Questo lotto è già bonificato.',
    impossible: 'Adesso non si può.',
    // Anteprima
    costFrom: (fund: string, range: string, available: string) => `${fund}: ${range} M€ in tutto. Oggi ne ha ${available}.`,
    peak: (amount: string) => `Nell’anno più caro servono ${amount} M€.`,
    worksJobs: (count: string) => `Durante i lavori: ${count} posti di cantiere.`,
    opens: 'Gli effetti nuovi arrivano quando l’opera entra in funzione. I quartieri si misurano da 0 a 100.',
    city: 'Tutta la città',
    good: 'Vantaggi',
    bad: 'Svantaggi',
    none: 'nessuno',
    everyYear: 'ogni anno',
    overTime: 'con gli anni',
    /** Un effetto dell'opera che chiude: non arriva più. */
    ends: (effect: string) => `finisce: ${effect}`,
    byClosing: 'con la chiusura',
    waitsForFunds: (fund: string) => `Se parti ora, il primo anno il cantiere aspetta: i soldi non bastano (${fund}).`,
    waitsForOffices: 'Se parti ora, il primo anno il cantiere aspetta: gli uffici seguono già troppi lavori.',
    replacesWorks: 'Il cantiere in corso su questo lotto si annulla. I soldi già spesi non tornano.',
    replacesOpen: 'L’opera che c’è su questo lotto chiude. I soldi già spesi non tornano.',
    jobsLost: (count: string) => `${count} persone perdono il posto.`,
    start: 'Avvia il cantiere',
    back: 'Torna al confronto',
    failed: 'Non sono riuscito a farlo. Riprova.',
    // Scorciatoia
    skip: 'Salta questa fase',
    skipTitle: { permitting: 'Vuoi saltare le autorizzazioni?', tender: 'Vuoi saltare la gara?' },
    skipWhat: {
      permitting: 'Salti i controlli su ambiente, salute e sicurezza che vengono prima dei lavori.',
      tender: 'Salti la gara pubblica, che serve a scegliere l’impresa con regole uguali per tutti.',
    },
    skipGain: (years: number, cost: string) => `Guadagni ${years === 1 ? 'un anno' : `${years} anni`} e non spendi ${cost} M€.`,
    skipRule: 'È contro le regole.',
    skipYes: 'Salta la fase',
    // Fermare
    stopWorks: 'Ferma il cantiere',
    stopWorksTitle: 'Vuoi fermare il cantiere?',
    stopOpen: 'Chiudi l’opera',
    stopOpenTitle: 'Vuoi chiudere l’opera?',
    stopResult: 'Il lotto torna libero.',
    stopYes: 'Sì, ferma',
    closeYes: 'Sì, chiudi',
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
  /** Anteprima della città nuova in stile «gioco» (C4, `?mappa=gioco`): solo la mappa, senza partita. */
  newMap: {
    label: 'Mappa di Taranto in stile gioco: terreno, mare, edifici, strade, alberi, auto, porti, luoghi simbolo e confine della zona giocabile',
    loading: 'Costruisco Taranto…',
    title: 'Anteprima della città nuova',
    help: {
      pc: 'Trascina per spostarti · rotellina per avvicinarti · tasto destro per ruotare · W A S D · Q E ruota · R F inclina',
      phone: 'Un dito per spostarti · due dita per avvicinarti e ruotare',
    },
    failure: 'Non riesco a disegnare la mappa in questo browser.',
    portrait: 'La mappa si vede in orizzontale.',
  },
  credits: {
    title: 'Crediti',
    map: 'Mappa: dati © OpenStreetMap contributors, licenza ODbL 1.0',
    satellite: 'Campi e boschi: Contains modified Copernicus Sentinel data 2026.',
    terrain:
      'Rilievo: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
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
