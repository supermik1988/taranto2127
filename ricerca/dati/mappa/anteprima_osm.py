"""Disegna un'anteprima degli strati di OpenStreetMap (osm/anteprima.png), 1 pixel = 20 m.

Uso:  python ricerca/dati/mappa/anteprima_osm.py
Colori: mare e acque in azzurro, uso del suolo per classe, edifici in grigio scuro, strade in bianco,
ferrovie in viola, muretti in marrone, impianti in rosso. Serve solo a guardare i dati, non è un prodotto.
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw

from riquadro import MEZZA_A, MEZZA_L

QUI = Path(__file__).resolve().parent / "osm"
SCALA = 20
L, A = int(2 * MEZZA_L / SCALA), int(2 * MEZZA_A / SCALA)
COLORI_SUOLO = {
    "seminativi": (232, 214, 150), "uliveti": (150, 170, 90), "vigneti": (180, 150, 190), "frutteti": (170, 200, 120),
    "prati": (200, 230, 160), "incolti": (215, 205, 170), "macchia": (150, 185, 120), "boschi": (90, 140, 80),
    "cave": (200, 190, 180), "aree_industriali": (215, 200, 210), "aree_portuali": (200, 200, 220),
    "aree_residenziali": (225, 220, 215), "aree_militari": (225, 200, 190), "parchi": (170, 220, 150),
    "cimiteri": (180, 200, 180), "spiagge": (245, 235, 190), "scogli": (190, 185, 180), "zone_umide": (150, 200, 200),
    "saline": (200, 220, 235), "parcheggi": (210, 210, 210), "sport": (180, 215, 170),
}


def px(p):
    return (p[0] + MEZZA_L) / SCALA, (MEZZA_A - p[1]) / SCALA


def main():
    img = Image.new("RGB", (L, A), (245, 242, 235))
    d = ImageDraw.Draw(img)
    carica = lambda n: json.loads((QUI / f"{n}.json").read_text(encoding="utf-8"))["oggetti"]  # noqa: E731
    for o in carica("suolo"):
        d.polygon([px(p) for p in o["pianta"][0]], fill=COLORI_SUOLO.get(o["classe"], (225, 225, 220)))
    for o in carica("acque"):
        if o["forma"] == "area":
            d.polygon([px(p) for p in o["pianta"][0]], fill=(160, 200, 230))
            for buco in o["pianta"][1:]:
                d.polygon([px(p) for p in buco], fill=(245, 242, 235))
        elif o["tipo"] != "costa":
            d.line([px(p) for p in o["punti"]], fill=(110, 160, 210), width=1)
    for o in carica("edifici"):
        d.polygon([px(p) for p in o["pianta"][0]], fill=(90, 90, 95))
    for o in carica("strade"):
        larg = 2 if o["classe"] in ("motorway", "trunk", "primary") else 1
        d.line([px(p) for p in o["punti"]], fill=(255, 255, 255) if larg == 1 else (250, 220, 120), width=larg)
    for o in carica("ferrovie"):
        d.line([px(p) for p in o["punti"]], fill=(130, 80, 150), width=1)
    for o in carica("muretti"):
        d.line([px(p) for p in o["punti"]], fill=(140, 100, 60), width=1)
    for o in carica("impianti"):
        if o["forma"] == "punto":
            x, y = px(o["punto"])
            d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=(200, 50, 50))
        elif o["forma"] == "linea":
            d.line([px(p) for p in o["punti"]], fill=(200, 50, 50), width=1)
        else:
            d.polygon([px(p) for p in o["pianta"][0]], outline=(200, 50, 50))
    img.save(QUI / "anteprima.png", optimize=True)
    print(L, "x", A)


if __name__ == "__main__":
    main()
