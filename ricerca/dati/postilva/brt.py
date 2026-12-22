"""Bus rapido (BRT) di Taranto -> brt.json: percorso, costi e date da documenti ufficiali, fermate da Postilva.

Uso:  python -I -X utf8 ricerca/dati/postilva/brt.py "<cartella degli originali>"

Il tracciato viene dal portale del Comune «Cantiere trasparente BRT» (variabile linesData della pagina iniziale).
Il disegno ufficiale contiene i due sensi di marcia: qui si ricava un asse per linea (il cammino più breve da un
capolinea all'altro lungo il disegno) e, a parte, i tratti in cui l'altro senso passa per vie diverse.
Le fermate vengono dal rilievo di Postilva (diritti riservati), usate con il permesso dell'associazione riferito da Michele.
"""
import heapq, html, json, math, re, sys
from pathlib import Path
from shapely.geometry import LineString, Point, shape
from shapely.ops import linemerge, transform, unary_union

ORIG = Path(sys.argv[1]) / "postilva/2026-12/brt/ufficiali"
QUI = Path(__file__).resolve().parent
CONSULTATO = "2026-12-22"
K = 111195.0
C = math.cos(math.radians(40.47))
SEMPLIFICA_M = 4      # scarto massimo della linea semplificata
AGGANCIO_M = 1.5      # due estremi più vicini di così sono lo stesso incrocio
VARIANTE_M = 30       # l'altro senso è «su un'altra via» oltre questa distanza
VARIANTE_MIN_M = 150  # tratti più corti: rotatorie e spartitraffico, non si segnano

metri = lambda x, y, z=None: (x * K * C, y * K)
gradi = lambda x, y, z=None: (x / K / C, y / K)

# capolinea letti sul disegno ufficiale (lon, lat)
CAPOLINEA = {
    "paolo-vi": (17.2792, 40.5358), "cimino": (17.3004, 40.4656), "tamburi": (17.2243, 40.4916),
    "talsano": (17.2622, 40.3978), "lago-di-levico": (17.2823, 40.4520),
}
LINEE = [
    ("rossa", "Linea Rossa: Paolo VI – Cimino", "rossa.kmz", "paolo-vi", "cimino"),
    ("blu-talsano", "Linea Blu, ramo A: Tamburi – Talsano", "blu.kmz", "tamburi", "talsano"),
    ("blu-lago-di-levico", "Linea Blu, ramo B: Tamburi – via Lago di Levico", "blu.kmz", "tamburi", "lago-di-levico"),
]

pagina = (ORIG / "cantiere-home.html").read_text(encoding="utf-8")
disegno = json.JSONDecoder().raw_decode(pagina[pagina.index("linesData = ") + 12:])[0]
quartieri = [(f["properties"]["quartiere"], transform(metri, shape(f["geometry"])))
             for f in json.loads((QUI.parent / "quartieri/quartieri.geojson").read_text(encoding="utf-8"))["features"]]


def grafo(file):
    tratti = unary_union([LineString([metri(q["lng"], q["lat"]) for q in l["path"]])
                          for l in disegno if l["filename"] == file and len(l["path"]) > 1])
    nodi, celle, archi = [], {}, {}

    def nodo(p):
        cx, cy = int(p[0] // AGGANCIO_M), int(p[1] // AGGANCIO_M)
        for i in range(cx - 1, cx + 2):
            for j in range(cy - 1, cy + 2):
                for n in celle.get((i, j), []):
                    if math.dist(nodi[n], p) <= AGGANCIO_M:
                        return n
        nodi.append(p)
        celle.setdefault((cx, cy), []).append(len(nodi) - 1)
        return len(nodi) - 1

    for g in tratti.geoms:
        n = [nodo(p) for p in g.coords]
        for a, b in zip(n, n[1:]):
            if a != b:
                archi.setdefault(a, {})[b] = archi.setdefault(b, {})[a] = math.dist(nodi[a], nodi[b])
    return nodi, archi


def cammino(nodi, archi, da, a, evita=None):
    vicino = lambda c: min(range(len(nodi)), key=lambda n: math.dist(nodi[n], metri(*CAPOLINEA[c])))
    da, a = vicino(da), vicino(a)
    costo, prima, coda = {da: 0.0}, {}, [(0.0, da)]
    while coda:
        c, n = heapq.heappop(coda)
        if n == a:
            break
        if c > costo[n]:
            continue
        for m, d in archi[n].items():
            if evita is not None and evita.contains(Point(nodi[m])):
                d *= 3
            if c + d < costo.get(m, math.inf):
                costo[m], prima[m] = c + d, n
                heapq.heappush(coda, (c + d, m))
    assert a in costo, "il disegno non collega i due capolinea"
    via = [a]
    while via[-1] != da:
        via.append(prima[via[-1]])
    return LineString([nodi[n] for n in reversed(via)])


punti = lambda l: [[round(v, 6) for v in gradi(*p)] for p in l.simplify(SEMPLIFICA_M).coords]
linee = []
for id_, nome, file, da, a in LINEE:
    nodi, archi = grafo(file)
    asse = cammino(nodi, archi, da, a)
    altro = cammino(nodi, archi, da, a, asse.buffer(3))
    resto = altro.difference(asse.buffer(VARIANTE_M))
    pezzi = [g for g in getattr(resto, "geoms", [resto]) if g.length >= VARIANTE_MIN_M]
    lunghezze = {n: asse.intersection(g).length for n, g in quartieri}
    fuori = asse.length - sum(lunghezze.values())
    linee.append(dict(
        id=id_, nome=nome, lunghezza_asse_km=round(asse.length / 1000, 1),
        km_per_quartiere={n: round(v / 1000, 1) for n, v in sorted(lunghezze.items(), key=lambda x: -x[1]) if v >= 50},
        km_fuori_dai_quartieri=round(fuori / 1000, 1),
        asse=punti(asse), altro_senso_su_altre_vie=[punti(g) for g in pezzi]))

# --- Fermate: rilievo di Postilva. Si prendono posizione, via, linee e stato; niente foto né note libere. ---
sito = (ORIG.parent / "home.html").read_text(encoding="utf-8")
rilevate = json.JSONDecoder().raw_decode(sito[sito.index("var D = ") + 8:])[0]["f"]
blocco = sito[sito.index("var DUB = [") + 11:]
segnalate = [dict(p=[float(m[1]), float(m[2])], s=m[3], t=m[4], vr=m[5], vb=m[6]) for m in re.finditer(
    r"\{ p: \[([\d.]+), ([\d.]+)\], s: '([^']*)', t: '([^']*)', l: '\w+', vr: '(\w*)', vb: '(\w*)'", blocco[:blocco.index("]," + " dub")])]
assert len(rilevate) == 98 and len(segnalate) == 5, (len(rilevate), len(segnalate))
tutto = {n: unary_union([LineString([metri(q["lng"], q["lat"]) for q in l["path"]]) for l in disegno if l["filename"] == n and len(l["path"]) > 1])
         for n in ("rossa.kmz", "blu.kmz")}
VIE = {"Porte dello Jonio": "Parcheggio di un centro commerciale"}  # niente nomi di aziende
DUBBI = re.compile(r"deduciamo|deduzione|ricostruzione|robabilmente|Forse|non sappiamo")
SENSI = {"": None, "A": "andata", "R": "ritorno", "AR": "andata e ritorno"}


def fermata(id_, x, vista):
    p = Point(metri(x["p"][1], x["p"][0]))
    q = min(quartieri, key=lambda ng: ng[1].distance(p))
    linee_ = {n: SENSI[x[k]] for n, k in (("rossa", "vr"), ("blu", "vb")) if x[k]}
    return dict(id=id_, posizione=[x["p"][1], x["p"][0]], via=VIE.get(x["s"], x["s"]), dove=x["t"], linee=linee_, quartiere=q[0],
                capolinea="C" in x.get("k", []), vista_sul_posto=vista,
                posizione_stimata=not vista or "stimata" in x.get("a", ""),
                linea_o_senso_da_confermare=not vista or bool(DUBBI.search(x.get("a", ""))),
                stato=x["st"].split(" · ")[0] if vista else "segnalata da lettori, da verificare",
                rilevata=x.get("g"), metri_dal_percorso_ufficiale=round(min(tutto[n + ".kmz"].distance(p) for n in linee_)))


fermate = [fermata(f"p{k}", x, True) for k, x in rilevate.items()] + [fermata(f"s{i + 1}", x, False) for i, x in enumerate(segnalate)]

righe = re.sub(r"<(script|style).*?</\1>", " ", (ORIG / "elenco-cantieri.html").read_text(encoding="utf-8"), flags=re.S)
righe = [re.sub(r"\s+", " ", r).strip() for r in html.unescape(re.sub(r"<[^>]+>", "\n", righe)).splitlines()]
MESI = {m: i + 1 for i, m in enumerate("gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split())}
iso = lambda g, m, a: f"{a}-{MESI[m]:02d}-{int(g):02d}"
testo = " ".join(r for r in righe if r)
periodi = [(iso(*m[:3]), iso(*m[3:])) for m in re.findall(r"dal (\d+) (\w+) (20\d\d) al (\d+) (\w+) (20\d\d)", testo)]
assert len(periodi) > 50 and all(a <= b for a, b in periodi)

fonti = [
    dict(id=1, ente="Comune di Taranto", titolo="Cantiere trasparente BRT: mappa del percorso ed elenco dei cantieri", data="consultato il 22/12/2026",
         link="https://cantieretrasparentebrt-taranto.it/", licenza="non indicata sul sito", robots="permesso, tranne /wp-admin/"),
    dict(id=2, ente="Ministero delle infrastrutture e della mobilità sostenibili", titolo="Decreto n. 448 del 16/11/2021, articolo 3 e allegati 1 e 2", data="2021-11-16",
         link="https://cabinoviametropolitana.comune.trieste.it/wp-content/uploads/2023/05/M_INFR.GABINETTO.REG_DECRETI_R_.0000448.16-11-2021.pdf", licenza="atto ufficiale"),
    dict(id=3, ente="Ministero delle infrastrutture e della mobilità sostenibili", titolo="Decreto direttoriale n. 258 del 07/09/2022, allegati", data="2022-09-07",
         link="https://mit.gov.it/nfsmitgov/files/media/normativa/2022-10/DD%20258%207.09.2022.pdf", licenza="atto ufficiale"),
    dict(id=4, ente="Comune di Taranto", titolo="Avviso di aggiudicazione 6582-2021 (Gazzetta europea, S 5/2021): progettazione delle due linee", data="2021-01-08",
         link="https://ted.europa.eu/en/notice/006582-2021/pdf", licenza="riuso libero con citazione (Unione europea)"),
    dict(id=5, ente="Comune di Taranto", titolo="Presentazione pubblica del BRT, 29/10/2024", data="2024-10-29",
         link="https://autobusweb.com/wp-content/uploads/2024/10/Comune-di-Taranto_presentazione_29_10_2024.pdf", licenza="non indicata"),
    dict(id=6, ente="Comune di Taranto", titolo="Rete BRT, istituito un tavolo permanente per monitorare l'avanzamento dei lavori", data="2025-02",
         link="https://www.comune.taranto.it/it/news/rete-brt-istituito-un-tavolo-permanente-per-monitorare-lavanzamento-dei-lavori", licenza="non indicata"),
    dict(id=7, ente="Azienda comunale dei trasporti", titolo="Comunicato sui 16 cantieri aperti", data="2026-01-31", link=None,
         nota="l'indirizzo contiene il nome dell'azienda: sta nella copia grezza, fuori da Git", licenza="non indicata"),
    dict(id=8, ente="Comune di Taranto, riportato da un giornale", titolo="BRT, completati i lavori principali", data="2026-06-30",
         link="https://www.cosmopolis.media/primo-piano/brt-completati-i-lavori-principali-il-progetto-entra-nella-fase-conclusiva/segreteria-di-redazione/",
         nota="comunicato del Comune letto su un giornale: l'originale non l'ho trovato", licenza="citazione di un dato"),
    dict(id=9, ente="Comune di Taranto", titolo="DUP 2026-2028, delibera di Consiglio n. 30 del 17/03/2026", data="2026-03-17",
         link="https://taranto.trasparenza-valutazione-merito.it/web/trasparenza/papca-ap/-/papca/display/5250181", licenza="atto ufficiale"),
]
f = lambda valore, unita, cosa, *n, **k: dict(valore=valore, unita=unita, cosa=cosa, fonti=list(n), **k)
uscita = dict(
    titolo="Bus rapido di Taranto (BRT): percorso, costi e tempi reali", consultato=CONSULTATO,
    sistema="EPSG:4326, punti [longitudine, latitudine]",
    modifiche=f"asse ricavato dal disegno ufficiale dei due sensi di marcia, semplificato con uno scarto massimo di {SEMPLIFICA_M} m",
    linee=linee,
    fermate=dict(
        elenco=fermate,
        fonte="Postilva, osservatorio sul BRT di Taranto, https://brt.postilva.it/ (ultimo giro: 13 dicembre 2026)",
        licenza="tutti i diritti riservati; dati usati con il permesso dell'associazione, riferito da Michele il 22 dicembre 2026. "
                "Non sono coperti dalla licenza aperta del progetto: chi vuole riusarli deve chiedere a Postilva",
        modifiche="estratti: aggiunti il nostro quartiere e la distanza dal percorso ufficiale; tolte foto e note",
        nota="rilievo indipendente, non un elenco ufficiale: il servizio non è ancora partito",
        numeri_ufficiali={"rossa": 72, "blu-talsano": 84, "blu-lago-di-levico": 46}, fonti=[5],
        nota_numeri="il Comune dichiara circa 160 fermate in tutto; il suo modo di contarle non è spiegato"),
    costi=[
        f(134558977.17, "€", "Linea Rossa, costo ammissibile e finanziamento", 2, 3),
        f(130000000, "€", "Linea Blu, costo ammissibile e finanziamento", 2, 3),
        f(300000000, "€", "investimento totale dichiarato dal Comune, cifra tonda", 5, 6, circa=True),
        f(1995425.27, "€", "progetto di fattibilità e definitivo delle due linee e del deposito, IVA esclusa", 4),
        f(9500000, "€", "collegamento previsto tra Linea Rossa e nuovo ospedale, con 2 autobus", 9),
    ],
    numeri=[
        f(66, "autobus", "elettrici, 18 metri, 130 passeggeri", 5, 7),
        f(54000, "m²", "deposito e officina", 5, 7, circa=True),
        f(5, "minuti", "attesa nelle ore di punta su ogni linea; 10 nelle altre ore; 2,5 nel tratto comune", 5),
        f(17, "km/h", "velocità minima prevista", 5),
        f(26.5, "km", "Linea Rossa secondo il Ministero", 2, 3), f(23.8, "km", "Linea Blu secondo il Ministero", 2, 3),
        f(23.1, "km", "Linea Rossa secondo il Comune", 5), f(16.5, "km", "Linea Blu, ramo A, secondo il Comune", 5),
        f(10.5, "km", "Linea Blu, ramo B, secondo il Comune", 5),
    ],
    tappe=[
        dict(data="2018-12-27", cosa="il Consiglio comunale adotta il piano della mobilità che prevede le due linee", fonti=[5]),
        dict(data="2020-06", cosa="bando per il progetto", fonti=[4]),
        dict(data="2020-12-21", cosa="contratto per il progetto", fonti=[4]),
        dict(data="2021-11-16", cosa="il Ministero assegna i fondi e fissa le scadenze", fonti=[2]),
        dict(data="2023-12-31", cosa="termine per firmare i contratti dei lavori", tipo="scadenza", fonti=[2]),
        dict(data="2024-09-30", cosa="termine per finire la Linea Blu", tipo="scadenza", rispettata=False, fonti=[2, 3, 1]),
        dict(data="2025-02", cosa="lavori già avviati: deposito e prime opere sulle due linee", fonti=[6]),
        dict(data="2026-06-30", cosa="termine per finire la Linea Rossa, poi spostato al 31 luglio 2026; il Comune dichiara finiti i lavori principali",
             tipo="scadenza", fonti=[2, 3, 8]),
        dict(data="2026-12-22", cosa="il portale del Comune elenca ancora cantieri aperti", fonti=[1]),
        dict(data="2027-01-01", cosa="avvio del servizio annunciato", tipo="previsione", fonti=[7]),
        dict(data="2028", cosa="fine prevista dei lavori sul Ponte Girevole; fino ad allora gli autobus fanno un percorso alternativo", tipo="previsione", fonti=[7]),
    ],
    durate=[
        dict(fase="dal piano adottato al servizio annunciato", anni=8.0, da="2018-12-27", a="2027-01-01", previsto=True, fonti=[5, 7]),
        dict(fase="dal bando del progetto al contratto del progetto", anni=0.5, da="2020-06", a="2020-12-21", fonti=[4]),
        dict(fase="dal contratto del progetto al termine per i contratti dei lavori", anni=3.0, da="2020-12-21", a="2023-12-31", fonti=[4, 2],
             nota="durata massima: la data vera dei contratti non l'ho trovata"),
        dict(fase="cantieri", anni=1.9, da="2025-02", a="2026-12-22", minimo=True, fonti=[6, 1],
             nota="almeno: a febbraio 2025 erano già iniziati, a dicembre 2026 non erano finiti"),
    ],
    cantieri=dict(voci_nel_portale=len(periodi), primo_inizio=min(a for a, _ in periodi), ultima_fine_prevista=max(b for _, b in periodi),
                  ancora_aperti=sum(a <= CONSULTATO <= b for a, b in periodi), fonti=[1],
                  nota="le date sono quelle dichiarate dal portale; i cantieri più vecchi possono mancare"),
    fonti=fonti,
)
for x in uscita["linee"]:
    print(x["id"], x["lunghezza_asse_km"], "km", len(x["asse"]), "punti; varianti", len(x["altro_senso_su_altre_vie"]), x["km_per_quartiere"], "fuori", x["km_fuori_dai_quartieri"])
print(uscita["cantieri"])
print("fermate", len(fermate), "distanza massima dal percorso", max(x["metri_dal_percorso_ufficiale"] for x in fermate), "m; oltre 30 m:",
      [(x["id"], x["via"], x["metri_dal_percorso_ufficiale"]) for x in fermate if x["metri_dal_percorso_ufficiale"] > 30])
t = json.dumps(uscita, ensure_ascii=False, indent=1)
t = re.sub(r"\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]", r"[\1, \2]", t)
(QUI / "brt.json").write_text(t + "\n", encoding="utf-8", newline="\n")
