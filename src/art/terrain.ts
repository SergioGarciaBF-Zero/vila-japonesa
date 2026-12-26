import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';
import { samplePoint } from './ground-art';
import { noise } from './noise';
import { SIDEWALK, type LaneLine } from '../game/roads';
import { PLAIN_ROAD, type RoadArt } from './road-art';
import { TILE_HEIGHT, TILE_WIDTH, worldToGridExact } from '../iso/coords';

/** Vizinhos de um tile, em bits: qual lado encosta em algo do mesmo tipo. */
export const SIDE = { backA: 1, frontA: 2, backB: 4, frontB: 8 } as const;

/**
 * Pinta um tile em losango. `a` e `b` vão de 0 a 16, na direção das colunas e das linhas;
 * `index` é a posição do pixel na imagem.
 */
export function paintTile(
  colorAt: (a: number, b: number, index: number) => ColorName | null,
): PixelImage {
  const data = new Uint8Array(TILE_WIDTH * TILE_HEIGHT);
  for (let y = 0; y < TILE_HEIGHT; y++) {
    for (let x = 0; x < TILE_WIDTH; x++) {
      const { col, row } = worldToGridExact(x + 0.5 - TILE_WIDTH / 2, y + 0.5);
      if (col < 0 || row < 0 || col >= 1 || row >= 1) continue;
      const index = y * TILE_WIDTH + x;
      const color = colorAt(col * 16, row * 16, index);
      if (color) data[index] = colorIndex(color);
    }
  }
  return { width: TILE_WIDTH, height: TILE_HEIGHT, data };
}

/** Um tile de campo, para amostras pequenas. A coluna e a linha escolhem o trecho da textura. */
export function grassTile(col = 0, row = 0): PixelImage {
  return paintTile(
    (a, b) => samplePoint('meadow', a + col * 16, b + row * 16, TILE_WIDTH * 4).color,
  );
}

/** Distância até a borda mais próxima cujo lado não está em `mask`. */
function edgeDistance(a: number, b: number, mask: number): number {
  let distance = 16;
  if (!(mask & SIDE.backA)) distance = Math.min(distance, a);
  if (!(mask & SIDE.frontA)) distance = Math.min(distance, 16 - a);
  if (!(mask & SIDE.backB)) distance = Math.min(distance, b);
  if (!(mask & SIDE.frontB)) distance = Math.min(distance, 16 - b);
  return distance;
}

/** Esquinas de um tile, em bits: em quais há calçada entre duas ruas. */
export const CORNER = { backAbackB: 1, frontAbackB: 2, backAfrontB: 4, frontAfrontB: 8 } as const;

export interface RoadShape {
  /** Lados que continuam em outra rua (`SIDE`). */
  readonly sides: number;
  /** Esquinas com calçada (`CORNER`). */
  readonly corners: number;
  /** Linha pintada nos lados [frontA, frontB, backA, backB]. */
  readonly lines: readonly LaneLine[];
}

const NO_LINES: readonly LaneLine[] = [0, 0, 0, 0];

/** Onde a rua está, para o que muda de um tile para o outro. */
export interface RoadPlace {
  /** O desenho se repete a cada `ROAD_REPEAT` tiles. */
  readonly col: number;
  readonly row: number;
  /** Sobre a água, as beiras mostram as tábuas do deck. */
  readonly isOnDeck: boolean;
}

/** De quantos em quantos tiles o desenho de uma rua sem borda se repete. É uma potência de 2. */
export const ROAD_REPEAT = 4;
/** Até onde vai, em média, a beira de uma rua sem borda, em pixels do chão. */
const VERGE = 3.2;

/** Ponto de uma rua sem borda, ou `null` onde o chão do terreno aparece. */
function softColor(art: RoadArt, a: number, b: number, distance: number): ColorName | null {
  const wave = noise(Math.floor(a / 3), Math.floor(b / 3), 34) * 2.4 - 1.2;
  const inside = distance + wave + noise(a, b, 35) * 1.2 - 0.6 - VERGE;
  if (inside < 0) {
    // Alguns respingos da pista por cima do chão, mais raros longe dela.
    return noise(a, b, 36) < (inside > -1.2 ? 0.3 : 0.04) ? art.base : null;
  }
  const track = distance + wave * 0.4;
  if (track >= 4.4 && track < 6.8 && noise(a, b, 31) > 0.12) return art.detail;
  const color = surfaceColor(art, a, b, distance);
  return color === art.base && noise(Math.floor(a - b), Math.floor((a + b) / 4), 37) < 0.4
    ? art.walk
    : color;
}

/** Folha no meio do tile e uma menor em cada lado que continua: [coluna, linha, raio]. */
function lilyPads(sides: number): readonly (readonly [number, number, number])[] {
  const links = [
    [SIDE.backA, 2.7, 8],
    [SIDE.frontA, 13.3, 8],
    [SIDE.backB, 8, 2.7],
    [SIDE.frontB, 8, 13.3],
  ] as const;
  return [
    [8, 8, 4.6],
    ...links.filter(([side]) => sides & side).map(([, a, b]) => [a, b, 2.8] as const),
  ];
}

/** Ponto de um caminho de vitórias-régias, ou `null` onde a água aparece. */
function lilyColor(
  art: RoadArt,
  a: number,
  b: number,
  sides: number,
  { col, row }: RoadPlace,
): ColorName | null {
  const hasFlower = (col + row * 2) % 4 === 0;
  for (const [i, [ca, cb, radius]] of lilyPads(sides).entries()) {
    const [da, db] = [a - ca, b - cb];
    const distance = Math.hypot(da, db);
    if (distance >= radius) continue;
    if (i === 0 && hasFlower && distance < 2) return distance < 0.9 ? 'yellow' : 'pinkLight';
    // O corte em cunha, típico da folha.
    if (i === 0 && da > 1 && Math.abs(db) < da * 0.35) continue;
    if (distance > radius - 1) return art.detail;
    return da + db < -1.5 ? art.walk : art.base;
  }
  return null;
}

/** Se a rua segue na direção das colunas, contando os lados em que ela continua. */
function runsAlongA(sides: number): boolean {
  const count = (bit: number): number => (sides & bit ? 1 : 0);
  return count(SIDE.backA) + count(SIDE.frontA) > count(SIDE.backB) + count(SIDE.frontB);
}

/** Piso da rua em um ponto. `distance` é até a borda do tile mais próxima que tem calçada. */
function surfaceColor(
  art: RoadArt,
  a: number,
  b: number,
  distance: number,
  isAlongA = false,
): ColorName {
  switch (art.surface) {
    case 'smooth':
    case 'lilies':
      return art.base;
    case 'worn':
      // As marcas das rodas acompanham a calçada, então também fazem as curvas.
      if (distance >= 5.5 && distance < 7 && noise(a, b, 31) > 0.12) return art.detail;
      return noise(a / 2, b / 2, 32) > 0.94 ? art.detail : art.base;
    case 'cobbles': {
      const shift = Math.floor(b / 4) % 2 === 0 ? 0 : 2;
      if (b % 4 < 1 || (a + shift) % 4 < 1) return art.detail;
      return noise(Math.floor((a + shift) / 4), Math.floor(b / 4), 33) > 0.7 ? 'mist' : art.base;
    }
    case 'planks': {
      // `along` segue a rua e `across` a atravessa, no sentido do comprimento das tábuas.
      const [along, across] = isAlongA ? [a, b] : [b, a];
      const board = Math.floor(along / 4);
      if (along % 4 < 1 || (across + board * 5) % 11 < 1) return art.detail;
      // Cada tábua tem o seu tom, por inteiro.
      return noise(board, 0, 38) > 0.65 ? 'tan' : art.base;
    }
  }
}

/**
 * Rua com calçada nos lados sem continuação e as linhas que separam as faixas. Se o tipo não tem
 * borda, a imagem tem buracos, por onde o chão aparece.
 */
export function roadTile(
  { sides, corners = 0, lines = NO_LINES }: Partial<RoadShape>,
  art = PLAIN_ROAD,
  { col, row, isOnDeck }: RoadPlace = { col: 0, row: 0, isOnDeck: false },
): PixelImage {
  const walk = SIDEWALK * 16;
  return paintTile((a, b) => {
    if (art.surface === 'lilies') return lilyColor(art, a, b, sides ?? 0, { col, row, isOnDeck });
    let distance = edgeDistance(a, b, sides ?? 0);
    const cornerAt = (bit: number, da: number, db: number): void => {
      if (corners & bit) distance = Math.min(distance, Math.max(da, db));
    };
    cornerAt(CORNER.backAbackB, a, b);
    cornerAt(CORNER.frontAbackB, 16 - a, b);
    cornerAt(CORNER.backAfrontB, a, 16 - b);
    cornerAt(CORNER.frontAfrontB, 16 - a, 16 - b);
    if (!art.border) {
      const [u, v] = [a + (col % ROAD_REPEAT) * 16, b + (row % ROAD_REPEAT) * 16];
      return (
        softColor(art, u, v, distance) ?? (isOnDeck ? (b % 4 < 1 ? 'wood' : 'woodLight') : null)
      );
    }
    if (distance < walk) {
      return distance < 1 || distance > walk - 1 ? art.border : art.walk;
    }
    const gaps = [16 - a, 16 - b, a, b];
    for (const [i, line] of art.hasLines ? lines.entries() : []) {
      if (line === 0 || (gaps[i] ?? 16) >= 1) continue;
      if (line === 2) return 'yellow';
      if ((i % 2 === 0 ? b : a) % 8 < 4) return 'mist';
    }
    return surfaceColor(art, a, b, distance, runsAlongA(sides ?? 0));
  });
}

/** Junta losangos em uma imagem só, de trás para a frente. `tileAt` recebe a coluna e a linha. */
export function patch(
  cols: number,
  rows: number,
  tileAt: (col: number, row: number) => PixelImage,
): PixelImage {
  const width = ((cols + rows) * TILE_WIDTH) / 2;
  const height = ((cols + rows) * TILE_HEIGHT) / 2;
  const data = new Uint8Array(width * height);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = tileAt(col, row);
      const left = ((col - row + rows - 1) * TILE_WIDTH) / 2;
      const top = ((col + row) * TILE_HEIGHT) / 2;
      tile.data.forEach((color, i) => {
        const x = left + (i % tile.width);
        const y = top + Math.floor(i / tile.width);
        if (color > 0) data[y * width + x] = color;
      });
    }
  }
  return { width, height, data };
}

/** Amostra de um tipo de rua para a loja: uma esquina em volta de um pouco de grama. */
export function roadPicture(art: RoadArt): PixelImage {
  // As pontas continuam para fora da amostra, como em uma rua comprida.
  const roads = [
    [null, { sides: SIDE.backB | SIDE.frontB }],
    [
      { sides: SIDE.backA | SIDE.frontA },
      { sides: SIDE.backA | SIDE.backB, corners: CORNER.backAbackB },
    ],
  ];
  return patch(2, 2, (col, row) => {
    const shape = roads[row]?.[col];
    // Folhas de vitória-régia aparecem sobre a água, e não sobre a grama.
    const tile =
      art.surface === 'lilies'
        ? paintTile((a, b) => samplePoint('water', a + col * 16 + 64, b + row * 16 + 64, 160).color)
        : grassTile(col, row);
    if (!shape) return tile;
    const road = roadTile(shape, art, { col, row, isOnDeck: false });
    return { ...tile, data: tile.data.map((color, i) => road.data[i] || color) };
  });
}

/** Losango só com o contorno, para destacar tiles. */
export function outlineTile(color: ColorName): PixelImage {
  return paintTile((a, b) => (Math.min(a, b, 16 - a, 16 - b) < 1 ? color : null));
}

/**
 * Losango grande, do tamanho de `side` x `side` tiles, com borda tracejada e, se `hasDots`,
 * pontos no meio. Marca os blocos de terra à venda.
 */
export function plotDiamond(side: number, color: ColorName, hasDots: boolean): PixelImage {
  const width = side * TILE_WIDTH;
  const height = side * TILE_HEIGHT;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const { col, row } = worldToGridExact(x + 0.5 - width / 2, y + 0.5);
      const border = Math.min(col, row, side - col, side - row) * 16;
      if (border < 0) continue;
      const isDash =
        border > 3 && border < 6 && (Math.floor(col + 0.5) + Math.floor(row)) % 2 === 0;
      if (isDash || (hasDots && border > 8 && x % 4 === 0 && y % 4 === 0)) {
        data[y * width + x] = colorIndex(color);
      }
    }
  }
  return { width, height, data };
}

/** Losango quadriculado: deixa ver o chão sem misturar cores fora da paleta. */
export function checkerTile(color: ColorName): PixelImage {
  const image = paintTile(() => color);
  image.data.forEach((_, i) => {
    if ((Math.floor(i / image.width) + (i % image.width)) % 2 === 0) image.data[i] = 0;
  });
  return image;
}
