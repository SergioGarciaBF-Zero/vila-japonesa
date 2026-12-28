import {
  CHUNK_IMAGE,
  chunkImage,
  groundAt,
  plainChunkImage,
  surfacesAround,
  SURFACES,
  type SurfaceMap,
} from '../art/ground-art';
import { AROUND, SEA_FRAMES, seaImage, SHORE_FRAMES, shoreStrip } from '../art/sea';
import { CORNER, roadTile, SIDE } from '../art/terrain';
import { toCanvas } from '../art/sprites';
import { CHUNK_SIZE } from '../core/config';
import { isLand, landBounds, type City } from '../game/city';
import {
  buildRoadNetwork,
  laneLines,
  splitRoads,
  STEPS,
  type LaneLine,
  type RoadNetwork,
} from '../game/roads';
import { getRoadType, walkOnlyIds, type RoadType, type RoadTypes } from '../game/road-types';
import { getTerrain, type Terrains } from '../game/terrains';
import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  tileKey,
  type Point,
  type Tile,
} from '../iso/coords';

/** Tempo de cada quadro que pode ir para desenhar blocos novos. */
const FRAME_BUDGET_MS = 8;
/** Intervalo entre os blocos desenhados antes de aparecerem na tela. */
const SPARE_MS = 150;

interface GroundChunk {
  /** `null` enquanto uma praia nova não fica pronta. */
  readonly image: HTMLCanvasElement | null;
  readonly signature: string;
  /** Canto superior esquerdo da imagem, em pixels do mundo. */
  readonly position: Point;
}

export interface GroundLayer {
  /**
   * Os blocos da ilha e da praia. Desenhar um bloco novo leva alguns milissegundos: os que estão
   * à vista ficam prontos primeiro, aos poucos, e `onPending` pede outro quadro para continuar.
   */
  chunks(
    city: City,
    isInView: (position: Point) => boolean,
    onPending: () => void,
  ): readonly GroundChunk[];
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

/** O chão de cada bloco de uma cidade. */
export function surfaceMap(city: City, terrains: Terrains): SurfaceMap {
  return (col, row) => {
    const id = city.chunks.get(tileKey(col, row));
    return id === undefined ? null : getTerrain(terrains, id).art.surface;
  };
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
export function createGroundLayer(roadTypes: RoadTypes, terrains: Terrains): GroundLayer {
  const road = lazyTiles((key) =>
    toCanvas(
      roadTile(
        {
          sides: key & 15,
          corners: (key >> 4) & 15,
          lines: [0, 2, 4, 6].map((shift) => ((key >> (8 + shift)) & 3) as LaneLine),
        },
        roadTypes[key >> 21]?.art,
        { col: (key >> 16) & 3, row: (key >> 18) & 3, isOnDeck: ((key >> 20) & 1) === 1 },
      ),
    ),
  );
  const walkOnly = walkOnlyIds(roadTypes);
  const cache = new Map<string, GroundChunk>();
  let lastCity: City | null = null;
  let network: RoadNetwork = new Map();
  let current: readonly GroundChunk[] = [];
  let nextSpare = 0;

  /** Imagens do chão sem ruas. Blocos com os mesmos vizinhos usam a mesma. */
  const bases = new Map<string, HTMLCanvasElement>();
  let usedBases = new Set<string>();
  const plain = lazyTiles((index) => toCanvas(plainChunkImage(SURFACES[index] ?? 'meadow')));
  /** Blocos que ainda não foram desenhados: a posição deles em `current` e como desenhar. */
  let pending = new Map<number, () => GroundChunk>();

  /** Desenho da rua de um tile, em um número, ou `null` se não há rua. */
  const roadKey = (city: City, surfaces: SurfaceMap, col: number, row: number): number | null => {
    const sides = (matches: (col: number, row: number) => boolean): number =>
      (matches(col - 1, row) ? SIDE.backA : 0) |
      (matches(col + 1, row) ? SIDE.frontA : 0) |
      (matches(col, row - 1) ? SIDE.backB : 0) |
      (matches(col, row + 1) ? SIDE.frontB : 0);
    const road = network.get(tileKey(col, row));
    // Fora da malha dos carros, o tile pode ter um caminho só de pessoas.
    if (!road && !city.roads.has(tileKey(col, row))) return null;
    const typeAt = (c: number, r: number): RoadType =>
      getRoadType(roadTypes, city.roads.get(tileKey(c, r)));
    const type = typeAt(col, row);
    // Um caminho se liga a qualquer rua; a calçada das ruas continua do lado dele.
    const isRoad = (c: number, r: number): boolean =>
      road ? network.has(tileKey(c, r)) : city.roads.has(tileKey(c, r));
    const corner = (dc: number, dr: number, bit: number): number =>
      isRoad(col + dc, row) && isRoad(col, row + dr) && !isRoad(col + dc, row + dr) ? bit : 0;
    const corners = road
      ? corner(-1, -1, CORNER.backAbackB) |
        corner(1, -1, CORNER.frontAbackB) |
        corner(-1, 1, CORNER.backAfrontB) |
        corner(1, 1, CORNER.frontAfrontB)
      : 0;
    const lines = (road ? laneLines(network, road) : []).reduce<number>((bits, line, i) => {
      // Só há linha onde os dois lados são de um piso que aceita pintura.
      const { col: dc = 0, row: dr = 0 } = STEPS[i] ?? {};
      const isPainted = type.art.hasLines && typeAt(col + dc, row + dr).art.hasLines;
      return isPainted ? bits | (line << (8 + i * 2)) : bits;
    }, 0);
    // Mudam com o lugar as ruas sem borda e o calçamento de lajes; as outras repetem o tile.
    const isSame = type.art.border && type.art.surface !== 'flagstones';
    const place = isSame
      ? 0
      : (col & 3) | ((row & 3) << 2) | (groundAt(surfaces, col, row).kind === 'water' ? 16 : 0);
    const kind = roadTypes.indexOf(type) << 21;
    return sides(isRoad) | (corners << 4) | lines | (place << 16) | kind;
  };

  const buildChunk = (
    city: City,
    surfaces: SurfaceMap,
    chunkCol: number,
    chunkRow: number,
  ): { readonly chunk: GroundChunk; readonly finish?: () => GroundChunk } | null => {
    const around = surfacesAround(surfaces, chunkCol, chunkRow);
    if (!around.some(Boolean)) return null;
    // A textura se repete a cada dois blocos: além dos vizinhos, só importa ser par ou ímpar.
    const baseKey = [chunkCol & 1, chunkRow & 1, ...around].join();
    usedBases.add(baseKey);
    const roadTiles: { col: number; row: number; key: number }[] = [];
    for (let row = chunkRow * CHUNK_SIZE; row < (chunkRow + 1) * CHUNK_SIZE; row++) {
      for (let col = chunkCol * CHUNK_SIZE; col < (chunkCol + 1) * CHUNK_SIZE; col++) {
        const key = roadKey(city, surfaces, col, row);
        if (key !== null) roadTiles.push({ col, row, key });
      }
    }
    const signature = `${baseKey};${roadTiles.map(({ col, row, key }) => `${col},${row}:${key}`).join()}`;
    const cacheKey = tileKey(chunkCol, chunkRow);
    const cached = cache.get(cacheKey);
    if (cached?.signature === signature) return { chunk: cached };

    const top = gridToWorld(chunkCol * CHUNK_SIZE, chunkRow * CHUNK_SIZE);
    const position = { x: top.x - CHUNK_IMAGE.width / 2, y: top.y };
    const finish = (): GroundChunk => {
      const base = bases.get(baseKey) ?? toCanvas(chunkImage(surfaces, chunkCol, chunkRow));
      bases.set(baseKey, base);
      let image = base;
      if (roadTiles.length > 0) {
        image = document.createElement('canvas');
        image.width = CHUNK_IMAGE.width;
        image.height = CHUNK_IMAGE.height;
        const context = image.getContext('2d');
        if (!context) throw new Error('Não foi possível criar o chão.');
        context.drawImage(base, 0, 0);
        for (const { col, row, key } of roadTiles) {
          const world = gridToWorld(col, row);
          context.drawImage(road(key), world.x - TILE_WIDTH / 2 - position.x, world.y - position.y);
        }
      }
      const chunk = { image, signature, position };
      cache.set(cacheKey, chunk);
      return chunk;
    };
    if (bases.has(baseKey)) return { chunk: finish() };
    // Enquanto isso, fica o desenho de antes ou, se o bloco é novo, uma cor só.
    const own = surfaces(chunkCol, chunkRow);
    const image = cached?.image ?? (own ? plain(SURFACES.indexOf(own)) : null);
    return { chunk: { image, signature: '', position }, finish };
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

  /** Refaz a lista de blocos depois de uma mudança na ilha ou nas ruas. */
  const arrange = (city: City): void => {
    if (lastCity?.roads !== city.roads)
      network = buildRoadNetwork(splitRoads(city.roads, walkOnly).streets);
    lastCity = city;
    const bounds = landBounds(city);
    const surfaces = surfaceMap(city, terrains);
    usedBases = new Set();
    pending = new Map();
    const result: GroundChunk[] = [];
    // Um bloco a mais em cada lado, para a praia.
    const firstCol = bounds.col / CHUNK_SIZE - 1;
    const firstRow = bounds.row / CHUNK_SIZE - 1;
    for (let row = firstRow; row <= firstRow + bounds.rows / CHUNK_SIZE + 1; row++) {
      for (let col = firstCol; col <= firstCol + bounds.cols / CHUNK_SIZE + 1; col++) {
        const built = buildChunk(city, surfaces, col, row);
        if (!built) continue;
        if (built.finish) pending.set(result.length, built.finish);
        result.push(built.chunk);
      }
    }
    for (const key of bases.keys()) if (!usedBases.has(key)) bases.delete(key);
    current = result;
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
    chunks(city, isInView, onPending) {
      if (lastCity?.roads !== city.roads || lastCity.chunks !== city.chunks) arrange(city);
      if (pending.size === 0) return current;
      const now = performance.now();
      const deadline = now + FRAME_BUDGET_MS;
      const next = [...current];
      const waiting = [...pending].filter(([index]) => {
        const position = next[index]?.position;
        return position && isInView(position);
      });
      // Com a tela pronta, os blocos de fora dela são desenhados um por vez, com folga.
      if (waiting.length === 0 && now < nextSpare) return current;
      nextSpare = now + SPARE_MS;
      const queue = waiting.length > 0 ? waiting : [...pending].slice(0, 1);
      for (const [index, finish] of queue) {
        if (performance.now() >= deadline) break;
        next[index] = finish();
        pending.delete(index);
      }
      if (waiting.some(([index]) => pending.has(index))) onPending();
      return (current = next);
    },
  };
}
