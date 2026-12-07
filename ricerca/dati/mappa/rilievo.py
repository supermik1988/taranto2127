"""Rilievo della mappa realistica (C3b): Copernicus DEM GLO-30 portato sulla griglia del riquadro.

Uso:  python ricerca/dati/mappa/rilievo.py "<originali>/copernicus-dem/Copernicus_DSM_COG_10_N40_00_E017_00_DEM.tif"

Scrive in ricerca/dati/mappa/rilievo/:
    rilievo.png   griglia di quote, PNG a 16 bit in scala di grigi, una cella ogni 30 m
    rilievo.json  come leggerla, fonte, nota di licenza, statistiche
    anteprima.jpg immagine a rilievo ombreggiato, per guardarla

Metodo: per il centro di ogni cella si calcolano longitudine e latitudine con la formula del riquadro
(riquadro.py) e si legge la quota con l'interpolazione bilineare dei quattro punti più vicini del DEM.
"""

import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image

from riquadro import MEZZA_A, MEZZA_L, PROIEZIONE, RIQUADRO, in_gradi

PASSO = 30  # metri
SCARTO = 50.0  # quota_m = valore / 10 - SCARTO
NOTA = ("produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 "
        "provided under COPERNICUS by the European Union and ESA; all rights reserved")
AVVERTENZA = ("The organisations in charge of the Copernicus programme by law or by delegation do not incur any "
              "liability for any use of the Copernicus WorldDEM-30")
QUI = Path(__file__).resolve().parent / "rilievo"


def main(tif):
    colonne = int(np.ceil(2 * MEZZA_L / PASSO))
    righe = int(np.ceil(2 * MEZZA_A / PASSO))
    x = -MEZZA_L + PASSO / 2 + PASSO * np.arange(colonne)
    y = MEZZA_A - PASSO / 2 - PASSO * np.arange(righe)  # riga 0 = bordo nord
    X, Y = np.meshgrid(x, y)
    lon, lat = in_gradi(X, Y)
    with rasterio.open(tif) as d:
        dem = d.read(1).astype(np.float64)
        inv = ~d.transform
        nodata = d.nodata
    c, r = inv * (lon, lat)
    c, r = c - 0.5, r - 0.5  # indice del centro del pixel
    c0, r0 = np.floor(c).astype(int), np.floor(r).astype(int)
    fc, fr = c - c0, r - r0
    q = (dem[r0, c0] * (1 - fc) * (1 - fr) + dem[r0, c0 + 1] * fc * (1 - fr)
         + dem[r0 + 1, c0] * (1 - fc) * fr + dem[r0 + 1, c0 + 1] * fc * fr)
    if nodata is not None and np.any(dem == nodata):
        raise SystemExit("il DEM ha celle senza dato nel riquadro")
    valori = np.round((q + SCARTO) * 10)
    if valori.min() < 0 or valori.max() > 65535:
        raise SystemExit("quote fuori dall'intervallo del PNG")
    QUI.mkdir(exist_ok=True)
    Image.fromarray(valori.astype(np.uint16)).save(QUI / "rilievo.png", optimize=True)

    # Anteprima: rilievo ombreggiato (luce da nord-ovest) e mare in azzurro chiaro.
    gy, gx = np.gradient(q, PASSO)
    luce = np.clip(0.55 + 0.45 * ((-gx + gy) / np.sqrt(2)) * 8, 0, 1)
    tinta = np.clip(q / max(q.max(), 1), 0, 1)
    rgb = np.dstack([0.55 + 0.4 * tinta, 0.6 + 0.25 * tinta, 0.45 + 0.1 * tinta]) * luce[..., None]
    rgb[q <= 0.5] = (0.72, 0.82, 0.9)
    Image.fromarray((rgb * 255).astype(np.uint8)).save(QUI / "anteprima.jpg", quality=85)

    meta = dict(
        descrizione="Quote del terreno sul riquadro della mappa realistica, una cella ogni 30 m.",
        fonte=dict(nome="Copernicus DEM GLO-30 (COP-DEM-GLO-30), tessera N40 E017",
                   link="https://registry.opendata.aws/copernicus-dem/",
                   file="https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N40_00_E017_00_DEM/Copernicus_DSM_COG_10_N40_00_E017_00_DEM.tif",
                   licenza="Licence for Copernicus DEM instance COP-DEM-GLO-30-F, Full, Free & Open",
                   testo_licenza="https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf"),
        nota_licenza=NOTA,
        avvertenza_licenza=AVVERTENZA,
        modifiche="ritaglio sul riquadro, interpolazione bilineare su una griglia di 30 m in coordinate locali, quote arrotondate al decimetro",
        riquadro=RIQUADRO, proiezione=PROIEZIONE,
        griglia=dict(colonne=colonne, righe=righe, passo_m=PASSO,
                     primo_centro=dict(x=round(float(x[0]), 3), y=round(float(y[0]), 3)),
                     ordine="riga 0 = bordo nord, colonna 0 = bordo ovest; il centro della cella (r, c) è "
                            "x = primo_centro.x + 30·c, y = primo_centro.y − 30·r"),
        lettura=dict(formato="PNG 16 bit, un canale", formula="quota in metri = valore / 10 - 50",
                     quota="metri sul livello del mare (geoide EGM2008); è un modello della superficie: "
                           "comprende edifici e alberi alti, non solo il terreno nudo"),
        statistiche=dict(minima_m=round(float(q.min()), 1), massima_m=round(float(q.max()), 1),
                         media_m=round(float(q.mean()), 1), celle_a_quota_zero=int((np.abs(q) < 0.05).sum())),
    )
    (QUI / "rilievo.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(colonne, "x", righe, "celle; quote da", meta["statistiche"]["minima_m"], "a", meta["statistiche"]["massima_m"], "m")


if __name__ == "__main__":
    main(sys.argv[1])
