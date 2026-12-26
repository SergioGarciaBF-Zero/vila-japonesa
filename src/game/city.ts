import { CHUNK_SIZE, START_CHUNKS_PER_SIDE, START_TERRAIN } from '../core/config';
import {
  areaContains,
  areasOverlap,
  parseTileKey,
  tileKey,
  type Area,
  turnedFootprint,
  type Tile,
} from '../iso/coords';
import { getBuildingDef, type Catalog } from './catalog';

export interface PlacedBuilding {
  readonly id: number;
  readonly defId: string;
  /** Canto de trás da área ocupada. */
  readonly tile: Tile;
  /** Momento em que a obra termina, ou `null` quando já está pronta. */
  readonly buildEndsAt: number | null;
  /** Parte do ciclo já cumprida antes de `runningSince`, em milissegundos. */
  readonly progressMs: number;
  /** Desde quando o ciclo está correndo, ou `null` se estiver parado. */
  readonly runningSince: number | null;
  /** Melhorias compradas, de 0 a 5. */
  readonly stars: number;
  /** Combinação de cores escolhida; 0 é a original. */
  readonly variant: number;
  /** Giros de 90 graus para a direita, de 0 a 3. */
  readonly turn: number;
}

/** Estado da cidade. É imutável: cada ação devolve uma cidade nova. */
export interface City {
  /** Terreno de cada bloco da ilha; as chaves são de `tileKey`, em blocos. */
  readonly chunks: ReadonlyMap<string, string>;
  readonly buildings: readonly PlacedBuilding[];
  /** Tipo da rua em cada tile que tem uma; as chaves são de `tileKey`. */
  readonly roads: ReadonlyMap<string, string>;
  readonly nextId: number;
}

export type PlacementCheck = 'ok' | 'outside' | 'occupied';

export function createCity(chunksPerSide = START_CHUNKS_PER_SIDE): City {
  const chunks = new Map<string, string>();
  for (let row = 0; row < chunksPerSide; row++) {
    for (let col = 0; col < chunksPerSide; col++) {
      chunks.set(tileKey(col, row), START_TERRAIN);
    }
  }
  return { chunks, buildings: [], roads: new Map(), nextId: 1 };
}

export function chunkOf(tile: Tile): Tile {
  return { col: Math.floor(tile.col / CHUNK_SIZE), row: Math.floor(tile.row / CHUNK_SIZE) };
}

export function isLand(city: City, tile: Tile): boolean {
  const chunk = chunkOf(tile);
  return city.chunks.has(tileKey(chunk.col, chunk.row));
}

/** A cidade com um bloco a mais. `chunk` está em blocos, não em tiles. */
export function withChunk(city: City, chunk: Tile, terrainId: string): City {
  const chunks = new Map(city.chunks).set(tileKey(chunk.col, chunk.row), terrainId);
  return { ...city, chunks };
}

/** Menor retângulo de tiles que contém toda a terra. */
export function landBounds(city: City): Area {
  const chunks = [...city.chunks.keys()].map(parseTileKey);
  const cols = chunks.map((chunk) => chunk.col);
  const rows = chunks.map((chunk) => chunk.row);
  const col = Math.min(...cols);
  const row = Math.min(...rows);
  return {
    col: col * CHUNK_SIZE,
    row: row * CHUNK_SIZE,
    cols: (Math.max(...cols) - col + 1) * CHUNK_SIZE,
    rows: (Math.max(...rows) - row + 1) * CHUNK_SIZE,
  };
}

export function areaFor(catalog: Catalog, defId: string, tile: Tile, turn = 0): Area {
  const [cols, rows] = turnedFootprint(getBuildingDef(catalog, defId).footprint, turn);
  return { col: tile.col, row: tile.row, cols, rows };
}

export function buildingArea(catalog: Catalog, building: PlacedBuilding): Area {
  return areaFor(catalog, building.defId, building.tile, building.turn);
}

export function findBuilding(city: City, id: number): PlacedBuilding | null {
  return city.buildings.find((building) => building.id === id) ?? null;
}

export function buildingAt(city: City, catalog: Catalog, tile: Tile): PlacedBuilding | null {
  return (
    city.buildings.find((building) => areaContains(buildingArea(catalog, building), tile)) ?? null
  );
}

/** Verifica se a área está livre. `ignoreId` permite mover uma construção sobre si mesma. */
export function checkPlacement(
  city: City,
  catalog: Catalog,
  area: Area,
  ignoreId: number | null = null,
): PlacementCheck {
  let isOnRoad = false;
  for (let row = area.row; row < area.row + area.rows; row++) {
    for (let col = area.col; col < area.col + area.cols; col++) {
      if (!isLand(city, { col, row })) return 'outside';
      if (city.roads.has(tileKey(col, row))) isOnRoad = true;
    }
  }
  if (isOnRoad) return 'occupied';
  const hitsBuilding = city.buildings.some(
    (building) => building.id !== ignoreId && areasOverlap(area, buildingArea(catalog, building)),
  );
  return hitsBuilding ? 'occupied' : 'ok';
}

/**
 * Coloca uma construção, com a obra terminando em `buildEndsAt`.
 * Se o lugar for inválido, devolve a mesma cidade.
 */
export function placeBuilding(
  city: City,
  catalog: Catalog,
  defId: string,
  tile: Tile,
  buildEndsAt: number | null = null,
  turn = 0,
): City {
  if (checkPlacement(city, catalog, areaFor(catalog, defId, tile, turn)) !== 'ok') return city;
  return {
    ...city,
    buildings: [
      ...city.buildings,
      {
        id: city.nextId,
        defId,
        tile,
        buildEndsAt,
        progressMs: 0,
        runningSince: null,
        stars: 0,
        variant: 0,
        turn,
      },
    ],
    nextId: city.nextId + 1,
  };
}

/** Move uma construção, e pode girá-la. Se o destino for inválido, devolve a mesma cidade. */
export function moveBuilding(
  city: City,
  catalog: Catalog,
  id: number,
  tile: Tile,
  turn?: number,
): City {
  const building = findBuilding(city, id);
  if (!building) return city;
  const nextTurn = turn ?? building.turn;
  const area = areaFor(catalog, building.defId, tile, nextTurn);
  if (checkPlacement(city, catalog, area, id) !== 'ok') return city;
  return {
    ...city,
    buildings: city.buildings.map((other) =>
      other.id === id ? { ...other, tile, turn: nextTurn } : other,
    ),
  };
}

/** Troca os dados de uma construção; a posição e o tipo continuam os mesmos. */
export function updateBuilding(
  city: City,
  id: number,
  changes: Partial<Omit<PlacedBuilding, 'id' | 'defId' | 'tile'>>,
): City {
  return {
    ...city,
    buildings: city.buildings.map((other) => (other.id === id ? { ...other, ...changes } : other)),
  };
}

export function removeBuilding(city: City, id: number): City {
  if (!findBuilding(city, id)) return city;
  return { ...city, buildings: city.buildings.filter((building) => building.id !== id) };
}

/** Diz se dá para fazer uma rua do tipo `type` no tile: livre ou com rua de outro tipo. */
export function canPave(city: City, catalog: Catalog, tile: Tile, type: string): boolean {
  if (city.roads.get(tileKey(tile.col, tile.row)) === type) return false;
  return isLand(city, tile) && !buildingAt(city, catalog, tile);
}

/** Abre rua nos tiles da lista ou troca o piso dos que já têm uma, e ignora os demais. */
export function addRoads(city: City, catalog: Catalog, tiles: readonly Tile[], type: string): City {
  const free = tiles.filter((tile) => canPave(city, catalog, tile, type));
  if (free.length === 0) return city;
  const roads = new Map(city.roads);
  for (const { col, row } of free) roads.set(tileKey(col, row), type);
  return { ...city, roads };
}

export function removeRoad(city: City, tile: Tile): City {
  const roads = new Map(city.roads);
  return roads.delete(tileKey(tile.col, tile.row)) ? { ...city, roads } : city;
}

/** Diz se algum dos quatro lados encosta em uma rua. Contato só na diagonal não conta. */
export function touchesRoad(city: City, area: Area): boolean {
  for (let col = area.col; col < area.col + area.cols; col++) {
    if (city.roads.has(tileKey(col, area.row - 1))) return true;
    if (city.roads.has(tileKey(col, area.row + area.rows))) return true;
  }
  for (let row = area.row; row < area.row + area.rows; row++) {
    if (city.roads.has(tileKey(area.col - 1, row))) return true;
    if (city.roads.has(tileKey(area.col + area.cols, row))) return true;
  }
  return false;
}

/** Canto de uma área desse tamanho em volta do tile central. */
export function centeredTile(center: Tile, { cols, rows }: Area): Tile {
  return {
    col: center.col - Math.floor((cols - 1) / 2),
    row: center.row - Math.floor((rows - 1) / 2),
  };
}

/** Onde fica o canto ao girar para `turn` sem tirar o centro do lugar. */
export function turnedTile(
  catalog: Catalog,
  defId: string,
  tile: Tile,
  from: number,
  turn: number,
): Tile {
  const { cols, rows } = areaFor(catalog, defId, tile, from);
  const center = {
    col: tile.col + Math.floor((cols - 1) / 2),
    row: tile.row + Math.floor((rows - 1) / 2),
  };
  return centeredTile(center, areaFor(catalog, defId, tile, turn));
}
