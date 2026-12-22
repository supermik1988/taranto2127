import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { BERSAGLIO } from '../../packages/web-compat/src/targets.js';

/** Versione registrata nei salvataggi: il commit da cui si compila, e il giorno. */
function gameVersion(): string {
  try {
    return execSync('git log -1 --format=%h-%cs', { encoding: 'utf8' }).trim();
  } catch {
    return 'sconosciuta';
  }
}

// Percorsi relativi: l'anteprima sta sotto /taranto2127/anteprima/.
export default defineConfig({
  define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 2000, target: BERSAGLIO },
});
