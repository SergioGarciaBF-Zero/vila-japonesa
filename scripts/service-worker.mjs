// Plugin do Vite: cria o sw.js com a lista de arquivos do build, para o jogo abrir sem internet.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function listFiles(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(join(folder, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

const template = (files, version) => `// Gerado no build por scripts/service-worker.mjs.
const CACHE = 'jogo-${version}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Sem o cache HTTP do navegador, que poderia devolver arquivos da versão anterior.
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('jogo-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // Sem ignoreVary, um "Vary: Origin" do servidor faria o arquivo guardado não servir.
      const saved = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      return saved ?? fetch(request);
    }),
  );
});
`;

export function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const emitted = Object.keys(bundle).filter((file) => !file.endsWith('.map'));
      const publicFiles = listFiles('public');
      const hash = createHash('sha256');
      for (const file of emitted.sort()) {
        const item = bundle[file];
        hash.update(file).update(item.type === 'chunk' ? item.code : item.source);
      }
      for (const file of publicFiles.sort()) {
        hash.update(file).update(readFileSync(join('public', file)));
      }
      const files = [...emitted, ...publicFiles].filter((file) => file !== 'index.html');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template(['./', ...files], hash.digest('hex').slice(0, 12)),
      });
    },
  };
}
