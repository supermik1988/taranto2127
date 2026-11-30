"""Costruisce il pacchetto dati per quartiere (compito 3), nel formato di CAMPI.md.

Uso (dalla radice del repository, dopo strumenti/quartieri.py):
    python ricerca/dati/strumenti/pacchetto.py "D:/NEW FILE/TARANTO2127/dati-originali"

Scrive:
    ricerca/dati/pacchetto/                     fonti.json, comune.json, quartieri/<id>.json
    ricerca/dati/pacchetto-controllo/conteggi.json
        i conteggi da cui vengono le percentuali, e i totali ufficiali del Comune presi da
        tavole ISTAT diverse da quelle per sezione (li usa controlli/controlla-totali.mjs)

Le regole e i limiti sono spiegati in ricerca/dati/pacchetto/README.md.
"""

import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from pyproj import Transformer
from shapely import transform as trasforma
from shapely.geometry import Point, shape
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).resolve().parent))
from quartieri import carica  # noqa: E402

DATI = Path(__file__).resolve().parent.parent
OGGI = "2026-11-30"
ISTATDATA = "https://esploradati.istat.it/databrowser/"
METRI = Transformer.from_crs(32632, 32633, always_xy=True).transform  # Taranto è nel fuso 33

ETA = {
    "0-14": range(14, 17), "15-24": range(17, 19), "25-34": range(19, 21), "35-44": range(21, 23),
    "45-54": range(23, 25), "55-64": range(25, 27), "65-74": range(27, 29), "75+": range(29, 30),
}
# Classi d'età delle tavole comunali ISTAT (studi: 9-24 al posto di 15-24).
FASCE = {"25-49": range(19, 24), "50-64": range(24, 27), "65+": range(27, 30)}
STUDI = ["nessuno_elementare", "media", "diploma", "laurea"]
CODICI_STUDI = {"nessuno_elementare": ["NED", "PSE"], "media": ["LSE"], "diploma": ["USE_IF"], "laurea": ["BL", "ML_RDD"]}
SEZ_STUDI = {"nessuno_elementare": ["P86", "P87"], "media": ["P88"], "diploma": ["P89"], "laurea": ["P90"]}
CONDIZIONI = ["occupati", "in_cerca", "pensionati", "studenti", "casalinghe", "altro"]
CODICI_COND = dict(zip(CONDIZIONI, ["1", "12", "24", "5", "4", "7"]))

FONTI = [
    ("istat-sezioni-2023", "Censimento permanente, dati per sezione di censimento, 31/12/2023", "ISTAT", 2023,
     "https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2023.zip", "CC BY 4.0"),
    ("istat-sezioni-2011", "Censimento della popolazione 2011, dati per sezione di censimento", "ISTAT", 2011,
     "https://www.istat.it/storage/cartografia/variabili-censuarie/dati-cpa_2011.zip", "CC BY 4.0"),
    ("istat-basi-2021", "Basi territoriali 2021, confini delle sezioni di censimento", "ISTAT", 2021,
     "https://www.istat.it/storage/cartografia/basi_territoriali/2021/R16_21.zip", "CC BY 4.0"),
    ("istat-studi-lavoro", "Censimento permanente, tavole comunali: grado di istruzione per età e condizione "
     "professionale per età (DF_DCSS_ISTR_LAV_PEN_2_TV_1 e _3)", "ISTAT", 2023, ISTATDATA, "CC BY 4.0"),
    ("istat-settori", "Censimento permanente, occupati per settore di attività economica, comuni "
     "(DF_DCSS_EMPLP_2_COM)", "ISTAT", 2021, ISTATDATA, "CC BY 4.0"),
    ("istat-anziani", "Censimento permanente, popolazione in famiglia per età e posizione nella famiglia "
     "(DF_DCSS_POPHH_PHH_1_GC)", "ISTAT", 2021, ISTATDATA, "CC BY 4.0"),
    ("istat-bilancio", "Popolazione residente, bilancio demografico comunale (22_315)", "ISTAT", 2023, ISTATDATA,
     "CC BY 4.0"),
    ("istat-ict-2024", "Cittadini e ICT, anno 2024, prospetto per regione (p. 2)", "ISTAT", 2025,
     "https://www.istat.it/wp-content/uploads/2025/04/REPORT_CITTADINI-E-ICT_2024.pdf", "CC BY 4.0"),
    ("mef-cap-2024", "Redditi e principali variabili IRPEF su base sub-comunale, anno d'imposta 2024",
     "MEF - Dipartimento delle Finanze", 2024,
     "https://www1.finanze.gov.it/finanze/analisi_stat/public/index.php?opendata=yes", "CC BY 3.0 IT"),
    ("osm-cap", "OpenStreetMap: codice postale degli indirizzi (usati solo i conteggi per quartiere). "
     "© OpenStreetMap contributors", "OpenStreetMap", 2026, "https://www.openstreetmap.org/copyright", "ODbL 1.0"),
    ("coorte-2016", "Studio di coorte sui residenti di Taranto, Massafra e Statte, rapporto conclusivo, "
     "tabelle 5 e 7", "ARPA Puglia, ASL Taranto, AReS Puglia, DEP Lazio", 2016,
     "https://www.peacelink.it/ecologia/docs/5078.pdf", "documento pubblico, si citano solo gli indici"),
    ("agcom-2025", "Il consumo di informazione, par. 1.3, consumo informativo per fasce di età, 2023", "AGCOM", 2025,
     "https://www.agcom.it/sites/default/files/media/allegato/2025/1.%20IL%20CONSUMO%20DI%20INFORMAZIONE.pdf",
     "da verificare, si citano poche percentuali"),
]

# Studio di coorte: indice e intervallo al 95%. Solo tre quartieri (più Statte) hanno un indice.
COORTE = {
    "tamburi": dict(mortalita_generale=(1.11, 1.07, 1.15), tumori=(1.02, 0.95, 1.10),
                    malattie_respiratorie=(1.12, 0.99, 1.28), ricoveri_bambini_respiratori=(1.24, 1.17, 1.31)),
    "borgo": dict(mortalita_generale=(1.04, 1.01, 1.07), tumori=(1.02, 0.96, 1.08),
                  malattie_respiratorie=(1.09, 0.98, 1.21), ricoveri_bambini_respiratori=(1.16, 1.08, 1.23)),
    "paolo-vi": dict(mortalita_generale=(1.27, 1.20, 1.34), tumori=(1.20, 1.10, 1.32),
                     malattie_respiratorie=(1.47, 1.21, 1.80), ricoveri_bambini_respiratori=(1.26, 1.18, 1.35)),
}
MISURA = {
    "mortalita_generale": ("mortalità per cause naturali, 1998-2013", 2013),
    "tumori": ("mortalità per tumori maligni, 1998-2013", 2013),
    "malattie_respiratorie": ("mortalità per malattie dell'apparato respiratorio, 1998-2013", 2013),
    "ricoveri_bambini_respiratori": ("ricoveri per malattie respiratorie tra 0 e 14 anni, 1998-2014", 2014),
}
CONFRONTO = (
    "Il confronto NON è con la media della città: è con gli altri quartieri di Taranto e il comune di "
    "Massafra insieme, a parità di età, sesso e condizione sociale."
)
GRUPPO_TAMBURI = {"tamburi", "citta-vecchia", "lido-azzurro"}

# AGCOM, 2023: % di popolazione che usa ogni mezzo per informarsi nel giorno medio (più risposte possibili).
AGCOM = {
    "14-24": (24.5, 6.1, 10.3, 52.7), "25-34": (32.9, 11.4, 13.5, 61.8), "35-49": (41.1, 13.3, 12.9, 64.2),
    "50-64": (51.2, 18.0, 18.1, 58.6), "65+": (62.5, 12.9, 24.9, 32.1),
}


def val(valore, fonte, anno, livello="quartiere", metodo=None, nota=None, intervallo=None):
    v = dict(valore=valore, fonte=fonte, anno=anno, livello=livello, tipo="stima" if metodo else "dato")
    if metodo:
        v["metodo"] = metodo
    if nota:
        v["nota"] = nota
    if intervallo:
        v["intervallo"] = list(intervallo)
    return v


def pct(a, b):
    return round(100 * a / b, 1)


def leggi(percorso, sep=",", enc="utf-8"):
    with open(percorso, encoding=enc, newline="") as f:
        return list(csv.DictReader(f, delimiter=sep))


def sezioni_xlsx(percorso):
    import openpyxl

    righe = openpyxl.load_workbook(percorso, read_only=True).worksheets[0].iter_rows(values_only=True)
    testa = [str(c) for c in next(righe)]
    com = testa.index("PROCOM")
    return [dict(zip(testa, r)) for r in righe if str(r[com]).lstrip("0") == "73027"]


def ipf(seme, vincoli, giri=5000, tolleranza=1e-7):
    """Riadattamento iterativo: porta la tabella a rispettare tutti i totali dati.

    vincoli: elenco di (funzione che somma la tabella, totali voluti, funzione che applica i fattori).
    """
    x = seme.astype(float).copy()
    for _ in range(giri):
        for somma, voluti, applica in vincoli:
            s = somma(x)
            x = applica(x, np.divide(voluti, s, out=np.ones_like(s), where=s > 0))
        scarto = max(np.abs(somma(x) - voluti).max() for somma, voluti, _ in vincoli)
        if scarto < tolleranza:
            return x
    raise SystemExit(f"il riadattamento dei totali non converge (scarto {scarto:.4f})")


def main(origine):
    origine = Path(origine)
    istat = origine / "istat"
    tavola = lambda nome: leggi(istat / f"istatdata/{nome}_073027.csv")  # noqa: E731
    elenco = json.loads((DATI / "quartieri/quartieri.json").read_text(encoding="utf-8"))["quartieri"]
    elenco = [q for q in elenco if q["tipo"] != "senza-luogo"]
    abitati = [q for q in elenco if q["tipo"] == "quartiere"]
    id_di = {q["nome"]: q["id"] for q in elenco}
    sezioni = {int(r["sez21_id"]): r for r in leggi(DATI / "quartieri/sezioni_2021.csv")}
    # Righe delle tabelle stimate: gli 11 quartieri, più una riga con tutte le zone.
    righe = [q["id"] for q in abitati] + ["zone"]

    # --- Censimento 2023: somma delle sezioni.
    c23 = defaultdict(Counter)
    for r in sezioni_xlsx(istat / "sezioni_dati/R16_Puglia_2023_sezioni.xlsx"):
        q = id_di[sezioni[int(r["SEZ21_ID"])]["quartiere_proposto"]]
        for k, v in r.items():
            if k[0] in "PSA" and k[-1].isdigit() and isinstance(v, (int, float, str)) and k not in ("PROCOM",):
                c23[q][k] += int(v or 0)
    for q in elenco:
        if q["tipo"] == "zona":
            c23["zone"].update(c23[q["id"]])
    S = lambda q, chiavi: sum(c23[q][k] for k in chiavi)  # noqa: E731
    P = lambda classi: [f"P{i}" for i in classi]  # noqa: E731

    # --- Geometrie: sezioni 2021 e, per il 2011, il quartiere con la sovrapposizione più grande.
    g21 = carica(istat / "R16_21/SHP/R16_21_WGS84", "SEZ21_ID")
    parti = defaultdict(list)
    for s, (_, g) in g21.items():
        nome = sezioni[s]["quartiere_proposto"]
        if nome in id_di:
            parti[id_di[nome]].append(g)
    forma = {q: unary_union(v) for q, v in parti.items()}
    c11 = defaultdict(Counter)
    g11 = carica(istat / "R16_11/R16_11_WGS84/R16_11_WGS84", "SEZ2011")
    for r in leggi(istat / "sezioni_dati/taranto_sezioni_2011.csv", ";", "latin1"):
        g = g11[int(r["SEZ2011"])][1]
        q = max(forma, key=lambda k: g.intersection(forma[k]).area)
        for k in ("P1", "P60", "P61", "P128", "P130", "P131", "P135", "P139", "A2", "A3", "A46", "A47", "A48"):
            c11[q][k] += int(r[k] or 0)

    # --- Studi: quartiere x età x titolo. Totali: età e titolo del quartiere (sezioni), età x titolo (Comune).
    ist = {(r["AGE_NOCLASS"], r["EDU_ATTAIN"]): float(r["OBS_VALUE"]) for r in tavola("DF_DCSS_ISTR_LAV_PEN_2_TV_1")
           if r["GENDER"] == "T" and r["TIME_PERIOD"] == "2023"}
    eta_s = ["Y9-24", "Y25-49", "Y50-64", "Y_GE65"]
    com_studi = np.array([[sum(ist[a, c] for c in CODICI_STUDI[t]) for t in STUDI] for a in eta_s])
    q_eta = np.array([[c23[q]["P83"] - S(q, P(range(19, 30)))] + [S(q, P(f)) for f in FASCE.values()] for q in righe], float)
    q_studi = np.array([[S(q, SEZ_STUDI[t]) for t in STUDI] for q in righe], float)
    assert np.allclose(q_eta.sum(0), com_studi.sum(1)) and np.allclose(q_studi.sum(0), com_studi.sum(0))
    studi = ipf(
        np.repeat(com_studi[None], len(righe), 0),
        [
            (lambda x: x.sum(2), q_eta, lambda x, f: x * f[:, :, None]),
            (lambda x: x.sum(1), q_studi, lambda x, f: x * f[:, None, :]),
            (lambda x: x.sum(0), com_studi, lambda x, f: x * f[None]),
        ],
    )

    # --- Condizione: quartiere x età x condizione. Totali: età del quartiere, occupati 15-64 del
    # quartiere (sezioni 2023), età x condizione (Comune 2023). Punto di partenza: la differenza tra
    # quartieri nel 2011.
    lav = {(r["AGE_NOCLASS"], r["CUR_ACT_STAT"]): float(r["OBS_VALUE"]) for r in tavola("DF_DCSS_ISTR_LAV_PEN_2_TV_3")
           if r["GENDER"] == "T" and r["TIME_PERIOD"] == "2023"}
    eta_c = ["Y15-24", "Y25-49", "Y50-64", "Y_GE65"]
    com_cond = np.array([[lav[a, CODICI_COND[c]] for c in CONDIZIONI] for a in eta_c])
    q_eta15 = np.array([[S(q, ["P17", "P18"])] + [S(q, P(f)) for f in FASCE.values()] for q in righe], float)
    occ = np.array([c23[q]["P101"] for q in righe], float)
    com_cond *= (q_eta15.sum(0) / com_cond.sum(1))[:, None]  # solo arrotondamenti delle tavole ISTAT
    assert abs(com_cond[:3, 0].sum() - occ.sum()) < 0.01

    def cond11(q):
        c = c11[q]
        return np.array([c["P61"], c["P60"] - c["P61"], c["P139"], c["P131"], c["P130"], c["P135"]], float)

    citta11 = sum(cond11(q) for q in list(c11))
    seme = np.repeat(com_cond[None], len(righe), 0)
    for i, q in enumerate(righe[:-1]):
        seme[i] *= (cond11(q) / cond11(q).sum()) / (citta11 / citta11.sum())
    gruppi_occ = np.column_stack([occ, q_eta15[:, :3].sum(1) - occ])

    def applica_occ(x, f):
        y = x.copy()
        y[:, :3, 0] *= f[:, :1]
        y[:, :3, 1:] *= f[:, 1][:, None, None]
        return y

    cond = ipf(
        seme,
        [
            (lambda x: x.sum(2), q_eta15, lambda x, f: x * f[:, :, None]),
            (lambda x: np.column_stack([x[:, :3, 0].sum(1), x[:, :3, 1:].sum((1, 2))]), gruppi_occ, applica_occ),
            (lambda x: x.sum(0), com_cond, lambda x, f: x * f[None]),
        ],
    )

    # --- Dati uguali per tutta la città.
    sett = {r["BRANCH_ECON_ACT"]: float(r["OBS_VALUE"]) for r in tavola("DF_DCSS_EMPLP_2_COM") if r["GENDER"] == "T"}
    S_ = lambda codice, nota=None: val(pct(sett[codice], sett["0010"]), "istat-settori", 2021, "comune", nota=nota)  # noqa: E731
    vuoto = lambda nota: val(None, "istat-settori", 2021, "comune", nota=nota)  # noqa: E731
    settori = {
        "industria": vuoto("non separabile: l'ISTAT la dà insieme alle costruzioni (vedi industria_e_costruzioni)"),
        "costruzioni": vuoto("non separabile: l'ISTAT le dà insieme all'industria (vedi industria_e_costruzioni)"),
        "commercio": vuoto("non separabile da alberghi e ristoranti (vedi commercio_alberghi_ristoranti)"),
        "servizi_pubblici": vuoto("non separabili dalle altre attività (vedi altre_attivita_o_u)"),
        "altri_servizi": vuoto("non separabili con le classi ISTAT disponibili per il comune"),
        "agricoltura_pesca": S_("A"),
        "industria_e_costruzioni": S_("0011", "sezioni ATECO B-F"),
        "commercio_alberghi_ristoranti": S_("0026", "sezioni ATECO G e I"),
        "trasporti_informazione": S_("0091", "sezioni ATECO H e J"),
        "finanza_professioni_servizi_imprese": S_("0092", "sezioni ATECO K-N"),
        "altre_attivita_o_u": S_("0093", "sezioni ATECO O-U: amministrazione, scuola, sanità, ma anche cultura e servizi alle persone"),
    }
    fam = defaultdict(float)
    for r in tavola("DF_DCSS_POPHH_PHH_1_GC"):
        if r["GENDER"] == "T" and r["AGE_CLASS"] in ("Y65-74", "Y75-84", "Y_GE85"):
            fam[r["PRIVATE_HOUS_STATUS"]] += float(r["OBS_VALUE"])
    bil = {(r["DATA_TYPE"], r["TIME_PERIOD"]): float(r["OBS_VALUE"]) for r in leggi(istat / "istatdata/bilancio_073027.csv")}
    uscite = bil["DEREGM", "2023"] + bil["DEREGOTHC", "2023"]
    media = (bil["DEC_CP", "2022"] + bil["DEC_CP", "2023"]) / 2
    partenze = dict(
        tasso=val(round(1000 * uscite / media, 1), "istat-bilancio", 2023, "comune",
                  nota="emigrati per altro comune e per l'estero ogni 1.000 residenti (media tra inizio e fine 2023)")
    )
    informazione_uso = {
        e: {
            m: val(x, "agcom-2025", 2023, "italia",
                   nota="chi usa questo mezzo per informarsi nel giorno medio; si possono usare più mezzi, "
                   "quindi NON è la fonte principale e le quote non sommano a 100")
            for m, x in zip(["tv", "radio", "quotidiani", "internet"], v)
        }
        for e, v in AGCOM.items()
    }

    # --- Redditi: medie dei codici postali pesate con gli indirizzi del quartiere.
    mef = {r["CAP"]: r for r in leggi(next((origine / "mef").glob("*subcomunale_CSV_2024.csv")), ";", "latin1")
           if r["Codice Istat Comune"] == "073027"}
    n_ = lambda c, k: float(mef[c][k])  # noqa: E731
    medio = {c: n_(c, "Reddito complessivo - Ammontare in euro") / n_(c, "Reddito complessivo - Frequenza") for c in mef}
    bassi = {c: 100 * n_(c, "Reddito complessivo da 0 a 10000 euro - Frequenza") / n_(c, "Numero contribuenti") for c in mef}
    gradi = {f["properties"]["quartiere"]: shape(f["geometry"])
             for f in json.loads((DATI / "quartieri/quartieri.geojson").read_text(encoding="utf-8"))["features"]}
    indirizzi = defaultdict(Counter)
    for e in json.loads((origine / "osm/indirizzi_luoghi.json").read_text(encoding="utf-8"))["elements"]:
        c = e.get("center", e)
        cap = e.get("tags", {}).get("addr:postcode")
        if cap in mef and "lat" in c:
            nome = next((n for n, g in gradi.items() if g.covers(Point(c["lon"], c["lat"]))), None)
            if nome:
                indirizzi[id_di[nome]][cap] += 1

    # --- Distanze: dal centro pesato sui residenti al confine dell'area industriale.
    metri = lambda g: trasforma(g, lambda a: np.column_stack(METRI(a[:, 0], a[:, 1])))  # noqa: E731
    industria = metri(forma["area-industriale"])

    def distanza(q, nome):
        pesi = [(metri(g21[s][1]).representative_point(), int(r["residenti_2023"]))
                for s, r in sezioni.items() if r["quartiere_proposto"] == nome]
        tot = sum(w for _, w in pesi)
        if tot < 100:  # zona quasi disabitata: centro geometrico
            centro, come = metri(forma[q]).centroid, "dal centro geometrico della zona"
        else:
            centro = Point(sum(p.x * w for p, w in pesi) / tot, sum(p.y * w for p, w in pesi) / tot)
            come = "dal centro pesato sui residenti 2023"
        return val(round(centro.distance(industria) / 1000, 1), "istat-basi-2021", 2021,
                   metodo=f"distanza in linea d'aria {come} al confine più vicino della zona «area industriale»",
                   nota="la zona comprende solo la grande località produttiva, non le altre aree produttive")

    # --- Scrittura.
    uscita = DATI / "pacchetto"
    (uscita / "quartieri").mkdir(parents=True, exist_ok=True)

    def scrivi(nome, dati):
        with open(uscita / nome, "w", encoding="utf-8", newline="\n") as f:
            json.dump(dati, f, ensure_ascii=False, indent=1)
            f.write("\n")

    scrivi("fonti.json", [dict(id=i, titolo=t, ente=e, anno=a, link=l, licenza=c, consultato=OGGI)
                          for i, t, e, a, l, c in FONTI])
    scrivi("comune.json", dict(
        nome="Taranto",
        popolazione=val(int(bil["DEC_CP", "2023"]), "istat-bilancio", 2023, "comune"),
        quartieri=[q["id"] for q in elenco],
    ))

    f23 = "istat-sezioni-2023"
    m_studi = ("riadattamento iterativo dei totali: età e titoli di studio del quartiere (dai 9 anni, sezioni 2023) "
               "e incrocio età per titolo del Comune (2023); si tengono le persone dai 25 anni")
    m_cond = ("riadattamento iterativo dei totali: età e occupati 15-64 del quartiere (sezioni 2023), incrocio età per "
              "condizione del Comune (2023); la differenza tra quartieri parte dal censimento 2011")
    conteggi = {}
    for q in elenco:
        i, nome = q["id"], q["nome"]
        ss = {s: r for s, r in sezioni.items() if r["quartiere_proposto"] == nome}
        pop = c23[i]["P1"]
        base = dict(id=i, nome=nome)
        if q["tipo"] == "zona":
            base["zona"] = True
        else:
            base["circoscrizione"] = ", ".join(sorted({r["circoscrizione"] for r in ss.values() if int(r["residenti_2023"])}))
        base["confini"] = (
            f"Unione di {len(ss)} sezioni di censimento 2021 (ISTAT, basi territoriali 2021). Regole, confini decisi "
            "e casi dubbi: ricerca/dati/quartieri/README.md"
        )
        base["sezioni_censimento"] = [str(s) for s in sorted(ss)]
        if pop or q["tipo"] == "quartiere":
            base["popolazione"] = val(pop, f23, 2023)
        conteggi[i] = dict(zona=q["tipo"] == "zona", popolazione=pop)
        base["distanza_area_industriale"] = distanza(i, nome) if i != "area-industriale" else None
        if base["distanza_area_industriale"] is None:
            del base["distanza_area_industriale"]
        if q["tipo"] == "zona":
            scrivi(f"quartieri/{i}.json", base)
            continue

        r = righe.index(i)
        eta = {k: S(i, P(v)) for k, v in ETA.items()}
        t25, t15 = studi[r, 1:].sum(0), cond[r].sum(0)
        base["eta"] = {k: val(pct(v, pop), f23, 2023) for k, v in eta.items()}
        base["donne"] = val(pct(c23[i]["P3"], pop), f23, 2023)
        base["stranieri"] = val(pct(c23[i]["ST1"], pop), f23, 2023, nota="stranieri e apolidi")
        base["studi"] = {t: val(pct(t25[k], t25.sum()), "istat-studi-lavoro", 2023, metodo=m_studi) for k, t in enumerate(STUDI)}
        base["studi_per_eta_istat"] = {
            f: {t: val(pct(studi[r, n + 1, k], studi[r, n + 1].sum()), "istat-studi-lavoro", 2023, metodo=m_studi)
                for k, t in enumerate(STUDI)}
            for n, f in enumerate(FASCE)
        }
        nota_p = "chi ha una pensione da lavoro o redditi da capitale (definizione ISTAT)"
        base["condizione"] = {
            c: val(pct(t15[k], t15.sum()), "istat-studi-lavoro", 2023, metodo=m_cond, nota=nota_p if c == "pensionati" else None)
            for k, c in enumerate(CONDIZIONI)
        }
        base["condizione_per_eta_istat"] = {
            f: {c: val(pct(cond[r, n, k], cond[r, n].sum()), "istat-studi-lavoro", 2023, metodo=m_cond)
                for k, c in enumerate(CONDIZIONI)}
            for n, f in enumerate(["15-24", *FASCE])
        }
        base["settori"] = settori
        base["famiglie"] = val(c23[i]["PF1"], f23, 2023)
        base["componenti_medi"] = val(round(pop / c23[i]["PF1"], 2), f23, 2023,
                                      metodo="residenti divisi per famiglie; comprende le poche persone che vivono in convivenza, quindi è appena più alto del vero")
        base["anziani_soli"] = val(pct(fam["P_IN_P1"], fam["RES_POP_HH"]), "istat-anziani", 2021, "comune",
                                   nota="persone di 65 anni e più in famiglie di una sola persona, su quelle che vivono in famiglia")
        case = c11[i]
        base["case_proprieta"] = val(pct(case["A47"], case["A46"] + case["A47"] + case["A48"]), "istat-sezioni-2011", 2011,
                                     nota="censimento 2011: il dato per sezione non è stato aggiornato; sezioni 2011 attribuite al quartiere con la sovrapposizione più grande")
        base["case_vuote"] = val(pct(c23[i]["A3"], c23[i]["A8"]), f23, 2023,
                                 nota="abitazioni vuote o occupate solo da persone non residenti (comprende le seconde case), dal "
                                 "catasto 2023. Nel 2011, contate porta a porta, erano il "
                                 + str(pct(case["A3"], case["A2"] + case["A3"])).replace(".", ",")
                                 + "%: il metodo è diverso, quindi la differenza non misura uno svuotamento")

        tot = sum(indirizzi[i].values())
        peso = {c: n for c, n in indirizzi[i].items() if n / tot >= 0.05}
        somma = sum(peso.values())
        m_red = ("media dei codici postali pesata con gli indirizzi di OpenStreetMap nel quartiere ("
                 + ", ".join(f"{c}: {n}" for c, n in sorted(peso.items())) + "; esclusi i codici sotto il 5%)")
        n_red = ("i tre codici postali sono molto più grandi dei quartieri: il valore appiattisce le differenze vere"
                 + ("; stima molto debole, pochi indirizzi" if tot < 10 else ""))
        base["reddito_medio"] = val(round(sum(medio[c] * n for c, n in peso.items()) / somma), "mef-cap-2024", 2024,
                                    metodo=m_red, nota=n_red)
        base["redditi_bassi"] = val(round(sum(bassi[c] * n for c, n in peso.items()) / somma, 1), "mef-cap-2024", 2024,
                                    metodo=m_red, nota=n_red + "; classe da 0 a 10.000 euro")
        base["cap"] = sorted(peso)

        fonte_indice = "tamburi" if i in GRUPPO_TAMBURI else i
        salute = {}
        for m, (cosa, anno) in MISURA.items():
            if fonte_indice not in COORTE:
                salute[m] = val(None, "coorte-2016", anno,
                                nota=f"Nessun indice proprio per {cosa}: il quartiere fa parte del gruppo di confronto "
                                "dello studio. Non vuol dire 1. " + CONFRONTO)
                continue
            v, basso, alto = COORTE[fonte_indice][m]
            metodo = None
            if i in GRUPPO_TAMBURI:
                metodo = ("indice unico dello studio per Tamburi, Isola (Città Vecchia), Porta Napoli e Lido Azzurro "
                          "insieme, applicato a ognuno dei tre quartieri")
            elif i == "borgo":
                fuori = sum(int(x["residenti_2023"]) for x in ss.values() if x["decisione"])
                metodo = (f"indice del Borgo dello studio, applicato al Borgo di oggi: {fuori} residenti 2023 su {pop} "
                          "(zona di via Magnaghi) nello studio erano invece nel gruppo di confronto")
            salute[m] = val(v, "coorte-2016", anno, metodo=metodo, nota=f"Rapporto tra rischi: {cosa}. " + CONFRONTO,
                            intervallo=(basso, alto))
        base["salute"] = salute
        base["partenze"] = partenze
        base["informazione_uso"] = informazione_uso
        base["internet_famiglie"] = val(82.6, "istat-ict-2024", 2024, "regione", nota="Puglia; Italia 86,2")
        scrivi(f"quartieri/{i}.json", base)

        conteggi[i].update(
            eta=eta, donne=c23[i]["P3"], stranieri=c23[i]["ST1"], famiglie=c23[i]["PF1"],
            abitazioni=c23[i]["A8"], abitazioni_non_occupate=c23[i]["A3"], occupati_15_64=c23[i]["P101"],
            studi_9_e_piu=dict(zip(STUDI, q_studi[r].astype(int).tolist())),
            studi_per_eta={f: dict(zip(STUDI, np.round(studi[r, n], 3).tolist())) for n, f in enumerate(["9-24", *FASCE])},
            condizione_per_eta={f: dict(zip(CONDIZIONI, np.round(cond[r, n], 3).tolist())) for n, f in enumerate(["15-24", *FASCE])},
        )

    z = righe.index("zone")
    conteggi["zone"] = dict(
        eta={k: S("zone", P(v)) for k, v in ETA.items()}, donne=c23["zone"]["P3"], stranieri=c23["zone"]["ST1"],
        famiglie=c23["zone"]["PF1"], occupati_15_64=c23["zone"]["P101"],
        studi_9_e_piu=dict(zip(STUDI, q_studi[z].astype(int).tolist())),
        studi_per_eta={f: dict(zip(STUDI, np.round(studi[z, n], 3).tolist())) for n, f in enumerate(["9-24", *FASCE])},
        condizione_per_eta={f: dict(zip(CONDIZIONI, np.round(cond[z, n], 3).tolist())) for n, f in enumerate(["15-24", *FASCE])},
    )
    pop23 = {r["AGE_CLASS"]: int(float(r["OBS_VALUE"])) for r in tavola("DF_DCSS_POP_DEMCITMIG_TV_1")
             if r["GENDER"] == "T" and r["TIME_PERIOD"] == "2023"}
    donne23 = next(int(float(r["OBS_VALUE"])) for r in tavola("DF_DCSS_POP_DEMCITMIG_TV_1")
                   if r["GENDER"] == "F" and r["TIME_PERIOD"] == "2023" and r["AGE_CLASS"] == "TOTAL")
    u = lambda *k: sum(pop23[x] for x in k)  # noqa: E731
    ufficiali = dict(
        fonte="tavole comunali ISTAT (IstatData), diverse dai file per sezione",
        popolazione=int(bil["DEC_CP", "2023"]),
        eta={
            "0-14": u("Y_UN4", "Y5-9", "Y10-14"), "15-24": u("Y15-19", "Y20-24"), "25-34": u("Y25-29", "Y30-34"),
            "35-44": u("Y35-39", "Y40-44"), "45-54": u("Y45-49", "Y50-54"), "55-64": u("Y55-59", "Y60-64"),
            "65-74": u("Y65-69", "Y70-74"),
            "75+": u("Y75-79", "Y80-84", "Y85-89", "Y90-94", "Y95-99", "Y_GE100"),
        },
        donne=donne23,
        studi_per_eta={f: dict(zip(STUDI, com_studi[n].tolist())) for n, f in enumerate(["9-24", *FASCE])},
        condizione_per_eta={
            f: {c: round(lav[a, CODICI_COND[c]], 3) for c in CONDIZIONI} for f, a in zip(["15-24", *FASCE], eta_c)
        },
    )
    cartella = DATI / "pacchetto-controllo"
    cartella.mkdir(exist_ok=True)
    with open(cartella / "conteggi.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(dict(comune_ufficiale=ufficiali, quartieri=conteggi), f, ensure_ascii=False, indent=1)
        f.write("\n")

    print("id | residenti | 65+ % | laureati 25+ % | occupati % | in cerca % | pensionati % | proprietà 2011 % | vuote % | reddito | km")
    for q in abitati:
        d = json.loads((uscita / f"quartieri/{q['id']}.json").read_text(encoding="utf-8"))
        print(q["id"], "|", d["popolazione"]["valore"], "|", round(d["eta"]["65-74"]["valore"] + d["eta"]["75+"]["valore"], 1), "|",
              d["studi"]["laurea"]["valore"], "|", *[f"{d['condizione'][c]['valore']} |" for c in CONDIZIONI[:3]],
              d["case_proprieta"]["valore"], "|", d["case_vuote"]["valore"], "|", d["reddito_medio"]["valore"], "|",
              d["distanza_area_industriale"]["valore"])


if __name__ == "__main__":
    main(sys.argv[1])
