import { CHUNK_SIZE } from '../core/config';
import { drawSymbols } from './icons';
import { noise } from './noise';
import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';

/**
 * O chão das ilhas, pintado ponto a ponto. Cada bloco tem um tipo de chão, e perto da divisa os
 * dois se misturam em manchas cada vez menores. As medidas são em pixels do chão: um tile tem
 * 16x16, com `a` na direção das colunas e `b` na das linhas.
 */
export const SURFACES = ['meadow', 'forest', 'desert', 'snow', 'swamp', 'water'] as const;
export type SurfaceName = (typeof SURFACES)[number];

/** Chão de cada bloco, ou `null` onde é mar. */
export type SurfaceMap = (chunkCol: number, chunkRow: number) => SurfaceName | null;

/** O que existe em um ponto. A margem é a areia molhada em volta da água de uma lagoa. */
type Kind = SurfaceName | 'beach' | 'bank' | 'sea';

interface Spot {
  readonly kind: Kind;
  /**
   * Na água, de 0 na margem a cerca de 0,7 no fundo. Na praia, a distância da terra, de 0 a 1.
   * No resto, a parte desse chão na mistura: 1 longe das divisas.
   */
  readonly depth: number;
}

const TILE = 16;
const CHUNK = CHUNK_SIZE * TILE;
/**
 * Tudo se repete a cada dois blocos, para que os blocos sem divisa por perto usem só quatro
 * imagens. Na tela, essa volta tem 256 pixels de largura e 128 de altura.
 */
const PERIOD = CHUNK * 2;
/** Até onde um terreno entra no vizinho, em tiles. */
const BLEND = 4;
/** Até onde a areia da praia entra na terra e a terra na areia, em pixels do chão. */
const BEACH_BLEND = 11;
/** Com menos que isto, a água é rasa demais para plantas e barcos. */
const DEEP = 0.16;

const mod = (value: number, size: number): number => ((value % size) + size) % size;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Valores sorteados de cada ruído em manchas, guardados: a conta se repete a cada ponto. */
const lattices = new Map<number, Float32Array>();

/** Ruído em manchas de cerca de `cell` pixels, de 0 a 1. `cell` é uma potência de 2. */
function blobs(a: number, b: number, cell: number, seed: number): number {
  const count = PERIOD / cell;
  let lattice = lattices.get(seed);
  if (!lattice) {
    lattice = Float32Array.from({ length: count * count }, (_, i) =>
      noise(i % count, Math.floor(i / count), seed),
    );
    lattices.set(seed, lattice);
  }
  const col = Math.floor(a / cell);
  const row = Math.floor(b / cell);
  const u = ease(a / cell - col);
  const v = ease(b / cell - row);
  const mask = count - 1;
  const left = col & mask;
  const right = (col + 1) & mask;
  const back = (row & mask) * count;
  const front = ((row + 1) & mask) * count;
  const backLeft = lattice[back + left] ?? 0;
  const frontLeft = lattice[front + left] ?? 0;
  const backMix = backLeft + ((lattice[back + right] ?? 0) - backLeft) * u;
  const frontMix = frontLeft + ((lattice[front + right] ?? 0) - frontLeft) * u;
  return backMix + (frontMix - backMix) * v;
}

/** Ruído de um pixel, ou de um grupo de `width` x `height` pixels da tela. */
function grain(x: number, y: number, seed: number, width = 1, height = 1): number {
  return noise((x & (PERIOD - 1)) / width, (y & (CHUNK - 1)) / height, seed);
}

type SurfacePainter = (a: number, b: number, x: number, y: number, depth: number) => ColorName;

/** Umidade do pântano: a partir de `PUDDLE` é poça. Perto das divisas, ele seca. */
function wetness(a: number, b: number, share: number): number {
  return blobs(a, b, 32, 71) * 0.65 + blobs(a, b, 16, 72) * 0.35 - (1 - share) * 0.22;
}
const PUDDLE = 0.54;

const PAINTERS: Readonly<Record<Exclude<Kind, 'sea'>, SurfacePainter>> = {
  meadow(a, b, x, y) {
    const lush = blobs(a, b, 32, 61) * 0.6 + blobs(a, b, 16, 62) * 0.4;
    // Folhinhas de dois pixels, mais juntas onde a grama é mais viçosa.
    if (grain(x, y, 63, 1, 2) < (lush > 0.55 ? 0.2 : 0.035)) return 'green';
    return lush < 0.3 && grain(x, y, 64, 2) > 0.96 ? 'yellowLight' : 'greenLight';
  },
  forest(a, b, x, y) {
    const shade = blobs(a, b, 32, 65) * 0.5 + blobs(a, b, 8, 66) * 0.5;
    const speck = grain(x, y, 67, 2);
    if (speck > 0.985) return 'amber';
    if (speck > 0.97) return 'wood';
    if (shade > 0.56) return grain(x, y, 68, 1, 2) > 0.88 ? 'green' : 'greenDark';
    if (grain(x, y, 68, 1, 2) < 0.1) return 'greenDark';
    return shade < 0.36 && grain(x, y, 69, 2) > 0.7 ? 'greenLight' : 'green';
  },
  desert(a, b, x, y) {
    // Ondas de vento na areia: uma crista clara com a sombra logo abaixo.
    const bend = Math.sin((x * Math.PI) / 32) * 2 + blobs(a, b, 32, 73) * 14;
    const wave = Math.floor(mod(y + bend, 8));
    const isRidge = blobs(a, b, 16, 74) > 0.47;
    if (isRidge && wave === 0) return 'creamLight';
    if (isRidge && wave === 1) return 'tan';
    const speck = grain(x, y, 75);
    return speck > 0.985 ? 'tan' : speck > 0.95 ? 'creamLight' : 'cream';
  },
  snow(a, b, x, y) {
    const drift = blobs(a, b, 32, 76) * 0.7 + blobs(a, b, 16, 77) * 0.3;
    // Montes baixos: a beira de cada um faz uma sombra fina e irregular.
    const step = drift * 4;
    const edge = step - Math.floor(step);
    if (edge < 0.1) return 'skyLight';
    if (edge < 0.24 && (x + y) % 2 === 0) return 'mist';
    const speck = grain(x, y, 78);
    return speck > 0.992 ? 'skyLight' : speck > 0.975 ? 'mist' : 'white';
  },
  swamp(a, b, x, y, share) {
    const wet = wetness(a, b, share);
    if (wet > PUDDLE) {
      if (wet < PUDDLE + 0.02) return 'woodDark';
      const film = grain(x, y, 79, 5);
      if (film > 0.94) return 'tealLight';
      return blobs(a, b, 8, 80) > 0.66 ? 'green' : film < 0.06 ? 'blueDark' : 'teal';
    }
    if (wet > PUDDLE - 0.055) return grain(x, y, 81, 2) > 0.85 ? 'woodDark' : 'wood';
    const moss = blobs(a, b, 16, 82) * 0.6 + blobs(a, b, 8, 83) * 0.4;
    const blade = grain(x, y, 84, 1, 2);
    if (moss > 0.62) return blade > 0.86 ? 'greenDark' : 'green';
    if (blade > 0.97) return 'woodDark';
    return blade < 0.1 ? 'green' : 'greenDark';
  },
  water(a, b, x, y, depth) {
    if (depth < 0.02) return grain(x, y, 85, 3) > 0.35 ? 'white' : 'skyLight';
    if (depth < 0.1) return grain(x, y, 86, 3) > 0.95 ? 'skyLight' : 'tealLight';
    // A passagem do raso ao fundo termina em pontinhos.
    if (depth < 0.14) return (x + y) % 2 === 0 ? 'tealLight' : 'teal';
    if (depth > 0.24 && blobs(a, b, 32, 87) > 0.6) {
      return grain(x, y, 88, 5) > 0.97 ? 'tealLight' : 'blue';
    }
    return grain(x, y, 88, 6) > 0.96 ? 'tealLight' : 'teal';
  },
  beach(a, b, x, y, gap) {
    // Úmida perto do mar.
    if (gap + grain(x, y, 90, 2) * 0.12 > 0.72) return 'cream';
    return grain(x, y, 12, 2) > 0.95 && blobs(a, b, 8, 93) > 0.4 ? 'cream' : 'creamLight';
  },
  bank(_, __, x, y) {
    return grain(x, y, 89, 2) > 0.7 ? 'tan' : 'cream';
  },
};

const SEA: Spot = { kind: 'sea', depth: 0 };
const BEACH: Spot = { kind: 'beach', depth: 0 };
const BANK: Spot = { kind: 'bank', depth: 0 };

/** Cada chão longe de qualquer divisa. */
const PURE = Object.fromEntries(SURFACES.map((kind) => [kind, { kind, depth: 1 }])) as Readonly<
  Record<SurfaceName, Spot>
>;

/** Nota de um terreno na disputa por um ponto: a parte dele ali, mexida por manchas próprias. */
function claim(share: number, seed: number, a: number, b: number): number {
  const x = Math.floor(a - b);
  const y = Math.floor((a + b) / 2);
  const chance =
    blobs(a, b, 16, seed) * 0.45 + blobs(a, b, 4, seed + 1) * 0.3 + grain(x, y, seed + 2) * 0.25;
  return share * (0.08 + 1.8 * chance ** 1.4);
}

const claimSeed = (kind: SurfaceName | 'beach'): number =>
  100 + (kind === 'beach' ? SURFACES.length : SURFACES.indexOf(kind)) * 3;

/** Lado do vizinho mais perto em um eixo, a distância até ele e a parte dele na mistura. */
function sideOf(position: number): { step: number; gap: number; share: number } {
  const step = position < CHUNK / 2 ? -1 : 1;
  const gap = step < 0 ? position : CHUNK - position;
  return { step, gap, share: 0.5 * (1 - ease(Math.min(1, gap / (BLEND * TILE)))) };
}

/** Descobre o que há em um ponto do mundo. */
export function spotAt(map: SurfaceMap, a: number, b: number): Spot {
  const col = Math.floor(a / CHUNK);
  const row = Math.floor(b / CHUNK);
  const sideA = sideOf(a - col * CHUNK);
  const sideB = sideOf(b - row * CHUNK);
  const own = map(col, row);
  const besideA = map(col + sideA.step, row);
  const besideB = map(col, row + sideB.step);
  const across = map(col + sideA.step, row + sideB.step);
  const gapAcross = Math.max(sideA.gap, sideB.gap);
  /** Peso da areia a uma distância da beira da ilha: metade em cima dela. */
  const beachShare = (gap: number): number => 0.5 * Math.max(0, 1 - gap / BEACH_BLEND);

  if (!own) {
    let near: SurfaceName | null = null;
    let gap = TILE;
    for (const [kind, distance] of [
      [besideA, sideA.gap],
      [besideB, sideB.gap],
      [across, gapAcross],
    ] as const) {
      if (kind && distance < gap) {
        near = kind;
        gap = distance;
      }
    }
    if (!near) return SEA;
    const share = beachShare(gap);
    const beach: Spot = { kind: 'beach', depth: gap / TILE };
    if (near === 'water' || share === 0) return beach;
    const isLand = claim(share, claimSeed(near), a, b) > claim(1 - share, claimSeed('beach'), a, b);
    return isLand ? { kind: near, depth: 0 } : beach;
  }

  // Longe de outros terrenos e do mar, que é o caso da maioria dos pontos, não há o que decidir.
  const isAlone =
    (!besideA || besideA === own) && (!besideB || besideB === own) && (!across || across === own);
  if (
    isAlone &&
    (besideA || sideA.gap >= BEACH_BLEND) &&
    (besideB || sideB.gap >= BEACH_BLEND) &&
    (across || gapAcross >= BEACH_BLEND)
  ) {
    return PURE[own];
  }
  const shares: Partial<Record<SurfaceName, number>> = {};
  let total = 0;
  let toSea = Infinity;
  const add = (kind: SurfaceName | null, share: number, gap: number): void => {
    if (!kind) toSea = Math.min(toSea, gap);
    else if (share > 0) {
      shares[kind] = (shares[kind] ?? 0) + share;
      total += share;
    }
  };
  add(own, (1 - sideA.share) * (1 - sideB.share), 0);
  add(besideA, sideA.share * (1 - sideB.share), sideA.gap);
  add(besideB, (1 - sideA.share) * sideB.share, sideB.gap);
  add(across, sideA.share * sideB.share, gapAcross);
  const sand = beachShare(toSea);
  const scale = (1 - sand) / total;

  if (shares.water) {
    // A água não vira pontinhos: as margens formam uma linha só, com raso e fundo.
    const sway = blobs(a, b, 16, 91) * 0.65 + blobs(a, b, 8, 92) * 0.35 - 0.5;
    const level = shares.water * scale + sway * 0.45 - 0.5;
    if (level > 0) return { kind: 'water', depth: level };
    if (level > -0.05) return BANK;
  }
  let best: SurfaceName | 'beach' = 'beach';
  let score = sand > 0 || shares.water ? claim(sand, claimSeed('beach'), a, b) : -1;
  for (const kind of SURFACES) {
    const share = shares[kind];
    if (!share || kind === 'water') continue;
    const next = claim(share * scale, claimSeed(kind), a, b);
    if (next <= score) continue;
    best = kind;
    score = next;
  }
  return best === 'beach' ? BEACH : { kind: best, depth: (shares[best] ?? 0) * scale };
}

export interface GroundSpot {
  readonly kind: Kind;
  /** Água funda o bastante para plantas aquáticas, ou poça de pântano. */
  readonly isWet: boolean;
}

/** O que há no meio de um tile, para escolher o que nasce ali e onde é preciso um deck. */
export function groundAt(map: SurfaceMap, col: number, row: number): GroundSpot {
  const [a, b] = [(col + 0.5) * TILE, (row + 0.5) * TILE];
  const { kind, depth } = spotAt(map, a, b);
  return {
    kind,
    isWet:
      kind === 'water' ? depth > DEEP : kind === 'swamp' && wetness(a, b, depth) > PUDDLE + 0.03,
  };
}

const TUFT = drawSymbols('n..N.', '.N.N.', '.NMN.', '..M..');
const TALL_GRASS = drawSymbols('.N...n.', '.N.N.N.', 'N.NNN.N', '.NMNMN.', '..MMM..');
const pebble = drawSymbols('.mm.', 'msss', '.SS.');

/** Enfeites rentes ao chão, de poucos pixels, pintados na própria imagem do bloco. */
const DECALS: Readonly<Record<Exclude<Kind, 'sea' | 'bank'>, readonly PixelImage[]>> = {
  meadow: [
    TUFT,
    TUFT,
    TALL_GRASS,
    drawSymbols('.w.', 'wYw', '.w.', '.N.'),
    drawSymbols('.w....', 'wYw.w.', '.wNwYw', '.N..w.'),
    drawSymbols('.y....', 'yay.y.', '.yNyay', '.N..y.'),
    drawSymbols('.P..', 'PyP.', '.PN.', '.N..'),
    drawSymbols('.v.v', 'v.vN', 'Nv.N', '.NN.'),
    drawSymbols('.N.N.', 'NnNnN', '.NMN.', 'NnNnN', '.N.N.'),
    pebble,
  ],
  forest: [
    // Samambaias, cogumelos, folhas caídas e raízes.
    drawSymbols('n...n...n', '.n.nnn.n.', 'n.nnNnn.n', '.nnNMNnn.', '..NNMNN..', '....M....'),
    drawSymbols('.n..n.', 'nNnnNn', '.NMMN.', '..MM..'),
    drawSymbols('.rr..', 'rwrr.', '.cc.r', '.cc.c'),
    drawSymbols('.oo.', 'occo', '.cc.'),
    drawSymbols('.a..', 'aYa.', '.aO.', '...O'),
    drawSymbols('..a..Y', '.aa...', 'Y...aa'),
    drawSymbols('OOo...', '..OOo.', '.O..OD'),
    TALL_GRASS,
  ],
  desert: [
    // Rachaduras, pedrinhas, capim seco, osso e pegadas de lagarto.
    drawSymbols('t...t..', '.t.t...', '..tt.tt', '.t..t..', 't....t.'),
    drawSymbols('.oo..', 'ooOO.', '.OO.o'),
    drawSymbols('Y..a.Y', '.a.a.a', '.aaaa.', '..OO..'),
    drawSymbols('ww...ww', '.wwwww.', 'mm...mm'),
    drawSymbols('.www.', 'wkwkw', 'wwwww', '.wmw.'),
    drawSymbols('t.t....', '....t.t', 't.t....'),
    pebble,
  ],
  snow: [
    // Montinhos, pegadas, gelo e capim que escapa da neve.
    drawSymbols('..www..', '.wwwmm.', 'wwwmmms', '.sssss.'),
    drawSymbols('ss.....', 'mm.ss..', '...mm..', '.....ss'),
    drawSymbols('.g...', 'gwg.g', '.gbg.', '..b..'),
    drawSymbols('.t..t', '.tt.t', '..ttt', '..OO.'),
    drawSymbols('.ggggg.', 'ggwgggb', '.bbbbb.'),
    pebble,
  ],
  swamp: [
    drawSymbols('.n..n.', 'nNnnNn', '.NMMN.', '..MM..'),
    drawSymbols('.VV..', 'VvVV.', '.cc.V', '.cc.c'),
    drawSymbols('.OOo..', 'OoODDo', '.DDDD.'),
    drawSymbols('o..o..', '.oo.oo', '..DDD.'),
    TALL_GRASS,
  ],
  water: [
    // Brilhos, cardume e pedras no fundo.
    drawSymbols('ggg....', '..ggggg', '....ggg'),
    drawSymbols('.gg...gg', 'g..ggg..'),
    drawSymbols('..oo...', 'oaaao.o', '..o..o.', '.....oo'),
    drawSymbols('B.B..', 'BB.BB', 'B.BB.'),
    drawSymbols('.BBB.', 'BSSBB', '.BBB.'),
  ],
  beach: [
    // Conchas, estrela-do-mar e pedrinhas.
    drawSymbols('.PP.', 'pPpP', '.pp.'),
    drawSymbols('..a..', 'aaYaa', '.aYa.', '.a.a.'),
    drawSymbols('.ww.', 'wmwm', '.mm.'),
    drawSymbols('.t.', 'tCt', '.t.'),
    drawSymbols('oo...', '.OOo.', '...OO'),
  ],
};
/** Folhas na poça do pântano, no lugar dos outros enfeites. */
const PUDDLE_DECALS = [
  drawSymbols('.nnn.', 'nNnN.', '.NNNn'),
  drawSymbols('.nn..', 'nNN.n', '.N.nN'),
];
/** Enfeites por tile, em média, em cada chão. */
const DECAL_CHANCE: Readonly<Record<keyof typeof DECALS, number>> = {
  meadow: 0.75,
  forest: 0.8,
  desert: 0.42,
  snow: 0.45,
  swamp: 0.6,
  water: 0.35,
  beach: 0.16,
};
const DECAL_SLOTS = 2;

/** Os enfeites de um tile, com a posição do canto de cada um na tela, em pixels do mundo. */
function decalsOf(
  map: SurfaceMap,
  col: number,
  row: number,
): { readonly image: PixelImage; readonly x: number; readonly y: number }[] {
  return Array.from({ length: DECAL_SLOTS }, (_, slot) => {
    const hash = (seed: number): number =>
      noise(mod(col, CHUNK_SIZE * 2), mod(row, CHUNK_SIZE * 2), seed + slot * 10);
    const a = (col + 0.1 + hash(121) * 0.8) * TILE;
    const b = (row + 0.1 + hash(122) * 0.8) * TILE;
    const { kind, depth } = spotAt(map, a, b);
    if (kind === 'sea' || kind === 'bank') return [];
    if (hash(123) > DECAL_CHANCE[kind] / DECAL_SLOTS) return [];
    if (kind === 'water' && depth < DEEP) return [];
    const wet = kind === 'swamp' ? wetness(a, b, depth) - PUDDLE : -1;
    // Nem dentro nem fora: ali é a beira da poça.
    if (Math.abs(wet) < 0.05) return [];
    const options = wet > 0 ? PUDDLE_DECALS : DECALS[kind];
    const image = options[Math.floor(hash(124) * options.length)];
    if (!image) return [];
    return [{ image, x: Math.floor(a - b - image.width / 2), y: Math.floor((a + b) / 2) }];
  }).flat();
}

/** Tamanho, em pixels, da imagem de um bloco. */
export const CHUNK_IMAGE = { width: CHUNK * 2, height: CHUNK } as const;

/** O chão de um bloco e dos oito em volta, de trás para a frente: tudo de que o desenho depende. */
export function surfacesAround(
  map: SurfaceMap,
  chunkCol: number,
  chunkRow: number,
): readonly (SurfaceName | null)[] {
  return [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => map(chunkCol + dc, chunkRow + dr)));
}

/**
 * Imagem do chão de um bloco, ou da praia no caso de um bloco de mar vizinho da ilha. Depende só
 * do próprio bloco, dos oito em volta e de a coluna e a linha serem pares ou ímpares.
 */
export function chunkImage(map: SurfaceMap, chunkCol: number, chunkRow: number): PixelImage {
  const { width, height } = CHUNK_IMAGE;
  const data = new Uint8Array(width * height);
  // Só importa se o bloco é par ou ímpar; assim, a imagem é a mesma em qualquer lugar do mapa.
  const [col, row] = [mod(chunkCol, 2), mod(chunkRow, 2)];
  const kinds = surfacesAround(map, chunkCol, chunkRow);
  const near: SurfaceMap = (c, r) => kinds[(r - row + 1) * 3 + c - col + 1] ?? null;
  const left = (col - row) * CHUNK - width / 2;
  const top = ((col + row) * CHUNK) / 2;
  const own = near(col, row);
  const isUniform = own !== null && kinds.every((kind) => kind === own);
  if (!kinds.some(Boolean)) return { width, height, data };

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const x = left + px;
      const y = top + py;
      const a = (x + 0.5) / 2 + y + 0.5;
      const b = y + 0.5 - (x + 0.5) / 2;
      const u = a - col * CHUNK;
      const v = b - row * CHUNK;
      if (u < 0 || v < 0 || u >= CHUNK || v >= CHUNK) continue;
      // No mar, só a faixa encostada na ilha é praia.
      if (!own && Math.min(u, v, CHUNK - u, CHUNK - v) >= TILE) continue;
      const spot: Spot = isUniform && own ? PURE[own] : spotAt(near, a, b);
      if (spot.kind === 'sea') continue;
      data[py * width + px] = colorIndex(PAINTERS[spot.kind](a, b, x, y, spot.depth));
    }
  }

  const firstCol = col * CHUNK_SIZE;
  const firstRow = row * CHUNK_SIZE;
  for (let r = firstRow - 1; r <= firstRow + CHUNK_SIZE; r++) {
    for (let c = firstCol - 1; c <= firstCol + CHUNK_SIZE; c++) {
      for (const { image, x, y } of decalsOf(near, c, r)) {
        image.data.forEach((color, i) => {
          const px = x - left + (i % image.width);
          const py = y - top + Math.floor(i / image.width);
          const index = py * width + px;
          // Só por cima do que já é chão: nada escapa do losango.
          if (color > 0 && px >= 0 && px < width && py >= 0 && (data[index] ?? 0) > 0) {
            data[index] = color;
          }
        });
      }
    }
  }
  return { width, height, data };
}

/** Bloco de uma cor só, para mostrar enquanto a imagem de verdade não fica pronta. */
export function plainChunkImage(surface: SurfaceName): PixelImage {
  const { width, height } = CHUNK_IMAGE;
  const color = colorIndex(PLAIN_COLORS[surface]);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const half = Math.min(y, height - 1 - y) * 2 + 1;
    data.fill(color, y * width + width / 2 - half, y * width + width / 2 + half);
  }
  return { width, height, data };
}
const PLAIN_COLORS: Readonly<Record<SurfaceName, ColorName>> = {
  meadow: 'greenLight',
  forest: 'green',
  desert: 'cream',
  snow: 'white',
  swamp: 'greenDark',
  water: 'teal',
};

/**
 * Ponto de uma amostra solta de `size` x `size` pixels do chão. A de água é uma lagoa inteira,
 * com margem; a de pântano tem uma poça no meio.
 */
export function samplePoint(
  surface: SurfaceName,
  a: number,
  b: number,
  size: number,
): { readonly color: ColorName; readonly isWet: boolean } {
  const x = Math.floor(a - b);
  const y = Math.floor((a + b) / 2);
  if (surface === 'water') {
    const edge = Math.min(a, b, size - a, size - b);
    const depth = (edge - 3.5 - blobs(a, b, 8, 92) * 4) * 0.04;
    const kind = depth > 0 ? 'water' : depth > -0.05 ? 'bank' : 'beach';
    return { color: PAINTERS[kind](a, b, x, y, depth), isWet: depth > 0.03 };
  }
  // Trecho da textura em que uma poça cai perto do meio.
  const shift = surface === 'swamp' ? SWAMP_SAMPLE : 0;
  return {
    color: PAINTERS[surface](a + shift, b, x + shift, y + shift / 2, 1),
    isWet: surface === 'swamp' && wetness(a + shift, b, 1) > PUDDLE + 0.02,
  };
}
const SWAMP_SAMPLE = 0;
