import {
  advanceState,
  buildRoads,
  buyBuilding,
  canUpgrade,
  collectIncome,
  purchaseProblem,
  sellBuilding,
  upgradeBuilding,
  type Rules,
} from './actions';
import type { Tile } from '../iso/coords';
import { upgradeCost } from './bonus';
import { getBuildingDef, type BuildingDef } from './catalog';
import { CHUNK_SIZE, START_CHUNKS_PER_SIDE, START_TERRAIN } from '../core/config';
import { createCity, withChunk, type PlacedBuilding } from './city';
import { canPay, expansionCost, pay } from './expansion';
import { cityPopulation, cycleMs, cycleProgressMs } from './production';
import { createGameState, currentCity, type GameState } from './state';

/** Rotina de um jogador: quantas vezes entra por dia e quanto tempo fica. */
export interface PlayerProfile {
  readonly name: string;
  readonly sessionsPerDay: number;
  readonly minutesPerSession: number;
}

export interface LevelMark {
  readonly level: number;
  /** Tempo de calendário desde o começo, em horas. */
  readonly hours: number;
  /** Tempo com o jogo aberto, em minutos. */
  readonly playedMinutes: number;
  readonly buildings: number;
}

export interface SimulationResult {
  readonly profile: PlayerProfile;
  readonly marks: readonly LevelMark[];
  readonly final: GameState;
  readonly expansions: number;
  /** Maior espera, em minutos jogados, sem nenhuma compra. */
  readonly longestWait: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Quanto o jogador demora entre uma olhada e outra na cidade. */
const STEP = 10_000;
/** Horas acordado por dia, em que as sessões se distribuem. */
const WAKING_HOURS = 15;
/** Cópias da mesma construção que o jogador simulado aceita ter. */
const MAX_COPIES = 6;
/** Lado de cada terreno do jogador simulado: cabe a maior construção, com rua em volta. */
const SLOT = 5;
const SLOTS_PER_ROW = 16;

/** Coletas que o jogador consegue fazer por dia em uma construção. */
function collectionsPerDay(def: BuildingDef, profile: PlayerProfile): number {
  const inSession = Math.floor((profile.minutesPerSession * 60) / def.cycleSeconds);
  const gapHours = WAKING_HOURS / profile.sessionsPerDay;
  const atReturn = Math.min(1, (gapHours * 3600) / def.cycleSeconds);
  return profile.sessionsPerDay * (inSession + atReturn);
}

/** Quanto rende por dia cada unidade de dinheiro investida. */
export function dailyReturn(def: BuildingDef, profile: PlayerProfile): number {
  return (def.income * collectionsPerDay(def, profile)) / Math.max(1, def.cost.coins);
}

/** Tiles gastos por uma construção, contando a parte dela na rua da frente. */
function landUse(def: BuildingDef): number {
  const [cols, rows] = def.footprint;
  return cols * (rows + 0.6);
}

/** Parte da terra que um jogador comum consegue aproveitar. */
const LAND_USED = 0.85;

function countOf(state: GameState, defId: string): number {
  return currentCity(state).buildings.filter((building) => building.defId === defId).length;
}

/** Escolhe a próxima compra: o melhor retorno, com casas quando faltam habitantes. */
function nextPurchase(
  state: GameState,
  rules: Rules,
  profile: PlayerProfile,
  budget: number,
): BuildingDef | null {
  const options = rules.catalog.items.filter(
    (def) =>
      def.cost.gems === 0 &&
      def.income > 0 &&
      def.level <= state.level &&
      def.cost.coins <= budget &&
      countOf(state, def.id) < MAX_COPIES,
  );
  const { total, used } = cityPopulation(currentCity(state), rules.catalog);
  // Uma novidade recém-liberada vem antes de mais uma cópia.
  const score = (def: BuildingDef): number =>
    dailyReturn(def, profile) * (countOf(state, def.id) === 0 ? 2 : 1) * Math.sqrt(def.income);
  const best = (list: readonly BuildingDef[]): BuildingDef | null =>
    list.reduce<BuildingDef | null>(
      (top, def) => (!top || score(def) > score(top) ? def : top),
      null,
    );
  const business = best(options.filter((def) => def.type === 'business'));
  const house = best(options.filter((def) => def.type === 'house'));
  if (!business) return house;
  return total - used >= business.populationRequired ? business : (house ?? business);
}

/**
 * Joga sozinho por `days` dias com as regras de verdade: coleta tudo o que está pronto e
 * compra o que dá melhor retorno. Serve para comparar ajustes nos números do catálogo.
 */
export function simulate(rules: Rules, profile: PlayerProfile, days: number): SimulationResult {
  let state: GameState = { ...createGameState(), cities: [createCity(SLOTS_PER_ROW)] };
  let slot = 0;
  const freeSlots: Tile[] = [];
  let expansions = 0;
  const land = (): number =>
    (START_CHUNKS_PER_SIDE ** 2 + expansions) * CHUNK_SIZE ** 2 * LAND_USED;
  let played = 0;
  let lastPurchase = 0;
  let longestWait = 0;
  const marks: LevelMark[] = [];

  const defOf = (building: PlacedBuilding): BuildingDef =>
    getBuildingDef(rules.catalog, building.defId);

  /** Abre espaço vendendo o que menos rende por tile. Devolve se couber. */
  const makeRoom = (def: BuildingDef, now: number): boolean => {
    const value = (item: BuildingDef): number =>
      (item.income * collectionsPerDay(item, profile)) / landUse(item);
    for (;;) {
      const { buildings } = currentCity(state);
      const used = buildings.reduce((sum, building) => sum + landUse(defOf(building)), 0);
      if (used + landUse(def) <= land()) return true;
      const worst = buildings
        .filter((building) => defOf(building).type === def.type)
        .reduce<PlacedBuilding | null>(
          (low, building) => (!low || value(defOf(building)) < value(defOf(low)) ? building : low),
          null,
        );
      if (!worst || value(defOf(worst)) * 1.3 > value(def)) return false;
      state = sellBuilding(state, rules.catalog, worst.id, now) ?? state;
      freeSlots.push(worst.tile);
    }
  };

  const act = (now: number): void => {
    state = advanceState(state, rules.catalog, now);
    for (const building of currentCity(state).buildings) {
      const def = rules.catalog.byId.get(building.defId);
      if (!def || cycleProgressMs(building, def, now) < cycleMs(def)) continue;
      state = collectIncome(state, rules, building.id, now)?.state ?? state;
    }
    for (;;) {
      const def = nextPurchase(state, rules, profile, state.coins);
      if (!def || purchaseProblem(state, rules.catalog, def)) break;
      if (!makeRoom(def, now) || purchaseProblem(state, rules.catalog, def)) break;
      const tile = freeSlots.pop() ?? {
        col: (slot % SLOTS_PER_ROW) * SLOT,
        row: Math.floor(slot / SLOTS_PER_ROW) * SLOT + 1,
      };
      const [cols] = def.footprint;
      const road = Array.from({ length: cols }, (_, i) => ({
        col: tile.col + i,
        row: tile.row - 1,
      }));
      const paved = buildRoads(state, rules, rules.roads[0], road, now);
      const built = buyBuilding(paved, rules, def.id, tile, now);
      if (!built) break;
      state = built;
      slot++;
      longestWait = Math.max(longestWait, played - lastPurchase);
      lastPurchase = played;
    }
  };

  /** Com dinheiro sobrando, compra terra e depois estrelas, como um jogador faria. */
  const invest = (): void => {
    // O preço da terra é calculado sobre uma ilha do tamanho da do jogador simulado.
    const start = createCity();
    const land = Array.from({ length: expansions }, (_, i) => ({ col: i + 9, row: 0 }));
    const landPrice = expansionCost(
      land.reduce((city, chunk) => withChunk(city, chunk, START_TERRAIN), start),
    );
    if (state.coins > landPrice.coins * 2 && canPay(state, landPrice)) {
      state = pay(state, landPrice);
      expansions++;
      return;
    }
    const upgradable = currentCity(state)
      .buildings.filter((building) => canUpgrade(state, rules, building))
      .map((building) => ({ building, cost: upgradeCost(defOf(building), building.stars) }))
      .sort((a, b) => a.cost.coins - b.cost.coins)
      .find(({ cost }) => state.coins > cost.coins * 4);
    if (upgradable) state = upgradeBuilding(state, rules, upgradable.building.id) ?? state;
  };

  const gap = (WAKING_HOURS * 60 * MINUTE) / profile.sessionsPerDay;
  for (let day = 0; day < days; day++) {
    for (let session = 0; session < profile.sessionsPerDay; session++) {
      const start = day * DAY + session * gap;
      for (let t = 0; t < profile.minutesPerSession * MINUTE; t += STEP) {
        const before = state.level;
        act(start + t);
        invest();
        played += STEP / MINUTE;
        for (let level = before + 1; level <= state.level; level++) {
          marks.push({
            level,
            hours: (start + t) / (60 * MINUTE),
            playedMinutes: played,
            buildings: currentCity(state).buildings.length,
          });
        }
      }
    }
  }
  return { profile, marks, final: state, expansions, longestWait };
}

export const PROFILES: readonly PlayerProfile[] = [
  { name: 'casual (4x 5 min)', sessionsPerDay: 4, minutesPerSession: 5 },
  { name: 'regular (6x 10 min)', sessionsPerDay: 6, minutesPerSession: 10 },
  { name: 'dedicado (8x 20 min)', sessionsPerDay: 8, minutesPerSession: 20 },
];
