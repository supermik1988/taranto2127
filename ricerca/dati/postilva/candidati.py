"""Luoghi candidati alla trasformazione, 3-6 per quartiere -> aree-candidate.csv

Uso:  python ricerca/dati/postilva/candidati.py "<cartella degli originali>"

La scelta e le frasi sono dell'analista (elenco SCELTE). Lo script aggiunge posizione e superficie della
particella dai file originali e ricava il quartiere dal punto, con i confini approvati.
Nessun nome di persona o di azienda: gli indirizzi web che ne contengono uno rimandano alla mappa del sito.
"""
import csv, glob, json, math, re, sys, unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

ORIG = Path(sys.argv[1]) / 'postilva' / '2026-12'
QUI = Path(__file__).resolve().parent
SITO = 'https://patrimonio.postilva.it/'
DUP = 'Comune di Taranto, DUP 2026-2028 (delibera di Consiglio n. 30 del 17/03/2026)'
DUP_URL = 'https://taranto.trasparenza-valutazione-merito.it/web/trasparenza/papca-ap/-/papca/display/5250181'
ELE = 'Comune di Taranto, Elenco beni immobili 2024'
ELE_URL = 'https://taranto.trasparenza-valutazione-merito.it/web/trasparenza/papca-g/-/papca/display/3570721'
# pagine il cui indirizzo contiene il nome di una persona recente o di un'azienda
INDIRIZZI_CON_NOMI = {'258-199', '302-732', '145-687', '319-63563', '144-474'}

geo = json.loads((ORIG / 'patrimonio' / 'edifici.geojson').read_text(encoding='utf-8'))['features']
SCHEDE = {f['properties']['id']: f['properties'] for f in geo}
conf = json.loads((QUI.parent / 'quartieri' / 'quartieri.geojson').read_text(encoding='utf-8'))['features']


def dentro(lon, lat, geom):
    polis = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    for poli in polis:
        n = 0
        for anello in poli:
            for (x1, y1, *_), (x2, y2, *_) in zip(anello, anello[1:]):
                if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
                    n += 1
        if n % 2:
            return True
    return False


def sigla(nome):
    s = unicodedata.normalize('NFD', nome).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def quartiere(lat, lon):
    return next((sigla(f['properties']['quartiere']) for f in conf if dentro(lon, lat, f['geometry'])), '')


def catasto():
    """Particelle scaricate dal servizio del Catasto: riferimento -> (lat, lon, m2)."""
    out = {}
    for f in glob.glob(str(ORIG / 'catasto' / '*.xml')):
        for z in ET.parse(f).getroot().iter():
            if not z.tag.endswith('}CadastralParcel'):
                continue
            rif = [e.text for e in z.iter() if e.tag.lower().endswith('nationalcadastralreference')]
            pos = [e.text for e in z.iter() if e.tag.endswith('posList')]
            if not rif or not pos:
                continue
            v = list(map(float, pos[0].split()))
            p = list(zip(v[1::2], v[0::2]))
            x0, y0 = p[0]
            s = cx = cy = 0
            for (x1, y1), (x2, y2) in zip(p, p[1:]):
                c = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
                s += c
                cx += (x1 + x2 - 2 * x0) * c
                cy += (y1 + y2 - 2 * y0) * c
            if not s:
                continue
            lat = y0 + cy / (3 * s)
            m = re.match(r'L049A(\d{4})..\.(\d+)$', rif[0])
            if m:
                out[f'{int(m[1])}-{m[2]}'] = (lat, x0 + cx / (3 * s), abs(s) / 2 * 111320 * math.cos(math.radians(lat)) * 110950)
    return out


CAT = catasto()
V, D = 'sopralluogo', 'da-verificare'
piano = lambda n, anno: (f'{DUP}, cap. 6, alienazioni {anno} n. {n}', DUP_URL)
lavori = lambda s: (f'{DUP}, programma dei lavori pubblici, scheda {s}', DUP_URL)
elenco = (ELE, ELE_URL)

# (quartiere atteso, nome, posizione, superficie edificio o None, uso di oggi, stato, fonte,
#  valore in euro o None, che cos'e il valore, giudizio, perche, attenzione)
# posizione: 'P id[,id]' = scheda Postilva; 'C id[,id]' = particella del Catasto; (lat, lon, nota) = indicativa
S = []
def a(*r): S.append(r)

T = 'tamburi'
a(T, 'Batteria Galeso', 'P 204-914', None, 'nessuno; ex postazione antiaerea con un edificio ristrutturato con fondi europei 2007-13', 'abbandonato', elenco, None, '', 'forte', 'Grande, sul Mar Piccolo, accanto al fiume Galeso: natura, memoria o servizi al quartiere.', 'Postilva segnala che il futuro Parco del Galeso prevede qui vicino un centro ambientale: non è detto che sia questo edificio.')
a(T, 'Ex istituto professionale dei Tamburi', 'P 202-220', None, 'nessuno; ex scuola superiore', 'abbandonato', elenco, None, '', 'forte', 'Edificio intero nel cuore del quartiere, già pensato per i ragazzi.', '')
a(T, 'Porta Napoli e terminal del Porto mercantile', 'P 319-63563', None, 'terminal dei bus con piazzale; tre locali murati', 'sottoutilizzato', lavori('F'), 1000000, 'importo del parcheggio di scambio, non riproposto nel 2026', 'forte', 'Cerniera tra stazione, porto e Città Vecchia: può cambiare come si entra in città.', 'La superficie complessiva non è nota: la scheda riguarda solo il terminal.')
a(T, 'Lungomare terrazzato sul Mar Piccolo', (40.4864, 17.2281, 'punto su via Mar Piccolo; il documento non indica il tratto né il quartiere'), None, 'riva da sistemare', 'da-verificare', lavori('E'), 10000000, 'importo dell\'intervento in programma', 'media', 'Restituirebbe ai Tamburi un affaccio sul mare.', 'Quartiere e tratto sono una mia deduzione dal nome.')
a(T, 'Terreni comunali oltre il fiume, sulla SS 106', 'C 166-240,166-32,166-241,166-242', None, 'terreni; uso non noto', 'da-verificare', elenco, None, '', 'media', 'Quattro particelle unite del Comune, le più vicine a Lido Azzurro: natura, energia o servizi.', 'Uso reale mai verificato. Serve anche a Lido Azzurro.')
a(T, 'Capannone sulla SS 106 Jonica', 'P 166-343', None, 'uso non noto; al catasto opificio ed edificio per esigenze pubbliche', 'da-verificare', elenco, None, '', 'media', 'È il lotto comunale più grande della zona ovest. Postilva lo assegna a Lido Azzurro.', 'Non è detto che sia vuoto: serve un sopralluogo. Serve anche a Lido Azzurro.')

T = 'lido-azzurro'
a(T, 'Strade e spazi pubblici di Lido Azzurro', 'C 164-76,164-85,164-335,164-342,164-338,164-340,164-353,164-351,164-161,164-74,164-336', None, 'strade di quartiere', 'da-completare', (f'{DUP}, programma 4; {ELE}', DUP_URL), None, '', 'media', 'Il Comune vuole acquisire le strade per portare le opere di urbanizzazione e ridurre il rischio di allagamento.', 'Sono solo strade: è l\'unica proprietà comunale trovata dentro il quartiere.')

T = 'paolo-vi'
a(T, 'Ex scuola media di Paolo VI', 'P 144-474', 3086, 'nessuno; chiusa dal 2014', 'abbandonato', piano(5, 2028), 1759020, 'valore di vendita stimato, senza l\'alloggio del custode', 'forte', 'Grande edificio con cortile, chiuso da anni, in vendita dal 2028.', '')
a(T, 'Ex mercato coperto di viale della Repubblica', 'P 144-476', None, 'chiuso; rifatto come centro polifunzionale con fondi PNRR', 'chiuso', elenco, None, '', 'forte', 'È già rifatto ma chiuso: la domanda è chi lo fa vivere.', '')
a(T, 'Due edifici scolastici chiusi di viale della Repubblica', 'P 144-480,144-475', 647, 'chiusi; uso da capire', 'chiuso', piano(6, 2028), 384394, 'valore di vendita stimato del solo edificio più piccolo', 'forte', 'Vicini tra loro e all\'ex mercato: insieme fanno un polo di quartiere.', 'La superficie dell\'edificio e il valore riguardano solo la particella 144-475.')
a(T, 'Giardini e locali di viale Cannata', 'P 145-687', None, 'giardini con locali chiusi', 'chiuso', elenco, None, '', 'media', 'Verde pubblico con locali chiusi che si possono riaprire.', '')
a(T, 'Palazzo di piazza Sandro Pertini', 'P 206-31', None, 'in uso; uffici', 'in-uso', piano(31, 2026), 3898800, 'valore di vendita stimato', 'media', 'Dieci piani e un grande piazzale: il punto più visibile del quartiere.', 'È in uso, ma il Comune lo ha messo in vendita.')
a(T, 'Uliveto di via della Murgia Tarantina', (40.5240, 17.2506, 'punto sulla particella accanto (144-750); la 144-749 non è stata scaricata'), 78859, 'uliveto', 'in-uso', piano(35, 2026), 2825582, 'valore di vendita stimato', 'media', 'Quasi 8 ettari in area per attività produttive: lavoro, energia o campagna, una scelta vera.', '')

T = 'citta-vecchia'
a(T, 'Via Cava, porta per porta', 'P 319-674', None, 'quasi tutti i locali sono chiusi', 'chiuso', (f'{DUP}, cap. 6, valorizzazioni', DUP_URL), 1461159.05, 'cantiere degli ipogei della via, dato di Postilva', 'forte', '58 locali del Comune in una sola strada: insieme possono riaccendere la Città Vecchia.', 'La particella nel dato è un solo locale: la superficie totale non è nota.')
a(T, 'Palazzo Carducci Artenisio', 'P 319-1547', None, 'chiuso, cantiere di recupero', 'cantiere', elenco, 4494960.64, 'costo del recupero, dato di Postilva', 'forte', 'Palazzo storico in recupero: resta da decidere a che cosa servirà.', 'Nello stesso palazzo ci sono anche unità registrate come abitazioni.')
a(T, 'Ex convento e chiesa di San Gaetano', 'P 319-662', None, 'da capire', 'da-verificare', elenco, None, '', 'media', 'Spazio storico adatto a cultura e incontro.', 'Stato e uso non verificati; al catasto risultano anche tre abitazioni.')
a(T, 'Riva del Mar Piccolo, da vico Via Nuova a piazzale Democrate', (40.477092, 17.230135, 'fermata del bus di via Garibaldi su OpenStreetMap, a metà della riva'), None, 'riva e strada', 'da-riqualificare', lavori('E'), 6000000, 'importo del secondo stralcio', 'forte', 'La sponda dei pescatori: mare, mitili e passeggio nello stesso posto.', '')
a(T, 'Piazza Fontana', (40.479121, 17.227532, 'centro della piazza su OpenStreetMap'), None, 'piazza e nodo di traffico', 'da-riqualificare', lavori('E'), 1000000, 'importo dell\'intervento', 'media', 'È la porta dell\'isola verso la stazione.', '')
a(T, 'Mura aragonesi e lungomare di corso Vittorio Emanuele II', (40.4760, 17.2272, 'punto indicativo sul corso'), None, 'lungomare', 'da-riqualificare', lavori('E'), 7000000, 'importo dell\'intervento', 'media', 'L\'affaccio sul Mar Grande, lungo tutta l\'isola.', '')

T = 'borgo'
a(T, 'Palazzo degli Uffici (Palazzo Archita)', (40.4724, 17.2394, 'punto indicativo accanto a piazza Archita'), None, 'chiuso o in parte in lavori: da verificare', 'da-verificare', lavori('E'), 25830093, 'importo dell\'intero intervento', 'forte', 'Il grande edificio al centro del Borgo: il Comune vuole restituirlo alla città.', '')
a(T, 'Ex Stazione Torpediniere', (40.4750, 17.2440, 'stima: sponda del Mar Piccolo vicino a Villa Peripato; il documento non dà indirizzo'), None, 'area demaniale da recuperare', 'da-verificare', (f'{DUP}, linee programmatiche', DUP_URL), None, '', 'forte', 'Un pezzo di costa del Mar Piccolo che il Comune vuole recuperare.', 'Superficie e proprietà attuale non trovate.')
a(T, 'Villa Peripato', (40.474051, 17.24243, 'centro del giardino su OpenStreetMap'), None, 'giardino pubblico', 'in-uso', lavori('F'), 3500000, 'importo del restauro, non riproposto nel 2026', 'forte', 'Il giardino storico del centro, con un restauro rimasto fermo.', '')
a(T, 'Baraccamenti Cattolica', (40.4697, 17.2519, 'punto indicativo accanto a piazza Cattolica'), None, 'teatro della musica da completare', 'da-completare', lavori('E'), 1470000, 'importo del completamento', 'forte', 'È già un progetto a metà: può diventare un luogo per la musica e i giovani.', '')
a(T, 'Ex mercato coperto di via Anfiteatro', 'P 319-4714', None, 'uffici comunali e parcheggio; sotto c\'è l\'anfiteatro romano', 'in-uso', (f'{DUP}, cap. 6, valorizzazioni n. 28; {ELE}', DUP_URL), None, '', 'forte', 'Scegliere tra uffici e città romana: un dibattito già pronto.', 'Il piano riguarda un solo locale da 41 m².')
a(T, 'Gallerie e spiaggia di viale Virgilio', (40.465825, 17.244382, 'punto su viale Virgilio'), None, 'gallerie, piazzali e spiaggia ai piedi del lungomare', 'da-riqualificare', (f'{DUP}, programma 2 (urbanistica)', DUP_URL), None, '', 'media', 'Un accesso al mare a due passi dal centro.', '')

T = 'tre-carrare-battisti'
a(T, 'Ex mercato coperto di via Plinio', 'C 244-1724', 2802.29, 'ex mercato; uso di oggi non noto', 'da-verificare', piano(19, 2026), 466560, 'valore di vendita stimato', 'forte', 'Edificio grande in una zona densa e con pochi spazi pubblici.', 'Manca in Postilva: stato da vedere sul posto.')
a(T, 'Uffici comunali di piazzale Dante', 'C 244-1735', 5964, 'uffici comunali', 'in-uso', piano(2, 2028), 2171196.60, 'valore di vendita stimato', 'media', 'Vicino alla biblioteca civica: insieme possono fare una piazza dei servizi.', 'Il Comune prevede di venderlo nel 2028.')
a(T, 'Isolato scolastico tra via Rintone e via Icco', 'P 244-18,244-17', None, 'edifici registrati come scuole; uso da capire', 'da-verificare', elenco, None, '', 'debole', 'Due lotti vicini, 8.000 m² in tutto.', 'Potrebbero essere scuole attive: usare solo dopo una verifica.')

T = 'italia-montegranaro'
a(T, 'Giardini Virgilio', 'P 253-1839', None, 'giardini con chiosco, chiusi da aprile 2026', 'chiuso', elenco, None, '', 'forte', 'Il parco del quartiere è chiuso e il Comune prepara la riapertura con una gara.', 'Chiusura e riapertura (delibera di Giunta 298 del 29/07/2026) vengono dalla stampa citata da Postilva.')
a(T, 'Ex gerontocomio di via delle Ceramiche', 'P 253-52', 1560, 'nessuno; ex casa per anziani', 'chiuso', piano(3, 2026), 1248000, 'valore di vendita stimato', 'forte', 'Venderlo o tornare a usarlo per la cura: una scelta chiara.', '')
a(T, 'Mercato di piazza Sicilia', (40.457187, 17.25824, 'mercato su OpenStreetMap'), None, 'mercato di quartiere', 'in-uso', lavori('D'), None, '', 'forte', 'È il centro della vita del quartiere e va messo a norma.', 'Nella scheda E 2026 l\'importo è zero.')
a(T, 'Uffici comunali di via Lazio', 'C 254-1061', 2140, 'uffici comunali', 'in-uso', piano(3, 2028), 788742.30, 'valore di vendita stimato', 'media', 'Lotto grande, che il Comune conta di lasciare nel 2028.', '')
a(T, 'Uffici comunali di via Veneto', 'P 254-10978', None, 'uffici comunali', 'in-uso', piano(4, 2028), 1136000, 'valore di vendita stimato', 'media', 'Edificio pubblico intero tra le case.', '')
a(T, 'Tribunale civile', 'P 243-391', None, 'uffici giudiziari', 'in-uso', elenco, None, '', 'media', 'Potrebbe liberarsi entro il 2029: buon tema per i primi anni di gioco.', 'Il trasferimento è una previsione citata da Postilva.')

T = 'salinella'
a(T, 'Stadio di atletica', 'P 258-199', None, 'impianto sportivo rinnovato', 'in-uso', elenco, None, '', 'forte', 'È già rifatto: resta aperta la domanda su chi lo gestisce e per chi.', 'La gestione futura viene dalla stampa citata da Postilva.')
a(T, 'Uffici comunali di via Scoglio del Tonno', (40.446804, 17.260614, 'punto sulla via; le particelle 258-369, 370 e 371 non sono state trovate'), 1360, 'uffici comunali con terreno', 'in-uso', piano(25, 2026), 710167.50, 'valore di vendita stimato', 'media', 'Edificio e quasi 3.000 m² di terreno in vendita.', '')
a(T, 'Terreno di via Lago Maggiore', 'C 255-237', None, 'terreno incolto, secondo il catasto', 'libero', piano(32, 2026), 22615, 'valore di vendita stimato', 'forte', 'Quasi un ettaro libero dentro il quartiere: verde, orti, sport o servizi.', '')
a(T, 'Giardini di via Lago di Viverone', (40.450618, 17.257666, 'centro del giardino su OpenStreetMap'), None, 'giardino pubblico', 'in-uso', lavori('F'), 250000, 'importo del campo da gioco, insieme a via Cacace; non riproposto', 'media', 'Un campo da gioco era previsto ma è senza fondi.', '')
a(T, 'Parco della Salina Piccola', (40.4463, 17.2699, 'punto su via Salina Piccola; il documento non dà il perimetro'), None, 'area da sistemare a parco', 'da-completare', (f'{DUP}, programma 1 (urbanistica)', DUP_URL), None, '', 'forte', 'Unisce il verde alla riduzione del rischio di allagamento, che il Comune ha già in programma.', 'Superficie non trovata.')

T = 'solito-corvisea'
a(T, 'Parco Cimino e terminal dei bus', 'P 248-862,248-863', None, 'parco pubblico e parcheggio di scambio', 'in-uso', (f'{DUP}, programma degli acquisti; {ELE}', DUP_URL), None, '', 'forte', 'Oltre 12 ettari vicino al Mar Piccolo: è il luogo più grande dell\'elenco.', 'Il degrado del terminal è riferito dalla stampa.')
a(T, 'Ruderi di via della Scesa', 'P 248-828', None, 'sette unità registrate come ruderi, con terreno', 'da-verificare', elenco, None, '', 'forte', 'Più di 4 ettari accanto a Parco Cimino.', 'Rudere secondo il catasto: nessun sopralluogo.')
a(T, 'Ex area camper di via Mascherpa', 'P 245-404', None, 'usata solo per eventi', 'sottoutilizzato', elenco, None, '', 'forte', 'Piazzale libero e centrale, vicino al palazzetto.', 'Stato riferito dalla stampa.')
a(T, 'Impianto sportivo di via della Lippa', 'P 248-179,248-150', 2521, 'impianto sportivo con magazzino; uso di oggi non noto', 'da-verificare', piano(1, 2028), 214400, 'valore di vendita stimato', 'media', 'Sport in una zona di campagna e case sparse.', 'Pratica di condono in corso, secondo il piano.')
a(T, 'Rudere di via Cuniberti', 'P 245-2982', 1290.45, 'nessuno', 'rudere', piano(2, 2026), 266000, 'valore di vendita stimato', 'media', 'Un vuoto dentro la città costruita: demolire, recuperare o fare verde.', 'Rudere secondo il catasto: nessun sopralluogo.')
a(T, 'Parco accanto alla Concattedrale', (40.4610, 17.2719, 'punto tra via Gobetti e via Blandamura'), None, 'area da sistemare a parco; uso di oggi non visto', 'da-verificare', lavori('F'), 1100000, 'importo del parco, non riproposto nel 2026', 'forte', 'Un parco davanti a un\'architettura famosa, già pensato e poi fermato.', 'Superficie non trovata.')

T = 'talsano'
a(T, 'Centro commerciale comunale', 'P 307-1281', None, 'mercato coperto, in parte chiuso', 'sottoutilizzato', elenco, None, '', 'forte', 'Struttura grande del Comune, in parte chiusa, nel centro di Talsano.', 'Stato riferito dalla stampa (2024 e 2025).')
a(T, 'Stadio comunale di Talsano', 'P 302-732', None, 'campo sportivo rinnovato', 'in-uso', elenco, None, '', 'media', 'Vicino al centro commerciale: insieme cambiano il cuore del quartiere.', '')
a(T, 'Lotto di via Carlo Cacace', 'P 303-759', None, 'registrato come negozio e scuola; uso non noto', 'da-verificare', (f'{ELE}; {DUP}, scheda F', ELE_URL), 250000, 'importo del campo da gioco, insieme a via Lago di Viverone; non riproposto', 'media', 'Quasi un ettaro nella via dove era previsto un campo da gioco.', 'Non è detto che il campo da gioco fosse su questo lotto.')
a(T, 'Edificio scolastico di via Brunelleschi', 'P 284-544', None, 'scuola attiva oppure ex istituto tecnico abbandonato: da capire', 'da-verificare', elenco, None, '', 'debole', 'Se fosse l\'ex istituto, sarebbe il candidato migliore di Talsano.', 'Da escludere se è la scuola attiva.')
a(T, 'Magazzini di via Gasparri', 'P 300-628', None, 'tre magazzini; uso non noto', 'da-verificare', elenco, None, '', 'debole', 'Spazio per laboratori e lavoro artigiano.', 'Nessuna notizia trovata.')

T = 'san-vito-lama-carelli'
a(T, 'Lungomare di viale del Tramonto', (40.4232, 17.2204, 'punto su viale del Tramonto'), None, 'strada sul mare', 'da-riqualificare', lavori('E'), 9571038.51, 'importo dell\'intervento', 'forte', 'La passeggiata sul mare di San Vito, tra auto, bici e spiagge.', '')
a(T, 'Fronte a mare di via Girasoli', (40.4006, 17.2464, 'punto su via Girasoli'), None, 'riva da sistemare', 'da-riqualificare', lavori('E'), None, '', 'forte', 'La costa di Lama: difesa dal mare e accesso per tutti.', 'Nel 2026 l\'importo è zero. Il progetto comprende anche via del Faro.')
a(T, 'Terreno di viale Unità d\'Italia', 'C 264-894,264-896', None, 'seminativo con alberi', 'libero', piano(34, 2026), 181047, 'valore di vendita stimato', 'forte', 'Oltre 7 ettari di campagna dentro la città, messi in vendita.', 'Il piano regolatore lo indica come verde di rispetto della tangenziale: costruire non è scontato.')
a(T, 'Edificio scolastico di via Lama, a nord', 'P 298-360', None, 'registrato come scuola; nessuna scuola attiva trovata', 'da-verificare', elenco, None, '', 'media', 'Forse una scuola non più usata: spazio per il quartiere.', 'Serve un sopralluogo.')
a(T, 'Edificio scolastico di via Lama, a sud', 'P 300-1336', None, 'registrato come scuola; nessuna scuola attiva trovata', 'da-verificare', elenco, None, '', 'media', 'Vicino al centro di Lama e a un capannone comunale.', 'Serve un sopralluogo.')
a(T, 'Rudere di via Mormore', 'P 295-2003', 235, 'nessuno; rudere con terreno', 'rudere', piano(26, 2026), 135720, 'valore di vendita stimato, con i terreni', 'debole', 'Piccolo ma vicino al mare.', 'Rudere secondo il catasto: nessun sopralluogo.')

COL = ['id', 'quartiere', 'nome', 'lat', 'lon', 'posizione', 'nota_posizione', 'particelle', 'area_particelle_m2', 'superficie_dichiarata_m2', 'uso_di_oggi', 'stato', 'verificato', 'data_sopralluogo', 'giudizio', 'perche', 'attenzione', 'importo_eur', 'che_cosa_e_l_importo', 'fonte_ufficiale', 'url_fonte', 'pagina_postilva']
righe, conta = [], {}
for q, nome, pos, sup, uso, stato, (fonte, url), val, che, giud, perche, att in S:
    r = dict.fromkeys(COL, '')
    if isinstance(pos, tuple):
        lat, lon, r['nota_posizione'] = pos
        r['posizione'], r['verificato'] = 'indicativa', D
    else:
        tipo, ids = pos.split(' ')
        ids = ids.split(',')
        if tipo == 'P':
            pp = [SCHEDE[i] for i in ids]
            punti = [(p['lat'], p['lon'], p['area_particella_m2']) for p in pp]
            r['nota_posizione'] = 'centro della particella catastale, da Postilva'
            visti = [p['data_sopralluogo'] for p in pp if p.get('data_sopralluogo')]
            r['verificato'] = V if len(visti) == len(pp) else D
            r['data_sopralluogo'] = max(visti) if visti else ''
            r['pagina_postilva'] = SITO if set(ids) & INDIRIZZI_CON_NOMI else SITO + pp[0]['indirizzo_web']
        else:
            punti = [CAT[i] for i in ids]
            r['nota_posizione'] = 'centro della particella, dal Catasto'
            r['verificato'] = D
        m2 = sum(p[2] for p in punti)
        lat, lon = punti[0][0], punti[0][1]
        r['posizione'] = 'particella'
        if len(ids) > 1:
            r['nota_posizione'] += '; il punto è sulla prima particella'
        r['particelle'], r['area_particelle_m2'] = ' '.join(ids), round(m2)
    assert quartiere(lat, lon) == q, (nome, q, quartiere(lat, lon))
    conta[q] = conta.get(q, 0) + 1
    r.update(id=f'{q}-{conta[q]}', quartiere=q, nome=nome, lat=round(lat, 6), lon=round(lon, 6), superficie_dichiarata_m2=sup or '', uso_di_oggi=uso, stato=stato, giudizio=giud, perche=perche, attenzione=att, importo_eur=val or '', che_cosa_e_l_importo=che, fonte_ufficiale=fonte, url_fonte=url)
    righe.append(r)
with open(QUI / 'aree-candidate.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, COL, lineterminator='\n')
    w.writeheader()
    w.writerows(righe)
print(len(righe), conta)

# La stessa lista in forma leggibile, per Michele
NOMI_Q = {sigla(f['properties']['quartiere']): f['properties']['quartiere'] for f in conf}
PESO = {'forte': 0, 'media': 1, 'debole': 2}
euro = lambda v: f'{v:,.0f}'.replace(',', '.')
t = ['# Luoghi candidati alla trasformazione', '',
     f'Lista per Michele: {len(righe)} luoghi pubblici, 1-6 per quartiere. Il gioco ne userà 25-40. File generato da `candidati.py`;',
     'tutti i dati e le fonti sono in [aree-candidate.csv](aree-candidate.csv), il metodo nel [README](README.md).', '',
     '**Giudizio** (mio): forte = lo prenderei; media = buona riserva; debole = solo dopo una verifica.',
     '**Visto** = Postilva ci è andata di persona (novembre-dicembre 2026). Gli altri sono da verificare.', '']
for q in conta:
    t += [f'## {NOMI_Q[q]}', '', '| Luogo | Giudizio | Oggi | m² | Visto | Perché | Attenzione |', '|---|---|---|---|---|---|---|']
    for r in sorted((r for r in righe if r['quartiere'] == q), key=lambda r: PESO[r['giudizio']]):
        m = ' '.join(x for x in [f"{euro(r['superficie_dichiarata_m2'])} dichiarati" if r['superficie_dichiarata_m2'] else '',
                                 f"{euro(r['area_particelle_m2'])} di lotto" if r['area_particelle_m2'] and r['id'] not in ('citta-vecchia-1', 'tamburi-3') else ''] if x)
        t.append(f"| **{r['nome']}** | {r['giudizio']} | {r['uso_di_oggi']} | {m.replace(' dichiarati ', ' dichiarati, ') or 'non nota'} | {'sì' if r['verificato'] == V else 'no'} | {r['perche']} | {r['attenzione'] or '—'} |")
    t.append('')
(QUI / 'CANDIDATE.md').write_text('\n'.join(t), encoding='utf-8', newline='\n')
