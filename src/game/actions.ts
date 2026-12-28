import { tileKey, TURNS, type Tile } from '../iso/coords';
import { incomeOf, MAX_STARS, SELL_REFUND, sellValue, upgradeCost } from './bonus';
import { getBuildingDef, type BuildingDef, type Catalog } from './catalog';
import {
  addRoads,
  areaFor,
  canPave,
  checkPlacement,
  findBuilding,
  moveBuilding,
  placeBuilding,
  removeBuilding,
  removeRoad,
  updateBuilding,
  turnedTile,
  type PlacedBuilding,
} from './city';
import { advanceCity, cityPopulation, cycleMs, cycleProgressMs, shiftCityTime } from './production';
import { buildXp, collectXp, gainXp, type LevelRewards } from './progression';
import { canPay, pay } from './expansion';
import { isLandmark } from './landmarks';
import type { MissionDef } from './missions';
import { fitsGround, getRoadType, type RoadType, type RoadTypes } from './road-types';
import { currentCity, withCity, withStat, type GameState } from './state';
import { fitsBiome, terrainAt, type Terrains } from './terrains';

/** Dados do jogo de que as regras precisam. */
export interface Rules {
  readonly catalog: Catalog;
  readonly levels: LevelRewards;
  /** Missões escritas; depois delas, o jogo cria as próprias. */
  readonly missions: readonly MissionDef[];
  readonly roads: RoadTypes;
  readonly terrains: Terrains;
}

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
  return {
    ...state,
    cities: state.cities.map((city) => shiftCityTime(city, deltaMs)),
    chest: { ...state.chest, nextAt: state.chest.nextAt + deltaMs },
    midnight: state.midnight + deltaMs,
  };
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
  { catalog, levels, terrains }: Rules,
  defId: string,
  tile: Tile,
  now: number,
  turn = 0,
): GameState | null {
  const def = getBuildingDef(catalog, defId);
  const city = currentCity(state);
  if (def.type === 'landmark') return null;
  const area = areaFor(catalog, defId, tile, turn);
  if (checkPlacement(city, catalog, area) !== 'ok') return null;
  if (!fitsBiome(city, terrains, def, area)) return null;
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
    placeBuilding(city, catalog, defId, tile, buildEndsAt, turn),
  );
  return advanceState(gainXp(placed, levels, buildXp(def, alreadyBuilt)), catalog, now);
}

export function relocateBuilding(
  state: GameState,
  { catalog, terrains }: Rules,
  id: number,
  tile: Tile,
  now: number,
  turn?: number,
): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || isLandmark(city, catalog, id)) return null;
  const def = getBuildingDef(catalog, building.defId);
  const area = areaFor(catalog, def.id, tile, turn ?? building.turn);
  if (!fitsBiome(city, terrains, def, area)) return null;
  const moved = moveBuilding(city, catalog, id, tile, turn);
  return moved === city ? null : advanceState(withCity(state, moved), catalog, now);
}

/** Gira 90 graus para a direita sem tirar o centro do lugar; `null` se não couber assim. */
export function rotateBuilding(
  state: GameState,
  rules: Rules,
  id: number,
  now: number,
): GameState | null {
  const { catalog } = rules;
  const building = findBuilding(currentCity(state), id);
  if (!building) return null;
  const turn = (building.turn + 1) % TURNS;
  const tile = turnedTile(catalog, building.defId, building.tile, building.turn, turn);
  return relocateBuilding(state, rules, id, tile, now, turn);
}

export function sellBuilding(
  state: GameState,
  catalog: Catalog,
  id: number,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || isLandmark(city, catalog, id)) return null;
  const refund = sellValue(getBuildingDef(catalog, building.defId), building.stars);
  const paid = { ...state, coins: state.coins + refund.coins, gems: state.gems + refund.gems };
  return advanceState(withCity(paid, removeBuilding(city, id)), catalog, now);
}

/** O que se recebe ao vender ou trocar um tile de rua. */
export function roadRefund({ cost }: RoadType): number {
  return Math.floor(cost * SELL_REFUND);
}

/** Abre rua do tipo `type` nos tiles livres, até onde o dinheiro alcança. */
export function buildRoads(
  state: GameState,
  rules: Rules,
  type: RoadType,
  tiles: readonly Tile[],
  now: number,
): GameState {
  const { catalog } = rules;
  const city = currentCity(state);
  if (state.level < type.level) return state;
  let { coins } = state;
  const chosen = new Map<string, Tile>();
  for (const tile of tiles) {
    const key = tileKey(tile.col, tile.row);
    if (chosen.has(key) || !canPave(city, catalog, tile)) continue;
    const ground = terrainAt(city, rules.terrains, tile)?.art.surface;
    if (!fitsGround(type, ground)) continue;
    if (type.cost > coins) break;
    coins -= type.cost;
    chosen.set(key, tile);
  }
  if (chosen.size === 0) return state;
  const paved = addRoads(city, catalog, [...chosen.values()], type.id);
  const paid = withCity({ ...state, coins }, paved);
  return advanceState(withStat(paid, 'road', chosen.size), catalog, now);
}

export function sellRoad(
  state: GameState,
  rules: Rules,
  tile: Tile,
  now: number,
): GameState | null {
  const city = currentCity(state);
  const cleared = removeRoad(city, tile);
  if (cleared === city) return null;
  const type = getRoadType(rules.roads, city.roads.get(tileKey(tile.col, tile.row)));
  const paid = { ...state, coins: state.coins + roadRefund(type) };
  return advanceState(withCity(paid, cleared), rules.catalog, now);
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
  const coins = incomeOf(city, state.activeCity, catalog, building);
  const restarted = updateBuilding(city, id, {
    progressMs: 0,
    runningSince: building.runningSince === null ? null : now,
  });
  const xp = collectXp(def);
  const paid = withCity({ ...state, coins: state.coins + coins }, restarted);
  const counted = withStat(withStat(paid, 'collect', 1), 'earn', coins);
  return { state: gainXp(counted, levels, xp), coins, xp };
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

/** Diz se a construção pode ganhar mais uma estrela neste nível de jogador. */
export function canUpgrade(state: GameState, { levels }: Rules, building: PlacedBuilding): boolean {
  return (
    state.level >= levels.features.upgrades &&
    building.stars < MAX_STARS &&
    building.buildEndsAt === null
  );
}

/** Compra uma estrela: mais rendimento e um visual enfeitado. */
export function upgradeBuilding(state: GameState, rules: Rules, id: number): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || !canUpgrade(state, rules, building)) return null;
  const def = getBuildingDef(rules.catalog, building.defId);
  const cost = upgradeCost(def, building.stars);
  if (def.income === 0 || !canPay(state, cost)) return null;
  const upgraded = updateBuilding(city, id, { stars: building.stars + 1 });
  return withStat(withCity(pay(state, cost), upgraded), 'upgrade', 1);
}

/** Quantidade de combinações de cores, contando a original. */
export const COLOR_VARIANTS = 4;

/** Passa para a próxima combinação de cores. É de graça. */
export function repaintBuilding(
  state: GameState,
  { catalog, levels }: Rules,
  id: number,
): GameState | null {
  const city = currentCity(state);
  const building = findBuilding(city, id);
  if (!building || state.level < levels.features.variants) return null;
  if (isLandmark(city, catalog, id)) return null;
  return withCity(
    state,
    updateBuilding(city, id, { variant: (building.variant + 1) % COLOR_VARIANTS }),
  );
}
