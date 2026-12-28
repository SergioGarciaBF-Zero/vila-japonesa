import { isUntouched } from './landmarks';
import { CHUNK_SIZE } from '../core/config';
import { parseTileKey, tileKey, type Tile } from '../iso/coords';
import { type Catalog } from './catalog';
import { buildingAt, isLand, type City } from './city';
import { hashToUnit } from './random';
import type { GameState } from './state';

/** Baús raros que aparecem na cidade com gemas dentro. */
export interface ChestState {
  /** Dia em que `opened` foi contado, ou `null` antes do primeiro baú. */
  readonly day: number | null;
  readonly opened: number;
  /** Quando o próximo baú pode aparecer. */
  readonly nextAt: number;
  readonly spot: { readonly island: number; readonly tile: Tile } | null;
}

export const MAX_CHESTS_PER_DAY = 3;
const FIRST_DELAY_MS = 3 * 60_000;
const NEXT_DELAY_MS = 30 * 60_000;
/** Chance de o baú trazer duas gemas em vez de uma. */
const DOUBLE_CHANCE = 0.3;

export const NO_CHEST: ChestState = { day: null, opened: 0, nextAt: 0, spot: null };

function isFree(city: City, catalog: Catalog, tile: Tile): boolean {
  return (
    isLand(city, tile) &&
    !city.roads.has(tileKey(tile.col, tile.row)) &&
    !buildingAt(city, catalog, tile)
  );
}

function pickSpot(city: City, catalog: Catalog, seed: number): Tile | null {
  const chunks = [...city.chunks.keys()].map(parseTileKey);
  for (let attempt = 0; attempt < 40; attempt++) {
    const chunk = chunks[Math.floor(hashToUnit(seed, attempt, 1) * chunks.length)];
    if (!chunk) return null;
    const tile = {
      col: chunk.col * CHUNK_SIZE + Math.floor(hashToUnit(seed, attempt, 2) * CHUNK_SIZE),
      row: chunk.row * CHUNK_SIZE + Math.floor(hashToUnit(seed, attempt, 3) * CHUNK_SIZE),
    };
    if (isFree(city, catalog, tile)) return tile;
  }
  return null;
}

/** Vira o dia, faz surgir o baú na hora certa e o tira de debaixo de obras novas. */
export function updateChest(
  state: GameState,
  catalog: Catalog,
  now: number,
  today: number,
): GameState {
  if (state.cities.every((city) => isUntouched(city, catalog))) return state;
  let { chest } = state;
  if (chest.day === null || today > chest.day) {
    chest = { ...chest, day: today, opened: 0, nextAt: now + FIRST_DELAY_MS };
  }
  const { spot } = chest;
  const spotCity = spot && state.cities[spot.island];
  if (spot && !(spotCity && isFree(spotCity, catalog, spot.tile))) chest = { ...chest, spot: null };
  if (!chest.spot && chest.opened < MAX_CHESTS_PER_DAY && now >= chest.nextAt) {
    const city = state.cities[state.activeCity];
    const tile = city && pickSpot(city, catalog, today * 97 + chest.opened * 13 + city.nextId);
    if (tile) chest = { ...chest, spot: { island: state.activeCity, tile } };
  }
  return chest === state.chest ? state : { ...state, chest };
}

/**
 * Atalho da depuração: põe um baú na ilha à vista agora, sem esperar nem olhar o limite do dia.
 * `seed` escolhe o lugar.
 */
export function spawnChest(state: GameState, catalog: Catalog, seed: number): GameState {
  const city = state.cities[state.activeCity];
  const tile = city && pickSpot(city, catalog, seed);
  if (!tile) return state;
  return { ...state, chest: { ...state.chest, spot: { island: state.activeCity, tile } } };
}

export function openChest(
  state: GameState,
  now: number,
): { readonly state: GameState; readonly gems: number } | null {
  const { chest } = state;
  if (!chest.spot || chest.spot.island !== state.activeCity) return null;
  const { tile } = chest.spot;
  const gems = hashToUnit(tile.col, tile.row, chest.day ?? 0) < DOUBLE_CHANCE ? 2 : 1;
  return {
    gems,
    state: {
      ...state,
      gems: state.gems + gems,
      chest: { ...chest, spot: null, opened: chest.opened + 1, nextAt: now + NEXT_DELAY_MS },
    },
  };
}
