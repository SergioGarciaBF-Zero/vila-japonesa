import {
  areaContains,
  areasOverlap,
  isInsideGrid,
  tileKey,
  type Area,
  type GridSize,
  type Tile,
} from '../iso/coords';
import { getBuildingDef, type Catalog } from './catalog';

export interface PlacedBuilding {
  readonly id: number;
  readonly defId: string;
  /** Canto de trás da área ocupada. */
  readonly tile: Tile;
}

/** Estado da cidade. É imutável: cada ação devolve uma cidade nova. */
export interface City {
  readonly grid: GridSize;
  readonly buildings: readonly PlacedBuilding[];
  /** Tiles com rua, no formato de `tileKey`. */
  readonly roads: ReadonlySet<string>;
  readonly nextId: number;
}

export type PlacementCheck = 'ok' | 'outside' | 'occupied';

export function createCity(grid: GridSize): City {
  return { grid, buildings: [], roads: new Set(), nextId: 1 };
}

export function areaFor(catalog: Catalog, defId: string, tile: Tile): Area {
  const [cols, rows] = getBuildingDef(catalog, defId).footprint;
  return { col: tile.col, row: tile.row, cols, rows };
}

export function buildingArea(catalog: Catalog, building: PlacedBuilding): Area {
  return areaFor(catalog, building.defId, building.tile);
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
  const lastTile = { col: area.col + area.cols - 1, row: area.row + area.rows - 1 };
  if (!isInsideGrid(area, city.grid) || !isInsideGrid(lastTile, city.grid)) return 'outside';

  for (let row = area.row; row <= lastTile.row; row++) {
    for (let col = area.col; col <= lastTile.col; col++) {
      if (city.roads.has(tileKey(col, row))) return 'occupied';
    }
  }
  const hitsBuilding = city.buildings.some(
    (building) => building.id !== ignoreId && areasOverlap(area, buildingArea(catalog, building)),
  );
  return hitsBuilding ? 'occupied' : 'ok';
}

/** Coloca uma construção. Se o lugar for inválido, devolve a mesma cidade. */
export function placeBuilding(city: City, catalog: Catalog, defId: string, tile: Tile): City {
  if (checkPlacement(city, catalog, areaFor(catalog, defId, tile)) !== 'ok') return city;
  return {
    ...city,
    buildings: [...city.buildings, { id: city.nextId, defId, tile }],
    nextId: city.nextId + 1,
  };
}

/** Move uma construção. Se o destino for inválido, devolve a mesma cidade. */
export function moveBuilding(city: City, catalog: Catalog, id: number, tile: Tile): City {
  const building = findBuilding(city, id);
  if (!building) return city;
  const area = areaFor(catalog, building.defId, tile);
  if (checkPlacement(city, catalog, area, id) !== 'ok') return city;
  return {
    ...city,
    buildings: city.buildings.map((other) => (other.id === id ? { ...other, tile } : other)),
  };
}

export function removeBuilding(city: City, id: number): City {
  if (!findBuilding(city, id)) return city;
  return { ...city, buildings: city.buildings.filter((building) => building.id !== id) };
}

/** Abre rua nos tiles livres da lista e ignora os demais. */
export function addRoads(city: City, catalog: Catalog, tiles: readonly Tile[]): City {
  const roads = new Set(city.roads);
  for (const tile of tiles) {
    if (isInsideGrid(tile, city.grid) && !buildingAt(city, catalog, tile)) {
      roads.add(tileKey(tile.col, tile.row));
    }
  }
  return roads.size === city.roads.size ? city : { ...city, roads };
}

export function removeRoad(city: City, tile: Tile): City {
  const roads = new Set(city.roads);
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
