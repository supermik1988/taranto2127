/**
 * Un server per le prove: serve una o più cartelle su una porta libera, solo su questo
 * computer, e si chiude davvero. Con più cartelle vince il prefisso più lungo: così si
 * servono il gioco attuale in / e l'anteprima in /anteprima/, come su GitHub Pages.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};

export async function serve(folders: string | Record<string, string>): Promise<{ url: string; close: () => Promise<void> }> {
  const mounts = Object.entries(typeof folders === 'string' ? { '/': folders } : folders)
    .map(([prefix, folder]) => ({ prefix, root: normalize(folder + sep) }))
    .sort((a, b) => b.prefix.length - a.prefix.length);
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    const mount = mounts.find((m) => pathname.startsWith(m.prefix));
    let path = mount === undefined ? '' : normalize(join(mount.root, pathname.slice(mount.prefix.length)));
    if (path !== '' && existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    if (mount === undefined || !path.startsWith(mount.root) || !existsSync(path)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: () =>
      new Promise((done) => {
        server.close(() => done());
        server.closeAllConnections();
      }),
  };
}
