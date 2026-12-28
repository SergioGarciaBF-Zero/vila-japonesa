// Desenha os ícones do aplicativo: npm run icons. A cena fica em icon-art.mjs.
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { createServer } from 'vite';
import { iconColor } from './icon-art.mjs';

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

function encodePng(size, colorAt) {
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value = parseInt(colorAt(x, y).slice(1), 16);
      rows.writeUIntBE(value, y * (size * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  // 8 bits por canal, RGB.
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const server = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { PALETTE } = await server.ssrLoadModule('/src/art/palette.ts');
  mkdirSync('public/icons', { recursive: true });
  // Cada arquivo: nome, lado em pontos da cena e ampliação. A do Android tem margem em volta,
  // para o ícone adaptável; não vai no jogo, quem a usa é o projeto do aplicativo.
  for (const [file, logical, scale] of [
    ['public/icons/icon-192.png', 64, 3],
    ['public/icons/icon-512.png', 64, 8],
    ['docs/icone-android.png', 96, 6],
  ]) {
    const margin = (logical - 64) / 2;
    const colorAt = (x, y) =>
      PALETTE[iconColor(Math.floor(x / scale) - margin, Math.floor(y / scale) - margin)];
    writeFileSync(file, encodePng(logical * scale, colorAt));
    console.log(file);
  }
} finally {
  await server.close();
}
