// Desenha os ícones do aplicativo com os sprites do jogo: npm run icons
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { createServer } from 'vite';

/** Construção que aparece no ícone. */
const SUBJECT = 'cherry_shrine';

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
  const { loadGameData } = await server.ssrLoadModule('/src/core/data.ts');
  const { generateBuilding } = await server.ssrLoadModule('/src/art/generator.ts');
  const { PALETTE } = await server.ssrLoadModule('/src/art/palette.ts');
  const { colorHex } = await server.ssrLoadModule('/src/art/raster.ts');
  const def = loadGameData().catalog.byId.get(SUBJECT);
  const sprite = generateBuilding(def.art, def.footprint);

  mkdirSync('public/icons', { recursive: true });
  // Área lógica e ampliação: sobra margem para os recortes redondos dos celulares.
  for (const [logical, scale] of [
    [96, 2],
    [128, 4],
  ]) {
    const left = Math.floor((logical - sprite.width) / 2);
    const top = Math.floor((logical - sprite.height) / 2) - 2;
    const colorAt = (x, y) => {
      const sx = x - left;
      const sy = y - top;
      if (sx >= 0 && sy >= 0 && sx < sprite.width && sy < sprite.height) {
        const hex = colorHex(sprite.data[sy * sprite.width + sx]);
        if (hex) return hex;
      }
      // Ilha em volta da casa, mar em volta da ilha.
      const reach = Math.abs(x - logical / 2 + 0.5) / 2 + Math.abs(y - logical / 2 - 8);
      if (reach < 22) return PALETTE.greenLight;
      if (reach < 25) return PALETTE.creamLight;
      if (reach < 26) return PALETTE.white;
      return (x * 7 + y * 13) % 97 < 3 ? PALETTE.tealLight : PALETTE.teal;
    };
    const size = logical * scale;
    const file = `public/icons/icon-${size}.png`;
    writeFileSync(
      file,
      encodePng(size, (x, y) => colorAt(Math.floor(x / scale), Math.floor(y / scale))),
    );
    console.log(file);
  }
} finally {
  await server.close();
}
