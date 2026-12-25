import { noise } from '../art/noise';
import { AROUND, SEA_FRAMES, seaImage, SHORE_FRAMES, shoreStrip } from '../art/sea';
import { CORNER, grassTile, roadTile, sandTile, SIDE, TERRAIN_VARIANTS } from '../art/terrain';
import { toCanvas } from '../art/sprites';
import { CHUNK_SIZE } from '../core/config';
import { isLand, landBounds, type City } from '../game/city';
import { buildRoadNetwork, laneLines, STEPS, type LaneLine, type RoadNetwork } from '../game/roads';
import { getRoadType, type RoadType, type RoadTypes } from '../game/road-types';
import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  tileKey,
  type Point,
  type Tile,
} from '../iso/coords';

interface GroundChunk {
  readonly image: HTMLCanvasElement;
  readonly signature: string;
  /** Canto superior esquerdo da imagem, em pixels do mundo. */
  readonly position: Point;
}

export interface GroundLayer {
  chunks(city: City): readonly GroundChunk[];
  /** Mar aberto. A textura se repete sem emenda. */
  sea(frame: number): HTMLCanvasElement;
  /** Tiles com ondas na beira da praia, para desenhar por cima do chão. */
  shores(city: City): readonly ShoreTile[];
}

export interface ShoreTile {
  /** Canto superior esquerdo do tile, em pixels do mundo. */
  readonly position: Point;
  /** Todos os quadros, um embaixo do outro. */
  readonly strip: HTMLCanvasElement;
}

/** Altura, na tira, do quadro da praia que deve aparecer agora. */
export function shoreOffset(frame: number): number {
  return (Math.floor(frame / SHORE_HOLD) % SHORE_FRAMES) * TILE_HEIGHT;
}

/** Quadros da animação ambiente (10 por segundo) que cada desenho do mar dura. */
const SEA_HOLD = 3;
const SHORE_HOLD = 2;

function lazyTiles(create: (key: number) => HTMLCanvasElement): (key: number) => HTMLCanvasElement {
  const cache = new Map<number, HTMLCanvasElement>();
  return (key) => {
    const cached = cache.get(key) ?? create(key);
    cache.set(key, cached);
    return cached;
  };
}

/**
 * Chão pronto em imagens, uma por bloco de 8x8 tiles. Só os blocos em que algo mudou
 * são redesenhados, então mover o mapa custa poucos desenhos por quadro.
 */
export function createGroundLayer(roadTypes: RoadTypes): GroundLayer {
  const grass = lazyTiles((variant) => toCanvas(grassTile(variant)));
  const sand = lazyTiles((mask) => toCanvas(sandTile(mask)));
  const road = lazyTiles((key) =>
    toCanvas(
      roadTile(
        {
          sides: key & 15,
          corners: (key >> 4) & 15,
          lines: [0, 2, 4, 6].map((shift) => ((key >> (8 + shift)) & 3) as LaneLine),
        },
        roadTypes[key >> 16]?.art,
      ),
    ),
  );
  const cache = new Map<string, GroundChunk>();
  let lastCity: City | null = null;
  let network: RoadNetwork = new Map();
  let current: readonly GroundChunk[] = [];

  const tileImage = (city: City, col: number, row: number): readonly [string, number] | null => {
    const sides = (matches: (col: number, row: number) => boolean): number =>
      (matches(col - 1, row) ? SIDE.backA : 0) |
      (matches(col + 1, row) ? SIDE.frontA : 0) |
      (matches(col, row - 1) ? SIDE.backB : 0) |
      (matches(col, row + 1) ? SIDE.frontB : 0);
    const land = (c: number, r: number): boolean => isLand(city, { col: c, row: r });
    const isSand = (c: number, r: number): boolean => {
      if (land(c, r)) return false;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) if (land(c + dc, r + dr)) return true;
      }
      return false;
    };
    const road = network.get(tileKey(col, row));
    if (road) {
      const typeAt = (c: number, r: number): RoadType =>
        getRoadType(roadTypes, city.roads.get(tileKey(c, r)));
      const type = typeAt(col, row);
      const isRoad = (c: number, r: number): boolean => network.has(tileKey(c, r));
      const corner = (dc: number, dr: number, bit: number): number =>
        isRoad(col + dc, row) && isRoad(col, row + dr) && !isRoad(col + dc, row + dr) ? bit : 0;
      const corners =
        corner(-1, -1, CORNER.backAbackB) |
        corner(1, -1, CORNER.frontAbackB) |
        corner(-1, 1, CORNER.backAfrontB) |
        corner(1, 1, CORNER.frontAfrontB);
      const lines = laneLines(network, road).reduce<number>((bits, line, i) => {
        // Só há linha onde os dois lados são de um piso que aceita pintura.
        const { col: dc = 0, row: dr = 0 } = STEPS[i] ?? {};
        const isPainted = type.art.hasLines && typeAt(col + dc, row + dr).art.hasLines;
        return isPainted ? bits | (line << (8 + i * 2)) : bits;
      }, 0);
      const kind = roadTypes.indexOf(type) << 16;
      return ['road', sides(isRoad) | (corners << 4) | lines | kind];
    }
    if (land(col, row)) return ['grass', Math.floor(noise(col, row) * TERRAIN_VARIANTS)];
    if (isSand(col, row)) return ['sand', sides((c, r) => land(c, r) || isSand(c, r))];
    return null;
  };

  const buildChunk = (city: City, chunkCol: number, chunkRow: number): GroundChunk | null => {
    const tiles: { col: number; row: number; kind: string; key: number }[] = [];
    for (let row = chunkRow * CHUNK_SIZE; row < (chunkRow + 1) * CHUNK_SIZE; row++) {
      for (let col = chunkCol * CHUNK_SIZE; col < (chunkCol + 1) * CHUNK_SIZE; col++) {
        const tile = tileImage(city, col, row);
        if (tile) tiles.push({ col, row, kind: tile[0], key: tile[1] });
      }
    }
    if (tiles.length === 0) return null;
    const signature = tiles.map(({ col, row, kind, key }) => `${col},${row}${kind}${key}`).join();
    const cacheKey = tileKey(chunkCol, chunkRow);
    const cached = cache.get(cacheKey);
    if (cached?.signature === signature) return cached;

    const image = document.createElement('canvas');
    image.width = CHUNK_SIZE * TILE_WIDTH;
    image.height = CHUNK_SIZE * TILE_HEIGHT;
    const context = image.getContext('2d');
    if (!context) throw new Error('Não foi possível criar o chão.');
    const top = gridToWorld(chunkCol * CHUNK_SIZE, chunkRow * CHUNK_SIZE);
    const position = { x: top.x - image.width / 2, y: top.y };
    const sources: Record<string, (key: number) => HTMLCanvasElement> = { grass, sand, road };
    for (const { col, row, kind, key } of tiles) {
      const source = sources[kind];
      const world = gridToWorld(col, row);
      if (source) {
        context.drawImage(source(key), world.x - TILE_WIDTH / 2 - position.x, world.y - position.y);
      }
    }
    const chunk = { image, signature, position };
    cache.set(cacheKey, chunk);
    return chunk;
  };

  const sea = lazyTiles((frame) => toCanvas(seaImage(frame)));
  const shoreStrips = lazyTiles((key) =>
    toCanvas(shoreStrip({ isSand: (key & 1) === 1, isOdd: (key & 2) === 2, ground: key >> 2 })),
  );
  let shoreChunks: City['chunks'] | null = null;
  let shores: readonly ShoreTile[] = [];

  /** A praia tem um tile de largura, e as ondas ocupam mais um de mar. */
  const buildShores = (city: City): readonly ShoreTile[] => {
    const ground = new Set<string>();
    const beach: Tile[] = [];
    const { col: left, row: top, cols, rows } = landBounds(city);
    for (let row = top - 1; row <= top + rows; row++) {
      for (let col = left - 1; col <= left + cols; col++) {
        const isInland = isLand(city, { col, row });
        const isBeach =
          !isInland &&
          AROUND.some((step) => isLand(city, { col: col + step.col, row: row + step.row }));
        if (isInland || isBeach) ground.add(tileKey(col, row));
        if (isBeach) beach.push({ col, row });
      }
    }
    const seen = new Set<string>();
    const result: ShoreTile[] = [];
    const add = (col: number, row: number, isSand: boolean): void => {
      const key = tileKey(col, row);
      if (seen.has(key)) return;
      seen.add(key);
      const around = AROUND.reduce(
        (bits, step, i) =>
          ground.has(tileKey(col + step.col, row + step.row)) ? bits | (1 << i) : bits,
        0,
      );
      const { x, y } = gridToWorld(col, row);
      result.push({
        position: { x: x - TILE_WIDTH / 2, y },
        strip: shoreStrips((isSand ? 1 : 0) | (((col + row) & 1) << 1) | (around << 2)),
      });
    };
    for (const { col, row } of beach) {
      add(col, row, true);
      for (const step of AROUND) {
        const near = { col: col + step.col, row: row + step.row };
        if (!ground.has(tileKey(near.col, near.row))) add(near.col, near.row, false);
      }
    }
    return result;
  };

  return {
    sea: (frame) => sea(Math.floor(frame / SEA_HOLD) % SEA_FRAMES),
    shores(city) {
      if (shoreChunks !== city.chunks) {
        shoreChunks = city.chunks;
        shores = buildShores(city);
      }
      return shores;
    },
    chunks(city) {
      if (lastCity?.roads === city.roads && lastCity.chunks === city.chunks) return current;
      if (lastCity?.roads !== city.roads) network = buildRoadNetwork(city.roads);
      lastCity = city;
      const bounds = landBounds(city);
      const result: GroundChunk[] = [];
      // Um bloco a mais em cada lado, para a praia.
      const firstCol = bounds.col / CHUNK_SIZE - 1;
      const firstRow = bounds.row / CHUNK_SIZE - 1;
      for (let row = firstRow; row <= firstRow + bounds.rows / CHUNK_SIZE + 1; row++) {
        for (let col = firstCol; col <= firstCol + bounds.cols / CHUNK_SIZE + 1; col++) {
          const chunk = buildChunk(city, col, row);
          if (chunk) result.push(chunk);
        }
      }
      return (current = result);
    },
  };
}
