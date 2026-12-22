/**
 * Mai una pagina bianca, e mai la partita di un gioco cancellata dall'altro: i due
 * giochi stanno sullo stesso indirizzo e condividono l'archivio del browser.
 */
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorBoundary, FailureMessage, GAME_VERSION, STORAGE_PREFIX, clearGameData, markStarted } from './boot.js';
import { memoryStorage } from './test-support.js';
import { T } from './texts.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('dati dei due giochi separati', () => {
  it('cancella solo le chiavi del nuovo gioco', () => {
    const store = memoryStorage({ 'taranto2127:partita': 'vecchia', 'taranto2127-citta:partita': 'nuova', 'taranto2127-citta:partita:prima': 'copia', altro: 'x' });
    clearGameData(store);
    expect(store.keys()).toEqual(['taranto2127:partita', 'altro']);
  });

  it('il prefisso non viene cancellato dal gioco attuale', () => {
    expect(STORAGE_PREFIX).toBe('taranto2127-citta:');
    expect(STORAGE_PREFIX.startsWith('taranto2127:')).toBe(false);
  });
});

describe('index.html', () => {
  it('è un’anteprima, non indicizzata, e usa il prefisso nuovo', () => {
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain("indexOf('taranto2127-citta:') === 0");
    expect(html).toContain('viewport-fit=cover');
  });

  it('la sentinella non cancella le chiavi del gioco attuale e chiede conferma', () => {
    expect(html).not.toContain("indexOf('taranto2127:')");
    expect(html).toMatch(/window\.confirm\(/);
  });

  it('la sentinella usa solo sintassi vecchia', () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    expect(script.length).toBeGreaterThan(500);
    expect(script).not.toMatch(/\b(let|const)\s|=>|`|\?\./);
  });
});

describe('messaggio di guasto', () => {
  it('mostra l’errore e i due pulsanti', () => {
    const out = renderToStaticMarkup(<FailureMessage error="motivo di prova" />);
    expect(out).toContain('motivo di prova');
    expect(out).toContain(T.failure.retry);
    expect(out).toContain(T.failure.startOver);
    expect(out).toContain('role="alert"');
  });

  it('un errore di React diventa il suo testo', () => {
    expect(ErrorBoundary.getDerivedStateFromError(new Error('rotto'))).toEqual({ error: 'rotto' });
    expect(ErrorBoundary.getDerivedStateFromError('testo')).toEqual({ error: 'testo' });
  });
});

it('nelle prove la versione del gioco è «sviluppo»', () => {
  expect(GAME_VERSION).toBe('sviluppo');
});

it('quando il gioco parte toglie il messaggio della sentinella, se era già comparso', () => {
  const removed: string[] = [];
  const page = { getElementById: (id: string) => (id === 'sentinella' ? { remove: () => void removed.push(id) } : null) };
  const win: { __taranto2127CittaStarted?: boolean } = {};
  markStarted(page, win);
  expect(removed).toEqual(['sentinella']);
  expect(win.__taranto2127CittaStarted).toBe(true);
});
