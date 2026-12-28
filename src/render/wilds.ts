import { drawSymbols } from '../art/icons';
import { groundAt, type GroundSpot } from '../art/ground-art';
import { noise } from '../art/noise';
import { toCanvas } from '../art/sprites';
import {
  PIER_FRONT,
  pierTile,
  wildAt,
  wildImage,
  type TerrainArt,
  type WildObject,
} from '../art/wilds';
import { CHUNK_SIZE } from '../core/config';
import type { City } from '../game/city';
import { terrainAt, type Terrains } from '../game/terrains';
import { gridToWorld, parseTileKey, TILE_WIDTH, tileKey, type Area } from '../iso/coords';
import { surfaceMap } from './ground';
import type { WalkerSprite } from './walkers';

interface Placed {
  readonly image: HTMLCanvasElement;
  /** Canto superior esquerdo, em pixels do mundo. */
  readonly x: number;
  readonly y: number;
}

/** O que existe nos terrenos além do chão, já com a posição de cada coisa. */
export interface Wilds {
  /** Árvores, pedras e plantas dos tiles livres, de trás para frente. */
  readonly objects: readonly WalkerSprite[];
  /** Decks embaixo de construções e ruas sobre a água, de trás para frente. */
  readonly piers: readonly Placed[];
  /** Lugares da água livre em que aparecem marolas; `phase` é o momento de cada uma. */
  readonly ripples: readonly { readonly x: number; readonly y: number; readonly phase: number }[];
}

/** Marola de lagoa: abre, se espalha e some. Nos quadros que faltam, a água fica lisa. */
const RIPPLES = [
  drawSymbols('...gg...'),
  drawSymbols('..gwwg..'),
  drawSymbols('.gg..gg.'),
  drawSymbols('g......g'),
];
const RIPPLE_CYCLE = 9;

export function createWilds(
  terrains: Terrains,
  floating: ReadonlySet<string>,
): {
  of(
    city: City,
    buildings: readonly { readonly area: Area; readonly isFloating?: boolean }[],
  ): Wilds;
  /** Imagem de uma marola em um quadro da animação, ou `null` quando ela não aparece. */
  ripple(frame: number, phase: number): HTMLCanvasElement | null;
} {
  const images = new Map<WildObject, { canvas: HTMLCanvasElement; originY: number }>();
  const piers = new Map<number, HTMLCanvasElement>();
  const ripples = RIPPLES.map(toCanvas);

  const imageOf = (terrain: TerrainArt, index: number) => {
    const object = terrain.objects[index];
    if (!object) throw new Error('Objeto de terreno desconhecido.');
    const cached = images.get(object);
    if (cached) return cached;
    const raster = wildImage(object, terrain.surface);
    const created = { canvas: toCanvas(raster), originY: raster.originY };
    images.set(object, created);
    return created;
  };
  const pierImage = (sides: number, isRoad: boolean): HTMLCanvasElement => {
    const key = sides * 2 + (isRoad ? 1 : 0);
    const image = piers.get(key) ?? toCanvas(pierTile(sides, isRoad));
    piers.set(key, image);
    return image;
  };

  // Só mudam quando a ilha cresce; construir e abrir ruas apenas esconde o que estava ali.
  let lastChunks: City['chunks'] | null = null;
  let natural: readonly WalkerSprite[] = [];
  let water: readonly { x: number; y: number; phase: number; key: string }[] = [];
  let spots = new Map<string, GroundSpot>();
  let hasWater = false;

  const explore = (city: City): void => {
    const map = surfaceMap(city, terrains);
    const objects: WalkerSprite[] = [];
    const waves: { x: number; y: number; phase: number; key: string }[] = [];
    spots = new Map();
    hasWater = [...city.chunks.keys()].some((key) => {
      const { col, row } = parseTileKey(key);
      return map(col, row) === 'water';
    });
    for (const chunkKey of city.chunks.keys()) {
      const chunk = parseTileKey(chunkKey);
      for (let i = 0; i < CHUNK_SIZE ** 2; i++) {
        const col = chunk.col * CHUNK_SIZE + (i % CHUNK_SIZE);
        const row = chunk.row * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE);
        const { x, y } = gridToWorld(col, row);
        const wild = wildAt(map, (tile) => terrainAt(city, terrains, tile)?.art, col, row);
        if (wild) {
          const { canvas, originY } = imageOf(wild.terrain, wild.index);
          objects.push({
            image: canvas,
            x: x - TILE_WIDTH / 2 + wild.x,
            y: y - originY + wild.y,
            tile: { col, row },
          });
        } else if (hasWater && noise(col, row, 231) < 0.4 && spotOf(city, col, row).isWet) {
          const phase = Math.floor(noise(col, row, 232) * RIPPLE_CYCLE);
          const sway = Math.floor(noise(col, row, 233) * 13) - 6;
          waves.push({ x: x - 4 + sway, y: y + 5 + (phase % 5), phase, key: tileKey(col, row) });
        }
      }
    }
    natural = objects.sort((one, other) => depthOf(one) - depthOf(other));
    water = waves;
  };
  const spotOf = (city: City, col: number, row: number): GroundSpot => {
    const key = tileKey(col, row);
    const spot = spots.get(key) ?? groundAt(surfaceMap(city, terrains), col, row);
    spots.set(key, spot);
    return spot;
  };

  let lastCity: City | null = null;
  let lastBuildings: unknown = null;
  let current: Wilds = { objects: [], piers: [], ripples: [] };

  return {
    ripple(frame, phase) {
      return ripples[(Math.floor(frame / 3) + phase) % RIPPLE_CYCLE] ?? null;
    },
    of(city, buildings) {
      const isSame =
        lastCity?.chunks === city.chunks &&
        lastCity.roads === city.roads &&
        lastBuildings === buildings;
      if (isSame) return current;
      lastCity = city;
      lastBuildings = buildings;
      if (lastChunks !== city.chunks) {
        lastChunks = city.chunks;
        explore(city);
      }
      const built = new Set<string>();
      /** Vegetação da água: ocupa o tile, mas boia, sem deck. */
      const afloat = new Set<string>();
      for (const { area, isFloating } of buildings) {
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            built.add(tileKey(col, row));
            if (isFloating) afloat.add(tileKey(col, row));
          }
        }
      }
      const isFree = (key: string): boolean => !built.has(key) && !city.roads.has(key);
      /** Do lado de um caminho que boia, a frente do deck continua à mostra. */
      const isOpen = (key: string): boolean =>
        !built.has(key) && floating.has(city.roads.get(key) ?? '') ? true : isFree(key);
      const decks: (Placed & { depth: number })[] = [];
      const addDeck = (key: string, isRoad: boolean): void => {
        const { col, row } = parseTileKey(key);
        if (spotOf(city, col, row).kind !== 'water') return;
        const sides =
          (isOpen(tileKey(col + 1, row)) ? PIER_FRONT.frontA : 0) |
          (isOpen(tileKey(col, row + 1)) ? PIER_FRONT.frontB : 0);
        if (isRoad && sides === 0) return;
        const { x, y } = gridToWorld(col, row);
        const image = pierImage(sides, isRoad);
        decks.push({ image, x: x - TILE_WIDTH / 2, y, depth: col + row });
      };
      if (hasWater) {
        for (const key of built) if (!afloat.has(key)) addDeck(key, false);
        // Caminhos só de pessoas boiam na água: não ganham deck.
        for (const [key, type] of city.roads) if (!floating.has(type)) addDeck(key, true);
        decks.sort((one, other) => one.depth - other.depth);
      }
      current = {
        objects: natural.filter(({ tile }) => isFree(tileKey(tile.col, tile.row))),
        piers: decks,
        ripples: water.filter(({ key }) => isFree(key)),
      };
      return current;
    },
  };
}

/** Quanto maior, mais na frente. */
export function depthOf({ tile }: WalkerSprite): number {
  return tile.col + tile.row;
}
