"""Estrae le aree da bonificare dai dati di Postilva («Bonifiche Ilva», https://bonifiche.postilva.it/).

Uso (dalla radice del repository):
    python ricerca/dati/postilva/estrai.py "D:/NEW FILE/TARANTO2127/dati-originali"

Legge la copia di dati.js scaricata in <originali>/postilva/ (generata dall'associazione dalle sue
schede approvate) e i confini dei comuni ISTAT in <originali>/istat/. Scrive in ricerca/dati/postilva/:
    aree.csv      una riga per area (codice di Postilva)
    schede.json   per scheda: esito, fasi con le date, soldi, fondi, documenti citati
    durate.csv    durate tra fasi, ricavate dalle date (vedi RAPPORTO.md)

Nei file scritti qui nomi di aziende e di persone sono sostituiti dal ruolo: i testi di Postilva sono
quindi ADATTATI (licenza CC BY 4.0: va detto). I collegamenti che contengono un nome sono omessi e
rimandano alla scheda di Postilva con il numero della fonte.
"""

import csv
import json
import re
import sys
import unicodedata
from html import unescape
from pathlib import Path

import shapefile
from shapely.geometry import Point, shape

QUI = Path(__file__).resolve().parent
SITO = "https://bonifiche.postilva.it/"
AL = "2026-12-21"

# --- Ruoli al posto dei nomi. Ordine: dai più lunghi ai più corti. -----------------------------------
GESTORE_STORICO = "gestore storico"  # la società che ha gestito lo stabilimento fino al 2018, in amministrazione straordinaria
GESTORE_ATTUALE = "gestore attuale"  # la società che lo gestisce dal 2018, in amministrazione straordinaria dal 2024
RUOLI = [
    (r"Patrimonio Destinato di Ilva in AS", "patrimonio destinato del gestore storico"),
    (r"Patrimonio Destinato", "patrimonio destinato"),
    (r"lasciati dai Riva|dalla famiglia Riva|famiglia Riva|dai Riva|i Riva|Riva", "dagli ex proprietari"),
    (r"Commissari straordinari di ILVA", "commissari del gestore storico"),
    (r"(?i:RUP )?(?i:arch|ing|dott|geol|avv|prof)\.\s+(?:[A-Z]\.\s*)?[A-Z][\w'’]+(?:\s+(?:De |Di |Del |La )?[A-Z][\w'’]+)?", "il responsabile del procedimento"),
    (r"\s*\((?:arch|ing|dott|geol|avv|prof)\.\s[^)]*\)", ""),
    (r"\s*\((?:redatto da|redatto dai|a cura di|geologi|consulenza tecnica)[^)]*\)", ""),
    (r"\b(impresa|ditta|studio) (?!incaricata)([A-Z][\w'’]+(?: [A-Z][\w'’]+)*)", r"\1 incaricata"),
    (r"area ex Fintecna|area Fintecna", "area già di una società pubblica"),
    (r"ArcelorMittal Italia \(poi ADI\)|ArcelorMittal Italia \(poi Acciaierie d'Italia\)", GESTORE_ATTUALE),
    (r"\b(?:arch|ing|dott|geol|avv|prof)\.\s+(?:[A-Z]\.\s*)?[A-Z][\w'’]+(?:\s+[A-Z][\w'’]+)?", "un tecnico"),
    (r"Toma Abele Trivellazioni Srl|Studio Geotecnico Italiano", "impresa incaricata"),
    (r"Studio Techgea", "uno studio tecnico"),
    (r"Pro Iter Ambiente", "una società di progettazione"),
    (r"[\"“«]?Piano Onofrio[\"”»]?", "piano di indagine del 2006"),
    (r"(?:a )?Ilva Laminati Piani|Laminati Piani", "a una società collegata"),
    (r"Yard Belleli", "un'area del porto (ex cantiere)"),
    (r"all['’]ATI CO\.?GE\.?A\.?", "al raggruppamento di imprese vincitore"),
    (r"(?:l['’])?ATI CO\.?GE\.?A\.?", "raggruppamento di imprese vincitore"),
    (r"vinta da Cisa, Ambienthesis ed Econova", "vinta da un raggruppamento di tre imprese"),
    (r"\b(?:CISA|Cisa)\b", "impresa ricorrente"),
    (r"\bAmbienthesis\b|\bEconova\b", "impresa incaricata"),
    (r"AV Sanification per SIRAM|AV Sanification", "impresa incaricata"),
    (r"\bSIRAM\b", "società di servizi energetici"),
    (r"\bSNAM\b", "gestore della rete del gas"),
    (r"Sviluppo Italia(?! Aree Produttive)", "agenzia pubblica di allora"),
    (r"(?:Ilva|ILVA) S\.p\.A\.? in A\.?S\.?|(?:Ilva|ILVA) S\.p\.A\.? in amministrazione straordinaria|(?:Ilva|ILVA) in amministrazione straordinaria|(?:Ilva|ILVA) in A\.?S\.?|Società ILVA|Gruppo ILVA|(?:Ilva|ILVA) S\.p\.A\.?|ex Ilva|ex ILVA|Ilva|ILVA|Italsider|ITALSIDER", GESTORE_STORICO),
    (r"ArcelorMittal Italia, poi Acciaierie d'Italia|Acciaierie d'Italia S\.p\.A\.?|Acciaierie d['’]Italia|Acciaierie di Italia|ArcelorMittal Italia|ArcelorMittal|\(ADI\)|\bADI\b|\bAMI\b", GESTORE_ATTUALE),
    (r"Eni Rewind", "società incaricata dal gestore attuale"),
    (r"raffineria ENI|raffineria Eni|\bENI\b|\bEni\b", "raffineria"),
    (r"cava (?:del cementificio )?Cementir|ex cava Cementir|Cementir|Cemitaly", "cementificio"),
    (r"Sogesid S\.p\.A\.?|Sogesid", "società di ingegneria del Ministero"),
    (r"Engea Consulting|Engea|Apogeo S\.r\.l\.|Apogeo|Castiglia srl|Ecosud|A\.T\.I\. Theolab|Theolab|INGEO|A\.G\.S\.|RTI Eurocogen|Eurocogen|RTP MAD|Ecologica S\.p\.A\.|Ecologica|Sanac|INNSE|Innse", "impresa incaricata"),
    (r"ex Fintecna|Fintecna|Sviluppo Italia Aree Produttive", "società pubblica di allora"),
    (r"ex Sidercomit|Sidercomit", "ex stabilimento dismesso"),
    (r"\bIRI\b", "ente pubblico di allora"),
    (r"(Commissari[oa])(?: straordinari[oa])?,? (?:Alfio Pini|Pini|Vera Corbelli|Corbelli|Vito Felice Uricchio|Uricchio|Martino|Nicastro|Strambaci)", r"\1 di allora"),
    (r"(?:Alfio )?Pini|(?:Vera )?Corbelli|(?:Vito Felice )?Uricchio|Martino|Nicastro|Strambaci", "un responsabile pubblico"),
    (r"scuol[ae] (?:[A-Z]\.\s?)?(?:Deledda|De Carolis|D['’]Aquino)(?:,? (?:e )?(?:[A-Z]\.\s?)?(?:Deledda|De Carolis|D['’]Aquino))+", "scuole del quartiere"),
    (r"scuole (?:(?:[A-Z]\.\s?)+(?:De |Di )?[A-Z][a-zà-ù]+(?:, )?)+", "scuole del quartiere"),
    (r"\b(?:via|viale|piazza|largo) (?:[A-Z]\.\s?)?(?:De |Di |La |Lo )?[A-Z][a-zà-ù]{2,}(?: [A-Z][a-zà-ù]{2,})?", "una via del quartiere"),
    (r"scuole Deledda, De Carolis(?:,| e) D['’]Aquino|scuole Deledda, De Carolis, D['’]Aquino", "tre scuole del quartiere"),
    (r"scuole Deledda e De Carolis", "due scuole del quartiere"),
    (r"scuola Deledda|Deledda|De Carolis|D['’]Aquino", "una scuola del quartiere"),
    (r"Ospedale San Giuseppe Moscati|San Giuseppe Moscati|Moscati", "Ospedale Nord"),
    (r"Atleti Azzurri d['’]Italia", "Atleti Azzurri"),
    # cognomi rimasti dopo «scuole del quartiere» (scuole intitolate a persone)
    (r"(scuole del quartiere)(?:,? (?:e |ed )?(?:[A-Z]\.\s?)*(?:De |Di )?[A-Z][a-zà-ù]+)+", r"\1"),
    # iniziale e cognome (per esempio un elenco di tecnici), ma non «D. Lgs.»
    (r"(?<![A-Z]\.)\b[A-Z]\.\s?(?!Lgs|Lg\b|Lgt)(?:De |Di |La |Lo |Da )?[A-Z][a-zà-ù]{2,}(?:, [A-Z]\.\s?(?:De |Di )?[A-Z][a-zà-ù]{2,})*", "alcuni tecnici"),
]
RUOLI = [(re.compile(a), b) for a, b in RUOLI]
# Nomi che non devono mai comparire nei file pubblici (li usa anche controlla.mjs).
NOMI_VIETATI = [
    "Ilva", "ILVA", "Italsider", "Acciaierie", "ArcelorMittal", "Mittal", "Eni Rewind", "Cementir", "Cemitaly",
    "Sogesid", "Engea", "Apogeo", "Castiglia", "Ecosud", "Theolab", "INGEO", "Eurocogen", "Fintecna", "Sanac",
    "Sidercomit", "Innse", "Riva", "Corbelli", "Martino", "Pini", "Uricchio", "Nicastro", "Strambaci", "Deledda",
    "Carolis", "Aquino", "Moscati", "Tommaselli", "Biffino", "Abele", "Techgea", "Belleli",
    "CISA", "COGEA", "CO.GE.A", "SIRAM", "SNAM", "Sanification", "Sviluppo Italia", "Ambienthesis", "Econova",
    "Gabelli", "Giusti",
]
# Cognomi: si cercano solo come parola intera («Giusti» non deve scattare su «giustizia»).
PERSONE = {"Riva", "Corbelli", "Martino", "Pini", "Uricchio", "Nicastro", "Strambaci", "Deledda", "Carolis",
           "Aquino", "Moscati", "Tommaselli", "Biffino", "Abele", "Gabelli", "Giusti"}





def ruoli(testo):
    """Sostituisce nomi di aziende e persone con il ruolo e sistema gli articoli."""
    if not testo:
        return testo
    t = testo
    for a, b in RUOLI:
        t = a.sub(b, t)
    t = re.sub(rf"\b(dato|dati|sub-commissario|commissario|commissari|stabilimento|aree|area|discariche|discarica|"
               rf"garanzie|rifiuti|fanghi|cava|progetto|piano) ({GESTORE_STORICO}|{GESTORE_ATTUALE})\b", r"\1 del \2", t)
    ruoli_art = {GESTORE_STORICO: "il ", GESTORE_ATTUALE: "il ", "cementificio": "il ",
                 "società di ingegneria del Ministero": "la ", "impresa incaricata": "l'",
                 "società incaricata dal gestore attuale": "la ", "società pubblica di allora": "la ",
                 "commissari del gestore storico": "i ", "raffineria": "la ", "impresa ricorrente": "l'",
                 "società di servizi energetici": "la ", "gestore della rete del gas": "il ",
                 "agenzia pubblica di allora": "l'", "raggruppamento di imprese vincitore": "il "}
    # forme societarie rimaste attaccate al ruolo
    for r in ruoli_art:
        t = re.sub(rf"({re.escape(r)})\s+(?:S\.p\.A\.?|S\.r\.l\.?|Srl|SpA)(?:\s+in\s+A\.?\s?S\.?)?", r"\1", t)
    # l'articolo, dove serve
    for r, art in ruoli_art.items():
        t = re.sub(rf"\b(di|a|da|in|su|per|con|tra|fra|e|che|o|secondo|Secondo|contro|verso|dopo|presso|sotto|Per) {r}",
                   lambda m: f"{m.group(1)} {art}{r}", t)
        t = re.sub(rf"(^|[.:;(\[\-–—/]\s*|, )({r})", lambda m: m.group(1) + art + m.group(2), t)
        t = re.sub(rf"\b(il|lo|la|l'|del|al|dal|nel|sul|dello|della|dell'|all'|dall'|nell'|un|una|un') {re.escape(art)}{r}",
                   lambda m: f"{m.group(1)} {r}" if not m.group(1).endswith("'") else f"{m.group(1)}{r}", t)
    unite = {("di", "il "): "del ", ("a", "il "): "al ", ("da", "il "): "dal ", ("in", "il "): "nel ",
             ("su", "il "): "sul ", ("di", "la "): "della ", ("a", "la "): "alla ", ("da", "la "): "dalla ",
             ("in", "la "): "nella ", ("su", "la "): "sulla ", ("di", "l'"): "dell'", ("a", "l'"): "all'",
             ("da", "l'"): "dall'", ("in", "l'"): "nell'", ("su", "l'"): "sull'", ("di", "i "): "dei ",
             ("a", "i "): "ai ", ("da", "i "): "dai ", ("in", "i "): "nei ", ("su", "i "): "sui "}
    t = re.sub(r"(?<![\w'’])(di|a|da|in|su) (il |la |l'|i )", lambda m: unite[(m.group(1), m.group(2))], t)
    t = re.sub(r"(^|[.!?]\s+)(il|la|l')(?= ?(gestore|cementificio|società|impresa))",
               lambda m: m.group(1) + m.group(2)[0].upper() + m.group(2)[1:], t)
    return re.sub(r"\s+", " ", t).strip()


def piano(h):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()


def contiene_nome(t):
    """Aziende anche dentro una parola (per esempio in un dominio), cognomi solo come parola intera.
    «Postilva», il nome dell'associazione che è la fonte, non conta."""
    t = re.sub(r"postilva", "", t or "", flags=re.I)
    return any(re.search(rf"\b{re.escape(n)}\b" if n in PERSONE else re.escape(n), t, re.I) for n in NOMI_VIETATI)


def ident(t):
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
    return "-".join("".join(c if c.isalnum() else " " for c in t).split())


# --- Classificazioni dell'analista (su testo e cronologia di Postilva) -------------------------------
MATRICI = {
    "A1": ["discarica", "suoli"], "A2": ["discarica"], "A3": ["discarica"], "A4": ["discarica", "falda"],
    "A5": ["rifiuti", "suoli"], "A6": ["suoli"], "A7": ["discarica", "amianto", "falda"], "A8": ["suoli"],
    "A9": ["suoli", "falda"], "A10": ["discarica", "amianto", "suoli"], "A11": ["falda"],
    "A12": ["suoli", "rifiuti"], "A13": ["falda"], "A14": ["discarica"], "A15": ["suoli"], "A16": ["suoli"],
    "A17": ["falda"], "A18": ["suoli"], "C1": ["suoli"], "C2": ["falda"], "C35": ["amianto"],
    "D16": ["suoli", "rifiuti"], "D17": ["suoli", "rifiuti"], "B2": ["suoli", "falda"], "B8": ["suoli"],
    "B9": ["suoli", "falda"], "D1": ["suoli"], "D2": ["suoli"], "D3": ["suoli"], "D4": ["suoli"], "D5": ["suoli"],
    "D6": ["falda"], "B10": ["falda", "rifiuti"], "D8": ["suoli"], "B6": ["fondali"], "B12": ["fondali"],
    "B13": ["fondali"],
}
# Stato, in sei classi ordinate dalla più avanzata alla più ferma.
STATI = {
    "certificata": "bonifica certificata secondo gli enti",
    "non-contaminata": "dichiarata non contaminata o a rischio accettabile, senza bonifica",
    "coperta-senza-certificato": "coperta o messa in sicurezza, senza certificato",
    "interventi-parziali": "interventi parziali o provvisori in corso",
    "solo-analisi-o-progetto": "solo analisi, progetto o atti; nessun intervento sull'inquinamento",
    "nessun-intervento": "nessuna analisi completa né intervento",
}
STATO = {
    "A1": "solo-analisi-o-progetto", "A2": "solo-analisi-o-progetto", "A3": "coperta-senza-certificato",
    "A4": "coperta-senza-certificato", "A5": "interventi-parziali", "A6": "nessun-intervento",
    "A7": "coperta-senza-certificato", "A8": "solo-analisi-o-progetto", "A9": "solo-analisi-o-progetto",
    "A10": "solo-analisi-o-progetto", "A11": "non-contaminata", "A12": "interventi-parziali",
    "A13": "solo-analisi-o-progetto", "A14": "nessun-intervento", "A15": "interventi-parziali",
    "A16": "non-contaminata", "A17": "solo-analisi-o-progetto", "A18": "nessun-intervento",
    "C1": "solo-analisi-o-progetto", "C2": "interventi-parziali", "C35": "interventi-parziali",
    "D16": "non-contaminata", "D17": "non-contaminata", "B2": "non-contaminata", "B8": "interventi-parziali",
    "B9": "solo-analisi-o-progetto", "D1": "certificata", "D2": "certificata",
    "D3": "solo-analisi-o-progetto", "D4": "certificata", "D5": "certificata",
    "D6": "solo-analisi-o-progetto", "B10": "interventi-parziali", "D8": "solo-analisi-o-progetto",
    "B6": "solo-analisi-o-progetto", "B12": "solo-analisi-o-progetto", "B13": "solo-analisi-o-progetto",
}
# Note sulle classi più discutibili (dette anche in RAPPORTO.md).
NOTA_STATO = {
    "A11": "terreno non contaminato (decreto); falda inquinata, pratica aperta",
    "A17": "terreno nei limiti, falda dichiarata contaminata: solo controlli",
    "D16": "«non contaminato dopo MISE» solo in base all'autocertificazione del gestore storico",
    "D17": "«non contaminato dopo MISE» solo in base all'autocertificazione del gestore storico",
    "B2": "rischio accettabile per i suoli, non per la falda; procedimento senza atto di chiusura",
    "D5": "solo i primi 30 cm di terreno su 12.845 m² di aree verdi, non la falda (Provincia, determina 167 del 28/02/2020); alcune aree del progetto non sono state fatte",
    "D1": "solo i primi 30 cm di terreno delle aree verdi a rischio, non la falda (Provincia, nota 11098 del 09/04/2019); per ARPA a settembre 2026 il sito risulta ancora contaminato",
    "D2": "solo i primi 30 cm di terreno delle aree verdi a rischio, non la falda (Provincia, nota 11098 del 09/04/2019); per ARPA a settembre 2026 il sito risulta ancora contaminato",
    "D4": "solo i primi 30 cm di terreno delle aree verdi a rischio, non la falda (Provincia, nota 11098 del 09/04/2019); per ARPA a settembre 2026 il sito risulta ancora contaminato",
    "A3": "coperta secondo il gestore storico, nessun certificato",
    "A4": "copertura finita nel 2023, senza certificato; pompaggio d'emergenza della falda",
    "A7": "discarica chiusa e sorvegliata per 30 anni: i rifiuti restano",
    "C35": "amianto tolto in gran parte secondo il gestore attuale; nessun ente ha confermato",
    "B8": "lavori iniziati nel 2020 e sospesi dopo tre mesi",
    "B10": "solo pompaggio d'emergenza dell'olio, finito nel 2022",
}

# Decisione D38 dell'architetto: le aree fuori dal Comune di Taranto stanno in una «zona di confine»
# sul bordo della mappa; l'area industriale si divide in quattro parti.
ZONA_CONFINE = "zona-di-confine"
SOTTOZONE = {"stabilimento": "suoli e impianti dello stabilimento", "falda": "acqua sotterranea sotto lo stabilimento",
             "discariche": "discariche dentro la zona industriale", "aree-verdi": "aree verdi ai margini della fabbrica"}
SOTTOZONA = {"C1": "stabilimento", "C35": "stabilimento", "C2": "falda", "A4": "discariche",
             "A12": "aree-verdi", "A13": "aree-verdi", "A16": "aree-verdi"}

# Dove arrivano a Taranto le conseguenze delle aree di confine (analista, 5 dicembre 2026).
# Ogni voce: zona di Taranto, come ci arrivano, fonti [(scheda, numero del documento)] oppure stima dichiarata con motivo.
# Una lista vuota vuol dire: nessuna conseguenza su Taranto nelle fonti, e nessuna stima ragionevole (nota_effetti).
VALLE = ("La scheda non dice dove scorre la falda sotto l'area. Si assume la direzione scritta per la vicina zona PIP: "
         "«la falda profonda scorre verso il mare» (scheda B10, fonte 4), cioè verso sud, attraverso la zona industriale "
         "che sta tra Statte e il mare.")
EFFETTI = {
    "A1": [dict(zona="area-industriale", come="liquido dei fanghi oleosi con PCB arrivato probabilmente fino alla falda (fonte 10 della scheda), che scenderebbe verso il mare sotto la zona industriale",
                fonti=[("A1", 10)], natura="stima dichiarata", motivo=VALLE)],
    "A2": [dict(zona="area-industriale", come="falda profonda oltre i limiti per metalli, IPA e PCB (fonte 6), a monte della zona industriale",
                fonti=[("A2", 6)], natura="stima dichiarata", motivo=VALLE)],
    "A3": [dict(zona="area-industriale", come="discarica coperta senza certificato; i controlli della falda non sono pubblici",
                fonti=[], natura="stima dichiarata", motivo=VALLE + " Se la falda sia inquinata non si sa.")],
    "A5": [dict(zona="area-industriale", come="piazzale dei fanghi sulla provinciale Taranto-Statte (fonti 4 e 7); terreno mai analizzato",
                fonti=[("A5+A6", 4), ("A5+A6", 7)], natura="stima dichiarata", motivo=VALLE)],
    "A6": [dict(zona="area-industriale", come="vasche e piazzale accanto ai fanghi, mai analizzati (fonti 4 e 7)",
                fonti=[("A5+A6", 4), ("A5+A6", 7)], natura="stima dichiarata", motivo=VALLE)],
    "A7": [dict(zona="area-industriale", come="l'acqua raccolta va all'impianto di trattamento dello stabilimento e poi in mare dallo scarico SF1",
                fonti=[("A7", 17), ("A7", 19)], natura="fonte", motivo="")],
    "A8": [dict(zona="area-industriale", come="area dentro la zona industriale, a 3,6 km dal Mar Piccolo (fonte 5); piombo poco sopra il limite in un pozzo secondo il laboratorio del gestore storico, non secondo ARPA",
                fonti=[("A8", 5)], natura="stima dichiarata", motivo=VALLE)],
    "A18": [dict(zona="paolo-vi", come="area verde vicino all'Ospedale Nord, senza analisi",
                 fonti=[], natura="stima dichiarata",
                 motivo="Postilva colloca l'area vicino all'Ospedale Nord, in un punto che non ha potuto verificare sul catasto; "
                        "Paolo VI è il quartiere di Taranto più vicino a quel punto. Il Comune dell'area non è certo.")],
    "D16": [dict(zona="area-industriale", come="parte dello stesso stabilimento, nel Comune di Statte (fonte 1)",
                 fonti=[("D16", 1)], natura="stima dichiarata", motivo="La fonte dice dove sta l'area, non che abbia effetti: per il gioco è il bordo nord dell'area industriale.")],
    "D17": [dict(zona="area-industriale", come="parte dello stesso stabilimento, nel Comune di Statte (fonte 1)",
                 fonti=[("D17", 1)], natura="stima dichiarata", motivo="La fonte dice dove sta l'area, non che abbia effetti: per il gioco è il bordo nord dell'area industriale.")],
    "B10": [dict(zona="area-industriale", come="la falda profonda inquinata «scorre verso il mare e porta con sé l'inquinamento» (fonte 4); l'area confina a sud e a ovest con lo stabilimento (fonte 10)",
                 fonti=[("B10", 4), ("B10", 10)], natura="fonte",
                 motivo="Direzione verso il mare e confine sono nelle fonti; che passi proprio sotto lo stabilimento è una deduzione.")],
    "A9": [], "D8": [], "A14": [],
}
NOTA_EFFETTI = {
    "A9": "Le conseguenze riguardano Statte: l'area è a circa 100 m dalle prime case del paese. La falda profonda sotto l'area è in regola salvo ferro e manganese. Nessuna conseguenza su Taranto nelle fonti.",
    "D8": "Le conseguenze documentate restano a Statte: divieti di arare e produrre cibo in 19 zone (ordinanza del 2017, fonte 1). Qui la direzione è opposta: la causa indicata è la ricaduta dall'aria (fonte 5), attribuita per diossine e furani al gestore storico (fonte 4), cioè dall'area industriale verso Statte.",
    "A14": "Cava a Crispiano, lontana dalla città: nessuna conseguenza su Taranto nelle fonti.",
}

ZONE_POSTILVA = {  # punti indicativi messi da Postilva (comune.js), quando la scheda non ha coordinate ufficiali
    "acciaieria": (40.5091, 17.2083, "centro indicativo dello stabilimento: la scheda riguarda tutta l'area"),
    "statte": (40.553, 17.205, "punto generico su Statte"),
    "gravina": (40.5454, 17.1951, "ricavato da Postilva dalla mappa delle aree del luglio 2022, errore stimato 100-200 m"),
    "duemari": (40.5294, 17.2092, "ricavato da Postilva dalla mappa delle aree del luglio 2022, errore stimato 100-200 m"),
    "nuovevasche": (40.528125, 17.203217, "baricentro delle tre vasche indicato da ISPRA (sopralluogo 2018)"),
    "d1": (40.5044, 17.1963, "ricavato da Postilva dalla mappa delle aree del luglio 2022, errore stimato 100-200 m"),
    "tamburi": (40.4905, 17.2285, "punto generico sul quartiere Tamburi"),
    "amastuola": (40.5987, 17.1703, "punto preso da Postilva da OpenStreetMap, nessun documento ufficiale"),
    "ospnord": (40.5443, 17.2753, "messo da Postilva al centro di una particella catastale non ancora verificata"),
    "mp1": (40.483, 17.262, "punto generico sul 1° seno del Mar Piccolo"),
    "mp170": (40.4825, 17.2540, "messo da Postilva con OpenStreetMap: indica solo la zona dell'area di 170 ettari"),
    "cementir": (40.4910, 17.2065, "messo da Postilva sulla foto satellitare, errore stimato sotto i 100 m"),
}
PLACE = {"A1": "gravina", "A3": "duemari", "A4": "cementir", "A7": "nuovevasche", "A12": "d1", "A14": "amastuola",
         "A18": "ospnord", "B6": "mp1", "B10": "statte", "B12": "mp170", "B13": "mp1", "C1": "acciaieria",
         "C2": "acciaieria", "C35": "acciaieria", "D1": "tamburi", "D2": "tamburi", "D3": "tamburi", "D4": "tamburi",
         "D5": "tamburi", "D6": "tamburi", "D8": "statte", "D16": "statte", "D17": "statte"}
COMUNI = {73027: "Taranto", 73029: "Statte", 73004: "Crispiano", 73015: "Massafra"}

# --- Natura di un dato -------------------------------------------------------------------------------
DICHIARATO = re.compile(r"\bsecondo (?:il |la |l')?(?:gestore|azienda|Comune|Commissari|Regione|impresa|società)|"
                        r"\b(?:il|lo) dice (?:il )?gestore|\bdichiara|autocertificazion|annunciat|\bannuncia", re.I)
CALCOLO = re.compile(r"calcolo nostro|somma nostra|messo da noi|calcolato da noi|non abbiamo trovato|non l'abbiamo visto|"
                     r"stima nostra|per noi|a nostro avviso", re.I)


def natura(testo, previsto=False, chi=""):
    if previsto:
        return "previsione"
    if CALCOLO.search(testo or ""):
        return "calcolo o valutazione di Postilva"
    if DICHIARATO.search(testo or "") or chi in ("Ilva", GESTORE_STORICO):
        return "dichiarazione di un soggetto coinvolto, non verificata da un ente di controllo"
    return "fatto documentato"


# --- Tappe per le durate (parole chiave sul testo della data) -----------------------------------------
TAPPE = [
    ("certificazione", r"certificazion|certificato di avvenuta"),
    ("lavori-fine", r"(?:lavori|rimozione|copertura|messa in sicurezza)[^.]{0,40}(?:finit|conclus|complet|termina)|(?:finit|conclus|complet)[^.]{0,30}(?:lavori|rimozione|copertura)"),
    ("lavori-sospesi", r"(?:lavori|gara)[^.]{0,30}(?:sospes|ferm|annullat)|sospes[oi]? (?:i )?lavori"),
    ("lavori-inizio", r"(?:lavori|rimozione|cantiere)[^.]{0,30}(?:inizi|partono|parte|consegn|avvi)|(?:inizia|iniziano|partono|consegnati|avviati) [^.]{0,15}(?:lavori|rimozione)|^inizia la rimozione"),
    ("affidamento", r"aggiudic|affidat|affida |contratto|consegna (?:dei|del) (?:lavori|cantiere)"),
    ("gara", r"\bgara\b|\bbando\b"),
    ("progetto-approvato", r"progetto[^.]{0,40}approvat|approva[^.]{0,30}progetto"),
    ("progetto-presentato", r"(?:presenta|invia|manda|trasmett)[^.]{0,30}progetto|progetto[^.]{0,20}(?:presentato|inviato)"),
    ("adr-esito", r"analisi di rischio[^.]{0,60}(?:approvat|archivi|non (?:è stata )?approvat|respint)|(?:approva|archivia)[^.]{0,40}analisi di rischio|archivia la pratica|motivi che impediscono"),
    ("adr-presentata", r"(?:invia|presenta|trasmett|manda)[^.]{0,30}analisi di rischio|analisi di rischio[^.]{0,20}(?:inviata|presentata|affidata)"),
    ("analisi-validate", r"valid[ai]|convalid"),
    ("analisi-inizio", r"(?:sondaggi|prelievi|indagin|analisi|campion)[^.]{0,40}(?:inizi|partono|avvi|dal )|^(?:prime analisi|sondaggi|prelievi)"),
    ("piano-approvato", r"piano (?:delle )?(?:analisi|indagini|caratterizzazione)[^.]{0,30}approvat|approva[^.]{0,30}piano (?:delle )?(?:analisi|indagini)|piano approvato"),
    ("piano-presentato", r"(?:invia|presenta|manda)[^.]{0,20}(?:il )?piano|piano (?:delle )?(?:analisi|indagini)"),
    ("sequestro", r"sequestr"),
]
TAPPE = [(n, re.compile(p, re.I)) for n, p in TAPPE]
COPPIE = [  # (da, a, nome della durata)
    ("piano-presentato", "piano-approvato", "approvazione del piano delle analisi"),
    ("piano-approvato", "analisi-inizio", "dall'approvazione del piano all'inizio delle analisi"),
    ("piano-approvato", "analisi-validate", "dall'approvazione del piano alla validazione delle analisi"),
    ("adr-presentata", "adr-esito", "esame dell'analisi di rischio"),
    ("progetto-presentato", "progetto-approvato", "approvazione del progetto"),
    ("progetto-approvato", "gara", "dal progetto approvato alla gara"),
    ("progetto-approvato", "lavori-inizio", "dal progetto approvato all'inizio dei lavori"),
    ("gara", "affidamento", "dalla gara all'affidamento"),
    ("lavori-inizio", "lavori-fine", "lavori"),
    ("lavori-inizio", "lavori-sospesi", "dall'inizio dei lavori alla sospensione"),
    ("lavori-fine", "certificazione", "dalla fine dei lavori alla certificazione"),
]


# Revisione a mano delle durate trovate con le parole chiave (analista, 5 dicembre 2026).
# Chiave: (scheda, nome della durata). Valore: nota. Le durate qui sono «valida»; le altre «scartata».
VALIDE = {
    ("C1", "dall'approvazione del piano alla validazione delle analisi"): "prima caratterizzazione dello stabilimento; la validazione del 2016 riguarda una parte delle aree",
    ("D16", "lavori"): "rimozione dei pneumatici; la fine è dichiarata dal gestore storico",
    ("A9", "approvazione del piano delle analisi"): "", ("A9", "dall'approvazione del piano all'inizio delle analisi"): "",
    ("A9", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A9", "esame dell'analisi di rischio"): "esito negativo: il Ministero indica i motivi che impediscono l'approvazione",
    ("A8", "approvazione del piano delle analisi"): "", ("A8", "dall'approvazione del piano all'inizio delle analisi"): "",
    ("A8", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A8", "esame dell'analisi di rischio"): "esito negativo: il Ministero indica i motivi che impediscono l'approvazione",
    ("B9", "approvazione del piano delle analisi"): "", ("B9", "dall'approvazione del piano all'inizio delle analisi"): "",
    ("B9", "dall'approvazione del piano alla validazione delle analisi"): "primo rapporto di ARPA, alcuni parametri da rianalizzare",
    ("B8", "dal progetto approvato alla gara"): "", ("B8", "dal progetto approvato all'inizio dei lavori"): "",
    ("B8", "dalla gara all'affidamento"): "", ("B8", "dall'inizio dei lavori alla sospensione"): "sospensione per un ricorso",
    ("A3", "lavori"): "copertura della discarica",
    ("A2", "approvazione del progetto"): "progetto di copertura (messa in sicurezza permanente)",
    ("A2", "dal progetto approvato alla gara"): "il primo progetto del 2015 è stato poi sostituito da quello approvato nel 2025",
    ("A2", "dal progetto approvato all'inizio dei lavori"): "il primo progetto del 2015 è stato poi sostituito da quello approvato nel 2025",
    ("A10", "approvazione del piano delle analisi"): "", ("A10", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A11", "approvazione del piano delle analisi"): "",
    ("A12", "approvazione del piano delle analisi"): "", ("A12", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A16", "approvazione del piano delle analisi"): "", ("A16", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A13", "approvazione del piano delle analisi"): "", ("A13", "dall'approvazione del piano all'inizio delle analisi"): "",
    ("A13", "esame dell'analisi di rischio"): "analisi di rischio ferma da gennaio 2024 secondo Postilva",
    ("B13", "dalla gara all'affidamento"): "la gara non è mai stata aggiudicata: la data finale è quella in cui l'opuscolo lo conferma",
    ("B10", "dal progetto approvato all'inizio dei lavori"): "dal primo documento di progetto del Comune ai primi lavori, che sono d'emergenza",
    ("A17", "approvazione del piano delle analisi"): "", ("A17", "dall'approvazione del piano alla validazione delle analisi"): "",
    ("A17", "esame dell'analisi di rischio"): "",
    ("B2", "esame dell'analisi di rischio"): "", ("D6", "esame dell'analisi di rischio"): "",
}


# Durate legate a mano (dicembre 2026): la scheda del quartiere Tamburi contiene due percorsi paralleli, che le parole
# chiave mescolerebbero. Le date devono esistere tra le fasi della scheda: se Postilva le cambia, lo script si ferma.
TAMBURI = "D1+D2+D3+D4+D5"
DURATE_A_MANO = [  # (scheda, nome, da, a, nota)
    (TAMBURI, "SP1-SP3: dal piano delle analisi alle analisi validate", "31 maggio 2010", "14 febbraio 2012", ""),
    (TAMBURI, "SP1-SP3: dalle analisi validate all'analisi di rischio approvata", "14 febbraio 2012", "16 ottobre 2012", ""),
    (TAMBURI, "SP1-SP3: dall'analisi di rischio al progetto approvato", "16 ottobre 2012", "18 settembre 2013", ""),
    (TAMBURI, "SP1-SP3: dal progetto approvato al contratto dei lavori", "18 settembre 2013", "12 dicembre 2016", ""),
    (TAMBURI, "SP1-SP3: dal contratto al conto finale dei lavori", "12 dicembre 2016", "30 novembre 2017", ""),
    (TAMBURI, "SP1-SP3: dal conto finale al certificato", "30 novembre 2017", "9 aprile 2019", ""),
    (TAMBURI, "SP1-SP3: dal piano delle analisi al certificato", "31 maggio 2010", "9 aprile 2019", "percorso completo, solo per i primi 30 cm di terreno"),
    (TAMBURI, "SP4: dal piano delle analisi al progetto approvato", "11 gennaio 2010", "11 giugno 2013", "un primo progetto, approvato a giugno 2010, è stato revocato dopo quattro mesi"),
    (TAMBURI, "SP4: dal progetto approvato al certificato", "11 giugno 2013", "28 febbraio 2020", "alcune aree del progetto non sono state fatte"),
    (TAMBURI, "SP4: dal piano delle analisi al certificato", "11 gennaio 2010", "28 febbraio 2020", "percorso completo, solo per i primi 30 cm di terreno"),
]


def tappa(cosa):
    for n, p in TAPPE:
        if p.search(cosa):
            return n
    return ""


def fonti_di(testo):
    return [int(x) for x in re.findall(r"\[(\d+)\]", testo or "")]


def documento(f):
    h = f["html"]
    m = re.search(r"<em>(.*?)</em>", h, re.S)
    ente = piano(h[: m.start()]).rstrip(" ,") if m else ""
    titolo = piano(m.group(1)) if m else piano(h)
    resto = piano(h[m.end():]) if m else ""
    anni = re.findall(r"\b(19[5-9]\d|20[0-3]\d)\b", resto or piano(h))
    numero = re.search(r"\bn\.\s?([\w/.\-]+\d)", titolo + " " + resto)
    url = f.get("url") or ""
    d = dict(n=f["n"], ente=ruoli(ente)[:200], titolo=ruoli(titolo)[:300], anno=int(anni[0]) if anni else None,
             numero=numero.group(1) if numero else None)
    if url and not contiene_nome(url):
        d["collegamento"] = url
    elif url:
        d["collegamento"] = None
        d["nota"] = "collegamento ufficiale omesso perché contiene un nome di azienda: è nella scheda di Postilva"
    else:
        d["collegamento"] = None
        d["nota"] = "Postilva non indica un collegamento ufficiale"
    return d


def main(originali):
    originali = Path(originali)
    testo = (originali / "postilva/2026-12/bonifiche/dati.js").read_text(encoding="utf-8")
    D = json.loads(testo[testo.index("{"): testo.rindex("}") + 1])
    gruppo = {c: ("A", g[0]) for g in D["gruppiA"] for c in g[1]} | {c: ("B", g[0]) for g in D["gruppiB"] for c in g[1]}
    scheda_di = {c: s for s in D["schede"] for c in s["codes"]}

    # Confini: quartieri approvati (compito 1) e comuni ISTAT 2021.
    gj = json.loads((QUI.parent / "quartieri/quartieri.geojson").read_text(encoding="utf-8"))
    nomi_q = {q["nome"]: q["id"] for q in json.loads((QUI.parent / "quartieri/quartieri.json").read_text(encoding="utf-8"))["quartieri"]}
    quartieri = [(nomi_q[f["properties"]["quartiere"]], shape(f["geometry"])) for f in gj["features"]]
    from pyproj import Transformer
    a_utm = Transformer.from_crs(4326, 32632, always_xy=True).transform
    lettore = shapefile.Reader(str(originali / "istat/R16_21/SHP/R16_21_WGS84"), encoding="latin1")
    campi = [c[0] for c in lettore.fields[1:]]
    sezioni = [(dict(zip(campi, s.record))["PRO_COM"], shape(s.shape.__geo_interface__))
               for s in lettore.iterShapeRecords() if dict(zip(campi, s.record))["PRO_COM"] in COMUNI]

    def luogo(lat, lon):
        x, y = a_utm(lon, lat)
        p = Point(x, y)
        com = next((COMUNI[c] for c, g in sezioni if g.covers(p)), None)
        if com == "Taranto":
            q = next((i for i, g in quartieri if g.covers(Point(lon, lat))), None)
            if q is None:  # sul bordo di due poligoni semplificati: il più vicino
                q = min(quartieri, key=lambda ig: ig[1].distance(Point(lon, lat)))[0]
            return com, q
        if com is None:
            return "fuori dai comuni controllati", None
        return com, None

    pagina = lambda s: (SITO + f"r/{s['id']}.html") if not contiene_nome(s["id"]) else None  # noqa: E731

    aree = []
    for c, e in D["elenco"].items():
        s = scheda_di[c]
        k = (s.get("coords") or {}).get(c) or s.get("coord")
        if k:
            lat, lon = k["ll"]
            pos = "ufficiale"
            nota_pos = f"coordinate da un documento ufficiale (fonte n. {k.get('fonte')} della scheda)"
        else:
            lat, lon, nota_pos = ZONE_POSTILVA[PLACE[c]]
            pos = "indicativa"
        comune, q = luogo(lat, lon)
        if c in ("C1", "C2", "C35"):
            q = "area-industriale"  # tutta l'area dello stabilimento, non un punto
        if comune != "Taranto":
            q = ZONA_CONFINE  # decisione D38
        soldi = {x["k"]: x for x in s["soldi"]} if len(s["codes"]) == 1 else {}
        aree.append(dict(
            codice=c,
            nome=ruoli(e[1]),
            scheda=s["codes"][0] if len(s["codes"]) == 1 else "+".join(s["codes"]),
            pagina_postilva=pagina(s) or f"{SITO} (mappa, codice {c})",
            gruppo_postilva=("aree del gestore storico e dello stabilimento" if gruppo[c][0] == "A" else "ricadute fuori dallo stabilimento"),
            sottogruppo=ruoli(gruppo[c][1]),
            comune=comune,
            quartiere_o_zona=q or "",
            sottozona=SOTTOZONA.get(c, "") if q == "area-industriale" else "",
            effetti_su=";".join(x["zona"] for x in EFFETTI.get(c, [])) if q == ZONA_CONFINE else "",
            lat=round(lat, 6), lon=round(lon, 6), posizione=pos, nota_posizione=ruoli(nota_pos),
            matrici=";".join(MATRICI[c]),
            stato=STATO[c],
            nota_stato=NOTA_STATO.get(c, ""),
            sintesi_postilva=ruoli(e[2]),
            costo_stimato_eur=(soldi.get("costo") or {}).get("v"),
            disponibili_eur=(soldi.get("disponibili") or {}).get("v"),
            spesi_eur=(soldi.get("spesi") or {}).get("v"),
            prima_data=min((d["t"] for d in s["date"] if d.get("t") and not d.get("plan")), default=None),
            ultima_data=max((d["t"] for d in s["date"] if d.get("t") and not d.get("plan")), default=None),
            aggiornata=s["updated"],
        ))

    schede, durate = [], []
    for s in D["schede"]:
        docs = [documento(f) for f in s["fonti"]]
        fasi = []
        for d in s["date"]:
            cosa = ruoli(d["cosa"])
            fasi.append(dict(quando=d["quando"], anno=d.get("t"), cosa=cosa, previsto=bool(d.get("plan")),
                             tappa=tappa(d["cosa"]), fonti=fonti_di(d.get("fonte")), natura=natura(d["cosa"], d.get("plan"))))
        soldi = []
        for x in s["soldi"]:
            soldi.append(dict(tipo=x["k"], valore_eur=x["v"], circa=x.get("pre") == "circa",
                              chi=ruoli(x.get("chi") or ""), quando=x.get("quando") or None,
                              fonti=fonti_di(x.get("src")), nota=ruoli(x.get("note") or ""),
                              natura=natura(x.get("note"), chi=x.get("chi") or "")))
        chiave = "+".join(s["codes"])
        schede.append(dict(
            scheda=chiave, codici=s["codes"], titolo=ruoli(s["title"]), aggiornata=s["updated"],
            pagina_postilva=pagina(s),
            esito_postilva=ruoli(s["verdict"]),
            soggetti=sorted({ruoli(x) for x in s["chi"]}),
            fondi=sorted({ruoli(f["nome"]) for f in s["fondi"]}),
            frase_sui_soldi=ruoli(piano(s.get("soldiFrase"))),
            fasi=fasi, soldi=soldi, documenti=docs,
        ))
        # Durate: per ogni coppia di tappe, la prima occorrenza della partenza e la prima dell'arrivo dopo di essa.
        fatte = [f for f in fasi if f["anno"] and not f["previsto"]]
        for da, a, nome in COPPIE:
            p = next((f for f in fatte if f["tappa"] == da), None)
            if not p:
                continue
            q = next((f for f in fatte if f["tappa"] == a and f["anno"] >= p["anno"]), None)
            if q:
                durate.append(dict(scheda=chiave, durata=nome, da=p["quando"], a=q["quando"],
                                   anni=round(q["anno"] - p["anno"], 2), completata="sì",
                                   da_cosa=p["cosa"], a_cosa=q["cosa"], fonti=";".join(map(str, sorted(set(p["fonti"] + q["fonti"])))),
                                   natura="; ".join(sorted({p["natura"], q["natura"]}))))
            elif da in ("progetto-approvato", "adr-presentata", "piano-approvato", "lavori-fine", "lavori-inizio"):
                durate.append(dict(scheda=chiave, durata=nome, da=p["quando"], a=f"non ancora al {AL}",
                                   anni=round(2026.97 - p["anno"], 2), completata="no, ancora aperta",
                                   da_cosa=p["cosa"], a_cosa="", fonti=";".join(map(str, p["fonti"])), natura=p["natura"]))
        if fatte:
            durate.append(dict(scheda=chiave, durata="arco della cronologia (dal primo fatto con data all'ultimo)", da=fatte[0]["quando"],
                               a=fatte[-1]["quando"], anni=round(max(f["anno"] for f in fatte) - min(f["anno"] for f in fatte), 2),
                               completata="sì" if any(STATO[c] == "certificata" for c in s["codes"]) else "no, nessuna bonifica certificata",
                               da_cosa=fatte[0]["cosa"], a_cosa=fatte[-1]["cosa"],
                               fonti=";".join(map(str, sorted(set(fatte[0]["fonti"] + fatte[-1]["fonti"])))), natura="fatto documentato"))

    a_mano = set()
    for chiave, nome, da, a, nota in DURATE_A_MANO:
        fasi = next(s for s in schede if s["scheda"] == chiave)["fasi"]
        p, q = (next(f for f in fasi if f["quando"] == x) for x in (da, a))
        a_mano.add((chiave, nome))
        durate.append(dict(scheda=chiave, durata=nome, da=da, a=a, anni=round(q["anno"] - p["anno"], 2), completata="sì",
                           da_cosa=p["cosa"], a_cosa=q["cosa"], fonti=";".join(map(str, sorted(set(p["fonti"] + q["fonti"])))),
                           natura="fatto documentato", nota_a_mano=nota))
    note_a_mano = {(d["scheda"], d["durata"]): d.pop("nota_a_mano") for d in durate if "nota_a_mano" in d}

    with open(QUI / "aree.csv", "w", encoding="utf-8", newline="\n") as f:
        w = csv.DictWriter(f, fieldnames=list(aree[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(aree)
    with open(QUI / "schede.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(dict(
            fonte=dict(nome="Postilva, «Bonifiche Ilva»", link=SITO, dati_al=D["generato"], consultato="2026-12-21",
                       licenza="CC BY 4.0 (testi, report, tabelle); i documenti degli enti hanno le loro licenze",
                       modifiche="estratti e adattati: nomi di aziende e persone sostituiti dal ruolo, classificazioni dell'analista aggiunte"),
            ruoli={GESTORE_STORICO: "la società che ha gestito lo stabilimento fino al 2018, in amministrazione straordinaria",
                   GESTORE_ATTUALE: "la società che gestisce lo stabilimento dal 2018, in amministrazione straordinaria dal 2024",
                   "Commissario": "il Commissario straordinario per la bonifica di Taranto (nominato dal Governo)"},
            stati=STATI, schede=schede), f, ensure_ascii=False, indent=1)
        f.write("\n")
    for d in durate:
        if d["durata"].startswith("arco della cronologia"):
            d["revisione"], d["nota_revisione"] = "valida", "il primo fatto può essere l'origine dell'inquinamento (anni '70, '80): non è una durata amministrativa"
        elif (d["scheda"], d["durata"]) in a_mano:
            d["revisione"], d["nota_revisione"] = "valida", note_a_mano[(d["scheda"], d["durata"])]
        elif (d["scheda"], d["durata"]) in VALIDE:
            d["revisione"], d["nota_revisione"] = "valida", VALIDE[(d["scheda"], d["durata"])]
        else:
            d["revisione"], d["nota_revisione"] = "scartata", ("le parole chiave hanno legato due atti che non sono "
                                                                "le due tappe della fase, o la tappa d'arrivo c'è ma con altre parole")
    # Zona di confine (D38): una voce per area, con fasi, durate valide ed effetti su Taranto.
    per_scheda = {s["scheda"]: s for s in schede}
    confine = []
    for a in aree:
        if a["quartiere_o_zona"] != ZONA_CONFINE:
            continue
        s = per_scheda[a["scheda"]]
        effetti = []
        for x in EFFETTI[a["codice"]]:
            fonti = []
            for chiave, n in x["fonti"]:
                d = next(d for d in per_scheda[chiave]["documenti"] if d["n"] == n)
                fonti.append(dict(scheda=chiave, documento=n, titolo=d["titolo"], ente=d["ente"], anno=d["anno"],
                                  collegamento=d["collegamento"]))
            effetti.append(dict(zona=x["zona"], come=x["come"], natura=x["natura"], fonti=fonti,
                                **({"motivo": x["motivo"]} if x["motivo"] else {})))
        confine.append(dict(
            codice=a["codice"], nome=a["nome"], comune=a["comune"], scheda=a["scheda"], pagina_postilva=a["pagina_postilva"],
            posizione=dict(lat=a["lat"], lon=a["lon"], tipo=a["posizione"], nota=a["nota_posizione"]),
            matrici=a["matrici"].split(";"), stato=a["stato"], nota_stato=a["nota_stato"],
            sintesi_postilva=a["sintesi_postilva"], esito_postilva=s["esito_postilva"],
            fasi=s["fasi"],
            durate=[{k: d[k] for k in ("durata", "da", "a", "anni", "completata", "fonti", "natura", "nota_revisione")}
                    for d in durate if d["scheda"] == a["scheda"] and d["revisione"] == "valida"],
            effetti_su=effetti,
            **({"nota_effetti": NOTA_EFFETTI[a["codice"]]} if a["codice"] in NOTA_EFFETTI else {}),
        ))
    with open(QUI / "confine.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(dict(
            decisione="D38: le aree fuori dal Comune di Taranto non entrano nella mappa, ma in una zona di confine sul bordo",
            fonte="Postilva, «Bonifiche Ilva», https://bonifiche.postilva.it/ (dati al " + D["generato"] + "), adattati: vedi README.md",
            nature_effetti={"fonte": "la conseguenza su Taranto è scritta in un documento citato da Postilva",
                            "stima dichiarata": "deduzione dell'analista, con il motivo nel campo «motivo»"},
            sottozone_area_industriale=SOTTOZONE, aree=confine), f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(QUI / "durate.csv", "w", encoding="utf-8", newline="\n") as f:
        w = csv.DictWriter(f, fieldnames=list(durate[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(durate)
    print(f"aree {len(aree)}, schede {len(schede)}, fasi {sum(len(s['fasi']) for s in schede)}, "
          f"documenti {sum(len(s['documenti']) for s in schede)}, durate {len(durate)}")


if __name__ == "__main__":
    main(sys.argv[1])
