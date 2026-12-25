import { START_CHUNKS_PER_SIDE } from '../core/config';
import { parseTileKey, tileKey, type Tile } from '../iso/coords';
import type { Price } from './bonus';
import { createCity, withChunk, type City } from './city';
import { currentCity, withCity, withStat, type GameState } from './state';
import type { Terrain } from './terrains';

const START_CHUNKS = START_CHUNKS_PER_SIDE ** 2;
const FIRST_EXPANSION_COST = 5000;
const EXPANSION_GROWTH = 1.35;
/** De tantas em tantas compras, a expansão é grande e também custa gemas. */
const GEMS_EVERY = 5;

const FIRST_ISLAND_COST = 2_000_000;
const ISLAND_GROWTH = 4;

/** Blocos de mar que encostam em um lado da ilha e podem virar terra. */
export function expansionOptions(city: City): Tile[] {
  const options = new Map<string, Tile>();
  for (const key of city.chunks.keys()) {
    const { col, row } = parseTileKey(key);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const option = { col: col + dc, row: row + dr };
      const optionKey = tileKey(option.col, option.row);
      if (!city.chunks.has(optionKey)) options.set(optionKey, option);
    }
  }
  return [...options.values()];
}

/**
 * Preço do próximo bloco desta ilha: cresce 35% a cada compra. `priceFactor` é o do terreno
 * escolhido.
 */
export function expansionCost(city: City, priceFactor = 1): Price {
  const bought = Math.max(0, city.chunks.size - START_CHUNKS);
  const isLarge = (bought + 1) % GEMS_EVERY === 0;
  return {
    coins: Math.round((FIRST_EXPANSION_COST * EXPANSION_GROWTH ** bought * priceFactor) / 10) * 10,
    gems: isLarge ? bought + 1 : 0,
  };
}

export function canPay(state: GameState, { coins, gems }: Price): boolean {
  return state.coins >= coins && state.gems >= gems;
}

export function pay(state: GameState, { coins, gems }: Price): GameState {
  return { ...state, coins: state.coins - coins, gems: state.gems - gems };
}

export function expandCity(state: GameState, chunk: Tile, terrain: Terrain): GameState | null {
  const city = currentCity(state);
  const isOption = expansionOptions(city).some(
    ({ col, row }) => col === chunk.col && row === chunk.row,
  );
  const cost = expansionCost(city, terrain.priceFactor);
  if (!isOption || state.level < terrain.level || !canPay(state, cost)) return null;
  return withStat(withCity(pay(state, cost), withChunk(city, chunk, terrain.id)), 'expand', 1);
}

/** Preço da próxima ilha. Não há limite de ilhas. */
export function islandCost(state: GameState): Price {
  return { coins: FIRST_ISLAND_COST * ISLAND_GROWTH ** (state.cities.length - 1), gems: 0 };
}

/** Compra uma ilha nova e vai para ela. */
export function buyIsland(state: GameState, islandLevel: number): GameState | null {
  const cost = islandCost(state);
  if (state.level < islandLevel || !canPay(state, cost)) return null;
  return {
    ...pay(state, cost),
    cities: [...state.cities, createCity()],
    activeCity: state.cities.length,
  };
}

export function visitIsland(state: GameState, index: number): GameState | null {
  if (!state.cities[index] || index === state.activeCity) return null;
  return { ...state, activeCity: index };
}
