import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';

/** Letra usada nos desenhos abaixo para cada cor. Ponto é transparente. */
const SYMBOLS: Readonly<Record<string, ColorName>> = {
  k: 'ink',
  w: 'white',
  m: 'mist',
  s: 'steel',
  S: 'slate',
  c: 'creamLight',
  C: 'cream',
  t: 'tan',
  p: 'pinkLight',
  P: 'pink',
  v: 'purpleLight',
  V: 'purple',
  o: 'woodLight',
  O: 'wood',
  D: 'woodDark',
  y: 'yellowLight',
  Y: 'yellow',
  a: 'amber',
  d: 'redLight',
  r: 'red',
  R: 'redDark',
  g: 'skyLight',
  b: 'blue',
  B: 'blueDark',
  n: 'greenLight',
  N: 'green',
  M: 'greenDark',
};

/** Desenho escrito em texto, um símbolo por pixel. */
export function drawSymbols(...rows: string[]): PixelImage {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8Array(width * rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      const color = SYMBOLS[symbol];
      if (color) data[y * width + x] = colorIndex(color);
    });
  });
  return { width, height: rows.length, data };
}

const draw = drawSymbols;

/** Copia `top` sobre `base`, com o canto em (x, y). */
function stack(base: PixelImage, top: PixelImage, x: number, y: number): PixelImage {
  const data = base.data.slice();
  top.data.forEach((value, i) => {
    if (value === 0) return;
    data[(y + Math.floor(i / top.width)) * base.width + x + (i % top.width)] = value;
  });
  return { ...base, data };
}

const coin = draw(
  '..kkkkk..',
  '.kyyyyYk.',
  'kywyyyYYk',
  'kyyyaYYak',
  'kyyyaYYak',
  'kyyyaYYak',
  'kyyYYYYak',
  '.kYYYaak.',
  '..kkkkk..',
);

const person = draw(
  '..kkkkk..',
  '.kOOOOOk.',
  '.kOcccOk.',
  '.kcccCCk.',
  '..kkkkk..',
  '.kdrrrRk.',
  'kdrrrrrRk',
  'kdrrrrrRk',
  'kkkkkkkkk',
);

const bubble = draw(
  '..kkkkkkkkkkk..',
  '.kwwwwwwwwwwwk.',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwwk',
  'kmwwwwwwwwwwwmk',
  '.kmmmmwwwmmmmk.',
  '..kkkkmwmkkkk..',
  '......kwk......',
  '.......k.......',
);

export const ICONS = {
  coin,
  gem: draw(
    '..kkkkk..',
    '.kgwgbbk.',
    'kgwggbbBk',
    'kggwgbbBk',
    '.kggbbBk.',
    '..kgbBk..',
    '...kbk...',
    '....k....',
  ),
  person,
  star: draw(
    '.....k.....',
    '....kyk....',
    '....kyk....',
    '...kyyYk...',
    'kkkkyyYkkkk',
    'kyyyyyYYYak',
    '.kyyyYYYak.',
    '..kyyYYak..',
    '..kyYYYak..',
    '.kyYYkYYak.',
    '.kYakkkaak.',
    '.kkk...kkk.',
  ),
  chest: draw(
    '...kkkkkkkkk...',
    '..kooooooooOk..',
    '.kooooooooOOOk.',
    '.kYYYYkkkYYYak.',
    '.koooOkykOOODk.',
    'kkkkkkkykkkkkkk',
    '.kYYYYkkkYYYak.',
    '.kooooooOOOODk.',
    '.kooooooOOOODk.',
    '.kYYYYYYYYYaak.',
    '..kkkkkkkkkkk..',
  ),
  plus: draw(
    '....kkkkk....',
    '..kknnnNNkk..',
    '.knnnnNNNNNk.',
    '.knnnwwwNNNk.',
    'knnnnwwwNNNMk',
    'knnwwwwwwwNMk',
    'knnwwwwwwwNMk',
    'knnwwwwwwwNMk',
    'kNNNNwwwNNNMk',
    '.kNNNwwwNNMk.',
    '.kNNNNNNNMMk.',
    '..kkNNMMMkk..',
    '....kkkkk....',
  ),
  lock: draw(
    '..kkkkk..',
    '.ksskkSk.',
    '.ksk.kSk.',
    'kkkkkkkkk',
    'kyyYYYYak',
    'kyyYkYYak',
    'kyyYkYYak',
    'kyYYYYaak',
    'kkkkkkkkk',
  ),
  noRoad: draw(
    '..kkkkk..',
    '.krrrrrk.',
    'krrrwrrrk',
    'krrrwrrrk',
    'krrrwrrrk',
    'krrrrrrrk',
    'krrrwrrrk',
    '.krrrrrk.',
    '..kkkkk..',
  ),
  noPeople: stack(
    draw(
      '..kkkkkkkkk..',
      '.krrrrrrrrrk.',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      'krrrrrrrrrrrk',
      '.krrrrrrrrrk.',
      '..kkkkkkkkk..',
    ),
    person,
    2,
    2,
  ),
  gift: draw(
    '..kkk.kkk..',
    '.kyykkkyyk.',
    '.kkyykyykk.',
    'kkkkkkkkkkk',
    'kddryYarrRk',
    'kkkkkkkkkkk',
    '.kdryYarRk.',
    '.kdryYarRk.',
    '.kdryYarRk.',
    '.kkkkkkkkk.',
  ),
  build: draw(
    '..kkkkkkkk.',
    '.kmmsssssSk',
    'kmmssssssSk',
    'kssSSSSSSSk',
    '.kkkkoOkkk.',
    '....koOk...',
    '....koOk...',
    '....koOk...',
    '....koOk...',
    '....kODk...',
    '.....kk....',
  ),
  move: draw(
    '.....k.....',
    '....kgk....',
    '...kgbbk...',
    '..kkkbkkk..',
    '.kgkkbkkbk.',
    'kgbbbbbbbBk',
    '.kbkkbkkBk.',
    '..kkkbkkk..',
    '...kbBBk...',
    '....kBk....',
    '.....k.....',
  ),
  sell: draw(
    '...kkkkk...',
    '...koOOk...',
    '....kkk....',
    '...koOOk...',
    '..kooOOOk..',
    '.kooyyYOOk.',
    '.kooyyYOOk.',
    '.kooyyYODk.',
    '.koOOOOODk.',
    '..kOOODDk..',
    '...kkkkk...',
  ),
  missions: draw(
    '.kkkkkkkkk.',
    '.kwwwwwwmk.',
    '.kwNwSSSmk.',
    '.kwwwwwwmk.',
    '.kwNwSSSmk.',
    '.kwwwwwwmk.',
    '.kwrwSSSmk.',
    '.kwwwwwwmk.',
    '.kwwwwwwmk.',
    '.kmmmmmmsk.',
    '.kkkkkkkkk.',
  ),
  settings: draw(
    '....kkk....',
    '.kkkkmkkkk.',
    '.kmmmmmssk.',
    '.kmmkkkssk.',
    'kkmk...kskk',
    'kmmk...ksSk',
    'kkmk...kskk',
    '.kmskkkSSk.',
    '.kssssSSSk.',
    '.kkkkSkkkk.',
    '....kkk....',
  ),
  coinBubble: stack(bubble, coin, 3, 2),
} as const;

export type IconName = keyof typeof ICONS;
