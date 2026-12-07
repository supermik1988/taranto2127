"""Colore del terreno dal satellite (C3b): Sentinel-2 L2A, colori naturali a 10 m, sul riquadro della mappa.

Uso:  python ricerca/dati/mappa/satellite.py "<originali>/sentinel-2" S2A_33TXE_20260530_0_L2A [altri id della stessa data]

Per ogni scena legge dall'archivio pubblico su AWS (Element 84, catalogo STAC, senza account) solo la parte
che serve dell'immagine «visual» (TCI: rosso, verde, blu a 10 m) e dello strato di classificazione «scl»
(20 m), poi porta tutto sulla griglia del riquadro a 10 m (stesse coordinate di riquadro.py).
Le risposte del catalogo e le porzioni lette restano in <originali>/sentinel-2/.

Scrive in ricerca/dati/mappa/satellite/: satellite.jpg, satellite.json, anteprima.jpg.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.windows import from_bounds

from riquadro import EST, MEZZA_A, MEZZA_L, NORD, OVEST, PROIEZIONE, RIQUADRO, SUD, in_gradi

PASSO = 10
STAC = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/"
QUI = Path(__file__).resolve().parent / "satellite"
NUVOLE = {3: "ombra di nuvola", 8: "nuvola media", 9: "nuvola alta", 10: "cirro"}


def item(cartella, ident):
    f = cartella / f"{ident}.json"
    if not f.exists():
        subprocess.run(["curl", "-sS", "-m", "120", "-A", "data-research-script/1.0", "-o", str(f), STAC + ident], check=True)
    return json.loads(f.read_text(encoding="utf-8"))


def leggi(href, cartella, nome, utm_x, utm_y, crs):
    """Legge la finestra del riquadro (con margine) e la salva; poi campiona nei punti utm_x, utm_y."""
    copia = cartella / f"{nome}.tif"
    if not copia.exists():
        with rasterio.open(href) as d:
            t = Transformer.from_crs(4326, d.crs, always_xy=True).transform
            xs, ys = t([OVEST, EST, OVEST, EST], [SUD, SUD, NORD, NORD])
            w = from_bounds(min(xs) - 200, min(ys) - 200, max(xs) + 200, max(ys) + 200, d.transform)
            w = w.intersection(rasterio.windows.Window(0, 0, d.width, d.height)).round_offsets().round_lengths()
            a = d.read(window=w)
            prof = d.profile | dict(width=a.shape[2], height=a.shape[1], transform=d.window_transform(w),
                                   driver="GTiff", compress="deflate", tiled=False)
            prof.pop("blockxsize", None)
            prof.pop("blockysize", None)
            with rasterio.open(copia, "w", **prof) as o:
                o.write(a)
    with rasterio.open(copia) as d:
        assert str(d.crs) == str(crs)
        a = d.read()
        c, r = ~d.transform * (utm_x, utm_y)
        c, r = np.floor(c).astype(int), np.floor(r).astype(int)
        dentro = (c >= 0) & (r >= 0) & (c < d.width) & (r < d.height)
        out = np.zeros((a.shape[0],) + utm_x.shape, a.dtype)
        out[:, dentro] = a[:, r[dentro], c[dentro]]
        return out, dentro


def main(cartella, *idents):
    cartella = Path(cartella)
    cartella.mkdir(parents=True, exist_ok=True)
    colonne, righe = int(np.ceil(2 * MEZZA_L / PASSO)), int(np.ceil(2 * MEZZA_A / PASSO))
    x = -MEZZA_L + PASSO / 2 + PASSO * np.arange(colonne)
    y = MEZZA_A - PASSO / 2 - PASSO * np.arange(righe)
    lon, lat = in_gradi(*np.meshgrid(x, y))
    rgb = np.zeros((3, righe, colonne), np.uint8)
    scl = np.zeros((righe, colonne), np.uint8)
    coperto = np.zeros((righe, colonne), bool)
    scene = []
    for ident in idents:
        it = item(cartella, ident)
        crs = f"EPSG:{it['properties']['proj:epsg']}" if "proj:epsg" in it["properties"] else it["properties"]["proj:code"]
        ux, uy = Transformer.from_crs(4326, crs, always_xy=True).transform(lon, lat)
        v, dentro = leggi(it["assets"]["visual"]["href"], cartella, ident + "-visual", ux, uy, crs)
        s, _ = leggi(it["assets"]["scl"]["href"], cartella, ident + "-scl", ux, uy, crs)
        valido = dentro & (v.sum(0) > 0) & ~coperto  # la prima scena che copre il punto vince
        rgb[:, valido] = v[:, valido]
        scl[valido] = s[0][valido]
        coperto |= valido
        scene.append(dict(id=ident, data=it["properties"]["datetime"], nuvole_tessera_pct=it["properties"]["eo:cloud_cover"],
                          piastrella=it["properties"].get("grid:code"), pixel_usati=int(valido.sum())))
    if not coperto.all():
        raise SystemExit(f"{(~coperto).sum()} pixel senza immagine: aggiungere una scena")

    # Correzione del colore: stesso allungamento lineare per i tre canali (non cambia le tinte), tra il
    # percentile 0,5 e 99,5 della terraferma, poi una leggera curva di luminosità (gamma 0,9).
    terra = (scl != 6) & (scl != 0)  # 6 = acqua nella classificazione della scena
    basso, alto = np.percentile(rgb[:, terra], [0.5, 99.5])
    corretto = np.clip((rgb.astype(np.float32) - basso) / (alto - basso), 0, 1) ** 0.9
    img = np.moveaxis((corretto * 255).round().astype(np.uint8), 0, -1)
    QUI.mkdir(exist_ok=True)
    Image.fromarray(img).save(QUI / "satellite.jpg", quality=88, optimize=True, progressive=True)
    Image.fromarray(img).resize((colonne // 4, righe // 4), Image.LANCZOS).save(QUI / "anteprima.jpg", quality=85)

    conta = {NUVOLE[k]: int((scl == k).sum()) for k in NUVOLE}
    anno = scene[0]["data"][:4]
    meta = dict(
        descrizione="Colore del terreno dal satellite sul riquadro della mappa realistica, un pixel ogni 10 m.",
        fonte=dict(nome="Copernicus Sentinel-2, livello 2A (riflettanza al suolo), immagine a colori naturali (TCI)",
                   archivio="https://registry.opendata.aws/sentinel-2-l2a-cogs/", catalogo=STAC, scene=scene,
                   licenza="dati Copernicus Sentinel: accesso libero, completo e aperto (Regolamento delegato UE 1159/2013)"),
        nota_licenza=f"Contains modified Copernicus Sentinel data {anno}",
        riquadro=RIQUADRO, proiezione=PROIEZIONE,
        griglia=dict(colonne=colonne, righe=righe, passo_m=PASSO,
                     primo_centro=dict(x=round(float(x[0]), 3), y=round(float(y[0]), 3)),
                     ordine="riga 0 = bordo nord, colonna 0 = bordo ovest"),
        ricampionamento="pixel più vicino dell'immagine originale (UTM 33 N) per ogni centro della griglia",
        correzione_colore=dict(metodo="allungamento lineare uguale per i tre canali tra i percentili 0,5 e 99,5 della terraferma, poi gamma 0,9",
                               valori_originali=dict(basso=float(basso), alto=float(alto))),
        nuvole_nel_riquadro=dict(pixel=conta, percentuale=round(100 * sum(conta.values()) / scl.size, 3),
                                 fonte="strato di classificazione della scena (SCL) a 20 m"),
    )
    (QUI / "satellite.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(colonne, "x", righe, "pixel; nuvole e ombre nel riquadro:", meta["nuvole_nel_riquadro"]["percentuale"], "%", conta)


if __name__ == "__main__":
    main(*sys.argv[1:])
