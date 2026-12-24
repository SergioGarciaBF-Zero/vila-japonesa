import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';
import { noise } from './noise';
import { SIDEWALK, type LaneLine } from '../game/roads';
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

/** Rua com calçada nos lados sem continuação e as linhas que separam as faixas. */
export function roadTile({ sides, corners = 0, lines = NO_LINES }: Partial<RoadShape>): PixelImage {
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
    if (distance < walk) return distance < 1 || distance > walk - 1 ? 'steel' : 'creamLight';
    const gaps = [16 - a, 16 - b, a, b];
    for (const [i, line] of lines.entries()) {
      if (line === 0 || (gaps[i] ?? 16) >= 1) continue;
      if (line === 2) return 'yellow';
      if ((i % 2 === 0 ? b : a) % 8 < 4) return 'mist';
    }
    return 'slate';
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
