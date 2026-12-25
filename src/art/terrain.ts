import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';
import { noise } from './noise';
import { SIDEWALK, type LaneLine } from '../game/roads';
import { PLAIN_ROAD, type RoadArt } from './road-art';
import { TILE_HEIGHT, TILE_WIDTH, worldToGridExact } from '../iso/coords';

/** Vizinhos de um tile, em bits: qual lado encosta em algo do mesmo tipo. */
export const SIDE = { backA: 1, frontA: 2, backB: 4, frontB: 8 } as const;

export const TERRAIN_VARIANTS = 4;

/** Pinta um tile em losango. `a` e `b` vão de 0 a 16, na direção das colunas e das linhas. */
export function paintTile(colorAt: (a: number, b: number) => ColorName | null): PixelImage {
  const data = new Uint8Array(TILE_WIDTH * TILE_HEIGHT);
  for (let y = 0; y < TILE_HEIGHT; y++) {
    for (let x = 0; x < TILE_WIDTH; x++) {
      const { col, row } = worldToGridExact(x + 0.5 - TILE_WIDTH / 2, y + 0.5);
      if (col < 0 || row < 0 || col >= 1 || row >= 1) continue;
      const color = colorAt(col * 16, row * 16);
      if (color) data[y * TILE_WIDTH + x] = colorIndex(color);
    }
  }
  return { width: TILE_WIDTH, height: TILE_HEIGHT, data };
}

export function grassTile(variant: number): PixelImage {
  return paintTile((a, b) => {
    // Tufos em forma de "v": dois pixels claros e um escuro.
    const tuft = noise(a / 3, b / 3, variant * 7 + 1);
    if (tuft > 0.99) return 'greenDark';
    return tuft > 0.93 ? 'green' : 'greenLight';
  });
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

/** Areia da praia. `mask` marca os lados que encostam em terra ou mais areia. */
export function sandTile(mask: number): PixelImage {
  return paintTile((a, b) => {
    const distance = edgeDistance(a, b, mask) + noise(a / 4, b / 4, 11) * 2;
    if (distance < 2.5) return 'white';
    if (distance < 5) return 'cream';
    return noise(a / 2, b / 2, 12) > 0.93 ? 'cream' : 'creamLight';
  });
}

export function waterTile(variant: number, frame = 0): PixelImage {
  return paintTile((a, b) => {
    const wave = noise((a - b + 32) / 6 + frame, (a + b) / 3, variant + 20);
    return wave > 0.94 ? 'skyLight' : wave > 0.88 ? 'tealLight' : 'teal';
  });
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

/** Piso da rua em um ponto. `distance` é até a borda do tile mais próxima que tem calçada. */
function surfaceColor(art: RoadArt, a: number, b: number, distance: number): ColorName {
  switch (art.surface) {
    case 'smooth':
      return art.base;
    case 'tracks':
      // As marcas das rodas acompanham a calçada, então também fazem as curvas.
      if (distance >= 5.5 && distance < 7 && noise(a, b, 31) > 0.12) return art.detail;
      return noise(a / 2, b / 2, 32) > 0.94 ? art.detail : art.base;
    case 'cobbles': {
      const shift = Math.floor(b / 4) % 2 === 0 ? 0 : 2;
      if (b % 4 < 1 || (a + shift) % 4 < 1) return art.detail;
      return noise(Math.floor((a + shift) / 4), Math.floor(b / 4), 33) > 0.7 ? 'mist' : art.base;
    }
  }
}

/** Rua com calçada nos lados sem continuação e as linhas que separam as faixas. */
export function roadTile(
  { sides, corners = 0, lines = NO_LINES }: Partial<RoadShape>,
  art = PLAIN_ROAD,
): PixelImage {
  const walk = SIDEWALK * 16;
  return paintTile((a, b) => {
    let distance = edgeDistance(a, b, sides ?? 0);
    const cornerAt = (bit: number, da: number, db: number): void => {
      if (corners & bit) distance = Math.min(distance, Math.max(da, db));
    };
    cornerAt(CORNER.backAbackB, a, b);
    cornerAt(CORNER.frontAbackB, 16 - a, b);
    cornerAt(CORNER.backAfrontB, a, 16 - b);
    cornerAt(CORNER.frontAfrontB, 16 - a, 16 - b);
    if (distance < walk) {
      // Sem meio-fio, a beira do caminho se mistura com o piso.
      const isBorder = distance < 1 || (art.surface !== 'tracks' && distance > walk - 1);
      return isBorder ? art.border : art.walk;
    }
    const gaps = [16 - a, 16 - b, a, b];
    for (const [i, line] of art.hasLines ? lines.entries() : []) {
      if (line === 0 || (gaps[i] ?? 16) >= 1) continue;
      if (line === 2) return 'yellow';
      if ((i % 2 === 0 ? b : a) % 8 < 4) return 'mist';
    }
    return surfaceColor(art, a, b, distance);
  });
}

/** Junta losangos em uma imagem só, de trás para a frente. `tileAt` recebe a coluna e a linha. */
function patch(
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
    return shape ? roadTile(shape, art) : grassTile(0);
  });
}

/** Amostra de terra para a loja: um pedaço de ilha com praia e, se `isAtSea`, mar em volta. */
export function landPicture(isAtSea: boolean): PixelImage {
  const side = isAtSea ? 5 : 2;
  const edge = isAtSea ? 1 : 0;
  return patch(side, side, (col, row) => {
    const isIn = (c: number, r: number): boolean =>
      c >= edge && r >= edge && c < side - edge && r < side - edge;
    if (!isIn(col, row)) return waterTile((col * 3 + row) % TERRAIN_VARIANTS);
    if (!isAtSea) return grassTile((col + row * 2) % TERRAIN_VARIANTS);
    if (col === 2 && row === 2) return grassTile(1);
    const mask =
      (isIn(col - 1, row) ? SIDE.backA : 0) |
      (isIn(col + 1, row) ? SIDE.frontA : 0) |
      (isIn(col, row - 1) ? SIDE.backB : 0) |
      (isIn(col, row + 1) ? SIDE.frontB : 0);
    return sandTile(mask);
  });
}

/** Losango só com o contorno, para destacar tiles. */
export function outlineTile(color: ColorName): PixelImage {
  return paintTile((a, b) => (Math.min(a, b, 16 - a, 16 - b) < 1 ? color : null));
}

/**
 * Losango grande, do tamanho de `side` x `side` tiles, com borda tracejada e pontos no meio.
 * Marca os blocos de terra à venda.
 */
export function plotDiamond(side: number, color: ColorName, isDense: boolean): PixelImage {
  const width = side * TILE_WIDTH;
  const height = side * TILE_HEIGHT;
  const data = new Uint8Array(width * height);
  const step = isDense ? 2 : 4;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const { col, row } = worldToGridExact(x + 0.5 - width / 2, y + 0.5);
      const border = Math.min(col, row, side - col, side - row) * 16;
      if (border < 0) continue;
      const isDash =
        border > 3 && border < 6 && (Math.floor(col + 0.5) + Math.floor(row)) % 2 === 0;
      if (isDash || (border > 8 && x % step === (y % step === 0 ? 0 : -1))) {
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
