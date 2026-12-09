"""Carta grezza delle colture (C3b) da Sentinel-2, sulla griglia di 10 m del satellite.

Uso:  python ricerca/dati/mappa/colture.py "<originali>/sentinel-2"

Tre date dello stesso anno agricolo, tutte con le quattro tessere senza nuvole: 8 aprile 2026 (grano verde),
30 maggio 2026, 1 agosto 2026 (campi mietuti, ulivi verdi). Per ogni pixel si calcola l'indice di verde
NDVI = (NIR − rosso) / (NIR + rosso) in ogni data e la luminosità nel visibile; le classi seguono regole
scritte qui sotto (REGOLE), non un modello addestrato. Mare, acque interne, edifici e aree non agricole
vengono da OpenStreetMap (osm/), così un tetto non diventa un campo.

Scrive in ricerca/dati/mappa/colture/: colture.png (un byte per pixel, il codice della classe),
colture.json (legenda, regole, date, conteggi, confronto con OpenStreetMap), anteprima.png.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer

from riquadro import MEZZA_A, MEZZA_L, PROIEZIONE, RIQUADRO, in_gradi
from satellite import item, leggi

PASSO = 10
QUI = Path(__file__).resolve().parent
DATE = {
    "aprile": ["S2C_33TYF_20260408_0_L2A", "S2C_33TXF_20260408_0_L2A", "S2C_33TYE_20260408_0_L2A", "S2C_33TXE_20260408_0_L2A"],
    "maggio": ["S2A_33TYF_20260530_1_L2A", "S2A_33TXF_20260530_0_L2A", "S2A_33TYE_20260530_1_L2A", "S2A_33TXE_20260530_0_L2A"],
    "agosto": ["S2B_33TYF_20260801_0_L2A", "S2B_33TXF_20260801_0_L2A", "S2B_33TYE_20260801_0_L2A", "S2B_33TXE_20260801_0_L2A"],
}
BANDE = {"blue": "blu", "green": "verde", "red": "rosso", "nir": "nir"}
CLASSI = {  # codice: (nome, colore dell'anteprima)
    0: ("mare", (165, 200, 228)),
    1: ("seminativi", (230, 205, 120)),
    2: ("uliveti", (110, 140, 60)),
    3: ("serre", (245, 245, 250)),
    4: ("suolo_nudo", (190, 120, 90)),
    5: ("verde_perenne", (40, 110, 60)),
    6: ("costruito_e_non_agricolo", (150, 150, 155)),
    7: ("acque_interne", (90, 150, 210)),
    8: ("non_classificato", (215, 210, 195)),
}
REGOLE = [
    "mare: superficie di mare di OpenStreetMap (osm/acque.json, tipo «mare»)",
    "acque_interne: acque di OpenStreetMap, oppure acqua nella classificazione della scena (SCL 6) in almeno due date",
    "costruito_e_non_agricolo: edifici, strade principali e aree residenziali, industriali, portuali, ferroviarie, commerciali, militari, cimiteri, parcheggi, cantieri e impianti sportivi di OpenStreetMap",
    "serre: chiare (luminosità nel visibile almeno 0,20 a maggio e ad agosto), bianco-azzurre (blu meno rosso almeno −0,02) e poco verdi (NDVI di agosto sotto 0,25), fuori dalle cave di OpenStreetMap",
    "verde_perenne: NDVI di agosto almeno 0,50 (boschi, macchia folta, colture irrigue, giardini)",
    "seminativi: NDVI di aprile almeno 0,45 e di agosto sotto 0,24 (verde in primavera, secco d'estate)",
    "uliveti: NDVI di agosto tra 0,24 e 0,50 e di maggio almeno 0,25, con terra visibile tra le piante (luminosità di maggio almeno 0,07 e blu meno rosso al massimo −0,04): comprende anche vigneti e frutteti, che a 10 m con queste regole non si separano",
    "suolo_nudo: NDVI sotto 0,30 ad aprile, sotto 0,22 a maggio e sotto 0,20 ad agosto (terra arata o lasciata a riposo tutto l'anno, cave non disegnate)",
    "non_classificato: tutto il resto (prati, incolti, macchia rada, colture con stagioni diverse, casi incerti)",
]
COSTRUITO = {"aree_residenziali", "aree_industriali", "aree_portuali", "aree_ferroviarie", "aree_commerciali",
             "aree_militari", "cimiteri", "parcheggi", "cantieri", "servizi", "sport"}


def griglia():
    colonne, righe = int(np.ceil(2 * MEZZA_L / PASSO)), int(np.ceil(2 * MEZZA_A / PASSO))
    x = -MEZZA_L + PASSO / 2 + PASSO * np.arange(colonne)
    y = MEZZA_A - PASSO / 2 - PASSO * np.arange(righe)
    return colonne, righe, x, y


def disegna(anelli_per_oggetto, colonne, righe, larghezza_linea=None):
    """Riempie (o traccia) forme in metri sulla griglia di 10 m: restituisce una maschera booleana."""
    img = Image.new("1", (colonne, righe), 0)
    d = ImageDraw.Draw(img)
    px = lambda p: ((p[0] + MEZZA_L) / PASSO, (MEZZA_A - p[1]) / PASSO)  # noqa: E731
    for anelli in anelli_per_oggetto:
        if larghezza_linea:
            d.line([px(p) for p in anelli], fill=1, width=larghezza_linea)
            continue
        d.polygon([px(p) for p in anelli[0]], fill=1)
        for buco in anelli[1:]:
            d.polygon([px(p) for p in buco], fill=0)
    return np.array(img, bool)


def main(cartella):
    cartella = Path(cartella)
    colonne, righe, x, y = griglia()
    lon, lat = in_gradi(*np.meshgrid(x, y))
    ndvi, luce, blu, rosso, acqua_scl, nuvola = {}, {}, {}, {}, np.zeros((righe, colonne), np.uint8), {}
    for data, idents in DATE.items():
        b = {k: np.full((righe, colonne), np.nan, np.float32) for k in BANDE}
        scl = np.zeros((righe, colonne), np.uint8)
        coperto = np.zeros((righe, colonne), bool)
        for ident in idents:
            it = item(cartella, ident)
            crs = f"EPSG:{it['properties']['proj:epsg']}" if "proj:epsg" in it["properties"] else it["properties"]["proj:code"]
            ux, uy = Transformer.from_crs(4326, crs, always_xy=True).transform(lon, lat)
            s, dentro_s = leggi(it["assets"]["scl"]["href"], cartella, ident + "-scl", ux, uy, crs)
            nuovo = dentro_s & (s[0] > 0) & ~coperto
            for k in BANDE:
                v, _ = leggi(it["assets"][k]["href"], cartella, f"{ident}-{k}", ux, uy, crs)
                rb = it["assets"][k]["raster:bands"][0]
                # Se l'archivio ha già tolto lo scarto di 1000 (boa_offset_applied), non va tolto di nuovo.
                scarto = 0.0 if it["properties"].get("earthsearch:boa_offset_applied") else rb["offset"]
                b[k][nuovo] = v[0][nuovo] * rb["scale"] + scarto
            scl[nuovo] = s[0][nuovo]
            coperto |= nuovo
        nir, red = b["nir"], b["red"]
        ndvi[data] = (nir - red) / np.maximum(nir + red, 1e-4)
        luce[data] = (b["blue"] + b["green"] + b["red"]) / 3
        blu[data], rosso[data] = b["blue"], b["red"]
        acqua_scl += scl == 6
        nuvola[data] = np.isin(scl, (3, 8, 9, 10)) | ~coperto
        print(data, "pixel coperti", int(coperto.sum()), "nuvole", int(nuvola[data].sum()))

    # Maschere da OpenStreetMap
    carica = lambda n: json.loads((QUI / "osm" / f"{n}.json").read_text(encoding="utf-8"))["oggetti"]  # noqa: E731
    acque = carica("acque")
    mare = disegna([o["pianta"] for o in acque if o["tipo"] == "mare"], colonne, righe)
    acque_osm = disegna([o["pianta"] for o in acque if o["forma"] == "area" and o["tipo"] != "mare"], colonne, righe)
    suolo = carica("suolo")
    costruito = disegna([o["pianta"] for o in carica("edifici")], colonne, righe)
    costruito |= disegna([o["pianta"] for o in suolo if o["classe"] in COSTRUITO], colonne, righe)
    principali = ("motorway", "trunk", "primary", "secondary", "motorway_link", "trunk_link", "primary_link")
    costruito |= disegna([o["punti"] for o in carica("strade") if o["classe"] in principali], colonne, righe, larghezza_linea=2)
    cave = disegna([o["pianta"] for o in suolo if o["classe"] == "cave"], colonne, righe)

    # Regole, dalla meno alla più importante: le ultime sovrascrivono le prime.
    A, M, G = ndvi["aprile"], ndvi["maggio"], ndvi["agosto"]
    classe = np.full((righe, colonne), 8, np.uint8)
    terra_visibile = (luce["maggio"] >= 0.07) & (blu["maggio"] - rosso["maggio"] <= -0.04)
    classe[(G >= 0.24) & (G < 0.50) & (M >= 0.25) & terra_visibile] = 2
    classe[(A >= 0.45) & (G < 0.24)] = 1
    classe[(A < 0.30) & (M < 0.22) & (G < 0.20)] = 4
    classe[G >= 0.50] = 5
    serre = ((luce["maggio"] >= 0.20) & (luce["agosto"] >= 0.20) & (G < 0.25)
             & (blu["maggio"] - rosso["maggio"] >= -0.02) & ~cave)
    classe[serre] = 3
    classe[costruito] = 6
    classe[acque_osm | (acqua_scl >= 2)] = 7
    classe[mare] = 0
    incerti = nuvola["aprile"] & nuvola["agosto"]
    classe[incerti & ~np.isin(classe, (0, 6, 7))] = 8

    uscita = QUI / "colture"
    uscita.mkdir(exist_ok=True)
    Image.fromarray(classe, "L").save(uscita / "colture.png", optimize=True)
    tavolozza = np.array([CLASSI[k][1] for k in range(9)], np.uint8)
    Image.fromarray(tavolozza[classe]).resize((colonne // 2, righe // 2), Image.NEAREST).save(uscita / "anteprima.png", optimize=True)

    conti = {CLASSI[k][0]: int((classe == k).sum()) for k in CLASSI}
    terra = classe.size - conti["mare"]
    # Confronto con le poche colture disegnate in OpenStreetMap: che classe ha la carta dentro quei poligoni?
    confronto = {}
    for nome in ("seminativi", "uliveti", "vigneti", "frutteti", "boschi", "macchia", "serre"):
        m = disegna([o["pianta"] for o in suolo if o["classe"] == nome], colonne, righe)
        if m.sum() < 50:
            continue
        v = classe[m]
        confronto[nome] = dict(pixel=int(m.sum()), **{CLASSI[k][0]: round(100 * float((v == k).mean()), 1) for k in range(1, 9)})
    meta = dict(
        descrizione="Carta grezza delle colture dal satellite, un pixel ogni 10 m, stessa griglia di satellite/satellite.jpg.",
        stima=True,
        metodo="regole sull'indice di verde (NDVI) in tre date e sulla luminosità nel visibile; maschere da OpenStreetMap",
        fonte=dict(nome="Copernicus Sentinel-2 livello 2A, bande B02, B03, B04, B08 (10 m) e classificazione della scena (20 m)",
                   archivio="https://registry.opendata.aws/sentinel-2-l2a-cogs/",
                   scene={d: v for d, v in DATE.items()},
                   altre_fonti="OpenStreetMap (osm/): mare, acque, edifici, strade principali, aree non agricole, cave"),
        nota_licenza="Contains modified Copernicus Sentinel data 2026",
        attribuzione_osm="© OpenStreetMap contributors (ODbL 1.0) per le maschere di mare, acque e aree costruite",
        riquadro=RIQUADRO, proiezione=PROIEZIONE,
        griglia=dict(colonne=colonne, righe=righe, passo_m=PASSO, primo_centro=dict(x=round(float(x[0]), 3), y=round(float(y[0]), 3)),
                     ordine="riga 0 = bordo nord, colonna 0 = bordo ovest"),
        lettura=dict(formato="PNG a 8 bit, un canale: il valore del pixel è il codice della classe",
                     legenda={str(k): v[0] for k, v in CLASSI.items()}, colori_anteprima={v[0]: list(v[1]) for v in CLASSI.values()}),
        regole=REGOLE,
        conteggi=dict(pixel=conti, percentuale_della_terraferma={k: round(100 * v / terra, 1) for k, v in conti.items() if k != "mare"}),
        confronto_con_openstreetmap=dict(
            spiegazione="per ogni classe di uso del suolo disegnata in OpenStreetMap, percentuale dei suoi pixel che la carta mette in ogni classe",
            risultati=confronto),
    )
    (uscita / "colture.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(meta["conteggi"]["percentuale_della_terraferma"], ensure_ascii=False))
    for k, v in confronto.items():
        print(f"  OSM {k:10s} ({v['pixel']} px): " + ", ".join(f"{c} {p}%" for c, p in v.items() if c != "pixel" and p >= 5))


if __name__ == "__main__":
    main(sys.argv[1])
