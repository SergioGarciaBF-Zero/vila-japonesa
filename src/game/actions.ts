import type { Tile } from '../iso/coords';
import { getBuildingDef, type BuildingDef, type Catalog } from './catalog';
import {
  addRoads,
  areaFor,
  checkPlacement,
  findBuilding,
  moveBuilding,
  placeBuilding,
  removeBuilding,
  removeRoad,
  updateBuilding,
  type PlacedBuilding,
} from './city';
import { advanceCity, cityPopulation, cycleMs, cycleProgressMs, shiftCityTime } from './production';
import { buildXp, collectXp, gainXp, type LevelRewards } from './progression';
import { currentCity, withCity, type GameState } from './state';

/** Dados do jogo de que as regras precisam. */
export interface Rules {
  readonly catalog: Catalog;
  readonly levels: LevelRewards;
}

export const ROAD_COST = 10;
/** Parte do custo devolvida ao vender. */
export const SELL_REFUND = 0.5;
/** Uma gema acelera até este tempo de obra. */
export const SPEED_UP_MS_PER_GEM = 5 * 60 * 1000;

/** Motivo pelo qual uma compra não pode ser feita. */
export type PurchaseProblem =
  | { readonly kind: 'level'; readonly level: number }
  | { readonly kind: 'coins'; readonly missing: number }
  | { readonly kind: 'gems'; readonly missing: number }
  | { readonly kind: 'people'; readonly missing: number };

/** Leva todas as ilhas até `now`. */
export function advanceState(state: GameState, catalog: Catalog, now: number): GameState {
  const cities = state.cities.map((city) => advanceCity(city, catalog, now));
  return cities.every((city, i) => city === state.cities[i]) ? state : { ...state, cities };
}

export function shiftStateTime(state: GameState, deltaMs: number): GameState {
  return { ...state, cities: state.cities.map((city) => shiftCityTime(city, deltaMs)) };
}

export function purchaseProblem(
  state: GameState,
  catalog: Catalog,
  def: BuildingDef,
): PurchaseProblem | null {
  if (state.level < def.level) return { kind: 'level', level: def.level };
  if (state.coins < def.cost.coins) {
    return { kind: 'coins', missing: def.cost.coins - state.coins };
  }
  if (state.gems < def.cost.gems) return { kind: 'gems', missing: def.cost.gems - state.gems };
  if (def.populationRequired > 0) {
    const { total, used } = cityPopulation(currentCity(state), catalog);
    const missing = def.populationRequired - (total - used);
    if (missing > 0) return { kind: 'people', missing };
  }
  return null;
}

/** Compra, começa a obra e ganha o XP. Devolve `null` se o lugar ou a compra for inválida. */
export function buyBuilding(
  state: GameState,
  { catalog, levels }: Rules,
  defId: string,
  tile: Tile,
  now: number,
): GameState | null {
  const def = getBuildingDef(catalog, defId);
  const city = currentCity(state);
  if (checkPlacement(city, catalog, areaFor(catalog, defId, tile)) !== 'ok') return null;
  if (purchaseProblem(state, catalog, def)) return null;
  const buildEndsAt = def.buildSeconds > 0 ? now + def.buildSeconds * 1000 : null;
  const paid = {
    ...state,
    coins: state.coins - def.cost.coins,
    gems: state.gems - def.cost.gems,
  };
  const alreadyBuilt = state.built[defId] ?? 0;
  const placed = withCity(
    { ...paid, built: { ...state.built, [defId]: alreadyBuilt + 1 } },
    placeBuilding(city, catalog, defId, tile, buildEndsAt),
  );
  return advanceState(gainXp(placed, levels, buildXp(def, alreadyBuilt)), catalog, now);
}

export function relocateBuilding(
  state: GameState,
  catalog: Catalog,
  id: number,
  tile: Tile,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const moved = moveBuilding(city, catalog, id, tile);
  return moved === city ? null : advanceState(withCity(state, moved), catalog, now);
}

export function sellValue(def: BuildingDef): { coins: number; gems: number } {
  return {
    coins: Math.floor(def.cost.coins * SELL_REFUND),
    gems: Math.floor(def.cost.gems * SELL_REFUND),
  };
}

export function sellBuilding(
  state: GameState,
  catalog: Catalog,
  id: number,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building) return null;
  const refund = sellValue(getBuildingDef(catalog, building.defId));
  const paid = { ...state, coins: state.coins + refund.coins, gems: state.gems + refund.gems };
  return advanceState(withCity(paid, removeBuilding(city, id)), catalog, now);
}

/** Abre rua nos tiles livres, até onde o dinheiro alcança. */
export function buildRoads(
  state: GameState,
  catalog: Catalog,
  tiles: readonly Tile[],
  now: number,
): GameState {
  const city = currentCity(state);
  const paved = addRoads(city, catalog, tiles, Math.floor(state.coins / ROAD_COST));
  const cost = (paved.roads.size - city.roads.size) * ROAD_COST;
  if (cost === 0) return state;
  return advanceState(withCity({ ...state, coins: state.coins - cost }, paved), catalog, now);
}

export function sellRoad(
  state: GameState,
  catalog: Catalog,
  tile: Tile,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const cleared = removeRoad(city, tile);
  if (cleared === city) return null;
  const paid = { ...state, coins: state.coins + Math.floor(ROAD_COST * SELL_REFUND) };
  return advanceState(withCity(paid, cleared), catalog, now);
}

/** Rendimento de um ciclo, já com todos os bônus. */
export function incomeOf(_building: PlacedBuilding, def: BuildingDef): number {
  return def.income;
}

export interface Collection {
  readonly state: GameState;
  readonly coins: number;
  readonly xp: number;
}

/** Recolhe o ciclo pendente, ganha XP e começa o próximo. */
export function collectIncome(
  state: GameState,
  { catalog, levels }: Rules,
  id: number,
  now: number,
): Collection | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || building.buildEndsAt !== null) return null;
  const def = getBuildingDef(catalog, building.defId);
  if (def.income === 0 || cycleProgressMs(building, def, now) < cycleMs(def)) return null;
  const coins = incomeOf(building, def);
  const restarted = updateBuilding(city, id, {
    progressMs: 0,
    runningSince: building.runningSince === null ? null : now,
  });
  const xp = collectXp(def);
  const paid = withCity({ ...state, coins: state.coins + coins }, restarted);
  return { state: gainXp(paid, levels, xp), coins, xp };
}

/** Gemas para terminar a obra agora: 1 a cada 5 minutos restantes, arredondando para cima. */
export function speedUpCost(building: PlacedBuilding, now: number): number {
  if (building.buildEndsAt === null) return 0;
  return Math.max(1, Math.ceil((building.buildEndsAt - now) / SPEED_UP_MS_PER_GEM));
}

export function speedUpBuilding(
  state: GameState,
  catalog: Catalog,
  id: number,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || building.buildEndsAt === null) return null;
  const cost = speedUpCost(building, now);
  if (state.gems < cost) return null;
  const finished = updateBuilding(city, id, { buildEndsAt: now });
  return advanceState(withCity({ ...state, gems: state.gems - cost }, finished), catalog, now);
}
