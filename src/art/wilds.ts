import { CHUNK_SIZE } from '../core/config';
import { TILE_HEIGHT, TILE_WIDTH, type Tile } from '../iso/coords';
import { createDetail, DETAIL_TYPES } from './details';
import {
  groundAt,
  ownSurface,
  samplePoint,
  SURFACES,
  type GroundSpot,
  type SurfaceMap,
  type SurfaceName,
} from './ground-art';
import { noise } from './noise';
import type { ColorName } from './palette';
import { colorIndex, rasterize, type Part, type PixelImage, type Raster } from './raster';
import { parseArt, type DetailArt } from './recipe';
import { box } from './solids';
import { paintTile } from './terrain';

/** Algo que nasce sozinho em um terreno: uma árvore, uma pedra, uma vitória-régia. */
export interface WildObject {
  readonly detail: DetailArt;
  /** Chance em relação aos outros objetos do mesmo terreno. */
  readonly weight: number;
  /** Fica na água, e não no seco. */
  readonly isInWater: boolean;
}

/** Receita de um terreno. */
export interface TerrainArt {
  readonly surface: SurfaceName;
  /** Parte dos tiles que têm um objeto, de 0 a 1. */
  readonly density: number;
  readonly objects: readonly WildObject[];
}

/** Lê e valida o campo "art" de um terreno. */
export function readTerrainArt(
  raw: unknown,
  report: (field: string, expected: string) => void,
): TerrainArt {
  const source =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Readonly<Record<string, unknown>>)
      : {};
  const surface = SURFACES.find((name) => name === source['surface']);
  if (!surface) report('art.surface', `um destes valores: ${SURFACES.join(', ')}`);
  const { density } = source;
  const isDensity = typeof density === 'number' && density >= 0 && density <= 1;
  if (!isDensity) report('art.density', 'um número de 0 a 1');
  const list = Array.isArray(source['objects']) ? (source['objects'] as unknown[]) : [];
  if (list.length === 0) report('art.objects', 'uma lista com ao menos um objeto');
  const objects = list.flatMap((entry, i): WildObject[] => {
    const field = `art.objects[${i}]`;
    const { weight, inWater, ...detail } = (
      typeof entry === 'object' && entry !== null ? entry : {}
    ) as Record<string, unknown>;
    if (typeof weight !== 'number' || !(weight > 0)) {
      report(`${field}.weight`, 'um número maior que 0');
    }
    if (inWater !== undefined && typeof inWater !== 'boolean') {
      report(`${field}.inWater`, 'true ou false');
    }
    // O objeto é escrito como um enfeite de construção, no meio de um tile.
    const recipe = { volumes: [], details: [{ at: [8, 8], z: 0, ...detail }] };
    const [parsed] = parseArt(recipe, [1, 1], DETAIL_TYPES, (path, expected) => {
      report(path.replace('art.details[0]', field), expected);
    }).details;
    return parsed ? [{ detail: parsed, weight: Number(weight), isInWater: inWater === true }] : [];
  });
  return { surface: surface ?? 'meadow', density: isDensity ? density : 0, objects };
}

/** Cor da sombra que um objeto faz em cada chão. */
const SHADOWS: Readonly<Record<SurfaceName, ColorName>> = {
  meadow: 'green',
  forest: 'greenDark',
  desert: 'tan',
  snow: 'steel',
  water: 'blueDark',
};

/** Desenho de um objeto no meio de um tile, com a sombra dele no chão. */
export function wildImage({ detail, isInWater }: WildObject, surface: SurfaceName): Raster {
  const lot = { width: 16, depth: 16 };
  const parts = createDetail(detail, [8, 8, 0], null, lot, 0);
  const low = parts.filter(({ solid }) => solid.min[2] < 2);
  const reach = (axis: 0 | 1): number =>
    Math.max(2.5, ...low.map(({ solid }) => Math.min(7, solid.max[axis] - 8)));
  const spread = isInWater ? -0.6 : 0.8;
  const [ra, rb] = [reach(0) + spread, reach(1) + spread];
  const color = isInWater ? SHADOWS.water : SHADOWS[surface];
  // A luz vem do alto à esquerda: a sombra cai para a direita.
  const shadow: Part = {
    solid: box([0, 0, -1], [16, 16, 0]),
    material: 'dark',
    isGround: true,
    paint: ([a, b], normal) =>
      normal[2] > 0.5 && Math.hypot((a - 9) / ra, (b - 7.4) / rb) < 1 ? { color } : null,
  };
  return rasterize([shadow, ...parts], lot.width, lot.depth);
}

/** O que nasce em um tile, e quantos pixels ele se afasta do meio. */
export interface WildSpot {
  readonly terrain: TerrainArt;
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

function pick(terrain: TerrainArt, isWet: boolean, chance: number): number {
  const total = terrain.objects.reduce(
    (sum, { weight, isInWater }) => sum + (isInWater === isWet ? weight : 0),
    0,
  );
  let rest = chance * total;
  return terrain.objects.findIndex(({ weight, isInWater }) => {
    if (isInWater !== isWet) return false;
    rest -= weight;
    return rest < 0;
  });
}

/**
 * Objeto de um tile livre, se houver. É sempre o mesmo para o mesmo lugar e o mesmo terreno, então
 * volta a aparecer quando a construção que o cobria sai dali.
 */
export function wildAt(
  map: SurfaceMap,
  terrainOf: (tile: Tile) => TerrainArt | undefined,
  col: number,
  row: number,
): WildSpot | null {
  const chance = noise(col, row, 201);
  // A maioria dos tiles não tem nada: evita olhar o chão deles.
  if (chance > 0.6) return null;
  const { kind, isWet } = groundAt(map, col, row);
  // Cada objeto fica no seu bloco, mesmo onde o chão do vizinho entra um pouco.
  if (kind === 'sea' || kind !== ownSurface(map, col, row)) return null;
  const terrain = terrainOf({ col, row });
  if (!terrain || chance >= terrain.density) return null;
  // Na água rasa não nasce nada.
  if (kind === 'water' && !isWet) return null;
  const index = pick(terrain, isWet, noise(col, row, 202));
  if (index < 0) return null;
  return {
    terrain,
    index,
    x: Math.floor(noise(col, row, 203) * 7) - 3,
    y: Math.floor(noise(col, row, 204) * 5) - 2,
  };
}

/** Tile de deck sobre a água. `sides` marca, em bits, os lados da frente que ficam à mostra. */
export const PIER_FRONT = { frontA: 1, frontB: 2 } as const;
const PIER_DROP = 5;

/**
 * Deck embaixo de construções e ruas sobre a água: tábuas e, nos lados da frente, a beirada com
 * as estacas. A imagem passa da altura do tile para mostrar as estacas.
 */
export function pierTile(sides: number, isRoad: boolean): PixelImage {
  const width = TILE_WIDTH;
  const height = TILE_HEIGHT + PIER_DROP;
  const data = new Uint8Array(width * height);
  const top = paintTile((_, b) => (b % 4 < 1 ? 'wood' : 'woodLight'));
  if (!isRoad) data.set(top.data);
  for (let x = 0; x < width; x++) {
    const isRight = x >= width / 2;
    if (!(sides & (isRight ? PIER_FRONT.frontA : PIER_FRONT.frontB))) continue;
    // Última linha do losango nesta coluna.
    const edge = isRight ? TILE_HEIGHT - 1 - ((x - 16) >> 1) : 8 + (x >> 1);
    const isPost = x % 8 === (isRight ? 1 : 6) || x % 8 === (isRight ? 2 : 5);
    for (let drop = 1; drop <= PIER_DROP; drop++) {
      const y = edge + drop;
      if (y >= height) break;
      const isBoard = drop <= 2;
      if (!isBoard && !isPost) {
        if (drop === 3) data[y * width + x] = colorIndex('blueDark');
        continue;
      }
      const color: ColorName = isBoard
        ? isRight
          ? 'woodDark'
          : 'wood'
        : drop === PIER_DROP
          ? 'skyLight'
          : 'woodDark';
      data[y * width + x] = colorIndex(color);
    }
  }
  return { width, height, data };
}

/** Lado da amostra de um terreno, em pixels do chão, e a altura do barranco dela. */
const SAMPLE = 42;
const CLIFF = 7;
/** Espaço acima da amostra, para as árvores. */
const HEADROOM = 18;
/** Onde ficam os objetos da amostra, de trás para a frente. */
const SAMPLE_SPOTS = [
  [9, 9],
  [30, 10],
  [11, 30],
  [32, 32],
  [20, 20],
] as const;

/** Amostra de um terreno para a loja: um pedaço de terra cortado, com o que nasce nele. */
export function terrainPicture({ surface, objects }: TerrainArt): PixelImage {
  const width = SAMPLE * 2;
  const height = HEADROOM + SAMPLE + CLIFF;
  const data = new Uint8Array(width * height);
  const plot = (x: number, y: number, color: number): void => {
    if (color > 0 && x >= 0 && y >= 0 && x < width && y < height) data[y * width + x] = color;
  };
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < SAMPLE; y++) {
      const a = (x + 0.5 - SAMPLE) / 2 + y + 0.5;
      const b = y + 0.5 - (x + 0.5 - SAMPLE) / 2;
      if (a < 0 || b < 0 || a >= SAMPLE || b >= SAMPLE) continue;
      plot(x, y + HEADROOM, colorIndex(samplePoint(surface, a, b, SAMPLE).color));
    }
    // O corte da terra: uma beirada do próprio chão e camadas de terra embaixo.
    const isRight = x >= SAMPLE;
    let edge = SAMPLE - 1;
    while (edge >= 0 && !data[(edge + HEADROOM) * width + x]) edge--;
    // As colunas das pontas podem não ter chão nenhum.
    if (edge < 0) continue;
    const lip = 1 + Math.floor(noise(x / 2, 0, 211) * 3);
    for (let drop = 1; drop <= CLIFF; drop++) {
      const isStone = noise(x / 3, drop / 2, 212) > 0.86;
      const color: ColorName =
        drop <= lip ? SHADOWS[surface] : isStone ? 'tan' : isRight ? 'woodDark' : 'wood';
      plot(x, edge + drop + HEADROOM, colorIndex(color));
    }
  }
  const spots = SAMPLE_SPOTS.map(([a, b]) => ({ a, b, ...samplePoint(surface, a, b, SAMPLE) }));
  const free = new Set(spots);
  const placed = objects.flatMap((object) => {
    for (const spot of free) {
      if (spot.isWet !== object.isInWater) continue;
      free.delete(spot);
      return [{ object, spot }];
    }
    return [];
  });
  placed.sort((one, other) => one.spot.a + one.spot.b - other.spot.a - other.spot.b);
  for (const { object, spot } of placed) {
    const image = wildImage(object, surface);
    const left = spot.a - spot.b + SAMPLE - image.width / 2;
    const top = Math.floor((spot.a + spot.b) / 2) - 8 - image.originY + HEADROOM;
    image.data.forEach((color, i) => {
      plot(left + (i % image.width), top + Math.floor(i / image.width), color);
    });
  }
  return { width, height, data };
}

/** Um tile da miniatura de uma ilha. */
export type MapTile =
  GroundSpot['kind'] | 'road' | 'house' | 'business' | 'decoration' | 'landmark';

const MAP_COLORS: Readonly<Record<MapTile, readonly [ColorName, ColorName]>> = {
  sea: ['teal', 'teal'],
  meadow: ['greenLight', 'green'],
  forest: ['green', 'greenDark'],
  desert: ['cream', 'tan'],
  snow: ['white', 'mist'],
  water: ['blue', 'skyLight'],
  beach: ['creamLight', 'creamLight'],
  bank: ['cream', 'cream'],
  road: ['slate', 'slate'],
  house: ['red', 'redLight'],
  business: ['blueDark', 'purple'],
  decoration: ['pink', 'pinkLight'],
  landmark: ['white', 'blueDark'],
};

const MAP_WIDTH = 84;

/**
 * Miniatura de uma ilha vista de cima, com até 4x2 pixels por tile. Recebe o canto de trás e o
 * tamanho em blocos, e devolve a imagem com mar em volta.
 */
export function islandPicture(
  { col, row, cols, rows }: { col: number; row: number; cols: number; rows: number },
  tileAt: (col: number, row: number) => MapTile,
): PixelImage {
  const margin = 3;
  const across = (cols + rows) * CHUNK_SIZE + margin * 4;
  /** Pixels cheios por pixel da miniatura: ilhas grandes encolhem para caber. */
  const shrink = Math.max(1, (across * 2) / MAP_WIDTH);
  const width = Math.floor((across * 2) / shrink);
  const height = Math.floor(across / shrink);
  const data = new Uint8Array(width * height);
  const firstCol = col * CHUNK_SIZE - margin;
  const firstRow = row * CHUNK_SIZE - margin;
  const originX = (rows * CHUNK_SIZE + margin * 2) * 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const side = ((x + 0.5) * shrink - originX) / 4;
      const down = ((y + 0.5) * shrink) / 2;
      const [a, b] = [down + side, down - side];
      if (a < 0 || b < 0) continue;
      if (a >= cols * CHUNK_SIZE + margin * 2 || b >= rows * CHUNK_SIZE + margin * 2) continue;
      const kind = tileAt(firstCol + Math.floor(a), firstRow + Math.floor(b));
      const [base, detail] = MAP_COLORS[kind];
      data[y * width + x] = colorIndex(noise(x, y, 221) > 0.75 ? detail : base);
    }
  }
  return { width, height, data };
}
