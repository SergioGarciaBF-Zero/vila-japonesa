// Transforma as letras de src/art/ui-font.ts em uma fonte para o navegador: npm run font
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';

const FILE = 'src/assets/pixel.woff';
/** Unidades da fonte por pixel desenhado. */
const PIXEL = 100;

/** Escreve números em sequência: `u16(1, 2)`, `i16(-3)`, `u32(5)`. */
function pack(size, method) {
  return (...values) => {
    const buffer = Buffer.alloc(size * values.length);
    values.forEach((value, i) => buffer[method](value, i * size));
    return buffer;
  };
}
const u16 = pack(2, 'writeUInt16BE');
const i16 = pack(2, 'writeInt16BE');
const u32 = pack(4, 'writeUInt32BE');

const pad4 = (buffer) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4)]);

/** Contorno da união dos pixels, no sentido horário, só com os cantos. */
function trace(pixels) {
  const edges = new Map();
  const toggle = (x1, y1, x2, y2) => {
    // Dois pixels vizinhos têm a mesma borda em sentidos opostos: ela some.
    if (edges.delete(`${x2},${y2},${x1},${y1}`)) return;
    edges.set(`${x1},${y1},${x2},${y2}`, [x1, y1, x2, y2]);
  };
  for (const [x, y] of pixels) {
    toggle(x, y, x, y + 1);
    toggle(x, y + 1, x + 1, y + 1);
    toggle(x + 1, y + 1, x + 1, y);
    toggle(x + 1, y, x, y);
  }
  const contours = [];
  while (edges.size > 0) {
    const [firstKey, first] = edges.entries().next().value;
    edges.delete(firstKey);
    const points = [[first[0], first[1]]];
    let [x, y, dx, dy] = [first[2], first[3], first[2] - first[0], first[3] - first[1]];
    while (x !== points[0][0] || y !== points[0][1]) {
      // Onde dois pixels se tocam só pelo canto, virar à direita mantém cada um separado.
      const turns = [
        [dy, -dx],
        [dx, dy],
        [-dy, dx],
      ];
      const next = turns.find(([nx, ny]) => edges.has(`${x},${y},${x + nx},${y + ny}`));
      edges.delete(`${x},${y},${x + next[0]},${y + next[1]}`);
      if (next[0] !== dx || next[1] !== dy) points.push([x, y]);
      [dx, dy] = next;
      x += dx;
      y += dy;
    }
    contours.push(points);
  }
  return contours;
}

function encodeGlyph(pixels) {
  if (pixels.length === 0) return Buffer.alloc(0);
  const contours = trace(pixels).map((points) => points.map(([x, y]) => [x * PIXEL, y * PIXEL]));
  const all = contours.flat();
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  let end = -1;
  const delta = (axis) => all.map((point, i) => point[axis] - (all[i - 1]?.[axis] ?? 0));
  return pad4(
    Buffer.concat([
      i16(contours.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)),
      u16(...contours.map((points) => (end += points.length))),
      u16(0),
      // Todos os pontos são cantos, com coordenadas de 16 bits.
      Buffer.alloc(all.length, 1),
      i16(...delta(0)),
      i16(...delta(1)),
    ]),
  );
}

function encodeCmap(codes) {
  // Um segmento por letra: simples, e a fonte é pequena.
  const segments = codes.length + 1;
  const power = 2 ** Math.floor(Math.log2(segments));
  const table = Buffer.concat([
    u16(segments * 2, power * 2, Math.log2(power), (segments - power) * 2),
    u16(...codes, 0xffff),
    u16(0),
    u16(...codes, 0xffff),
    u16(...codes.map((code, i) => (i + 1 - code + 0x10000) % 0x10000), 1),
    u16(...Array.from({ length: segments }, () => 0)),
  ]);
  return Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, table.length + 6, 0), table]);
}

function encodeNames(family) {
  const values = [
    [1, family],
    [2, 'Regular'],
    [4, family],
    [6, family.replaceAll(' ', '')],
  ].map(([id, text]) => [id, Buffer.from(text, 'utf16le').swap16()]);
  let offset = 0;
  const records = values.map(([id, text]) => {
    offset += text.length;
    return u16(3, 1, 0x409, id, text.length, offset - text.length);
  });
  return Buffer.concat([
    u16(0, values.length, 6 + 12 * values.length),
    ...records,
    ...values.map(([, text]) => text),
  ]);
}

function checksum(buffer) {
  let sum = 0;
  const padded = pad4(buffer);
  for (let i = 0; i < padded.length; i += 4) sum = (sum + padded.readUInt32BE(i)) >>> 0;
  return sum;
}

function buildFont(glyphs, ascent, descent) {
  const entries = [...glyphs]
    .map(([symbol, glyph]) => [symbol.codePointAt(0), glyph])
    .sort(([a], [b]) => a - b);
  const codes = entries.map(([code]) => code);
  // A primeira figura aparece quando falta uma letra: um quadrado vazado.
  const box = [0, 1, 2, 3].flatMap((x) => [
    [x, 0],
    [x, 6],
  ]);
  for (let y = 1; y < 6; y++) box.push([0, y], [3, y]);
  const list = [{ advance: 5, pixels: box }, ...entries.map(([, glyph]) => glyph)];
  const outlines = list.map(({ pixels }) => encodeGlyph(pixels));
  const offsets = [0];
  for (const { length } of outlines) offsets.push(offsets.at(-1) + length);
  const advances = list.map(({ advance }) => advance * PIXEL);
  const maxAdvance = Math.max(...advances);
  const em = (ascent + descent) * PIXEL;
  const [up, down] = [ascent * PIXEL, descent * PIXEL];
  const contourCounts = list.map(({ pixels }) => trace(pixels));

  const tables = {
    'OS/2': Buffer.concat([
      u16(4),
      i16(Math.round(advances.reduce((a, b) => a + b) / advances.length)),
      u16(400, 5, 0),
      i16(650, 600, 0, 75, 650, 600, 0, 350, 50, 250, 0),
      Buffer.alloc(10),
      u32(3, 0, 0, 0),
      Buffer.from('VILA'),
      u16(0x40, codes[0], codes.at(-1)),
      i16(up, -down, 0),
      u16(up, down),
      u32(1, 0),
      i16(5 * PIXEL, 7 * PIXEL),
      u16(0, 32, 1),
    ]),
    cmap: encodeCmap(codes),
    // Pede bordas duras, sem suavização, em todos os tamanhos.
    gasp: u16(1, 1, 0xffff, 0x0001),
    glyf: Buffer.concat(outlines),
    head: Buffer.concat([
      u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5),
      u16(0x000b, em),
      Buffer.alloc(16),
      i16(0, -down, maxAdvance, up),
      u16(0, 6),
      i16(2, 1, 0),
    ]),
    hhea: Buffer.concat([
      u32(0x00010000),
      i16(up, -down, 0),
      u16(maxAdvance),
      i16(0, 0, maxAdvance, 1, 0, 0, 0, 0, 0, 0, 0),
      u16(list.length),
    ]),
    hmtx: Buffer.concat(
      list.map(({ pixels }, i) =>
        Buffer.concat([
          u16(advances[i]),
          i16(pixels.length ? Math.min(...pixels.map(([x]) => x)) * PIXEL : 0),
        ]),
      ),
    ),
    loca: u32(...offsets),
    maxp: Buffer.concat([
      u32(0x00010000),
      u16(
        list.length,
        Math.max(...contourCounts.map((contours) => contours.flat().length)),
        Math.max(...contourCounts.map((contours) => contours.length)),
      ),
      u16(0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
    ]),
    name: encodeNames('Vila Japonesa UI'),
    post: Buffer.concat([u32(0x00030000, 0), i16(-100, 100), u32(0, 0, 0, 0, 0)]),
  };

  // Soma de verificação do arquivo inteiro, como se fosse um TTF.
  const names = Object.keys(tables);
  const power = 2 ** Math.floor(Math.log2(names.length));
  const header = Buffer.concat([
    u32(0x00010000),
    u16(names.length, power * 16, Math.log2(power), names.length * 16 - power * 16),
  ]);
  let position = 12 + names.length * 16;
  const directory = names.map((name) => {
    const data = tables[name];
    const row = Buffer.concat([
      Buffer.from(name.padEnd(4)),
      u32(checksum(data), position, data.length),
    ]);
    position += pad4(data).length;
    return row;
  });
  const sfntSize = position;
  const total = checksum(
    Buffer.concat([header, ...directory, ...names.map((name) => pad4(tables[name]))]),
  );
  const sums = Object.fromEntries(names.map((name) => [name, checksum(tables[name])]));
  tables.head.writeUInt32BE((0xb1b0afba - total + 0x100000000) % 0x100000000, 8);

  let offset = 44 + names.length * 20;
  const rows = [];
  const bodies = [];
  for (const name of names) {
    const data = tables[name];
    const packed = deflateSync(data, { level: 9 });
    const body = packed.length < data.length ? packed : data;
    rows.push(Buffer.from(name.padEnd(4)), u32(offset, body.length, data.length, sums[name]));
    bodies.push(pad4(body));
    offset += pad4(body).length;
  }
  return Buffer.concat([
    Buffer.from('wOFF'),
    u32(0x00010000, offset),
    u16(names.length, 0),
    u32(sfntSize),
    u16(1, 0),
    u32(0, 0, 0, 0, 0),
    ...rows,
    ...bodies,
  ]);
}

const server = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { UI_GLYPHS, FONT_ASCENT, FONT_DESCENT } =
    await server.ssrLoadModule('/src/art/ui-font.ts');
  const font = buildFont(UI_GLYPHS, FONT_ASCENT, FONT_DESCENT);
  writeFileSync(FILE, font);
  console.log(`${FILE}: ${UI_GLYPHS.size} letras, ${font.length} bytes`);
} finally {
  await server.close();
}
