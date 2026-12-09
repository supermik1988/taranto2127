"""Altezze stimate degli edifici (C3b), per tipo e per zona. Decisione dell'architetto: stime dichiarate.

Uso:  python ricerca/dati/mappa/altezze.py "<originali>/istat"

Per ogni edificio di osm/edifici.json, in quest'ordine:
  1. «osm_altezza»: l'altezza scritta in OpenStreetMap (height);
  2. «osm_piani»: i piani scritti in OpenStreetMap (building:levels) × 3,2 m, come lo script del gioco;
  3. «censimento_2011» (abitazioni: tipo casa, palazzina o edificio generico di almeno 30 m²): nella sezione di
     censimento ISTAT 2011 dell'edificio si conoscono quanti edifici residenziali hanno 1, 2, 3 e 4 o più piani
     (variabili E17-E20). Gli edifici di OSM della sezione, ordinati per superficie, ricevono i piani in
     proporzione a quei conteggi: i più grandi i più alti. «4 o più» diventa 5 piani, o 7 se la pianta supera
     i 400 m² (stima dichiarata). Altezza = piani × 3,2 m;
  4. «tipo»: un valore per tipo di edificio (TIPO qui sotto), stima dichiarata senza fonte, usato per edifici
     non residenziali e per quelli in sezioni senza dati.

Scrive ricerca/dati/mappa/osm/altezze.json: per ogni identificativo OSM l'altezza in metri e il metodo.
"""

import csv
import io
import json
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapefile
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import Point, Polygon, shape

from riquadro import RIQUADRO, PROIEZIONE, in_gradi

QUI = Path(__file__).resolve().parent / "osm"
METRI_PER_PIANO = 3.2
TIPO = {  # metri, stima dichiarata
    "casa": 6.4, "palazzina": 16.0, "altro": 6.4, "basso": 3.0, "industriale": 10.0, "impianto": 15.0,
    "commerciale": 7.0, "chiesa": 15.0, "scuola": 10.0, "pubblico": 10.0, "agricolo": 5.0, "serra": 4.0,
    "in_costruzione": 6.0, "rovina": 4.0,
}
ABITAZIONI = {"casa", "palazzina", "altro"}


def main(istat):
    istat = Path(istat)
    edifici = json.loads((QUI / "edifici.json").read_text(encoding="utf-8"))["oggetti"]
    # Una sola altezza per identificativo: le parti di un multipoligono si sommano in superficie.
    per_id = {}
    for e in edifici:
        p = Polygon(e["pianta"][0], e["pianta"][1:])
        d = per_id.setdefault(e["id"], dict(e=e, area=0.0, centro=p.representative_point()))
        d["area"] += p.area

    # Sezioni 2011 (UTM 32 N) e numero di edifici residenziali per piani.
    lettore = shapefile.Reader(str(istat / "R16_11/R16_11_WGS84/R16_11_WGS84"), encoding="latin1")
    campi = [c[0] for c in lettore.fields[1:]]
    sezioni, geom = [], []
    for s in lettore.iterShapeRecords():
        d = dict(zip(campi, s.record))
        sezioni.append(int(d["SEZ2011"]))
        geom.append(shape(s.shape.__geo_interface__))
    albero = STRtree(geom)
    piani_sez = {}
    with zipfile.ZipFile(istat / "sezioni_dati/dati-cpa_2011.zip") as z:
        with z.open("Sezioni di Censimento/R16_indicatori_2011_sezioni.csv") as f:
            for r in csv.DictReader(io.TextIOWrapper(f, encoding="latin1"), delimiter=";"):
                conta = [int(r[k] or 0) for k in ("E17", "E18", "E19", "E20")]
                if sum(conta):
                    piani_sez[int(r["SEZ2011"])] = conta

    a_utm = Transformer.from_crs(4326, 32632, always_xy=True).transform
    ids = list(per_id)
    lon, lat = in_gradi(np.array([per_id[i]["centro"].x for i in ids]), np.array([per_id[i]["centro"].y for i in ids]))
    ux, uy = a_utm(lon, lat)
    punti = [Point(a, b) for a, b in zip(ux, uy)]
    trovati = albero.query(punti, predicate="within")
    sezione_di = {ids[i]: sezioni[j] for i, j in zip(*trovati)}

    altezze, metodo = {}, {}
    candidati = defaultdict(list)
    for i, d in per_id.items():
        e = d["e"]
        if e["altezza"]:
            altezze[i], metodo[i] = e["altezza"], "osm_altezza"
        elif e["piani"]:
            altezze[i], metodo[i] = round(e["piani"] * METRI_PER_PIANO, 1), "osm_piani"
        elif e["tipo"] in ABITAZIONI and d["area"] >= 30 and sezione_di.get(i) in piani_sez:
            candidati[sezione_di[i]].append(i)
        else:
            altezze[i], metodo[i] = TIPO.get(e["tipo"], 6.0), "tipo"
            if e["tipo"] == "industriale" and d["area"] > 2000:
                altezze[i] = 15.0
    for sez, lista in candidati.items():
        conta = np.array(piani_sez[sez], float)
        quote = np.cumsum(conta / conta.sum())
        lista.sort(key=lambda i: per_id[i]["area"])
        for k, i in enumerate(lista):
            posto = (k + 0.5) / len(lista)
            classe = int(np.searchsorted(quote, posto))
            piani = [1, 2, 3, 7 if per_id[i]["area"] > 400 else 5][min(classe, 3)]
            altezze[i], metodo[i] = round(piani * METRI_PER_PIANO, 1), "censimento_2011"

    uscita = dict(
        descrizione="Altezza stimata di ogni edificio di edifici.json, per identificativo OpenStreetMap.",
        stima=True,
        metodi={
            "osm_altezza": "altezza scritta in OpenStreetMap (height)",
            "osm_piani": f"piani scritti in OpenStreetMap × {METRI_PER_PIANO} m",
            "censimento_2011": "piani delle abitazioni dalla sezione di censimento ISTAT 2011 (edifici residenziali con 1, 2, 3, 4 o più piani), "
                               f"assegnati agli edifici della sezione in ordine di superficie; «4 o più» = 5 piani, 7 sopra i 400 m² di pianta; × {METRI_PER_PIANO} m",
            "tipo": "valore fisso per tipo di edificio, stima dichiarata senza fonte: " + ", ".join(f"{k} {v} m" for k, v in TIPO.items())
                    + "; industriale oltre 2.000 m² di pianta 15 m",
        },
        fonti=dict(osm="© OpenStreetMap contributors (ODbL 1.0)",
                   istat="ISTAT, Censimento 2011, dati per sezione di censimento (E17-E20) e basi territoriali 2011, CC BY 4.0, "
                         "https://www.istat.it/storage/cartografia/variabili-censuarie/dati-cpa_2011.zip"),
        riquadro=RIQUADRO, proiezione=PROIEZIONE,
        conteggi=dict(Counter(metodo.values())),
        formato="altezze: identificativo OSM → [altezza in metri, metodo]",
        altezze={str(i): [altezze[i], metodo[i]] for i in sorted(altezze)},
    )
    testo = json.dumps(uscita, ensure_ascii=False, separators=(",", ":"))
    (QUI / "altezze.json").write_text(testo, encoding="utf-8")
    h = np.array([v for v in altezze.values()])
    print(len(altezze), "edifici;", dict(Counter(metodo.values())), "; altezza mediana", np.median(h), "m; massima", h.max(),
          "m;", round(len(testo.encode()) / 1e6, 2), "MB")


if __name__ == "__main__":
    main(sys.argv[1])
