"""Strati di OpenStreetMap per la mappa realistica (C3b), dall'estratto Geofabrik del Sud Italia.

Uso:  python ricerca/dati/mappa/osm.py "<originali>/osm-c3b/sud-261206.osm.pbf"

Scrive in ricerca/dati/mappa/osm/ un file JSON per strato, in metri dal centro del riquadro (riquadro.py),
con le linee semplificate a 1 m e le coordinate in metri interi:
    edifici.json   piante, tipo, building, piani e altezza quando ci sono
    suolo.json     usi e coperture del suolo, in classi (seminativi, uliveti, vigneti…)
    muretti.json   muretti a secco e siepi, come linee
    strade.json    strade con classe, corsie e larghezza quando ci sono
    ferrovie.json  binari, raccordi e scali
    acque.json     mare (ricavato dalla linea di costa), specchi d'acqua, vasche, corsi d'acqua
    impianti.json  serbatoi, silos, ciminiere, torri, gru, nastri, tubazioni, pontili e moli
    luoghi.json    i soli nomi ammessi: località, quartieri, isole (campo a parte)
    osm.json       fonte, licenza, conteggi e pesi di ogni strato

Nessun nome di persona o di attività: dagli oggetti si tengono solo le chiavi elencate in TIENI.
"""

import gzip
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

import osmium
from shapely import make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

from riquadro import EST, MEZZA_A, MEZZA_L, NORD, OVEST, PROIEZIONE, RIQUADRO, SUD, in_metri

QUI = Path(__file__).resolve().parent / "osm"
TOLLERANZA = 1.0
RETTANGOLO = box(-MEZZA_L, -MEZZA_A, MEZZA_L, MEZZA_A)
MARGINE = 0.01  # gradi, per non perdere oggetti a cavallo del bordo
FONTE = dict(
    nome="OpenStreetMap, estratto Geofabrik «Italia Sud»",
    link="https://download.geofabrik.de/europe/italy/sud.html",
    attribuzione="© OpenStreetMap contributors",
    licenza="Open Database License (ODbL) 1.0, https://www.openstreetmap.org/copyright",
    nota="Gli strati sono un database derivato da OpenStreetMap: restano sotto ODbL 1.0 e vanno citati come «© OpenStreetMap contributors».",
)

# ---------- Classi ----------

TIPO_EDIFICIO = [
    ("casa", {"house", "detached", "semidetached_house", "terrace", "bungalow", "farm", "villa", "cabin"}),
    ("palazzina", {"apartments", "residential", "dormitory", "hotel"}),
    ("industriale", {"industrial", "warehouse", "factory", "manufacture", "hangar", "storage", "depot"}),
    ("impianto", {"storage_tank", "silo", "tank", "transformer_tower", "water_tower", "tower", "chimney", "bunker"}),
    ("commerciale", {"commercial", "retail", "office", "supermarket", "kiosk_store", "mall"}),
    ("chiesa", {"church", "chapel", "cathedral", "religious", "mosque", "temple", "basilica", "shrine"}),
    ("scuola", {"school", "kindergarten", "university", "college"}),
    ("pubblico", {"public", "civic", "government", "hospital", "train_station", "transportation", "fire_station",
                  "military", "sports_hall", "stadium", "sports_centre", "grandstand", "museum", "castle", "fort"}),
    ("agricolo", {"farm_auxiliary", "barn", "stable", "cowshed", "sty", "trullo"}),
    ("serra", {"greenhouse"}),
    ("basso", {"garage", "garages", "shed", "roof", "carport", "hut", "kiosk", "service", "toilets", "bunker_silo"}),
    ("in_costruzione", {"construction"}),
    ("rovina", {"ruins", "collapsed"}),
]
SUOLO = [  # (classe, condizione sui tag); la prima che vale vince
    ("uliveti", lambda t: t.get("landuse") == "orchard" and t.get("trees") == "olive_trees"),
    ("frutteti", lambda t: t.get("landuse") == "orchard"),
    ("vigneti", lambda t: t.get("landuse") == "vineyard"),
    ("serre", lambda t: t.get("landuse") == "greenhouse_horticulture"),
    ("seminativi", lambda t: t.get("landuse") in ("farmland", "plant_nursery")),
    ("aie_e_masserie", lambda t: t.get("landuse") == "farmyard"),
    ("orti", lambda t: t.get("landuse") == "allotments"),
    ("prati", lambda t: t.get("landuse") in ("meadow", "grass", "village_green") or t.get("natural") == "grassland"),
    ("incolti", lambda t: t.get("landuse") in ("greenfield", "brownfield") or t.get("natural") == "heath"),
    ("macchia", lambda t: t.get("natural") == "scrub"),
    ("boschi", lambda t: t.get("landuse") == "forest" or t.get("natural") == "wood"),
    ("cave", lambda t: t.get("landuse") in ("quarry", "landfill")),
    ("cantieri", lambda t: t.get("landuse") == "construction"),
    ("aree_industriali", lambda t: t.get("landuse") == "industrial"),
    ("aree_portuali", lambda t: t.get("landuse") in ("port", "harbour") or t.get("industrial") == "port"),
    ("aree_ferroviarie", lambda t: t.get("landuse") == "railway"),
    ("aree_militari", lambda t: t.get("landuse") == "military"),
    ("aree_commerciali", lambda t: t.get("landuse") in ("commercial", "retail")),
    ("aree_residenziali", lambda t: t.get("landuse") == "residential"),
    ("servizi", lambda t: t.get("landuse") in ("education", "institutional", "religious", "civic_admin")),
    ("cimiteri", lambda t: t.get("landuse") == "cemetery" or t.get("amenity") == "grave_yard"),
    # le riserve naturali sono perimetri di tutela, non una copertura del suolo: classe a parte
    ("aree_protette", lambda t: t.get("leisure") == "nature_reserve" or t.get("boundary") == "protected_area"),
    ("parchi", lambda t: t.get("leisure") in ("park", "garden", "playground") or t.get("landuse") == "recreation_ground"),
    ("sport", lambda t: t.get("leisure") in ("pitch", "sports_centre", "stadium", "marina", "track")),
    ("parcheggi", lambda t: t.get("amenity") == "parking"),
    ("spiagge", lambda t: t.get("natural") in ("beach", "sand", "shingle")),
    ("scogli", lambda t: t.get("natural") in ("bare_rock", "reef", "rock", "scree")),
    ("zone_umide", lambda t: t.get("natural") == "wetland"),
    ("saline", lambda t: t.get("landuse") == "salt_pond"),
]
IMPIANTI = {"storage_tank", "silo", "chimney", "tower", "water_tower", "crane", "pipeline", "goods_conveyor", "pier",
            "breakwater", "groyne", "bunker_silo", "tank", "mast", "reservoir_covered"}
LUOGHI = {"city", "town", "village", "suburb", "quarter", "neighbourhood", "hamlet", "locality", "island", "islet"}
STRADE_ESCLUSE = {"proposed", "construction", "abandoned", "razed", "platform", "bus_stop", "elevator", "corridor"}
FERROVIE = {"rail", "light_rail", "narrow_gauge", "tram", "subway", "disused", "preserved", "funicular"}


def numero(v):
    if v is None:
        return None
    try:
        x = float(str(v).replace(",", ".").split()[0].rstrip("m"))
        return round(x, 1) if math.isfinite(x) and x > 0 else None
    except ValueError:
        return None


def tipo_edificio(b):
    for nome, valori in TIPO_EDIFICIO:
        if b in valori:
            return nome
    return "altro"


def anello(punti):
    return [list(map(round, p)) for p in punti]


def poligoni(geom):
    """Ritaglia sul riquadro, semplifica a 1 m, restituisce [[esterno, buchi…], …] in metri interi."""
    g = make_valid(geom).intersection(RETTANGOLO)
    if g.is_empty:
        return []
    g = g.simplify(TOLLERANZA, preserve_topology=True)
    parti = [g] if g.geom_type == "Polygon" else [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]
    out = []
    for p in parti:
        if p.area < 1:
            continue
        anelli = [anello(p.exterior.coords)] + [anello(i.coords) for i in p.interiors if Polygon(i).area >= 1]
        if len(anelli[0]) >= 4:
            out.append(anelli)
    return out


def linee(geom):
    g = geom.intersection(RETTANGOLO)
    if g.is_empty:
        return []
    g = g.simplify(TOLLERANZA, preserve_topology=False)
    parti = [g] if g.geom_type == "LineString" else [p for p in getattr(g, "geoms", []) if p.geom_type == "LineString"]
    return [anello(p.coords) for p in parti if p.length >= 1 and len(p.coords) >= 2]


def dentro(lons, lats):
    return not (max(lons) < OVEST - MARGINE or min(lons) > EST + MARGINE or max(lats) < SUD - MARGINE or min(lats) > NORD + MARGINE)


def main(pbf):
    strati = defaultdict(list)
    costa = []
    luoghi = []
    chiavi = osmium.filter.KeyFilter("building", "landuse", "natural", "leisure", "amenity", "barrier", "highway",
                                     "railway", "waterway", "man_made", "place", "water", "power", "boundary")
    fp = (osmium.FileProcessor(pbf).with_locations(osmium.index.create_map("flex_mem"))
          .with_areas(chiavi).with_filter(chiavi))
    visti = 0
    for o in fp:
        visti += 1
        t = {k: v for k, v in o.tags}
        if o.is_node():
            if not o.location.valid() or not dentro([o.location.lon], [o.location.lat]):
                continue
            x, y = in_metri(o.location.lon, o.location.lat)
            if not RETTANGOLO.contains(Point(x, y)):
                continue
            if t.get("place") in LUOGHI and t.get("name"):
                luoghi.append(dict(tipo=t["place"], nome=t["name"], x=round(x), y=round(y)))
            elif t.get("man_made") in IMPIANTI:
                strati["impianti"].append(dict(tipo=t["man_made"], forma="punto", altezza=numero(t.get("height")), punto=[round(x), round(y)]))
            continue
        if o.is_area():
            anelli = []
            for est in o.outer_rings():
                lons = [n.lon for n in est]
                lats = [n.lat for n in est]
                if not dentro(lons, lats):
                    continue
                buchi = [[in_metri(n.lon, n.lat) for n in i] for i in o.inner_rings(est)]
                anelli.append(Polygon([in_metri(a, b) for a, b in zip(lons, lats)], buchi))
            if not anelli:
                continue
            geom = unary_union([make_valid(a) for a in anelli])
            ident = o.orig_id()
            if t.get("building") and t["building"] != "no":
                for p in poligoni(geom):
                    strati["edifici"].append(dict(id=ident, tipo=tipo_edificio(t["building"]), building=t["building"],
                                                  piani=numero(t.get("building:levels")), altezza=numero(t.get("height")), pianta=p))
                continue
            classe = next((c for c, f in SUOLO if f(t)), None)
            if classe:
                for p in poligoni(geom):
                    strati["suolo"].append(dict(classe=classe, pianta=p))
            if t.get("natural") == "water" or t.get("landuse") in ("basin", "reservoir"):
                sotto = t.get("water") or t.get("landuse") or "acqua"
                for p in poligoni(geom):
                    strati["acque"].append(dict(tipo=sotto, forma="area", pianta=p))
            if t.get("man_made") in IMPIANTI or t.get("power") in ("plant", "substation"):
                for p in poligoni(geom):
                    strati["impianti"].append(dict(tipo=t.get("man_made") or "centrale_" + t["power"], forma="area",
                                                   altezza=numero(t.get("height")), pianta=p))
            if t.get("place") in ("island", "islet") and t.get("name"):
                c = geom.representative_point()
                if RETTANGOLO.contains(c):
                    luoghi.append(dict(tipo=t["place"], nome=t["name"], x=round(c.x), y=round(c.y)))
            continue
        if o.is_way():
            try:
                lons = [n.lon for n in o.nodes]
                lats = [n.lat for n in o.nodes]
            except osmium.InvalidLocationError:
                continue
            if len(lons) < 2 or not dentro(lons, lats):
                continue
            g = LineString([in_metri(a, b) for a, b in zip(lons, lats)])
            if t.get("natural") == "coastline":
                costa.append(g)
            if t.get("barrier") in ("wall", "hedge"):
                for p in linee(g):
                    strati["muretti"].append(dict(tipo="siepe" if t["barrier"] == "hedge" else "muretto",
                                                  a_secco=t.get("wall") == "dry_stone", punti=p))
            hw = t.get("highway")
            if hw and hw not in STRADE_ESCLUSE and t.get("area") != "yes":
                for p in linee(g):
                    strati["strade"].append(dict(classe=hw, corsie=numero(t.get("lanes")), larghezza=numero(t.get("width")),
                                                 ponte=t.get("bridge") not in (None, "no"), galleria=t.get("tunnel") not in (None, "no"),
                                                 fondo=t.get("surface"), punti=p))
            rw = t.get("railway")
            if rw in FERROVIE:
                servizio = t.get("service")
                for p in linee(g):
                    strati["ferrovie"].append(dict(tipo=rw, raccordo=servizio in ("siding", "spur", "yard", "crossover"),
                                                   servizio=servizio, punti=p))
            ww = t.get("waterway")
            if ww in ("river", "stream", "canal", "ditch", "drain", "tidal_channel"):
                for p in linee(g):
                    strati["acque"].append(dict(tipo=ww, forma="linea", punti=p))
            mm = t.get("man_made")
            if mm in IMPIANTI and not o.is_closed():
                for p in linee(g):
                    strati["impianti"].append(dict(tipo=mm, forma="linea", punti=p))

    # Mare: la linea di costa ha la terra a sinistra. Si poligonizza con il bordo del riquadro e si
    # vota ogni faccia guardando 2 m a destra (mare) e a sinistra (terra) di molti tratti di costa.
    linea = linemerge(unary_union(costa)).intersection(RETTANGOLO)
    facce = list(polygonize(unary_union([linea, RETTANGOLO.exterior])))
    voti = Counter()
    for seg in ([linea] if linea.geom_type == "LineString" else list(linea.geoms)):
        c = list(seg.coords)
        for i in range(0, len(c) - 1, 5):
            (x1, y1), (x2, y2) = c[i], c[i + 1]
            lung = math.hypot(x2 - x1, y2 - y1)
            if lung < 0.5:
                continue
            mx, my, nx, ny = (x1 + x2) / 2, (y1 + y2) / 2, (y2 - y1) / lung * 2, -(x2 - x1) / lung * 2
            for j, f in enumerate(facce):
                if f.contains(Point(mx + nx, my + ny)):
                    voti[j] += 1
                if f.contains(Point(mx - nx, my - ny)):
                    voti[j] -= 1
    mare = unary_union([f for j, f in enumerate(facce) if voti[j] > 0])
    # Il Mar Piccolo in OpenStreetMap è uno specchio d'acqua (natural=water) attaccato al mare, non dentro la
    # linea di costa: ogni specchio d'acqua di oltre 5 km² che tocca il mare entra nel mare.
    seni = []
    for o in list(strati["acque"]):
        if o["forma"] == "area":
            g = Polygon(o["pianta"][0], o["pianta"][1:]).buffer(0)
            if g.area > 5e6 and g.distance(mare) < 50:
                seni.append(g)
                strati["acque"].remove(o)
    if seni:
        mare = unary_union([mare] + seni)
    for p in poligoni(mare):
        strati["acque"].append(dict(tipo="mare", forma="area", pianta=p))
    for p in linee(linea if not linea.is_empty else LineString()):
        strati["acque"].append(dict(tipo="costa", forma="linea", punti=p))

    QUI.mkdir(exist_ok=True)
    meta = dict(fonte=FONTE, riquadro=RIQUADRO, proiezione=PROIEZIONE, semplificazione_m=TOLLERANZA,
                coordinate="metri interi dal centro del riquadro, x verso est e y verso nord", strati={})
    luoghi.sort(key=lambda d: (d["tipo"], d["nome"]))
    strati["luoghi"] = luoghi
    for nome in ("edifici", "suolo", "muretti", "strade", "ferrovie", "acque", "impianti", "luoghi"):
        dati = dict(strato=nome, fonte=FONTE["attribuzione"], licenza=FONTE["licenza"], riquadro=RIQUADRO,
                    proiezione=PROIEZIONE, oggetti=strati[nome])
        testo = json.dumps(dati, ensure_ascii=False, separators=(",", ":"))
        (QUI / f"{nome}.json").write_text(testo, encoding="utf-8")
        compresso = len(gzip.compress(testo.encode("utf-8"), 9))
        sotto = Counter(o.get("tipo") or o.get("classe") for o in strati[nome])
        meta["strati"][nome] = dict(oggetti=len(strati[nome]), byte=len(testo.encode("utf-8")), byte_gzip=compresso,
                                    per_tipo=dict(sotto.most_common()))
        print(f"{nome:10s} {len(strati[nome]):7d} oggetti  {len(testo.encode('utf-8')) / 1e6:6.2f} MB  gzip {compresso / 1e6:5.2f} MB")
    meta["oggetti_letti_dall_estratto"] = visti
    (QUI / "osm.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
