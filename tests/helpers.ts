import { readArt } from '../src/art/sprites';
import type { GameData } from '../src/core/data';
import { parseCatalog, type Catalog } from '../src/game/catalog';
import { parseRoadArt } from '../src/art/road-art';
import { readTerrainArt } from '../src/art/wilds';
import rawRoads from '../src/data/roads.json';
import rawTerrains from '../src/data/terrains.json';
import { parseRoadTypes } from '../src/game/road-types';
import { parseTerrains } from '../src/game/terrains';
import { parseLevels } from '../src/game/progression';

export function testData(raw: unknown): GameData {
  return {
    catalog: testCatalog(raw),
    levels: parseLevels({
      special: [],
      endless: { every: 5, from: 35, gems: 5 },
      features: { variants: 1, upgrades: 1, islands: 1 },
    }),
    missions: [],
    roads: parseRoadTypes(rawRoads, parseRoadArt),
    terrains: parseTerrains(rawTerrains, readTerrainArt),
  };
}

export function testCatalog(raw: unknown): Catalog {
  return parseCatalog(raw, readArt);
}

/** Item mínimo válido de catálogo, para testes que só dependem da área. */
export function testItem(
  id: string,
  cols: number,
  rows: number,
  changes: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    type: 'house',
    name: id,
    level: 1,
    footprint: [cols, rows],
    cost: { coins: 1 },
    buildSeconds: 1,
    cycleSeconds: 1,
    income: 1,
    population: 1,
    xp: 1,
    art: {},
    ...changes,
  };
}

/** Põe em um save atual o formato antigo de terras e ruas: listas só, sem tipos. */
export function withOldGround(save: Record<string, unknown>): Record<string, unknown> {
  const cities = save['cities'] as Record<'roads' | 'chunks', Record<string, string[]>>[];
  return {
    ...save,
    cities: cities.map((city) => ({
      ...city,
      roads: Object.values(city.roads).flat(),
      chunks: Object.values(city.chunks).flat(),
    })),
  };
}

/** Gerador pseudoaleatório com semente, para testes que sempre se repetem igual. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}
