"""Riquadro e coordinate comuni ai tre dati della mappa realistica (C3b).

Riquadro proposto (motivo in README.md):
  - Comune di Taranto senza le isole amministrative: sud 40,392, ovest 17,099, est 17,390 (ISTAT 2021);
  - Statte: nord 40,575; centro abitato di Crispiano: nord 40,621; isole Cheradi dentro;
  - più circa 3 km di campagna o di mare su ogni lato.

Coordinate: metri dal centro del riquadro, x verso est e y verso nord, con la stessa formula degli script
del gioco (apps/game/scripts/geo-utili.ts): x = (lon - lon0) * 111320 * cos(lat0), y = (lat - lat0) * 110540.
"""

import math

SUD, OVEST, NORD, EST = 40.37, 17.06, 40.645, 17.43
LAT0 = (SUD + NORD) / 2
LON0 = (OVEST + EST) / 2
MX = 111_320 * math.cos(math.radians(LAT0))
MY = 110_540
MEZZA_L = (EST - OVEST) * MX / 2  # metri dal centro al bordo est
MEZZA_A = (NORD - SUD) * MY / 2  # metri dal centro al bordo nord


def in_metri(lon, lat):
    return (lon - LON0) * MX, (lat - LAT0) * MY


def in_gradi(x, y):
    return LON0 + x / MX, LAT0 + y / MY


RIQUADRO = dict(sud=SUD, ovest=OVEST, nord=NORD, est=EST)
PROIEZIONE = dict(
    descrizione="metri dal centro del riquadro, x verso est e y verso nord; stessa formula di apps/game/scripts/geo-utili.ts",
    lat0=round(LAT0, 6), lon0=round(LON0, 6), metri_per_grado_lon=round(MX, 3), metri_per_grado_lat=MY,
    formula="x = (lon - lon0) * metri_per_grado_lon; y = (lat - lat0) * metri_per_grado_lat",
    larghezza=round(MEZZA_L * 2), altezza=round(MEZZA_A * 2),
)
