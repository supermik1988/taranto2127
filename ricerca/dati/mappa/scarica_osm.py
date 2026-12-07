"""Scarica da OpenStreetMap (Overpass) i dati grezzi del riquadro della mappa realistica (C3b).

Uso:  python ricerca/dati/mappa/scarica_osm.py "<originali>/osm-c3b"

Il riquadro è diviso in 4 quadranti; per ognuno due richieste: edifici, poi tutto il resto. Un file già
scaricato non si riscarica. Tra due richieste passano almeno 20 secondi; se un server non risponde si prova
il successivo. Identificativo generico, senza nomi né contatti.
"""

import json
import subprocess
import sys
import time
from pathlib import Path

from riquadro import EST, NORD, OVEST, SUD

SERVER = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
          "https://overpass.private.coffee/api/interpreter"]

EDIFICI = "(way[building];relation[building];);out tags geom;"
RESTO = """(
  way[landuse];relation[landuse];
  way[natural];relation[natural];node[natural~"^(peak|bay|cape|rock|stone)$"];
  way[leisure~"^(park|garden|pitch|sports_centre|stadium|nature_reserve|playground|marina)$"];
  relation[leisure~"^(park|garden|nature_reserve)$"];
  way[amenity~"^(parking|grave_yard)$"];relation[amenity~"^(parking|grave_yard)$"];
  way[barrier~"^(wall|hedge)$"];
  way[highway];
  way[railway];
  way[waterway];relation[waterway];
  way[man_made~"^(storage_tank|silo|chimney|tower|water_tower|crane|pipeline|goods_conveyor|pier|breakwater|groyne|bunker_silo|reservoir_covered|wastewater_plant|works|tank)$"];
  node[man_made~"^(storage_tank|silo|chimney|tower|water_tower|crane|mast)$"];
  relation[man_made~"^(pier|breakwater|works|wastewater_plant)$"];
  way[power~"^(plant|substation)$"];
  node[place~"^(city|town|village|suburb|quarter|neighbourhood|hamlet|locality|island|islet)$"];
  way[place~"^(island|islet)$"];relation[place~"^(island|islet)$"];
);out tags geom;"""


def scarica(query, file):
    if file.exists() and file.stat().st_size > 1000:
        print("già scaricato", file.name)
        return
    for giro in range(4):
        for s in SERVER:
            try:
                # curl usa i certificati di Windows (il Python di questa macchina rifiuta quello del server principale)
                tmp = file.with_suffix(".parziale")
                subprocess.run(["curl", "-sS", "-m", "1000", "-A", "data-research-script/1.0", s,
                                "--data-urlencode", "data=" + query, "-o", str(tmp)], check=True)
                dati = tmp.read_bytes()
                tmp.unlink()
                if dati.lstrip().startswith(b"{") and b'"elements"' in dati[:3000]:
                    json.loads(dati)  # deve essere JSON completo
                    file.write_bytes(dati)
                    print("ok", file.name, len(dati) // 1024, "kB da", s)
                    time.sleep(20)
                    return
                print("risposta senza dati da", s, dati[:120])
            except Exception as e:
                print("errore da", s, str(e)[:120])
            time.sleep(20)
    raise SystemExit(f"non riesco a scaricare {file.name}")


def main(cartella):
    cartella = Path(cartella)
    cartella.mkdir(parents=True, exist_ok=True)
    lat_m, lon_m = (SUD + NORD) / 2, (OVEST + EST) / 2
    quadranti = {"so": (SUD, OVEST, lat_m, lon_m), "se": (SUD, lon_m, lat_m, EST),
                 "no": (lat_m, OVEST, NORD, lon_m), "ne": (lat_m, lon_m, NORD, EST)}
    for nome, (s, o, n, e) in quadranti.items():
        testa = f"[out:json][timeout:900][maxsize:1073741824][bbox:{s},{o},{n},{e}];"
        scarica(testa + EDIFICI, cartella / f"edifici-{nome}.json")
        scarica(testa + RESTO, cartella / f"resto-{nome}.json")
    (cartella / "LEGGIMI.txt").write_text(
        f"Dati grezzi di OpenStreetMap, © OpenStreetMap contributors, licenza ODbL 1.0.\n"
        f"Scaricati il {time.strftime('%Y-%m-%d')} con ricerca/dati/mappa/scarica_osm.py.\n"
        f"Riquadro: sud {SUD}, ovest {OVEST}, nord {NORD}, est {EST}, in quattro quadranti.\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
