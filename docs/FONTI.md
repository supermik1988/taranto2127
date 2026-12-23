# Fonti e licenze di terze parti

Ogni dato, libreria o modello che entra nel gioco senza essere stato scritto da noi,
con la sua licenza. Il codice del gioco è AGPL-3.0, i contenuti CC BY-SA 4.0 (D15):
ciò che sta qui deve essere compatibile.

## Dati geografici

| Che cosa | Dove | Fonte | Licenza | Note |
| --- | --- | --- | --- | --- |
| Costa, acque, strade, ferrovie, moli, aree verdi, aree industriali, sagome degli edifici della zona dei Tamburi, dello stabilimento e del primo seno del Mar Piccolo | `packages/content/geo/plastico.json` | © OpenStreetMap contributors, scaricati dal servizio Overpass il 15 novembre 2026 e di nuovo, una volta, il 17 novembre 2026 con la zona allargata a ovest fino al fronte a mare dello stabilimento (T11b), con `apps/game/scripts/geo-scarica.ts` e ridotti con `apps/game/scripts/geo-riduci.ts` | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Attribuzione nel file e visibile nel gioco, in un angolo del plastico, con il collegamento a <https://www.openstreetmap.org/copyright>. Il file ridotto è un'opera derivata della banca dati: resta sotto ODbL. I nomi di aziende presenti in OpenStreetMap non vengono copiati (regola 6) |
| Copertura del suolo e impianti per la città isometrica (T12): parcheggi, usi del suolo, spiagge, piazze, linea di costa, vie di servizio, nastri trasportatori, tubazioni in vista, serbatoi, ciminiere, torri | `packages/content/geo/suolo.json` | © OpenStreetMap contributors, scaricati dal servizio Overpass una volta il 24 novembre 2026, sullo stesso riquadro di `plastico.json`, con `apps/game/scripts/geo-suolo.ts` (scarica e riduce; le funzioni comuni stanno in `geo-utili.ts`) | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Attribuzione nel file e la stessa, già visibile nel gioco, di `plastico.json`. Nessun nome copiato (regola 6). `plastico.json` non è cambiato |
| Città intera per il nuovo gioco (C4a): mare, edifici con cortili e tipo, strade e ferrovie, pontili e frangiflutti, sagome dei luoghi simbolo | `packages/content/geo/citta/` (`mare.json`, `edifici.json`, `strade.json`, `costa.json`, `simboli.json`) | © OpenStreetMap contributors, estratto Geofabrik «Italia Sud» del 6 dicembre 2026 letto dall'analista (ramo `ricerca/dati-citta`, `ricerca/dati/mappa/osm/`) e ridotto con `tools/geo/` (`pnpm geo:citta`) | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Database derivato: resta sotto ODbL. Nessun nome di azienda; i soli nomi sono quelli dei sei luoghi simbolo. La posizione del Monumento ai Marinai è una stima dichiarata nel file |
| Altezze degli edifici della città | `packages/content/geo/citta/edifici.json` (campi `h` e `m`) | Stime dell'analista: OpenStreetMap, piani del Censimento ISTAT 2011 per sezione di censimento, oppure un valore fisso per tipo (stima senza fonte, segnata `m: "t"`) | ODbL 1.0; ISTAT [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Il metodo di ogni altezza è nel campo `metodi` del file |
| Aree della città (C4c): quartieri, centri abitati, usi del suolo | `packages/content/geo/citta/aree.json` | © OpenStreetMap contributors, estratto letto dall'analista (`ricerca/dati/mappa/osm/luoghi.json`, `suolo.json`) e ridotto con `tools/geo/`; i tre quartieri sono copiati dal plastico (`packages/content/geo/plastico.json`) | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Servono a scegliere lo stile degli edifici e i colori del suolo di città |
| Lotti dello stabilimento sulla città nuova (T2a) | `packages/content/geo/citta/lotti.json` | Contorni disegnati dall'architetto sulle sagome di `edifici.json` e dell'area industriale, © OpenStreetMap contributors | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) per la parte derivata | Quale reparto dell'inventata ILSIDER stia in quale blocco è una scelta di gioco, non un dato |
| Regole di stile della città nuova (C4c) | `packages/content/geo/stile-citta.json` | CATALOGO.md della prova di stile approvata da Michele (D43), scritto guardando le sue foto di Taranto | come i contenuti (CC BY-SA 4.0) | Stima dichiarata: piani per zona, colori e misure valgono solo dove manca l'altezza vera (censimento o OpenStreetMap) |
| Terreno nudo della città | `packages/content/geo/citta/terreno.png` e `terreno.json` | Copernicus DEM GLO-30 (via l'analista, `ricerca/dati/mappa/rilievo/`), terreno nudo stimato con `tools/geo/` | Licence for Copernicus DEM instance COP-DEM-GLO-30-F, Full, Free & Open | Nota obbligatoria nel file e nei crediti: «produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved» |
| Carta delle colture della città | `packages/content/geo/citta/colture.png` e `colture.json` | Carta grezza dell'analista da Copernicus Sentinel-2 (aprile, maggio, agosto 2026), con maschere OpenStreetMap; ritagliata con `tools/geo/` | Dati Sentinel liberi con attribuzione; maschere ODbL 1.0 | Stima. Nei crediti: «Contains modified Copernicus Sentinel data 2026» |
| Posizione dei sei lotti di ILSIDER e contorni dei quartieri nella zona | `packages/content/geo/lotti.json` | Stime nostre, disegnate a mano guardando OpenStreetMap e le ortofoto pubbliche | come i contenuti (CC BY-SA 4.0) | Ogni poligono porta `stima: true` e la motivazione |

Il gioco non scarica nulla da OpenStreetMap durante la partita.

## Immagini

| Che cosa | Dove | Origine | Licenza | Note |
| --- | --- | --- | --- | --- |
| Immagine di caricamento e icone del nuovo gioco | `apps/citta/public/caricamento.webp`, `icona-192.png`, `icona-512.png` | Generate con Higgsfield (modello GPT Image 2.6) il 5 dicembre 2026, su richiesta di Michele, partendo da una veduta aerea del Ponte Girevole che Michele ha fornito (`Reference luoghi taranto/`, fuori dal repository) e dallo stile di una prima immagine Higgsfield. L'originale (2688 × 1520) resta in `lavoro/approvazione/stile/higgsfield/ponte-1.png`; `apps/citta/scripts/immagini.ts` lo ridimensiona e aggiunge la scritta del logo | La foto di partenza è di Michele, che ne autorizza l'uso (6 dicembre 2026). Da verificare: i termini d'uso di Higgsfield per le immagini generate | Annotato nei Crediti del gioco. Prima immagine: una veduta della nostra mappa, sostituita su scelta di Michele (scheda C2) |
| Caratteri del nuovo gioco: Fredoka, Nunito, Inter | `apps/citta/src/fonts/` | Pacchetti Fontsource (file WOFF2, solo alfabeto latino), serviti dal gioco stesso: nessun servizio esterno durante la partita | [SIL Open Font License 1.1](https://openfontlicense.org) | Annotati nei Crediti del gioco |

## Librerie

| Libreria | Versione | Uso | Licenza |
| --- | --- | --- | --- |
| [three.js](https://threejs.org/) (`three`): nella città isometrica solo il nucleo; nella città nuova anche i moduli `MapControls` e `BufferGeometryUtils` | 0.169.0 | Le due mappe: scena, telecamera, luce, ombre | MIT, compatibile con AGPL-3.0 |
| `@types/three` | 0.169.0 | Solo tipi, per lo sviluppo | MIT |

Le librerie già presenti prima del T11 (React, Vite, Ajv, Playwright e le altre) sono
elencate in `package.json` e in `pnpm-lock.yaml`, con le loro licenze.

## Modelli 3D

Nessun modello esterno: edifici, impianti, gru, pale, pannelli, alberi, barche, auto e
capannoni della città isometrica sono costruiti dal codice in `packages/city-map/src/iso/`, e
quelli della città nuova, con i luoghi simbolo, in `packages/city-map/src/gioco/`,
con forme semplici (prismi estrusi dalle sagome, cilindri, coni, poliedri). Anche le
texture (facciate, suolo, onde del mare) sono disegnate dal codice su una tela, senza
immagini esterne. Sono originali e seguono la licenza del codice. Il dettaglio è in
`docs/GRAFICA.md`, l'elenco con origine e licenza in `docs/grafica-elementi.json`.
