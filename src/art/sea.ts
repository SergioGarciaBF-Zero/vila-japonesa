import { TILE_HEIGHT, TILE_WIDTH, type Tile } from '../iso/coords';
import { noise } from './noise';
import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';
import { grassTile, paintTile, patch, sandTile, SIDE, TERRAIN_VARIANTS } from './terrain';

/** Quadros do mar aberto, em ciclo. */
export const SEA_FRAMES = 14;
/** Tamanho da textura do mar; ela se repete sem emenda. */
const SEA_WIDTH = 512;
const SEA_HEIGHT = 256;
/** Cada pedaço da textura tem no máximo uma onda e um risco de luz. */
const CELL_WIDTH = 64;
const CELL_HEIGHT = 16;
/** Quadros em que uma onda aparece; no resto do ciclo, a água ali fica lisa. */
const WAVE_LIFE = 11;

type Plot = (x: number, y: number, color: ColorName) => void;

/**
 * Uma onda: a água sobe no meio, ganha uma crista de espuma, quebra e se abre até sumir.
 * `reach` é a metade da largura.
 */
function paintWave(plot: Plot, reach: number, age: number): void {
  const strength = Math.sin(((age + 1) / (WAVE_LIFE + 1)) * Math.PI);
  const half = Math.round(reach * (0.5 + (0.5 * (age + 1)) / WAVE_LIFE));
  const height = (reach / 7) * strength;
  /** Quanto do meio já se desfez. */
  const gap = Math.max(0, age / WAVE_LIFE - 0.55) * 1.8;
  for (let x = -half; x <= half; x++) {
    const side = Math.abs(x) / half;
    if (side < gap) continue;
    // Crista no meio e uma cava de cada lado, como um "~" com duas pontas.
    const top = -Math.round(height * Math.cos(side * side * 1.5 * Math.PI) * (1 - side * 0.35));
    const isFoam = strength > 0.75 && side < 0.45;
    plot(x, top, isFoam ? 'white' : strength > 0.5 && side < 0.65 ? 'skyLight' : 'tealLight');
    if (height < 1.5 || side > 0.5) continue;
    // O corpo da onda: brilho logo abaixo da crista e sombra na base.
    plot(x, top + 1, isFoam ? 'skyLight' : 'tealLight');
    if (height > 2 && side < 0.45) plot(x, top + 2, 'tealLight');
    if (side < 0.45) plot(x, top + (height > 2 ? 3 : 2), 'blue');
  }
}

/** Um quadro do mar aberto. Cada onda começa em um momento próprio do ciclo. */
export function seaImage(frame: number): PixelImage {
  const data = new Uint8Array(SEA_WIDTH * SEA_HEIGHT).fill(colorIndex('teal'));
  for (let row = 0; row < SEA_HEIGHT / CELL_HEIGHT; row++) {
    for (let col = 0; col < SEA_WIDTH / CELL_WIDTH; col++) {
      /** Pincel com a origem em um ponto do pedaço; o que passa da beirada dá a volta. */
      const plotAt = (seed: number): Plot => {
        const left = col * CELL_WIDTH + (row % 2) * 32 + Math.floor(noise(col, row, seed) * 36);
        const top = row * CELL_HEIGHT + Math.floor(noise(col, row, seed + 1) * 12);
        return (x, y, color) => {
          const wrappedX = (left + x + SEA_WIDTH) % SEA_WIDTH;
          const wrappedY = (top + y + SEA_HEIGHT) % SEA_HEIGHT;
          data[wrappedY * SEA_WIDTH + wrappedX] = colorIndex(color);
        };
      };
      const ageOf = (seed: number): number =>
        (frame + Math.floor(noise(col, row, seed) * SEA_FRAMES)) % SEA_FRAMES;

      const glint = plotAt(51);
      const glintAge = ageOf(53);
      const length = 3 + Math.floor(noise(col, row, 54) * 5) + (glintAge % 7 > 2 ? 2 : 0);
      for (let x = 0; x < length && glintAge < 9; x++) {
        glint(x, 0, noise(col, row, 55) < 0.4 ? 'blue' : 'tealLight');
      }
      const size = noise(col, row, 56);
      const age = ageOf(57);
      if (size > 0.12 && age < WAVE_LIFE) paintWave(plotAt(58), 7 + Math.floor(size * 13), age);
    }
  }
  return { width: SEA_WIDTH, height: SEA_HEIGHT, data };
}

/** Quadros da onda que quebra na praia, em ciclo. */
export const SHORE_FRAMES = 14;
/** Vizinhos de um tile, na ordem dos bits de `ShoreShape.ground`. */
export const AROUND: readonly Tile[] = [-1, 0, 1].flatMap((row) =>
  [-1, 0, 1].flatMap((col) => (col === 0 && row === 0 ? [] : [{ col, row }])),
);

export interface ShoreShape {
  /** O próprio tile é de areia; se não, é de mar. */
  readonly isSand: boolean;
  /** Quais dos vizinhos em `AROUND` são areia ou terra, em bits. */
  readonly ground: number;
  /** Coluna mais linha é ímpar: o contorno da onda se alterna de um tile para o outro. */
  readonly isOdd: boolean;
}

/** Largura da água rasa, em 16 avos de tile. */
const SHALLOW = 10;

/** Cor de um ponto da beira. `distance` é até a areia: positiva no mar, negativa na praia. */
function shoreColor(
  distance: number,
  grain: number,
  isDot: boolean,
  isSand: boolean,
  time: number,
): ColorName | null {
  /** Até onde a água sobe na areia; abaixo de zero é praia adentro. */
  const edge = -1.8 + 2.4 * Math.cos(time * 2 * Math.PI);
  /** A próxima onda, que chega à beira quando a anterior termina de recuar. */
  const incoming = 0.6 + 13 * (1 - time);
  // Onde a água recuou além da beira, fica a areia molhada.
  if (distance < edge) return isSand ? null : 'cream';
  if (distance < edge + 1.7) return 'white';
  // De longe, a crista é uma linha falhada; perto da praia, ela se fecha em espuma.
  const isCrest = Math.abs(distance - incoming) < 0.9 && grain > incoming / 18;
  if (isCrest) return incoming < 8 ? 'white' : 'skyLight';
  if (distance < SHALLOW - 1.5) return grain > 0.93 ? 'skyLight' : 'tealLight';
  // A água rasa termina em pontinhos, sem degradê.
  return distance < SHALLOW + 1 && isDot ? 'tealLight' : null;
}

/**
 * Beira do mar, por cima da areia ou da água: a onda chega de longe, quebra, molha a areia e
 * volta. Devolve todos os quadros em uma tira, um embaixo do outro, transparentes onde não há
 * nada da onda.
 */
export function shoreStrip({ isSand, ground, isOdd }: ShoreShape): PixelImage {
  const data = new Uint8Array(TILE_WIDTH * TILE_HEIGHT * SHORE_FRAMES);
  const facing = AROUND.filter((_, i) => ((ground >> i) & 1) === (isSand ? 0 : 1));
  if (facing.length > 0) {
    paintTile((a, b, index) => {
      let gap = Infinity;
      for (const { col, row } of facing) {
        const alongA = Math.max(col * 16 - a, 0, a - col * 16 - 16);
        const alongB = Math.max(row * 16 - b, 0, b - row * 16 - 16);
        gap = Math.min(gap, Math.hypot(alongA, alongB));
      }
      // Os dois termos continuam sem emenda no tile vizinho, que tem o sinal trocado.
      const swell = Math.cos((a * Math.PI) / 16) * Math.cos((b * Math.PI) / 16) * 1.3;
      const ripple = Math.sin((a * Math.PI) / 8) + Math.sin((b * Math.PI) / 8 + 1);
      const distance = (isSand ? -gap : gap) + (isOdd ? -swell : swell) + ripple * 0.45;
      const grain = noise(a / 3, b / 3, isOdd ? 45 : 46);
      const isDot = (Math.floor(a) + Math.floor(b)) % 2 === 0;
      for (let frame = 0; frame < SHORE_FRAMES; frame++) {
        const color = shoreColor(distance, grain, isDot, isSand, frame / SHORE_FRAMES);
        if (color) data[frame * TILE_WIDTH * TILE_HEIGHT + index] = colorIndex(color);
      }
      return null;
    });
  }
  return { width: TILE_WIDTH, height: TILE_HEIGHT * SHORE_FRAMES, data };
}

/** Um quadro só da tira. */
export function shoreTile(shape: ShoreShape, frame: number): PixelImage {
  const size = TILE_WIDTH * TILE_HEIGHT;
  const start = (frame % SHORE_FRAMES) * size;
  const data = shoreStrip(shape).data.slice(start, start + size);
  return { width: TILE_WIDTH, height: TILE_HEIGHT, data };
}

/** Amostra de terra para a loja: um pedaço de ilha com praia e, se `isAtSea`, mar em volta. */
export function landPicture(isAtSea: boolean): PixelImage {
  if (!isAtSea) return patch(2, 2, (col, row) => grassTile((col + row * 2) % TERRAIN_VARIANTS));
  const isGround = (col: number, row: number): boolean => col > 0 && row > 0 && col < 4 && row < 4;
  return patch(5, 5, (col, row) => {
    if (col === 2 && row === 2) return grassTile(1);
    const isSand = isGround(col, row);
    const ground = AROUND.reduce(
      (bits, step, i) => (isGround(col + step.col, row + step.row) ? bits | (1 << i) : bits),
      0,
    );
    const mask =
      (isGround(col - 1, row) ? SIDE.backA : 0) |
      (isGround(col + 1, row) ? SIDE.frontA : 0) |
      (isGround(col, row - 1) ? SIDE.backB : 0) |
      (isGround(col, row + 1) ? SIDE.frontB : 0);
    const base = isSand ? sandTile(mask) : paintTile(() => 'teal');
    shoreTile({ isSand, ground, isOdd: (col + row) % 2 === 1 }, 5).data.forEach((color, i) => {
      if (color > 0) base.data[i] = color;
    });
    return base;
  });
}
