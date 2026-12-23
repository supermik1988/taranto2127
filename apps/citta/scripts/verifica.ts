/**
 * Verifica del nuovo gioco nel browser (Edge), sul gioco costruito, con il gioco attuale
 * accanto come su GitHub Pages. Controlla misure e comandi a tre misure di schermo, il
 * telefono girato, tocchi e gesti sulla mappa, tempo e dilemmi, salvataggi difficili,
 * guasti, la convivenza dei due giochi e il contrasto dei testi. Salva le schermate in
 * docs/schermate/tappa1/. Il server si chiude sempre.
 *
 *   pnpm --filter @taranto2127/citta verifica                (costruisce i due giochi)
 *   pnpm --filter @taranto2127/citta verifica -- --senza-costruire
 *   pnpm --filter @taranto2127/citta verifica -- --solo-citta-nuova   (solo le prove della città nuova)
 *   ... --prove checkNewMapSmooth,checkNewMapRecovers   (solo quelle)
 */
import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from 'playwright-core';
import { chooseDetail } from '@taranto2127/city-map/gioco/detail';
import { serve } from './serve.js';

const app = fileURLToPath(new URL('../', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const shots = `${repo}docs/schermate/tappa1/`;
const fixture = readFileSync(`${app}src/__fixtures__/partita-v1.json`, 'utf8');
const KEY = 'taranto2127-citta:partita';
const PHONE: BrowserContextOptions = { viewport: { width: 640, height: 300 }, hasTouch: true, isMobile: true };

let failures = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (!ok) failures++;
  console.log(`${ok ? 'OK  ' : 'NO  '} ${name}${detail !== '' ? ` — ${detail}` : ''}`);
}

let undecidedCount = 0;
/** Una misura che non vale, per una causa esterna detta: non promuove e non boccia. */
function undecided(name: string, why: string): void {
  undecidedCount++;
  console.log(`?    ${name} — non misurabile: ${why}`);
}

const id = (testId: string) => `[data-testid="${testId}"]`;
const gone = (page: Page, testId: string) =>
  page.waitForSelector(id(testId), { state: 'detached', timeout: 5000 }).then(
    () => true,
    () => false,
  );
/** Il pezzo di anno trascorso, in percentuale, dalla barra in alto. */
const yearPercent = async (page: Page) => Number(await page.locator(`${id('barra')} [role=progressbar]`).getAttribute('aria-valuenow'));
const yearShown = (page: Page) => page.locator(id('anno')).innerText();
const stored = (page: Page, key = KEY) => page.evaluate((k) => localStorage.getItem(k), key);

/**
 * Il programma che esegue questo script dà un nome alle funzioni con un aiutante, __name,
 * che nella pagina non esiste: le funzioni passate a page.evaluate lo chiamerebbero.
 */
async function prepare(context: BrowserContext): Promise<void> {
  await context.addInitScript({ content: 'window.__name = (f) => f;' });
}

/** Scrive nell'archivio del browser prima che il gioco parta, una volta sola per scheda (le ricariche non lo rifanno). */
async function seedStorage(context: BrowserContext, entries: Record<string, string>): Promise<void> {
  await context.addInitScript((e: Record<string, string>) => {
    if (sessionStorage.getItem('prova-preparata') !== null) return;
    for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v);
    sessionStorage.setItem('prova-preparata', '1');
  }, entries);
}

/** Errori di pagina e di console di una scheda. */
function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Apre il gioco e lo porta fino alla partita. */
async function start(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForSelector(id('inizia'), { timeout: 90_000 });
  await page.locator(id('inizia')).click();
  await gone(page, 'caricamento');
}

/** Un'immagine della mappa, senza i comandi, per capire se la vista è cambiata. */
async function mapPicture(page: Page): Promise<string> {
  const { width, height } = page.viewportSize()!;
  return (await page.screenshot({ clip: { x: width * 0.3, y: height * 0.3, width: width * 0.4, height: height * 0.4 } })).toString('base64');
}

/** Misure dei comandi: area coperta (unione), pulsanti piccoli, testi piccoli, comandi fuori schermo, scorrimento. */
const measureControls = (page: Page) =>
  page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    const hud = [...document.querySelectorAll('[data-hud]')].filter(visible).map((el) => el.getBoundingClientRect());
    let covered = 0;
    for (let x = 0; x < innerWidth; x += 2) for (let y = 0; y < innerHeight; y += 2) if (hud.some((b) => x >= b.left && x < b.right && y >= b.top && y < b.bottom)) covered += 4;
    const buttons = [...document.querySelectorAll('button, a[href]')].filter(visible).map((el) => el.getBoundingClientRect());
    const texts = [...document.querySelectorAll('body *')].filter(
      (el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '') && el.closest('[aria-hidden=true]') === null,
    );
    return {
      percent: (covered / (innerWidth * innerHeight)) * 100,
      smallButtons: buttons.filter((b) => b.width < 44 || b.height < 44).length,
      smallTexts: texts.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 14).map((el) => el.textContent?.trim().slice(0, 20)),
      outside: [...hud, ...buttons].filter((b) => b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5).length,
      scrolls: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
    };
  });

/** Contrasto dei testi visibili sul colore di fondo effettivo (il primo sfondo opaco sotto di loro). */
const contrastProblems = (page: Page) =>
  page.evaluate(() => {
    const rgba = (c: string) => (c.match(/[\d.]+/g) ?? ['0', '0', '0', '0']).map(Number) as [number, number, number, number?];
    const lum = ([r, g, b]: readonly (number | undefined)[]) => {
      const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    const problems: string[] = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
      if (!own || r.width === 0 || el.closest('[aria-hidden=true]') !== null || el.closest('.layer-base[inert]') !== null) continue;
      let bg: [number, number, number, number?] | null = null;
      for (let node: Element | null = el; node !== null; node = node.parentElement) {
        const c = rgba(getComputedStyle(node).backgroundColor);
        if ((c[3] ?? 1) >= 0.99) {
          bg = c;
          break;
        }
        if ((c[3] ?? 1) > 0) {
          problems.push(`${el.textContent?.trim().slice(0, 24)}: sfondo trasparente`);
          break;
        }
      }
      if (bg === null) continue; // già segnato, oppure testo sopra la tela
      const fg = rgba(getComputedStyle(el).color);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x) as [number, number];
      const ratio = (a + 0.05) / (b + 0.05);
      if (ratio < 4.5) problems.push(`${el.textContent?.trim().slice(0, 24)}: ${ratio.toFixed(2)}`);
    }
    return problems;
  });

/** Due dita che si allontanano, con gli eventi di tocco veri del browser. */
async function pinch(context: BrowserContext, page: Page): Promise<void> {
  const cdp = await context.newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  const [cx, cy] = [width / 2, height / 2];
  for (let i = 0; i <= 10; i++) {
    const d = 20 + i * 12;
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [
        { x: cx - d, y: cy, id: 1 },
        { x: cx + d, y: cy, id: 2 },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function checkSizes(browser: Browser, url: string): Promise<void> {
  for (const [name, options] of [
    ['640 × 300, tocco', PHONE],
    ['915 × 412, tocco', { ...PHONE, viewport: { width: 915, height: 412 } }],
    ['1280 × 720, mouse', { viewport: { width: 1280, height: 720 } }],
  ] as const) {
    const context = await browser.newContext(options);
    await prepare(context);
    const page = await context.newPage();
    const errors = errorsOf(page);
    // La schermata di caricamento: testi leggibili. L'attribuzione di OpenStreetMap sta nei crediti
    // (scelta di Michele del 6 dicembre 2026; le regole di OpenStreetMap per i giochi lo ammettono).
    await page.goto(url);
    await page.waitForSelector(id('inizia'), { timeout: 90_000 });
    const onLoading = await contrastProblems(page);
    check(`${name}: caricamento con testi leggibili`, onLoading.length === 0, onLoading.join(' | '));
    await page.locator(id('inizia')).click();
    await gone(page, 'caricamento');
    await page.waitForTimeout(1500);
    const m = await measureControls(page);
    check(`${name}: comandi dentro lo schermo, pulsanti da 44 px, testi da 14 px, niente scorrimento`, m.smallButtons === 0 && m.smallTexts.length === 0 && m.outside === 0 && !m.scrolls, JSON.stringify({ ...m, percent: undefined }));
    if (name.startsWith('640')) check('640 × 300: i comandi coprono al massimo il 25%', m.percent <= 25, `${m.percent.toFixed(1)}%`);
    const problems = await contrastProblems(page);
    check(`${name}: contrasto dei testi almeno 4,5:1, su sfondi opachi`, problems.length === 0, problems.join(' | '));
    await page.screenshot({ path: `${shots}partita-${options.viewport!.width}.png` });
    await page.locator(id('apri-menu')).click();
    await page.waitForSelector(id('menu'));
    const inMenu = await contrastProblems(page);
    check(`${name}: contrasto nel menu`, inMenu.length === 0, inMenu.join(' | '));
    await page.screenshot({ path: `${shots}menu-${options.viewport!.width}.png` });
    // I crediti: attribuzione per esteso con il link alla licenza, leggibili; Esc riporta il fuoco su «Crediti».
    await page.waitForTimeout(600); // appena aperta, una finestra ignora i tocchi
    await page.locator(id('crediti')).click();
    await page.waitForSelector(id('finestra-crediti'));
    const inCredits = await contrastProblems(page);
    const cm = await measureControls(page);
    const link = await page.locator(`${id('finestra-crediti')} a[href="https://www.openstreetmap.org/copyright"]`).innerText();
    check(`${name}: crediti con OpenStreetMap e licenza, leggibili, pulsanti da 44 px`, link.includes('© OpenStreetMap contributors') && link.includes('ODbL') && inCredits.length === 0 && cm.smallButtons === 0 && cm.smallTexts.length === 0, [...inCredits, JSON.stringify(cm.smallTexts)].join(' | '));
    await page.screenshot({ path: `${shots}crediti-${options.viewport!.width}.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    check(`${name}: chiusi i crediti, il fuoco torna su «Crediti»`, (await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid)) === 'crediti');
    check(`${name}: nessun errore in console`, errors.length === 0, errors.join(' | '));
    await context.close();
  }
}

async function checkPortrait(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext({ ...PHONE, viewport: { width: 915, height: 412 } });
  const page = await context.newPage();
  await start(page, url);
  await page.waitForFunction(() => Number(document.querySelector('[data-testid=barra] [role=progressbar]')?.getAttribute('aria-valuenow')) >= 3, undefined, { timeout: 20_000 });
  await page.setViewportSize({ width: 412, height: 915 });
  await page.waitForSelector(id('gira-telefono'));
  const before = { year: await yearShown(page), percent: await yearPercent(page) };
  await page.screenshot({ path: `${shots}verticale.png` });
  await page.waitForTimeout(2500);
  const during = await yearPercent(page);
  await page.setViewportSize({ width: 915, height: 412 });
  const back = await gone(page, 'gira-telefono');
  check('in verticale compare l’avviso e il tempo si ferma; al ritorno anno e tempo sono quelli di prima', back && during === before.percent && (await yearShown(page)) === before.year, `${before.percent}% → ${during}%`);
  await context.close();
}

async function checkMap(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  const errors = errorsOf(page);
  await start(page, url);
  await page.locator(id('velocita-0')).tap();

  // Gesti: un dito sposta, due dita ingrandiscono.
  let before = await mapPicture(page);
  await page.touchscreen.tap(1, 1); // nessun effetto: angolo coperto da nessun luogo
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 160, id: 1 }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 320 - i * 15, y: 160 - i * 5, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(800);
  check('un dito che trascina sposta la vista', (await mapPicture(page)) !== before);
  before = await mapPicture(page);
  await pinch(context, page);
  await page.waitForTimeout(800);
  check('due dita che si allontanano ingrandiscono', (await mapPicture(page)) !== before);
  if ((await page.locator(id('luogo')).count()) > 0) await page.keyboard.press('Escape');

  // Un lotto dall'elenco (dal pulsante «Luoghi» sulla mappa): la mappa lo porta al centro; poi un tocco vero sul centro apre la sua scheda.
  await page.locator(id('apri-luoghi')).tap();
  await page.waitForTimeout(600);
  await page.locator(id('luogo-lotto-altoforni')).tap();
  await page.waitForSelector(`${id('luogo')}[data-luogo="lotto-altoforni"]`);
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await gone(page, 'luogo');
  await page.waitForTimeout(500);
  await page.touchscreen.tap(320, 150);
  const opened = await page.waitForSelector(`${id('luogo')}[data-luogo="lotto-altoforni"]`, { timeout: 2500 }).then(
    () => true,
    () => false,
  );
  await page.waitForTimeout(400);
  check('un tocco vero su un lotto apre la sua scheda, e il clic che segue non la chiude', opened && (await page.locator(id('luogo')).isVisible()));
  await page.screenshot({ path: `${shots}luogo-640.png` });
  await page.waitForTimeout(500);
  // Con la scheda aperta il tempo scorre: la pausa deve restare raggiungibile, e la scheda resta.
  await page.locator(id('velocita-1')).tap();
  await page.locator(id('velocita-0')).tap();
  check('con la scheda aperta i comandi del tempo funzionano', (await page.locator(id('velocita-0')).getAttribute('aria-pressed')) === 'true' && (await page.locator(id('luogo')).isVisible()));
  await page.locator(`${id('luogo')} ${id('chiudi')}`).tap();
  const byX = await gone(page, 'luogo');
  const closers: [string, () => Promise<unknown>][] = [
    ['Esc', () => page.keyboard.press('Escape')],
    ['Indietro', () => page.goBack()],
  ];
  const results = [byX];
  for (const [, close] of closers) {
    await page.touchscreen.tap(320, 150);
    await page.waitForSelector(id('luogo'), { timeout: 2500 });
    await page.waitForTimeout(600);
    await close();
    results.push(await gone(page, 'luogo'));
  }
  check('la scheda si chiude con X, Esc e Indietro', results.every(Boolean) && page.url() === url, results.join(', '));

  // Tocco fuori, con la vista iniziale: la scheda dei Tamburi, poi un punto della mappa dove non c'è nessun luogo
  // (con la mappa ingrandita su un lotto, il lotto riempie lo schermo e un punto «fuori» non c'è).
  const fresh = await context.newPage();
  await start(fresh, url);
  await fresh.locator(id('velocita-0')).tap();
  await fresh.touchscreen.tap(500, 180); // a sinistra dei pulsanti «Opzioni» e «Luoghi»
  await fresh.waitForSelector(`${id('luogo')}[data-luogo="tamburi"]`, { timeout: 3000 });
  await fresh.waitForTimeout(600);
  await fresh.touchscreen.tap(40, 90);
  check('toccando la mappa fuori da ogni luogo la scheda si chiude', await gone(fresh, 'luogo'));
  await fresh.close();

  // Rotella, al computer.
  const desk = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await start(desk, url);
  const shot = await mapPicture(desk);
  await desk.mouse.move(640, 360);
  await desk.mouse.wheel(0, -500);
  await desk.waitForTimeout(800);
  check('la rotella del mouse ingrandisce', (await mapPicture(desk)) !== shot);
  await desk.close();
  check('mappa: nessun errore in console', errors.length === 0, errors.join(' | '));
  await context.close();
}

async function checkTime(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext(PHONE);
  await context.clock.install();
  const page = await context.newPage();
  await start(page, url);
  await page.locator(id('velocita-0')).tap();
  // Da qui il tempo della pagina avanza solo quando lo dice la prova.
  await page.clock.pauseAt(Date.now() + 1000);
  const paused = await yearPercent(page);
  await page.clock.runFor(5000);
  check('in pausa il tempo non scorre', (await yearPercent(page)) === paused);
  await page.locator(id('velocita-2')).tap();
  await page.clock.runFor(10_000);
  const fast = await yearPercent(page);
  await page.locator(id('velocita-1')).tap();
  await page.clock.runFor(10_000);
  const normal = (await yearPercent(page)) - fast;
  check('a velocità doppia il tempo scorre il doppio', fast - paused >= 50 && normal >= 27 && normal <= 29, `doppia ${fast - paused}%, normale ${normal}% in 10 s`);
  await page.clock.runFor(36_000);
  check('l’anno si chiude', (await yearShown(page)) === '2028');
  await context.close();

  // Un dilemma con la sua risposta, poi la ricarica riprende dallo stesso punto.
  const c2 = await browser.newContext(PHONE);
  await seedStorage(c2, { [KEY]: fixture });
  const p2 = await c2.newPage();
  await start(p2, url);
  await p2.waitForSelector(id('dilemma'));
  await p2.screenshot({ path: `${shots}dilemma-640.png` });
  await p2.waitForTimeout(600);
  await p2.touchscreen.tap(3, 150);
  await p2.keyboard.press('Escape');
  await p2.goBack().catch(() => undefined);
  await p2.waitForTimeout(400);
  check('il dilemma non si chiude con tocco fuori, Esc o Indietro, e non ha la X', (await p2.locator(id('dilemma')).isVisible()) && (await p2.locator(`${id('dilemma')} ${id('chiudi')}`).count()) === 0 && p2.url() === url);
  await p2.locator(id('opzione')).first().tap();
  await p2.locator(id('conferma-scelta')).tap();
  check('la risposta chiude il dilemma e si salva', (await gone(p2, 'dilemma')) && JSON.parse((await stored(p2))!).state.openDilemmaId === null);
  await p2.waitForFunction(() => Number(document.querySelector('[data-testid=barra] [role=progressbar]')?.getAttribute('aria-valuenow')) >= 4, undefined, { timeout: 20_000 });
  await p2.locator(id('velocita-0')).tap();
  const at = { year: await yearShown(p2), percent: await yearPercent(p2) };
  await p2.reload();
  await p2.waitForSelector(id('inizia'), { timeout: 90_000 });
  const label = await p2.locator(id('inizia')).innerText();
  await p2.locator(id('inizia')).tap();
  await p2.locator(id('velocita-0')).tap();
  const again = await yearPercent(p2);
  // Fino a 3 punti: il tempo che scorre tra «Continua» e la pausa, più lento con la mappa carica (circa 1 s).
  check('dopo la ricarica riprende dallo stesso anno e dallo stesso punto', label === `Continua dal ${at.year}` && Math.abs(again - at.percent) <= 3, `${at.year} ${at.percent}% → ${label}, ${again}%`);
  // Salvataggio versione 2: la velocità doppia, poi la pausa; dopo la ricarica si riparte a velocità doppia.
  await p2.locator(id('velocita-2')).tap();
  await p2.locator(id('velocita-0')).tap();
  await p2.reload();
  await p2.waitForSelector(id('inizia'), { timeout: 90_000 });
  const written = JSON.parse((await stored(p2))!);
  await p2.locator(id('inizia')).tap();
  const fastAgain = (await p2.locator(id('velocita-2')).getAttribute('aria-pressed')) === 'true';
  check('la velocità doppia si salva (versione 2) e dopo la ricarica si riparte da lì', written.version === 2 && written.speed === 2 && fastAgain, `versione ${written.version}, velocità salvata ${written.speed}, doppia premuta: ${fastAgain}`);
  await c2.close();
}

async function checkSaves(browser: Browser, url: string): Promise<void> {
  // Copia corrente rovinata, con una precedente valida.
  {
    const context = await browser.newContext(PHONE);
    await seedStorage(context, { [KEY]: '{rovinata', [`${KEY}:prima`]: fixture });
    const page = await context.newPage();
    await start(page, url);
    await page.waitForSelector(id('avviso-recovered-previous'));
    check('copia rovinata: riprende la precedente, lo dice, e conserva quella rovinata', (await page.locator(id('anno')).innerText()) === '2030' && (await stored(page, `${KEY}:da-parte`)) === '{rovinata');
    await context.close();
  }
  // Partita di una versione futura.
  {
    const context = await browser.newContext({ ...PHONE, acceptDownloads: true });
    const newer = JSON.stringify({ format: 'taranto2127-citta', version: 99 });
    await seedStorage(context, { [KEY]: newer });
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForSelector(id('partita-futura'));
    await page.screenshot({ path: `${shots}partita-futura-640.png` });
    check('partita futura: lo dice e non la tocca', (await stored(page)) === newer);
    await page.waitForTimeout(600);
    await page.locator(id('nuova-dalla-futura')).tap();
    await page.waitForTimeout(600);
    await page.locator(id('conferma')).tap();
    check('«Nuova partita» la mette da parte e riprende a salvare', (await gone(page, 'partita-futura')) && (await stored(page, `${KEY}:futura`)) === newer && JSON.parse((await stored(page))!).format === 'taranto2127-citta');
    // La finestra della partita futura compare durante il caricamento: dopo la scelta si torna a «Inizia».
    await page.locator(id('inizia')).tap({ timeout: 90_000 });
    await gone(page, 'caricamento');
    await page.locator(id('apri-menu')).tap();
    await page.waitForTimeout(600);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator(id('scarica-da-parte-newer')).tap()]);
    check('la partita più nuova messa da parte si scarica da sola, con un nome che dice cos’è', download.suggestedFilename() === 'taranto2127-partita-piu-nuova.json' && readFileSync((await download.path())!, 'utf8') === newer);
    await context.close();
  }
  // Due schede dello stesso browser.
  {
    const context = await browser.newContext(PHONE);
    const first = await context.newPage();
    await start(first, url);
    const second = await context.newPage();
    await start(second, url);
    await second.locator(id('apri-menu')).tap();
    await second.waitForTimeout(600);
    await second.locator(id('nuova-partita')).tap();
    await second.waitForTimeout(600);
    await second.locator(id('conferma')).tap();
    const theirs = await stored(second);
    await first.bringToFront();
    await first.waitForSelector(id('altra-scheda'));
    await first.screenshot({ path: `${shots}altra-scheda-640.png` });
    await first.waitForTimeout(1500);
    check('due schede: quella rimasta indietro si ferma e non sovrascrive', (await stored(first)) === theirs);
    await first.locator(id('continua-qui')).tap();
    check('«Continua qui» riprende la partita dell’altra scheda', (await gone(first, 'altra-scheda')) && JSON.parse((await stored(first))!).state.seed === JSON.parse(theirs!).state.seed);
    await context.close();
  }
  // Archivio che rifiuta le scritture; esportazione e importazione.
  {
    const context = await browser.newContext({ ...PHONE, acceptDownloads: true });
    await context.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('pieno', 'QuotaExceededError');
      };
    });
    const page = await context.newPage();
    await start(page, url);
    await page.waitForSelector(id('avviso-save-failed'));
    await page.screenshot({ path: `${shots}avviso-640.png` });
    check('archivio pieno: l’avviso lo dice, l’archivio resta vuoto e si gioca', (await page.evaluate(() => localStorage.length)) === 0 && (await page.locator(id('salvataggio')).getAttribute('aria-label')) !== 'Partita salvata');
    await page.locator(id('apri-menu')).tap();
    await page.waitForTimeout(600);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator(id('esporta')).tap()]);
    const exported = readFileSync((await download.path())!, 'utf8');
    await page.locator(id('importa-file')).setInputFiles({ name: 'partita.json', mimeType: 'application/json', buffer: Buffer.from(fixture) });
    await page.waitForTimeout(600);
    await page.locator(id('conferma')).tap();
    await page.waitForSelector(id('dilemma'));
    check('si esporta e si importa', JSON.parse(exported).format === 'taranto2127-citta' && (await yearShown(page)) === '2030');
    await context.close();
  }
}

async function checkFailures(browser: Browser, url: string): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 640, height: 300 } });
  await page.route('**/assets/scena-*.js', (r) => r.abort());
  await page.goto(url);
  await page.waitForSelector(id('mappa-guasta'), { timeout: 20_000 });
  await page.screenshot({ path: `${shots}mappa-guasta-640.png` });
  await page.waitForTimeout(10_500);
  check('codice della mappa non scaricabile: messaggio con «Riprova», non una pagina bianca, e niente altro sopra', (await page.locator(id('mappa-riprova')).isVisible()) && (await page.locator(id('messaggio-guasto')).count()) === 0);
  await page.close();

  // Rete lenta: il codice arriva dopo 11 secondi. La sentinella avvisa, poi il gioco parte e l'avviso sparisce.
  const slow = await browser.newPage({ viewport: { width: 640, height: 300 } });
  await slow.route('**/anteprima/assets/index-*.js', async (route) => {
    await new Promise((done) => setTimeout(done, 11_000));
    await route.continue();
  });
  // Senza aspettare il caricamento: l'avviso compare a 10 secondi e sparisce poco dopo.
  await slow.goto(url, { waitUntil: 'commit' });
  const warned = await slow.waitForSelector(id('messaggio-guasto'), { timeout: 15_000 }).then(
    () => true,
    () => false,
  );
  await slow.waitForSelector(id('inizia'), { timeout: 90_000 });
  check('rete lenta: l’avviso dei 10 secondi sparisce quando il gioco parte', warned && (await slow.locator(id('messaggio-guasto')).count()) === 0);
  await slow.close();

  // Luce uguale dopo che il browser sospende e riattiva la grafica.
  // Il livello di dettaglio si fissa: scelto da solo varia da una prova all'altra, e con il paesaggio
  // del nuovo gioco (C3) alto e medio hanno una luminosità diversa (cespugli e ulivi accesi o no).
  const desk = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await start(desk, `${url}?misura=1`);
  await desk.locator(id('velocita-0')).click();
  await desk.waitForFunction(() => (window as unknown as { taranto2127Citta?: unknown }).taranto2127Citta !== undefined);
  await desk.evaluate(() => (window as unknown as { taranto2127Citta: { scegliLivello(s: string): void } }).taranto2127Citta.scegliLivello('medio'));
  await desk.waitForTimeout(2500);
  const light = async () =>
    desk.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 80, c.width, c.height - 160).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
      return s / (d.length / 4);
    }, `data:image/png;base64,${(await desk.screenshot()).toString('base64')}`);
  const before = await light();
  await desk.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid=mappa]')!;
    const ext = (canvas.getContext('webgl2') ?? canvas.getContext('webgl'))!.getExtension('WEBGL_lose_context')!;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 800);
  });
  await desk.waitForTimeout(4000);
  const after = await light();
  check('grafica sospesa e riattivata: si continua, con la stessa luce', (await desk.locator(id('mappa-guasta')).count()) === 0 && Math.abs(after - before) / before < 0.03, `${before.toFixed(1)} → ${after.toFixed(1)}`);
  await desk.close();
}

/**
 * Fluidità alla distanza massima (0,6), dove la campagna e il mare hanno più oggetti (C3): processore
 * rallentato 4×, densità 2, dettaglio medio; si trascina la mappa per 8 secondi e si legge il
 * 95° percentile dei tempi delle immagini nel pannello di misura. Limite: 33 ms, cioè 30 immagini al secondo.
 */
async function checkSmooth(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 640, height: 300 }, deviceScaleFactor: 2 });
  await prepare(context);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.goto(`${url}?misura=1`);
  await page.waitForSelector(id('inizia'), { timeout: 90_000 });
  await page.locator(id('inizia')).click();
  await gone(page, 'caricamento');
  await page.locator(id('velocita-0')).click();
  // Il più lontano possibile, con il comando della mappa (la rotella cadrebbe sul pannello delle misure).
  await page.waitForFunction(() => (window as unknown as { taranto2127Citta?: unknown }).taranto2127Citta !== undefined);
  await page.evaluate(() => {
    const m = (window as unknown as { taranto2127Citta: { ingrandisci(k: number): void; scegliLivello(s: string): void } }).taranto2127Citta;
    m.ingrandisci(0.0001);
    // Il livello si fissa al medio, come chiede la scheda C3: scelto da solo cambia da una prova all'altra.
    m.scegliLivello('medio');
  });
  await page.waitForTimeout(2500);
  const ppm = await page.evaluate(() => (window as unknown as { taranto2127Citta: { info(): { ppm: number } } }).taranto2127Citta.info().ppm);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Si trascina dalla parte destra della mappa, lontano dal pannello delle misure: 4 secondi di
  // riscaldamento (materiali, ombre), poi 8 secondi di misura.
  const trascina = async (ms: number) => {
    const fine = Date.now() + ms;
    for (let k = 0; Date.now() < fine; k++) {
      const verso = k % 2 === 0 ? 1 : -1;
      await page.mouse.move(470, 170);
      await page.mouse.down();
      for (let s = 1; s <= 10; s++) await page.mouse.move(470 + verso * s * 9, 170 + verso * s * 5);
      await page.mouse.up();
    }
  };
  await trascina(4000);
  await page.locator(id('azzera-misure')).click();
  await trascina(8000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1300);
  const text = await page.locator(id('misure')).innerText();
  const p95 = Number(/percentile ([\d.]+) ms/.exec(text)?.[1] ?? 'NaN');
  const level = /Dettaglio: (\S+)/.exec(text)?.[1] ?? '?';
  check('alla distanza massima (0,6), dettaglio medio, processore rallentato 4×, la mappa si trascina a 30 immagini al secondo o più', Math.abs(ppm - 0.6) < 1e-6 && level === 'medio' && p95 < 33, `zoom ${ppm}, 95° percentile ${p95} ms, dettaglio ${level}`);
  await context.close();
}

/**
 * Zoom e bordi (C3, D42): lo zoom resta tra 0,6 e 3; spingendo la mappa oltre ogni bordo, in ogni
 * orientamento, i quattro angoli della tela restano dentro il riquadro dei dati (mai le fasce di oltre
 * la zona). Una schermata per bordo, a 640 × 300, per Michele.
 */
async function checkBorders(browser: Browser, url: string): Promise<void> {
  const dentro = (p: { x: number; y: number }, poly: { x: number; y: number }[]) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!;
      const b = poly[j]!;
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };
  for (const [w, h] of [
    [640, 300],
    [1280, 720],
  ] as const) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    await prepare(context);
    const page = await context.newPage();
    await page.goto(`${url}?misura=1`);
    await page.waitForSelector(id('inizia'), { timeout: 90_000 });
    await page.locator(id('inizia')).click();
    await gone(page, 'caricamento');
    await page.locator(id('velocita-0')).click();
    await page.waitForFunction(() => (window as unknown as { taranto2127Citta?: unknown }).taranto2127Citta !== undefined);
    const call = <T,>(fn: string, ...args: unknown[]) =>
      page.evaluate(([f, a]) => {
        const m = (window as unknown as { taranto2127Citta: Record<string, (...x: unknown[]) => unknown> }).taranto2127Citta;
        return m[f as string]!(...(a as unknown[]));
      }, [fn, args] as const) as Promise<T>;
    await call('ingrandisci', 1000);
    await page.waitForTimeout(1500);
    const vicino = (await call<{ ppm: number }>('info')).ppm;
    await call('ingrandisci', 0.0001);
    await page.waitForTimeout(1500);
    const lontano = (await call<{ ppm: number }>('info')).ppm;
    check(`${w} × ${h}: lo zoom va da 0,6 a 3`, Math.abs(vicino - 3) < 1e-6 && Math.abs(lontano - 0.6) < 1e-6, `più vicino ${vicino}, più lontano ${lontano}`);
    const fuori: string[] = [];
    const nomi = ['ovest', 'est', 'nord', 'sud'];
    for (let o = 0; o < 4; o++) {
      for (const [k, [dx, dy]] of ([[1e5, 0], [-1e5, 0], [0, 1e5], [0, -1e5], [1e5, 1e5], [-1e5, -1e5]] as const).entries()) {
        await call('spingi', null, dx, dy);
        await page.waitForTimeout(700);
        const { vertici } = await call<{ vertici: { x: number; y: number }[] }>('areaLibera');
        const angoli = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
        if (!angoli.every((p) => dentro(p, vertici))) fuori.push(`orientamento ${o}, spinta ${k}`);
        if (w === 640 && o === 0 && k < 4) await page.screenshot({ path: `${shots}bordo-${nomi[k]}-640.png` });
      }
      await call('ruota', 1);
      await page.waitForTimeout(900);
    }
    check(`${w} × ${h}: spingendo la mappa oltre ogni bordo, in ogni orientamento, la tela resta dentro i dati`, fuori.length === 0, fuori.join('; '));
    await context.close();
  }
}

// ---------- Città nuova in stile «gioco» (C4b, ?mappa=gioco) ----------

interface NewView {
  x: number;
  y: number;
  distance: number;
  tilt: number;
  azimuth: number;
}
interface NewInfo {
  fps: number;
  frames: number;
  drawn: number;
  p95: number;
  view: NewView;
  cameraHeight: number;
  groundBelowCamera: number;
  limits: { minX: number; minY: number; maxX: number; maxY: number };
  play: { minX: number; minY: number; maxX: number; maxY: number };
  detail: string;
  gpu: string;
  resolution: number;
  shadowPasses: number;
  triangles: number;
  calls: number;
  buildingTiles: { triangles: number; pending: number };
  treeTiles: { pending: number; trees: number };
}
/** Le stesse inquadrature a ogni verifica, per confrontare le schermate da una parte all'altra di C4. */
const NEW_VIEWS: Record<string, NewView> = {
  partenza: { x: 2489, y: -2409, distance: 1400, tilt: 0.95, azimuth: 2.4 },
  'citta-vecchia': { x: 2300, y: -2450, distance: 700, tilt: 1.05, azimuth: 2.6 },
  tamburi: { x: 600, y: -600, distance: 2500, tilt: 1.15, azimuth: 2.0 },
  'mar-piccolo': { x: 4500, y: -500, distance: 3500, tilt: 1.15, azimuth: 0.4 },
  lungomare: { x: 3100, y: -3200, distance: 600, tilt: 1.2, azimuth: 3.6 },
  'dall-alto': { x: 1000, y: -1000, distance: 4200, tilt: 0.12, azimuth: 0 },
  // Luoghi simbolo (C4e).
  'castello-ponte': { x: 2410, y: -2440, distance: 280, tilt: 1.05, azimuth: 0.5 },
  duomo: { x: 1912, y: -2094, distance: 170, tilt: 1.0, azimuth: -1.4 },
  governo: { x: 2680, y: -2740, distance: 300, tilt: 1.0, azimuth: -0.7 },
  concattedrale: { x: 5456, y: -3666, distance: 240, tilt: 1.1, azimuth: 0.4 },
  marinai: { x: 2509, y: -2556, distance: 55, tilt: 1.25, azimuth: 0.3 },
};

/** Chiama una funzione della scena, dalla pagina. */
type Call = (fn: string, ...args: unknown[]) => Promise<unknown>;
const sceneCall =
  (page: Page, name: 'taranto2127Gioco' | 'taranto2127Citta'): Call =>
  (fn, ...args) =>
    page.evaluate(([n, f, a]) => (window as unknown as Record<string, Record<string, (...x: unknown[]) => unknown>>)[n as string]![f as string]!(...(a as unknown[])), [name, fn, args] as const);

/** Apre la città nuova e aspetta che sia disegnata. */
async function openNewMap(page: Page, url: string, detail?: string): Promise<Call> {
  await page.goto(`${url}?mappa=gioco${detail !== undefined ? `&dettaglio=${detail}` : ''}`);
  await page.waitForFunction(() => (window as unknown as { taranto2127Gioco?: unknown }).taranto2127Gioco !== undefined, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return sceneCall(page, 'taranto2127Gioco');
}

/**
 * Aspetta che la città sia costruita tutta attorno al punto guardato: i riquadri di edifici e alberi si
 * costruiscono a telecamera ferma, pochi millesimi per immagine. Vero se ci riesce in `ms`.
 */
async function settled(call: Call, ms = 60_000): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const i = (await call('info')) as NewInfo;
    if (i.buildingTiles.pending === 0 && i.treeTiles.pending === 0) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

const insideRect = (x: number, y: number, r: { minX: number; minY: number; maxX: number; maxY: number }) => x >= r.minX - 1e-6 && x <= r.maxX + 1e-6 && y >= r.minY - 1e-6 && y <= r.maxY + 1e-6;

/**
 * Città nuova (C4b): si apre senza errori, la sentinella d'avvio non la copre, i crediti si vedono;
 * sul PC tastiera, trascinamento, tasto destro e rotellina muovono la telecamera; il punto guardato
 * non esce dalla zona più 1,5 km e la telecamera resta sopra il terreno; sul telefono un dito sposta,
 * due dita avvicinano, in verticale compare «Gira il telefono». Schermate delle stesse inquadrature.
 */
async function checkNewMap(browser: Browser, url: string): Promise<void> {
  // ---- PC ----
  const desk = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await prepare(desk);
  const page = await desk.newPage();
  const errors = errorsOf(page);
  // Le schermate si fanno sempre al livello «PC», per confrontarle da una scheda all'altra.
  const call = await openNewMap(page, url, 'pc');
  const info = () => call('info') as Promise<NewInfo>;
  // I crediti non stanno sulla mappa (D51): li apre il pulsante, con tutte le fonti obbligatorie.
  await page.locator(id('crediti-gioco')).click();
  const credits = await page.locator(id('finestra-crediti')).innerText();
  check('città nuova: il pulsante «Crediti» mostra tutte le attribuzioni obbligatorie', /OpenStreetMap/.test(credits) && /Sentinel/.test(credits) && /all rights reserved/.test(credits));
  await page.waitForTimeout(600);
  const under = (await info()).view;
  await page.keyboard.press('KeyW', { delay: 300 });
  const kept = (await info()).view;
  await page.keyboard.press('Escape');
  check('città nuova: con i crediti aperti i tasti non muovono la mappa, ed Esc li chiude', (await gone(page, 'finestra-crediti')) && Math.hypot(kept.x - under.x, kept.y - under.y) < 1);

  const hold = async (keys: string[], ms: number) => {
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(ms);
    for (const k of keys.reverse()) await page.keyboard.up(k);
    await page.waitForTimeout(300);
  };
  const v0 = (await info()).view;
  await hold(['KeyW'], 600);
  const vW = (await info()).view;
  const forward = (vW.x - v0.x) * -Math.sin(v0.azimuth) + (vW.y - v0.y) * Math.cos(v0.azimuth);
  await hold(['KeyQ'], 400);
  const vQ = (await info()).view;
  await hold(['KeyR'], 400);
  const vR = (await info()).view;
  await hold(['NumpadSubtract'], 400);
  const vM = (await info()).view;
  const rotation = Math.atan2(Math.sin(vQ.azimuth - vW.azimuth), Math.cos(vQ.azimuth - vW.azimuth)); // l'azimut ricomincia dopo π
  check('città nuova: W va avanti, Q ruota, R inclina verso l’alto, − allontana', forward > 50 && rotation > 0.2 && vR.tilt < vQ.tilt - 0.1 && vM.distance > vR.distance * 1.1, `avanti ${Math.round(forward)} m, azimut ${vW.azimuth.toFixed(2)}→${vQ.azimuth.toFixed(2)}, inclinazione ${vQ.tilt.toFixed(2)}→${vR.tilt.toFixed(2)}, distanza ${Math.round(vR.distance)}→${Math.round(vM.distance)}`);

  const drag = async (button: 'left' | 'right', dx: number, dy: number) => {
    await page.mouse.move(700, 400);
    await page.mouse.down({ button });
    for (let s = 1; s <= 12; s++) await page.mouse.move(700 + (dx * s) / 12, 400 + (dy * s) / 12);
    await page.mouse.up({ button });
    await page.waitForTimeout(800);
  };
  const before = (await info()).view;
  await drag('left', -250, 0);
  const afterDrag = (await info()).view;
  await drag('right', 200, 0);
  const afterRotate = (await info()).view;
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(900);
  const afterWheel = (await info()).view;
  check(
    'città nuova: trascinare sposta, il tasto destro ruota, la rotellina avvicina',
    Math.hypot(afterDrag.x - before.x, afterDrag.y - before.y) > 30 && Math.abs(afterRotate.azimuth - afterDrag.azimuth) > 0.1 && afterWheel.distance < afterRotate.distance * 0.9,
    `spostamento ${Math.round(Math.hypot(afterDrag.x - before.x, afterDrag.y - before.y))} m, rotazione ${(afterRotate.azimuth - afterDrag.azimuth).toFixed(2)}, distanza ${Math.round(afterRotate.distance)}→${Math.round(afterWheel.distance)}`,
  );

  // Spinta verso ogni bordo, con la tastiera e trascinando col mouse: il punto guardato arriva al
  // limite (la zona più 1,5 km, dentro le mappe) e non lo supera.
  const escapes: string[] = [];
  const onEdge = (i: NewInfo) => {
    const outer = { minX: i.play.minX - 1500, minY: i.play.minY - 1500, maxX: i.play.maxX + 1500, maxY: i.play.maxY + 1500 };
    const inside = insideRect(i.view.x, i.view.y, outer) && insideRect(i.view.x, i.view.y, i.limits);
    const gap = Math.min(i.view.x - i.limits.minX, i.limits.maxX - i.view.x, i.view.y - i.limits.minY, i.limits.maxY - i.view.y);
    return inside && gap < 1;
  };
  for (const [name, keys] of [
    ['nord', ['KeyW']],
    ['est', ['KeyD']],
    ['sud', ['KeyS']],
    ['ovest', ['KeyA']],
  ] as const) {
    await call('look', { x: 1000, y: -1000, distance: 4200, azimuth: 0, tilt: 1 });
    await hold(['ShiftLeft', ...keys], 5000);
    const i = await info();
    if (!onEdge(i)) escapes.push(`tastiera ${name}: ${Math.round(i.view.x)}, ${Math.round(i.view.y)}`);
  }
  for (const [name, dx, dy] of [
    ['su', 0, 300],
    ['destra', -300, 0],
    ['giù', 0, -300],
    ['sinistra', 300, 0],
  ] as const) {
    await call('look', { x: 1000, y: -1000, distance: 4200, azimuth: 0, tilt: 1 });
    for (let k = 0; k < 15; k++) await drag('left', dx, dy);
    const i = await info();
    if (!onEdge(i)) escapes.push(`mouse ${name}: ${Math.round(i.view.x)}, ${Math.round(i.view.y)}`);
  }
  check('città nuova: spingendo verso ogni bordo, con tastiera e mouse, il punto guardato si ferma alla zona giocabile più 1,5 km', escapes.length === 0, escapes.join('; '));

  // Da vicino e radenti, sopra le colline e sopra il mare: la telecamera resta sopra il suolo.
  const low: string[] = [];
  for (const [x, y] of [
    [-2500, 3500],
    [5500, 1500],
    [2000, -3500],
  ] as const) {
    await call('look', { x, y, distance: 45, tilt: 1.32, azimuth: 1 });
    await hold(['KeyF', 'KeyS'], 800);
    const i = await info();
    if (i.cameraHeight < i.groundBelowCamera + 5.9) low.push(`${x}, ${y}: ${i.cameraHeight.toFixed(1)} sopra ${i.groundBelowCamera.toFixed(1)}`);
  }
  check('città nuova: da vicino e radente la telecamera resta sopra il terreno', low.length === 0, low.join('; '));

  const unfinished: string[] = [];
  for (const [name, v] of Object.entries(NEW_VIEWS)) {
    await call('look', v);
    await page.waitForTimeout(300);
    if (!(await settled(call))) unfinished.push(name);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shots}citta-gioco-${name}-1280.png` });
  }
  check('città nuova, PC: a telecamera ferma edifici e alberi attorno a ogni inquadratura si costruiscono entro un minuto', unfinished.length === 0, unfinished.join(', '));
  await page.waitForTimeout(9500); // oltre i 10 secondi della sentinella d'avvio
  const sentinel = await page.locator('#sentinella').count();
  check('città nuova, PC: nessun errore in console e nessuna sentinella d’avvio', errors.length === 0 && sentinel === 0, [...errors, sentinel > 0 ? 'sentinella' : ''].filter((e) => e !== '').join(' | '));
  await desk.close();

  // ---- Telefono in orizzontale ----
  const phone = await browser.newContext(PHONE);
  await prepare(phone);
  const tel = await phone.newPage();
  const phoneErrors = errorsOf(tel);
  const tcall = await openNewMap(tel, url);
  const tinfo = () => tcall('info') as Promise<NewInfo>;
  check('città nuova, telefono: dettaglio «telefono» scelto da solo con le dita', (await tinfo()).detail === 'telefono');
  const cdp = await phone.newCDPSession(tel);
  const t0 = (await tinfo()).view;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 160, id: 1 }] });
  for (let s = 1; s <= 10; s++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 320 - s * 12, y: 160, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await tel.waitForTimeout(800);
  const t1 = (await tinfo()).view;
  await pinch(phone, tel);
  await tel.waitForTimeout(800);
  const t2 = (await tinfo()).view;
  check('città nuova, telefono: un dito sposta, due dita che si allargano avvicinano', Math.hypot(t1.x - t0.x, t1.y - t0.y) > 30 && t2.distance < t1.distance * 0.95, `spostamento ${Math.round(Math.hypot(t1.x - t0.x, t1.y - t0.y))} m, distanza ${Math.round(t1.distance)}→${Math.round(t2.distance)}`);
  await tcall('look', NEW_VIEWS['partenza']);
  await tel.waitForTimeout(300);
  check('città nuova, telefono: a telecamera ferma edifici e alberi attorno alla partenza si costruiscono entro un minuto', await settled(tcall));
  await tel.waitForTimeout(500);
  await tel.screenshot({ path: `${shots}citta-gioco-partenza-640.png` });
  await tel.setViewportSize({ width: 300, height: 640 });
  const turned = await tel.waitForSelector(id('gira-telefono'), { timeout: 3000 }).then(
    () => true,
    () => false,
  );
  await tel.screenshot({ path: `${shots}citta-gioco-verticale.png` });
  await tel.setViewportSize({ width: 640, height: 300 });
  const back = await gone(tel, 'gira-telefono');
  check('città nuova, telefono: in verticale compare «Gira il telefono», in orizzontale sparisce', turned && back);
  check('città nuova, telefono: nessun errore in console', phoneErrors.length === 0, phoneErrors.join(' | '));
  await phone.close();
}

/** Viste per la fluidità: la più larga, e da vicino sopra gli uliveti più fitti e sul lungomare. */
const SMOOTH_VIEWS: Record<string, NewView> = {
  'alla distanza massima': { x: 600, y: -600, distance: 4200, tilt: 1.15, azimuth: 2.0 },
  'da vicino, uliveti': { x: 2710, y: 2050, distance: 250, tilt: 1.1, azimuth: 1 },
  'da vicino, lungomare': { x: 3100, y: -3200, distance: 400, tilt: 1.2, azimuth: 3.6 },
};
/** Se altri programmi usano la stessa scheda più di così, la misura non dice niente della mappa. */
const BUSY_GPU = 25;
/** Oltre questa quota di processore occupato, in tutto il PC, la misura non vale: la mappa ne usa molto meno. */
const BUSY_CPU = 95;
/** Tempi del processore dall'accensione, in tutto il PC: fermo e totale. */
const cpuTimes = () =>
  cpus().reduce(
    (a, { times: t }) => ({ idle: a.idle + t.idle, all: a.all + t.idle + t.user + t.nice + t.sys + t.irq }),
    { idle: 0, all: 0 },
  );

/**
 * Quanto usano adesso le schede video gli altri programmi, in percentuale: la più occupata. Si chiama
 * prima di aprire il browser di prova. Solo Windows; altrove 0.
 */
function gpuLoad(): number {
  if (process.platform !== 'win32') return 0;
  const script =
    "$s=(Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -SampleInterval 2 -MaxSamples 2 -ErrorAction SilentlyContinue).CounterSamples; if($s){($s | Group-Object {[regex]::Match($_.InstanceName,'luid_\\w+_phys_\\d+').Value} | ForEach-Object {($_.Group | Measure-Object CookedValue -Sum).Sum/2} | Measure-Object -Maximum).Maximum}";
  try {
    return Number(execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim().replace(',', '.')) || 0;
  } catch {
    return 0;
  }
}

/** Trascina la mappa avanti e indietro per `ms`. */
async function dragAbout(page: Page, ms: number): Promise<void> {
  const end = Date.now() + ms;
  for (let k = 0; Date.now() < end; k++) {
    const sign = k % 2 === 0 ? 1 : -1;
    await page.mouse.move(800, 420);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(800 + sign * i * 14, 420 + sign * i * 6);
    await page.mouse.up();
  }
}

/** Misura la fluidità dell'inquadratura presente, già costruita: ombre ferme, poi almeno 30 immagini al secondo trascinando. */
async function smoothAt(page: Page, call: Call, where: string, load: number): Promise<void> {
  const info = () => call('info') as Promise<NewInfo>;
  await call('resetTimes');
  await page.waitForTimeout(1500);
  const still = await info();
  check(`${where}: a telecamera ferma le ombre non si ridisegnano`, still.drawn > 5 && still.shadowPasses <= 1, `${still.shadowPasses} volte su ${still.drawn} immagini`);
  await dragAbout(page, 3000); // il tempo di scegliere la risoluzione
  await call('resetTimes');
  const from = cpuTimes();
  await dragAbout(page, 4000);
  const i = await info();
  const to = cpuTimes();
  const cpu = 100 * (1 - (to.idle - from.idle) / Math.max(1, to.all - from.all));
  const said = `${Math.round(i.fps)} immagini al secondo su ${i.frames}, 95° percentile ${i.p95.toFixed(1)} ms, risoluzione ${Math.round(i.resolution * 100)}%, ${(i.triangles / 1e6).toFixed(2)} milioni di triangoli, ombre ${i.shadowPasses} volte, processore del PC al ${cpu.toFixed(0)}%`;
  const label = `${where}: almeno 30 immagini al secondo`;
  if (i.frames >= 20 && i.fps < 30 && load > BUSY_GPU) undecided(label, `${said}; prima della prova la scheda video più occupata del PC era al ${load.toFixed(0)}%`);
  else if (i.frames >= 20 && i.fps < 30 && cpu > BUSY_CPU) undecided(label, `${said}; il processore è occupato da altri programmi`);
  else check(label, i.frames >= 60 && i.fps >= 30, said);
}

/**
 * Fluidità della città nuova (C5, D48), a 1280 × 720, trascinando la mappa. Con la grafica integrata
 * (quella che il browser di prova usa da solo, riferimento per i PC delle scuole) il gioco sceglie il
 * livello «leggero»; con la scheda dedicata il livello «PC». Decidono tutte le viste, anche da vicino:
 * almeno 30 immagini al secondo di media. Se la scheda è già occupata da altri programmi la misura
 * non vale, e lo si dice invece di dare la colpa alla mappa o di promuoverla.
 */
async function checkNewMapSmooth(_: Browser, url: string): Promise<void> {
  const channel = process.env['BROWSER'] === 'chrome' ? 'chrome' : 'msedge';
  for (const [card, args] of [
    ['integrata', []],
    ['dedicata', ['--force_high_performance_gpu']],
  ] as const) {
    const load = gpuLoad();
    const browser = await chromium.launch({ channel, args: [...args] });
    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await prepare(context);
      const page = await context.newPage();
      const call = await openNewMap(page, url);
      const info = () => call('info') as Promise<NewInfo>;
      const first = await info();
      console.log(`     scheda ${card}: ${first.gpu || 'nome non disponibile'}, già occupata al ${load.toFixed(0)}% da altri programmi, livello «${first.detail}»`);
      check(`città nuova, PC, scheda ${card}: il livello è quello giusto per la scheda`, first.detail === chooseDetail(false, null, first.gpu), first.detail);
      for (const [name, view] of Object.entries(SMOOTH_VIEWS)) {
        await call('look', view);
        await page.waitForTimeout(300);
        check(`città nuova, PC, scheda ${card}, ${name}: la città è costruita prima della misura`, await settled(call));
        await smoothAt(page, call, `città nuova, PC, scheda ${card}, ${name}`, load);
      }
      await context.close();
    } finally {
      await browser.close();
    }
  }
}

// ---------- La partita sulla città nuova (T2a, ?citta=nuova) ----------

const LOTS = ['lotto-parchi-minerali', 'lotto-cokerie', 'lotto-altoforni', 'lotto-acciaieria', 'lotto-laminatoi', 'lotto-banchine'];

/** Apre la partita sulla città nuova, in pausa, con la scena a disposizione della prova. */
async function openNewGame(page: Page, url: string): Promise<Call> {
  await start(page, `${url}?citta=nuova&misura=1`);
  await page.locator(id('velocita-0')).click();
  await page.waitForFunction(() => (window as unknown as { taranto2127Citta?: unknown }).taranto2127Citta !== undefined);
  return sceneCall(page, 'taranto2127Citta');
}
/** La telecamera è ferma: due letture uguali. */
async function still(page: Page, call: Call): Promise<NewView> {
  let last = '';
  for (let k = 0; k < 40; k++) {
    const view = ((await call('info')) as NewInfo).view;
    if (JSON.stringify(view) === last) return view;
    last = JSON.stringify(view);
    await page.waitForTimeout(200);
  }
  return ((await call('info')) as NewInfo).view;
}
const placeOpen = (page: Page, lot: string) =>
  page.waitForSelector(`${id('luogo')}[data-luogo="${lot}"]`, { timeout: 2500 }).then(
    () => true,
    () => false,
  );

/**
 * Ogni lotto si apre dall'elenco, con la mappa che ci vola e lo lascia nella parte libera, e poi con un
 * tocco (telefono) o un clic (PC) veri sulla mappa. Trascinare non apre niente. Le etichette si leggono,
 * e dicono la fase di un progetto. Con una finestra aperta la tastiera non muove la mappa.
 */
async function checkNewGame(browser: Browser, url: string): Promise<void> {
  for (const [name, options] of [
    ['telefono 640 × 300', PHONE],
    ['PC 1280 × 720', { viewport: { width: 1280, height: 720 } }],
  ] as const) {
    const touch = options === PHONE;
    const { width, height } = options.viewport!;
    const context = await browser.newContext(options);
    await prepare(context);
    // La partita di prova senza il dilemma aperto, che coprirebbe la mappa.
    const save = JSON.parse(fixture) as { state: object };
    await seedStorage(context, { [KEY]: JSON.stringify({ ...save, state: { ...save.state, openDilemmaId: null } }) });
    const page = await context.newPage();
    const errors = errorsOf(page);
    const call = await openNewGame(page, url);
    await settled(call);
    await page.addStyleTag({ content: '.measure { display: none }' }); // il riquadro delle misure non fa parte del gioco
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shots}citta-partita-${width}.png` });
    const labels = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.lot-label')]
        .filter((e) => e.style.visibility !== 'hidden')
        .map((e) => ({ text: e.innerText, size: Math.min(...[...e.children].map((c) => parseFloat(getComputedStyle(c).fontSize))) })),
    );
    check(`partita sulla città nuova, ${name}: etichette da 14 px o più, almeno tre in vista`, labels.length >= 3 && labels.every((l) => l.size >= 14), labels.map((l) => l.text.replace('\n', ': ')).join(', '));
    const note = await page.locator(id('etichetta-lotto-parchi-minerali')).textContent();
    check(`partita sulla città nuova, ${name}: l’etichetta dice che il cantiere è aperto`, note?.endsWith('In cantiere') === true, note ?? '');

    const press = (x: number, y: number) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const failed: string[] = [];
    for (const lot of LOTS) {
      // Si parte dal mare, con il lotto fuori vista: se la mappa non vola, non compare.
      await call('look', { x: 2000, y: -3800, distance: 700, tilt: 0.8, azimuth: 3.1 });
      await page.waitForTimeout(300);
      await page.locator(id('apri-luoghi')).click();
      await page.waitForTimeout(500);
      await page.locator(id(`luogo-${lot}`)).click();
      if (!(await placeOpen(page, lot))) failed.push(`${lot}: dall’elenco`);
      await page.waitForTimeout(900); // il volo
      await still(page, call);
      const at = (await call('screenPosition', lot)) as { x: number; y: number } | null;
      const covered = at === null || (await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName !== 'CANVAS', at));
      if (at === null || covered || at.x < 0 || at.y < 0 || at.x > width || at.y > height) {
        failed.push(`${lot}: coperto o fuori dopo il volo`);
        continue;
      }
      if (lot === 'lotto-altoforni') await page.screenshot({ path: `${shots}citta-partita-luogo-${width}.png` });
      await page.keyboard.press('Escape');
      await gone(page, 'luogo');
      await page.waitForTimeout(500);
      // Un punto del lotto fuori dall'etichetta: così si prova la mappa, non il cartello.
      const spot = await page.evaluate(
        ({ lot, at }) => {
          const label = document.querySelector(`[data-testid="etichetta-${lot}"]`)!.getBoundingClientRect();
          const scene = (window as unknown as { taranto2127Citta: { placeAtScreen: (x: number, y: number) => string | null } }).taranto2127Citta;
          for (let r = 10; r < 160; r += 5)
            for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]] as const) {
              const [x, y] = [at.x + dx * r, at.y + dy * r];
              const outside = x < label.left - 4 || x > label.right + 4 || y < label.top - 4 || y > label.bottom + 4;
              if (outside && document.elementFromPoint(x, y)?.tagName === 'CANVAS' && scene.placeAtScreen(x, y) === lot) return { x, y };
            }
          return null;
        },
        { lot, at },
      );
      if (spot === null) {
        failed.push(`${lot}: nessun punto da toccare fuori dall’etichetta`);
        continue;
      }
      await press(spot.x, spot.y);
      if (!(await placeOpen(page, lot))) failed.push(`${lot}: ${touch ? 'tocco' : 'clic'}`);
      await page.waitForTimeout(500);
      if ((await page.locator(id('luogo')).count()) !== 1) failed.push(`${lot}: la scheda si richiude da sola`);
      await page.keyboard.press('Escape');
      await gone(page, 'luogo');
    }
    check(`partita sulla città nuova, ${name}: ogni lotto si apre dall’elenco, resta in vista dopo il volo, e si apre con un ${touch ? 'tocco' : 'clic'} vero`, failed.length === 0, failed.join('; '));

    const from = await still(page, call);
    const [cx, cy] = [width / 2, height / 2];
    if (touch) {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
      for (let s = 1; s <= 8; s++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - s * 10, y: cy, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      for (let s = 1; s <= 8; s++) await page.mouse.move(cx - s * 10, cy);
      await page.mouse.up();
    }
    await page.waitForTimeout(600);
    const to = await still(page, call);
    check(`partita sulla città nuova, ${name}: trascinare sposta la mappa e non apre nessuna scheda`, Math.hypot(to.x - from.x, to.y - from.y) > 20 && (await page.locator(id('luogo')).count()) === 0);

    if (!touch) {
      const pressW = async () => {
        const a = await still(page, call);
        await page.keyboard.down('KeyW');
        await page.waitForTimeout(500);
        await page.keyboard.up('KeyW');
        const b = await still(page, call);
        return Math.hypot(b.x - a.x, b.y - a.y);
      };
      await page.locator(id('apri-menu')).click();
      await page.waitForSelector(id('menu'));
      const withMenu = await pressW();
      await page.keyboard.press('Escape');
      await gone(page, 'menu');
      const without = await pressW();
      check('partita sulla città nuova: con il menu aperto i tasti non muovono la mappa, chiuso sì', withMenu < 1 && without > 20, `${Math.round(withMenu)} m e ${Math.round(without)} m`);
    }
    check(`partita sulla città nuova, ${name}: nessun errore in console`, errors.length === 0, errors.join(' | '));
    await context.close();
  }
}

// ---------- Costruire (T2b) ----------

/**
 * Una partita nuova, giocata solo con l'interfaccia, porta un lotto da fermo a in funzione: con il tocco
 * (telefono), con il mouse e con la sola tastiera (PC). I dilemmi si aprono e si rispondono. Il tempo del
 * gioco corre di più perché la prova allunga i passi dell'orologio della pagina: regole e comandi sono quelli veri.
 */
async function checkBuild(browser: Browser, url: string): Promise<void> {
  const PC: BrowserContextOptions = { viewport: { width: 1280, height: 720 } };
  const runs = [
    ['telefono 640 × 300, tocco', PHONE, 'touch'],
    ['PC 1280 × 720, mouse', PC, 'mouse'],
    ['PC 1280 × 720, tastiera', PC, 'keys'],
    ['640 × 300, tastiera', { viewport: { width: 640, height: 300 } } as BrowserContextOptions, 'keys'],
  ] as const;
  const FASTER = 30;
  const lot = 'lotto-parchi-minerali';
  const play = async ([name, options, input]: (typeof runs)[number]): Promise<void> => {
    const label = `si costruisce, ${name}`;
    const context = await browser.newContext(options);
    await prepare(context);
    await context.addInitScript((factor: number) => {
      const real = window.requestAnimationFrame.bind(window);
      let last = 0;
      let extra = 0;
      window.requestAnimationFrame = (f) =>
        real((now) => {
          if ((window as unknown as { __fast?: boolean }).__fast === true && now > last) extra += (now - last) * (factor - 1);
          last = Math.max(last, now);
          f(now + extra);
        });
    }, FASTER);
    const page = await context.newPage();
    const errors = errorsOf(page);
    const fast = (on: boolean) => page.evaluate((v) => void ((window as unknown as { __fast?: boolean }).__fast = v), on);

    /** Preme un comando nel modo della prova. Con la tastiera ci arriva solo con Tab. */
    const press = async (testId: string): Promise<void> => {
      const target = page.locator(id(testId)).first();
      await target.waitFor({ timeout: 5000 });
      if (input === 'keys') {
        for (let k = 0; k < 80; k++) {
          if (await target.evaluate((e) => e === document.activeElement || e.contains(document.activeElement))) {
            await page.keyboard.press(testId === 'opzione' ? 'Space' : 'Enter');
            return;
          }
          await page.keyboard.press('Tab');
        }
        throw new Error(`${testId} non si raggiunge con Tab`);
      }
      await page.waitForTimeout(500); // una finestra appena aperta ignora i tocchi
      if (input === 'touch') await target.tap();
      else await target.click();
    };
    const picture = async (what: string) => {
      if (input !== 'keys') await page.screenshot({ path: `${shots}costruire-${what}-${options.viewport!.width}.png` });
    };
    /** Una finestra senza parti tagliate di lato, con contrasto e comandi in regola. */
    const wellMade = async (what: string) => {
      const wide = await page.evaluate(() => [...document.querySelectorAll('.layer-panel')].some((p) => p.scrollWidth > p.clientWidth + 1));
      const contrast = await contrastProblems(page);
      check(`${label}: ${what} si legge e sta nello schermo`, !wide && contrast.length === 0, `${wide ? 'più larga del riquadro ' : ''}${contrast.join('; ')}`);
    };
    const openLot = async () => {
      await press('apri-luoghi');
      await press(`luogo-${lot}`);
      await page.locator(`${id('luogo')}[data-luogo="${lot}"]`).waitFor({ timeout: 5000 });
    };
    const saved = async () => JSON.parse((await stored(page)) ?? '{"state":{"projects":[],"history":[]}}').state as { projects: { phase: string; shortcutTaken: boolean }[]; economy?: { funds: { state: number } } };

    await page.goto(`${url}?citta=nuova`);
    await page.waitForSelector(id('inizia'), { timeout: 90_000 });
    await press('inizia');
    await gone(page, 'caricamento');
    const began = Date.now();
    await openLot();
    await wellMade('la scheda del lotto');
    await press('trasforma');
    await page.waitForSelector(id('confronto'));
    await page.waitForTimeout(300);
    await picture('confronto');
    await wellMade('il confronto');
    await press('strada-energy');
    await page.waitForSelector(id('anteprima-strada'));
    await page.waitForTimeout(300);
    await picture('anteprima');
    await wellMade('l’anteprima');
    const confirmBox = await page.locator(id('avvia-cantiere')).boundingBox();
    check(`${label}: la conferma è in vista senza scorrere`, confirmBox !== null && confirmBox.y + confirmBox.height <= options.viewport!.height, JSON.stringify(confirmBox));
    check(`${label}: guardare le strade non avvia nulla`, (await saved()).projects.length === 0);
    // Si torna indietro e si riparte: Annulla non spende.
    await press('torna-confronto');
    await gone(page, 'anteprima-strada');
    await press('strada-energy');
    await press('avvia-cantiere');
    const started = (await gone(page, 'confronto')) && (await saved()).projects.length === 1;
    check(`${label}: il cantiere parte dopo la conferma, e la scheda mostra le fasi`, started && (await page.locator(`${id('fasi')} [aria-current=step]`).count()) === 1, `${Math.round((Date.now() - began) / 1000)} s dall’inizio`);
    await page.waitForTimeout(300);
    await picture('cantiere');

    // Fermare: prima si rinuncia, poi il cantiere continua.
    await press('ferma');
    await page.waitForSelector(id('fermata'));
    await press('annulla');
    await gone(page, 'fermata');
    check(`${label}: rinunciare a fermare lascia il cantiere`, (await saved()).projects[0]?.phase !== 'cancelled');

    // Il tempo corre; si risponde ai dilemmi. Con il tocco si prova anche la scorciatoia.
    await press('velocita-2');
    let answered = 0;
    let skipped = input !== 'touch';
    const until = Date.now() + 90_000;
    let phase = '';
    while (Date.now() < until) {
      await fast(true);
      await page.waitForFunction(
        ([before, wantSkip]) => {
          const now = JSON.parse(localStorage.getItem('taranto2127-citta:partita') ?? 'null')?.state?.projects?.[0]?.phase;
          return document.querySelector('[data-testid="dilemma"]') !== null || now === 'operating' || (wantSkip === true && now !== before && (now === 'permitting' || now === 'tender'));
        },
        [phase, !skipped] as const,
        { timeout: 60_000 },
      );
      await fast(false);
      if ((await page.locator(id('dilemma')).count()) > 0) {
        await press('opzione');
        await press('conferma-scelta');
        await gone(page, 'dilemma');
        answered++;
        continue;
      }
      phase = (await saved()).projects[0]!.phase;
      if (phase === 'operating') break;
      if (skipped) continue;
      if ((await page.locator(id('luogo')).count()) === 0) await openLot();
      await press('salta-fase');
      await page.waitForSelector(id('scorciatoia'));
      await page.waitForTimeout(300);
      await picture('scorciatoia');
      await wellMade('la scorciatoia');
      await press('conferma');
      await gone(page, 'scorciatoia');
      const project = (await saved()).projects[0]!;
      check(`${label}: dopo la conferma il fuoco resta nella scheda`, await page.waitForFunction(() => document.querySelector('[data-testid="finestra-place"]')?.contains(document.activeElement) === true, undefined, { timeout: 2000 }).then(() => true, () => false));
      check(`${label}: la scorciatoia salta la fase`, project.shortcutTaken && project.phase !== phase, `${phase} → ${project.phase}`);
      skipped = true;
    }
    check(`${label}: la scorciatoia è stata provata, dove serve`, skipped);
    await press('velocita-0');
    if ((await page.locator(id('luogo')).count()) === 0) await openLot();
    const now = await page.locator(`${id('fasi')} [aria-current=step]`).getAttribute('data-fase');
    const note = await page.locator(id('stato-luogo')).innerText();
    check(`${label}: il lotto arriva in funzione solo con l’interfaccia`, now === 'operating' && note === 'Energia', `${await yearShown(page)}, ${answered} dilemmi, fase ${now}, «${note}»`);
    await page.waitForTimeout(1000);
    await picture('in-funzione');

    await press('ferma');
    await press('conferma');
    await gone(page, 'fermata');
    check(`${label}: chiudere l’opera libera il lotto`, (await page.locator(id('fasi')).count()) === 0 && (await saved()).projects[0]!.phase === 'cancelled');
    check(`${label}: nessun errore in console`, errors.length === 0, errors.join(' | '));
    await context.close();
  };
  // Due partite per volta: qui non si misura la fluidità, e il computer regge.
  await Promise.all([play(runs[0]), play(runs[2])]);
  await Promise.all([play(runs[1]), play(runs[3])]);
}

/** Fluidità della partita con i sei lotti trasformati, tutti in vista, sulla grafica integrata (D48). */
async function checkNewGameSmooth(browser: Browser, url: string): Promise<void> {
  const load = gpuLoad();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await prepare(context);
  const page = await context.newPage();
  const call = await openNewGame(page, url);
  const { gpu, detail } = (await call('info')) as NewInfo;
  console.log(`     ${gpu || 'nome della scheda non disponibile'}, già occupata al ${load.toFixed(0)}% da altri programmi, livello «${detail}»`);
  await page.addStyleTag({ content: '.measure { display: none }' });
  const looks = ['acciaio', 'bosco', 'energia', 'lavori', 'mare', 'bosco'];
  for (const [name, look] of [
    ['lotti fermi', null],
    ['lotti trasformati', looks],
  ] as const) {
    if (look !== null) await call('setLots', Object.fromEntries(LOTS.map((lot, k) => [lot, { look: look[k], title: lot, note: look[k] }])));
    check(`partita sulla città nuova, ${name}: la città è costruita prima della misura`, await settled(call));
    if (look !== null) await page.screenshot({ path: `${shots}citta-partita-trasformata-1280.png` });
    await smoothAt(page, call, `partita sulla città nuova, ${name}`, load);
  }
  await context.close();
}

/** Sul telefono la misura vera la fa Michele; qui si contano i triangoli del livello «telefono». */
async function checkNewMapPhoneWeight(browser: Browser, url: string): Promise<void> {
  const phone = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await prepare(phone);
  const page = await phone.newPage();
  const call = await openNewMap(page, url, 'telefono');
  for (const [name, view] of Object.entries(SMOOTH_VIEWS)) {
    await call('look', view);
    await page.waitForTimeout(300);
    const built = await settled(call);
    await page.waitForTimeout(500);
    const t = (await call('info')) as NewInfo;
    // Tetto largo: il telefono di Michele regge 1,03 milioni a 90 immagini al secondo.
    check(`città nuova, telefono, ${name}: tra 0,2 e 1,5 milioni di triangoli`, built && t.triangles >= 2e5 && t.triangles <= 1.5e6, `${(t.triangles / 1e6).toFixed(2)} milioni di triangoli, ${t.calls} disegni`);
  }
  await phone.close();
}

/** La mappa rimpicciolita: rosso, verde e blu di 160 × 90 punti, senza i bordi con i testi. */
async function thumbnail(page: Page): Promise<number[]> {
  const shot = (await page.locator(id('mappa-gioco')).screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [160, 90];
    const g = canvas.getContext('2d')!;
    g.drawImage(image, 0, 0, 160, 90);
    return [...g.getImageData(0, 18, 160, 56).data].filter((_, k) => k % 4 !== 3);
  }, shot);
}
/** Quanti colori diversi si vedono: una tela vuota ne ha uno. */
const colours = (t: number[]): number => new Set(t.flatMap((v, k) => (k % 3 === 0 ? [(v >> 4) * 256 + (t[k + 1]! >> 4) * 16 + (t[k + 2]! >> 4)] : []))).size;
/** Quota di punti che cambiano in modo visibile tra due immagini. */
const changed = (a: number[], b: number[]): number => a.filter((v, k) => Math.abs(v - b[k]!) > 12).length / a.length;

/**
 * La grafica sospesa e riattivata dal browser (sul telefono succede cambiando applicazione): la mappa
 * torna com'era e non resta il messaggio di guasto, nemmeno se era già comparso. E «riduci animazioni»
 * ferma mare e auto.
 */
async function checkNewMapRecovers(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await prepare(context);
  const page = await context.newPage();
  const call = await openNewMap(page, url, 'leggero');
  await settled(call);
  await page.waitForTimeout(500);
  const before = colours(await thumbnail(page));
  check('città nuova: la mappa è disegnata, non una tela vuota', before > 25, `${before} colori`);
  // Da vicino, dove con le animazioni accese si muovono onde e auto.
  await call('look', { x: 3100, y: -3200, distance: 160, tilt: 1.1, azimuth: 3.6 });
  await page.waitForTimeout(300);
  await settled(call);
  await page.waitForTimeout(1000);
  // Se tra le due foto cambia la risoluzione adattiva (scheda lenta) cambiano tutti i bordi: si rifanno.
  const resolution = async () => ((await call('info')) as NewInfo).resolution;
  let moved = 1;
  let steady = false;
  for (let k = 0; k < 6 && !steady; k++) {
    const at = await resolution();
    const first = await thumbnail(page);
    await page.waitForTimeout(1500);
    moved = changed(first, await thumbnail(page));
    steady = (await resolution()) === at;
  }
  check(
    'città nuova: con «riduci animazioni» a telecamera ferma mare e auto non si muovono',
    steady && moved < 0.002,
    steady ? `cambia lo ${(moved * 100).toFixed(2)}% dei punti` : 'la risoluzione cambia di continuo',
  );
  await call('look', NEW_VIEWS['partenza']);
  await page.waitForTimeout(300);
  await settled(call);
  await page.waitForTimeout(1000);
  const intact = await thumbnail(page);
  for (const [wait, name] of [
    [500, 'per un attimo'],
    [6500, 'abbastanza a lungo da mostrare il guasto'],
  ] as const) {
    const lost = await page.evaluate(() => {
      const gl = (document.querySelector('[data-testid="mappa-gioco"]') as HTMLCanvasElement).getContext('webgl2')!;
      const ext = gl.getExtension('WEBGL_lose_context')!;
      (window as unknown as { __ext: WEBGL_lose_context }).__ext = ext;
      ext.loseContext();
      return new Promise<boolean>((done) => setTimeout(() => done(gl.isContextLost()), 100));
    });
    await page.waitForTimeout(wait);
    const warned = await page.locator(id('guasto-gioco')).count();
    await page.evaluate(() => (window as unknown as { __ext: WEBGL_lose_context }).__ext.restoreContext());
    await page.waitForTimeout(2500);
    const back = await thumbnail(page);
    const after = colours(back);
    // Con le animazioni ferme l'immagine deve tornare la stessa, riflessi del mare e ombre compresi.
    const different = changed(intact, back);
    check(
      `città nuova: grafica sospesa ${name}, poi la mappa torna senza messaggi`,
      lost && warned === (wait > 5000 ? 1 : 0) && (await page.locator(id('guasto-gioco')).count()) === 0 && after > before * 0.8 && different < 0.005,
      `sospesa ${lost}, guasto mostrato ${warned === 1}, colori ${before}→${after}, diverso lo ${(different * 100).toFixed(2)}% dei punti`,
    );
  }
  // Un errore nel disegno si dice, e resta detto anche se poi la grafica va e viene.
  await page.evaluate(() => {
    WebGL2RenderingContext.prototype.drawElements = () => {
      throw new Error('errore di prova nel disegno');
    };
  });
  const told = await page.waitForSelector(id('guasto-gioco'), { timeout: 5000 }).then(() => true, () => false);
  await page.evaluate(() => document.querySelector('[data-testid="mappa-gioco"]')!.dispatchEvent(new Event('webglcontextrestored')));
  await page.waitForTimeout(500);
  check('città nuova: un errore nel disegno mostra il messaggio, e il messaggio resta', told && (await page.locator(id('guasto-gioco')).count()) === 1);
  await context.close();
}

async function checkTwoGames(browser: Browser, root: string): Promise<void> {
  for (const [game, url, other] of [
    ['nuovo', `${root}anteprima/`, 'taranto2127:partita'],
    ['attuale', root, KEY],
  ] as const) {
    const page = await browser.newPage({ viewport: { width: 640, height: 300 } });
    await page.goto(root);
    await page.evaluate((newKey: string) => {
      localStorage.clear();
      localStorage.setItem('taranto2127:partita', 'gioco attuale');
      localStorage.setItem(newKey, 'gioco nuovo');
    }, KEY);
    // Il codice non arriva: compare la sentinella con «Riparti da zero».
    await page.route('**/assets/*.js', (r) => r.abort());
    await page.goto(url);
    await page.waitForSelector(id('guasto-riparti'), { timeout: 15_000 });
    page.once('dialog', (d) => void d.accept());
    await Promise.all([page.waitForURL(url), page.locator(id('guasto-riparti')).click()]);
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    check(`«Riparti da zero» del gioco ${game} non tocca la partita dell’altro`, keys.includes(other) && keys.length === 1, keys.join(', '));
    await page.close();
  }
}

// ---------- Avvio ----------

if (!process.argv.includes('--senza-costruire')) {
  execSync('corepack pnpm --filter @taranto2127/game build', { cwd: repo, stdio: 'inherit' });
  execSync('corepack pnpm --filter @taranto2127/citta build', { cwd: repo, stdio: 'inherit' });
}
const onlyNewMap = process.argv.includes('--solo-citta-nuova');
// Con le sole prove della città nuova, le altre schermate restano.
if (!onlyNewMap) rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });
const server = await serve({ '/': `${repo}apps/game/dist`, '/anteprima/': `${app}dist` });
const url = `${server.url}anteprima/`;
let browser: Browser | undefined;
try {
  browser = await chromium.launch({ channel: process.env['BROWSER'] === 'chrome' ? 'chrome' : 'msedge' });
  // checkNewMapSmooth per ultima: subito dopo aver usato le due schede video, il PC rallenta la Intel per meno
  // di un minuto (misurato il 22 dicembre 2026) e la misura della partita verrebbe falsata.
  const parts = onlyNewMap
    ? [checkNewMap, checkNewMapRecovers, checkNewMapPhoneWeight, checkNewGame, checkBuild, checkNewGameSmooth, checkNewMapSmooth]
    : [checkSizes, checkPortrait, checkMap, checkTime, checkSaves, checkFailures, checkSmooth, checkBorders, checkNewMap, checkNewMapRecovers, checkNewMapPhoneWeight, checkNewGame, checkBuild, checkNewGameSmooth, checkNewMapSmooth];
  // --prove a,b: solo le prove con quei nomi, per ripeterne una senza rifare tutto.
  const only = process.argv.includes('--prove');
  const wanted = only ? (process.argv[process.argv.indexOf('--prove') + 1] ?? '').split(',') : [];
  for (const name of wanted) if (name !== checkTwoGames.name && !parts.some((f) => f.name === name)) check(`--prove ${name}: la prova esiste`, false);
  for (const part of only ? parts.filter((f) => wanted.includes(f.name)) : parts) {
    try {
      await part(browser, url);
    } catch (e) {
      check(`${part.name}: prova interrotta`, false, e instanceof Error ? e.message.split('\n').slice(0, 3).join(' ') : String(e));
    }
  }
  if (!only || wanted.includes(checkTwoGames.name)) await checkTwoGames(browser, server.url).catch((e: unknown) => check('checkTwoGames: prova interrotta', false, String(e)));
} finally {
  await browser?.close();
  await server.close();
}
if (failures > 0) console.log(`\nVerifica fallita: ${failures} problemi.`);
else if (undecidedCount > 0) console.log(`\nVerifica incompleta: ${undecidedCount} misure da rifare a computer libero; il resto è riuscito.`);
else console.log('\nVerifica riuscita.');
process.exitCode = failures > 0 ? 1 : undecidedCount > 0 ? 2 : 0;
