"""Assegna ogni sezione di censimento 2021 del Comune di Taranto a un quartiere.

Uso (dalla radice del repository):
    python ricerca/dati/strumenti/quartieri.py "D:/NEW FILE/TARANTO2127/dati-originali/istat"

Serve Python 3 con: pyshp, shapely, pyproj (vedi requirements.txt accanto).
Legge gli originali ISTAT (basi territoriali 2021 e 2001, fuori dal repository) e scrive
in ricerca/dati/quartieri/:
    sezioni_2021.csv   una riga per sezione: circoscrizione, quartiere dello studio di
                       coorte, quartiere proposto, zona, residenti, famiglie
    quartieri.geojson  i confini dei quartieri proposti (unione delle sezioni), in gradi
    quartieri.json     quartieri e zone con residenti, famiglie, superficie e fonti

Regola della proposta (spiegata in ricerca/dati/quartieri/README.md):
    1. quartiere = uno dei 9 quartieri dello studio di coorte (sezioni del 2001), riportato
       sulle sezioni 2021 per sovrapposizione delle aree;
    2. il gruppo "Tamburi, Isola, Porta Napoli, Lido Azzurro" si divide in Città Vecchia
       (la parte nella circoscrizione 3), Lido Azzurro (località ISTAT) e Tamburi;
    3. zone speciali (area industriale, porto, acque, isole) tolte dai quartieri abitati
       con i codici ISTAT della sezione;
    4. ogni sezione porta anche la sua circoscrizione ufficiale; dove le due cose non
       tornano, la sezione è segnata come confine dubbio.
"""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import shapefile
from pyproj import Transformer
from shapely.geometry import mapping, shape
from shapely import transform as trasforma
from shapely.ops import unary_union

COMUNE = 73027
QUI = Path(__file__).resolve().parent
USCITA = QUI.parent / "quartieri"

CIRCOSCRIZIONI = {
    1: "Paolo VI",
    2: "Tamburi-Lido Azzurro",
    3: "Città Vecchia-Borgo",
    4: "Tre Carrare-Solito",
    5: "Montegranaro-Salinella",
    6: "Talsano-San Vito-Lama",
}


def r(a, b):
    return list(range(a, b + 1))


# Studio di coorte (ARPA Puglia, ASL Taranto, AReS Puglia, DEP Lazio, 2016), Appendice C.
COORTE = {
    "Borgo": r(279, 400),
    "Tamburi, Isola, Porta Napoli, Lido Azzurro": r(1, 221) + [983, 1483, 1511, 1546, 1547, 1548],
    "Italia Montegranaro": r(401, 492),
    "San Vito, Lama, Carelli": r(886, 921) + [922, 923, 954, 957, 1553],
    "Paolo VI": r(222, 278) + [1522, 1527, 1528, 1529, 1533],
    "Salinella": r(705, 801) + [955, 956],
    "Solito Corvisea": r(617, 704) + [952, 1512, 1514, 1523, 1524, 1526],
    "Talsano e Isole amministrative": r(802, 885)
    + [925, 936, 953, 1108, 1516, 1518, 1519, 1532, 1535, 1539, 924]
    + r(926, 932)
    + [934, 935, 937]
    + r(940, 950),
    "Tre Carrare, Battisti": r(493, 616),
}

# Nome del quartiere proposto per ogni quartiere della coorte. Il gruppo "Tamburi, Isola,
# Porta Napoli, Lido Azzurro" viene diviso: la parte nella circoscrizione 3 è l'Isola, cioè la
# Città Vecchia; la località ISTAT "Lido Azzurro" diventa un quartiere a sé.
NOMI = {
    "Borgo": "Borgo",
    "Tamburi, Isola, Porta Napoli, Lido Azzurro": "Tamburi",
    "Italia Montegranaro": "Italia-Montegranaro",
    "San Vito, Lama, Carelli": "San Vito-Lama-Carelli",
    "Paolo VI": "Paolo VI",
    "Salinella": "Salinella",
    "Solito Corvisea": "Solito-Corvisea",
    "Talsano e Isole amministrative": "Talsano",
    "Tre Carrare, Battisti": "Tre Carrare-Battisti",
}
# Quartieri della coorte che ricadono, di norma, in ogni circoscrizione ufficiale.
# Una sezione fuori da questa tabella ha un confine che circoscrizione e coorte disegnano diverso.
ATTESI = {
    1: {"Paolo VI"},
    2: {"Tamburi, Isola, Porta Napoli, Lido Azzurro"},
    3: {"Borgo", "Tamburi, Isola, Porta Napoli, Lido Azzurro"},
    4: {"Tre Carrare, Battisti", "Solito Corvisea"},
    5: {"Italia Montegranaro", "Salinella"},
    6: {"Talsano e Isole amministrative", "San Vito, Lama, Carelli"},
}

# Confini decisi da Michele il 29 novembre 2026 (vedi ricerca/dati/quartieri/README.md).
# Chiave: (circoscrizione ufficiale, quartiere della coorte) -> quartiere scelto.
DECISIONI = {
    (3, "Tre Carrare, Battisti"): (
        "Borgo",
        "zona di via Magnaghi: nel Borgo, come la circoscrizione (decisione di Michele, 2026-11-29)",
    ),
    (3, "Italia Montegranaro"): (
        "Italia-Montegranaro",
        "zona di via Lupo: in Italia-Montegranaro, come lo studio di coorte (decisione di Michele, 2026-11-29)",
    ),
}

LOC_LIDO_AZZURRO = 7302710001
LOC_AREA_INDUSTRIALE = 7302730001  # "Agip Petroli-Ilva" nella tabella località ISTAT 2021
TIPO_PORTO = 6

FONTI = {
    "istat-basi-2021": dict(
        titolo="Basi territoriali 2021 (sezioni di censimento, località, aree sub-comunali), Puglia",
        ente="ISTAT",
        anno=2021,
        link="https://www.istat.it/storage/cartografia/basi_territoriali/2021/R16_21.zip",
        licenza="CC BY 4.0 (note legali ISTAT)",
        file_originale="dati-originali/istat/R16_21.zip",
    ),
    "istat-basi-2001": dict(
        titolo="Basi territoriali 2001 (sezioni di censimento), Puglia",
        ente="ISTAT",
        anno=2001,
        link="https://www.istat.it/storage/cartografia/basi_territoriali/WGS_84_UTM/2001/R16_01_WGS84.zip",
        licenza="CC BY 4.0 (note legali ISTAT)",
        file_originale="dati-originali/istat/R16_01.zip",
    ),
    "istat-sezioni-2021": dict(
        titolo="Censimento permanente: indicatori per sezione di censimento 2021, Puglia (P1 = residenti)",
        ente="ISTAT",
        anno=2021,
        link="https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2021.zip",
        licenza="CC BY 4.0 (note legali ISTAT)",
        file_originale="dati-originali/istat/sezioni_dati/R16_indicatori_2021_sezioni.xlsx",
    ),
    "istat-sezioni-2023": dict(
        titolo="Censimento permanente: dati per sezione di censimento 2023, Puglia (P1 = residenti)",
        ente="ISTAT",
        anno=2023,
        link="https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2023.zip",
        licenza="CC BY 4.0 (note legali ISTAT)",
        file_originale="dati-originali/istat/sezioni_dati/R16_Puglia_2023_sezioni.xlsx",
    ),
    "coorte-2016": dict(
        titolo="Studio di coorte sugli effetti delle esposizioni ambientali ed occupazionali sulla "
        "morbosità e mortalità della popolazione residente a Taranto. Rapporto conclusivo, "
        "Appendice C «Aggregazione dei quartieri» (sezioni di censimento 2001)",
        ente="ARPA Puglia, ASL Taranto, AReS Puglia, DEP Lazio",
        anno=2016,
        link="https://www.peacelink.it/ecologia/docs/5078.pdf",
        licenza="documento pubblico; si usa solo l'elenco delle sezioni per quartiere",
        file_originale="dati-originali/studi/coorte_peacelink_5078.pdf",
    ),
    "decisione-michele-2026-11-29": dict(
        titolo="Decisione sui confini tra Borgo, Tre Carrare e Italia-Montegranaro "
        "(via Magnaghi nel Borgo, via Lupo in Italia-Montegranaro)",
        ente="TARANTO2127, direttore del progetto",
        anno=2026,
        link="ricerca/dati/quartieri/README.md",
        licenza="CC BY-SA 4.0 (contenuti del progetto)",
    ),
    "calcolo-quartieri": dict(
        titolo="Assegnazione delle sezioni 2021 ai quartieri (questo repository)",
        ente="TARANTO2127",
        anno=2026,
        link="ricerca/dati/strumenti/quartieri.py",
        licenza="CC BY-SA 4.0 (contenuti del progetto)",
    ),
}

# Totali del comune presi da una fonte diversa dalla somma delle sezioni, per il controllo.
TOTALI_COMUNE = {
    "residenti_2021": dict(
        valore=189461,
        stima=False,
        fonte="ISTAT, bilancio demografico comunale, popolazione censita al 31/12/2021 (IstatData, tavola 22_315)",
    ),
    "famiglie_2021": dict(
        valore=83462,
        stima=False,
        fonte="ISTAT, censimento permanente 2021, famiglie per tipologia, comuni (IstatData, DF_DCSS_POPHH_PHH_4_COM)",
    ),
    "residenti_2023": dict(
        valore=187025,
        stima=False,
        fonte="ISTAT, bilancio demografico comunale, popolazione censita al 31/12/2023 (IstatData, tavola 22_315)",
    ),
    "sezioni_2021": dict(
        valore=1322,
        stima=False,
        fonte="ISTAT, basi territoriali 2021: righe del Comune 73027 nella tabella SEZ_R16_21",
    ),
}

SENZA_DIMORA = "Senza fissa dimora (sezione fittizia)"
TIPO_FITTIZIA = 100  # sezione 8888888: persone senza tetto o senza fissa dimora, nessun luogo reale
ZONE = {"Area industriale", "Porto", "Acque (Mar Piccolo e saline)", "Isole Cheradi", "Isole amministrative", SENZA_DIMORA}


def ident(nome):
    import unicodedata

    t = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    t = t.split(" (")[0]
    return "-".join("".join(c if c.isalnum() else " " for c in t).split())


def in_gradi(geom, a_gradi):
    def f(xy):
        import numpy as np
        lon, lat = a_gradi(xy[:, 0], xy[:, 1])
        return np.round(np.column_stack([lon, lat]), 6)
    return trasforma(geom, f)


def in_metri(geom):
    """Nel fuso 33, quello di Taranto: nel 32 degli originali le aree risultano dell'1,1% più grandi."""
    import numpy as np

    f = Transformer.from_crs("EPSG:32632", "EPSG:32633", always_xy=True).transform
    return trasforma(geom, lambda xy: np.column_stack(f(xy[:, 0], xy[:, 1])))


def carica(percorso, chiave):
    lettore = shapefile.Reader(percorso, encoding="latin1")
    campi = [c[0] for c in lettore.fields[1:]]
    sezioni = {}
    for sr in lettore.iterShapeRecords():
        d = dict(zip(campi, sr.record))
        if int(d["PRO_COM"]) != COMUNE:
            continue
        sezioni[int(d[chiave])] = (d, shape(sr.shape.__geo_interface__).buffer(0))
    return sezioni


def zona_speciale(d):
    """Zone che contano nel gioco ma non sono quartieri abitati. None = quartiere normale."""
    if int(d["COD_TIPO_S"] or 0) == TIPO_FITTIZIA:
        return SENZA_DIMORA
    if int(d["COD_ISOLE"] or 0):
        return "Isole Cheradi"
    if int(d["COD_ACQUE"] or 0):
        return "Acque (Mar Piccolo e saline)"
    if int(d["LOC21_ID"] or 0) == LOC_AREA_INDUSTRIALE:
        return "Area industriale"
    if int(d["COD_TIPO_S"] or 0) == TIPO_PORTO:
        return "Porto"
    if int(d["COD_ISAM"] or 0):
        return "Isole amministrative"
    return None


def residenti_sezioni(xlsx):
    """P1 (residenti) per sezione dai file ISTAT «dati per sezioni di censimento»."""
    import openpyxl

    foglio = openpyxl.load_workbook(xlsx, read_only=True).worksheets[0]
    righe = foglio.iter_rows(values_only=True)
    intest = [str(c) for c in next(righe)]
    i_com, i_sez, i_p1 = intest.index("PROCOM"), intest.index("SEZ21_ID"), intest.index("P1")
    return {int(x[i_sez]): int(x[i_p1] or 0) for x in righe if str(x[i_com]).lstrip("0") == str(COMUNE)}


def main(base):
    base = Path(base)
    p1_2021 = residenti_sezioni(base / "sezioni_dati/R16_indicatori_2021_sezioni.xlsx")
    p1_2023 = residenti_sezioni(base / "sezioni_dati/R16_Puglia_2023_sezioni.xlsx")
    s21 = carica(base / "R16_21/SHP/R16_21_WGS84", "SEZ21")
    s01 = carica(base / "R16_01/R16_01_WGS84/R16_01_WGS84", "SEZ")
    poligoni_coorte = {q: unary_union([s01[s][1] for s in lst if s in s01]) for q, lst in COORTE.items()}

    righe = []
    for sez, (d, g) in sorted(s21.items()):
        circ = int(d["COM_ASC1"]) % 1000
        sovr = {q: g.intersection(p).area for q, p in poligoni_coorte.items()}
        q_coorte = max(sovr, key=sovr.get)
        quota = sovr[q_coorte] / g.area if g.area else 0.0
        if quota == 0:
            q_coorte = ""
        zona = zona_speciale(d)
        dubbi = []
        if zona:
            proposto = zona
        elif not q_coorte:
            proposto = None  # deciso sotto, per vicinanza
            dubbi.append("sezione fuori dalle sezioni 2001 della coorte")
        elif q_coorte.startswith("Tamburi") and circ == 3:
            proposto = "Città Vecchia"
        elif q_coorte.startswith("Tamburi") and int(d["LOC21_ID"]) == LOC_LIDO_AZZURRO:
            proposto = "Lido Azzurro"
        else:
            proposto = NOMI[q_coorte]
        decisione = ""
        if not zona and (circ, q_coorte) in DECISIONI:
            proposto, decisione = DECISIONI[(circ, q_coorte)]
        if not zona and q_coorte and quota < 0.8:
            dubbi.append(f"solo il {round(quota * 100)}% dell'area ricade nel quartiere della coorte")
        if not zona and q_coorte and q_coorte not in ATTESI[circ] and not decisione:
            dubbi.append(f"la circoscrizione ufficiale è «{CIRCOSCRIZIONI[circ]}»")
        dubbio = "; ".join(dubbi)
        righe.append(
            dict(
                sez21=sez,
                sez21_id=int(d["SEZ21_ID"]),
                circoscrizione_cod=circ,
                circoscrizione=CIRCOSCRIZIONI[circ],
                quartiere_coorte=q_coorte,
                quota_area_coorte=round(quota, 3),
                quartiere_proposto=proposto,
                confine_dubbio=dubbio,
                decisione=decisione,
                tipo_sezione=int(d["COD_TIPO_S"]),
                tipo_localita=int(d["TIPO_LOC"]),
                localita_id=int(d["LOC21_ID"]),
                residenti_2021=int(d["POP21"]),
                residenti_2023=p1_2023.pop(int(d["SEZ21_ID"]), 0),
                famiglie_2021=int(d["FAM21"]),
                _g=g,
            )
        )

    # Sezioni senza corrispondenza nella coorte: al quartiere proposto più vicino.
    unioni = defaultdict(list)
    for x in righe:
        if x["quartiere_proposto"] and x["quartiere_proposto"] in set(NOMI.values()) | {"Città Vecchia", "Lido Azzurro"}:
            unioni[x["quartiere_proposto"]].append(x["_g"])
    unioni = {k: unary_union(v) for k, v in unioni.items()}
    for x in righe:
        if not x["quartiere_proposto"]:
            x["quartiere_proposto"] = min((g.distance(x["_g"]), q) for q, g in unioni.items())[1]

    # Le due fonti ISTAT del 2021 (basi territoriali e dati per sezione) devono coincidere.
    diversi = [x["sez21"] for x in righe if p1_2021.get(x["sez21_id"], 0) != x["residenti_2021"]]
    print("Sezioni con residenti 2021 diversi tra basi territoriali e dati per sezione:", diversi)
    print("Sezioni 2023 senza sezione 2021 corrispondente:", sorted(p1_2023))

    USCITA.mkdir(parents=True, exist_ok=True)
    campi = [k for k in righe[0] if not k.startswith("_")]
    with open(USCITA / "sezioni_2021.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campi)
        w.writeheader()
        for x in righe:
            w.writerow({k: x[k] for k in campi})

    # Confini in gradi (WGS84), semplificati a ~5 m per tenere il file leggero.
    a_gradi = Transformer.from_crs("EPSG:32632", "EPSG:4326", always_xy=True).transform
    gruppi = defaultdict(list)
    for x in righe:
        gruppi[x["quartiere_proposto"]].append(x)
    features = []
    riepilogo = {}
    for q, xs in sorted(gruppi.items()):
        geom = unary_union([x["_g"] for x in xs]).simplify(5)
        circs = sorted({x["circoscrizione_cod"] for x in xs})
        riepilogo[q] = dict(
            circoscrizioni=circs,
            sezioni=len(xs),
            sezioni_abitate=sum(1 for x in xs if x["residenti_2021"] > 0),
            residenti_2021=sum(x["residenti_2021"] for x in xs),
            residenti_2023=sum(x["residenti_2023"] for x in xs),
            famiglie_2021=sum(x["famiglie_2021"] for x in xs),
            sezioni_confine_dubbio=sum(1 for x in xs if x["confine_dubbio"]),
            residenti_confine_dubbio=sum(x["residenti_2021"] for x in xs if x["confine_dubbio"]),
            sezioni_decise=sum(1 for x in xs if x["decisione"]),
            residenti_decisi=sum(x["residenti_2021"] for x in xs if x["decisione"]),
            superficie_km2=round(in_metri(geom).area / 1e6, 3),
        )
        if q == SENZA_DIMORA:
            continue  # nessun luogo reale: niente confine sulla mappa
        features.append(
            dict(
                type="Feature",
                properties=dict(quartiere=q, circoscrizioni=circs, residenti_2021=riepilogo[q]["residenti_2021"], residenti_2023=riepilogo[q]["residenti_2023"]),
                geometry=mapping(in_gradi(geom, a_gradi)),
            )
        )
    with open(USCITA / "quartieri.geojson", "w", encoding="utf-8") as f:
        json.dump(dict(type="FeatureCollection", features=features), f, ensure_ascii=False)
    quartieri = []
    for q, v in sorted(riepilogo.items(), key=lambda kv: (kv[0] in ZONE, -kv[1]["residenti_2023"])):
        dato = lambda n, fonte: dict(valore=n, stima=False, fonte=fonte)  # noqa: E731
        quartieri.append(
            dict(
                id=ident(q),
                nome=q,
                tipo="senza-luogo" if q == SENZA_DIMORA else "zona" if q in ZONE else "quartiere",
                circoscrizioni=[CIRCOSCRIZIONI[c] for c in v["circoscrizioni"]],
                fonte_confini=["coorte-2016", "istat-basi-2001", "istat-basi-2021", "calcolo-quartieri"]
                if q not in ZONE
                else ["istat-basi-2021", "calcolo-quartieri"],
                sezioni=dato(v["sezioni"], "istat-basi-2021"),
                residenti_2021=dato(v["residenti_2021"], "istat-basi-2021"),
                famiglie_2021=dato(v["famiglie_2021"], "istat-basi-2021"),
                residenti_2023=dato(v["residenti_2023"], "istat-sezioni-2023"),
                superficie_km2=None
                if q == SENZA_DIMORA
                else dict(
                    valore=v["superficie_km2"],
                    stima=True,
                    metodo="area, nel fuso 33, dei poligoni ISTAT 2021 uniti e semplificati a 5 m; esclude il mare aperto",
                    fonte="istat-basi-2021",
                ),
                confine_dubbio=dict(
                    sezioni=v["sezioni_confine_dubbio"],
                    residenti_2021=v["residenti_confine_dubbio"],
                    fonte="calcolo-quartieri",
                ),
                confine_deciso=dict(
                    sezioni=v["sezioni_decise"],
                    residenti_2021=v["residenti_decisi"],
                    fonte="decisione-michele-2026-11-29",
                ),
            )
        )
    with open(USCITA / "quartieri.json", "w", encoding="utf-8") as f:
        json.dump(
            dict(
                versione="2026-11-29",
                descrizione="Quartieri e zone del Comune di Taranto proposti per TARANTO2127. "
                "Regola e confini dubbi in ricerca/dati/quartieri/README.md.",
                fonti=FONTI,
                totali_comune=TOTALI_COMUNE,
                quartieri=quartieri,
            ),
            f,
            ensure_ascii=False,
            indent=2,
        )

    # Controllo incrociato (stampato, non scritto): circoscrizione x quartiere della coorte.
    incrocio = defaultdict(lambda: defaultdict(int))
    for x in righe:
        incrocio[x["circoscrizione"]][x["quartiere_coorte"] or "-"] += x["residenti_2021"]
    print("Residenti 2021 per circoscrizione e quartiere della coorte:")
    for c, v in incrocio.items():
        print(" ", c, dict(v))
    print("Sezioni 2001 non elencate dalla coorte:", sorted(s for s in s01 if not any(s in l for l in COORTE.values())))
    for q, v in riepilogo.items():
        print(f"  {q:32s} {v['residenti_2021']:7d} ab21 {v['residenti_2023']:7d} ab23  {v['sezioni']:4d} sez  dubbie {v['sezioni_confine_dubbio']} ({v['residenti_confine_dubbio']} ab)  decise {v['sezioni_decise']} ({v['residenti_decisi']} ab)  {v['superficie_km2']} km2")
    print("Totale 2021:", sum(v["residenti_2021"] for v in riepilogo.values()), " 2023:", sum(v["residenti_2023"] for v in riepilogo.values()))


if __name__ == "__main__":
    main(sys.argv[1])
