import type { Rules } from './actions';
import type { Catalog } from './catalog';
import { expansionCost } from './expansion';
import { cityPopulation } from './production';
import { gainXp, xpForNextLevel } from './progression';
import { hashToUnit } from './random';
import { currentCity, type GameState } from './state';

export const GOAL_KINDS = [
  'build',
  'collect',
  'earn',
  'road',
  'upgrade',
  'expand',
  'level',
  'population',
] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export interface Goal {
  readonly kind: GoalKind;
  /** Só em `build`: um tipo de construção, um id do catálogo ou `null` para qualquer uma. */
  readonly target: string | null;
  readonly amount: number;
}

export interface MissionReward {
  readonly coins: number;
  readonly gems: number;
  readonly xp: number;
}

/** Missão escrita em missions.json. */
export interface MissionDef {
  readonly id: string;
  readonly level: number;
  readonly goal: Goal;
  readonly reward: MissionReward;
}

/** Missão em andamento. Guarda a meta inteira, para o save não depender do JSON. */
export interface ActiveMission {
  readonly goal: Goal;
  readonly reward: MissionReward;
  /** Valor do contador quando a missão começou. */
  readonly baseline: number;
}

export interface MissionState {
  readonly active: readonly ActiveMission[];
  /** Ids das missões escritas que já apareceram. */
  readonly taken: readonly string[];
  /** Quantas missões automáticas já foram criadas. */
  readonly generated: number;
}

export const NO_MISSIONS: MissionState = { active: [], taken: [], generated: 0 };
export const ACTIVE_MISSIONS = 3;
/** Gemas para trocar uma missão por outra. */
export const SWAP_COST_GEMS = 1;
/** Uma em cada tantas missões automáticas é especial e dá gemas. */
const SPECIAL_EVERY = 4;

const isBuildingType = (target: string): boolean =>
  target === 'house' || target === 'business' || target === 'decoration';

export function parseMissions(raw: unknown, catalog: Catalog): readonly MissionDef[] {
  const fail = (index: number, field: string, expected: string): never => {
    throw new Error(`missions.json, item ${index + 1}: "${field}" deve ser ${expected}.`);
  };
  if (!Array.isArray(raw)) throw new Error('missions.json deve conter uma lista [ ... ].');
  const ids = new Set<string>();
  return raw.map((entry: Record<string, unknown>, i): MissionDef => {
    const count = (source: Record<string, unknown>, key: string, min: number): number => {
      const value = source[key] ?? 0;
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= min
        ? value
        : fail(i, key, `um número inteiro a partir de ${min}`);
    };
    const id = entry['id'];
    if (typeof id !== 'string' || !id || ids.has(id)) return fail(i, 'id', 'um texto único');
    ids.add(id);
    const kind = GOAL_KINDS.find((option) => option === entry['goal']);
    if (!kind) return fail(i, 'goal', `um destes: ${GOAL_KINDS.join(', ')}`);
    const target = entry['target'] ?? null;
    if (target !== null) {
      const isKnown =
        kind === 'build' &&
        typeof target === 'string' &&
        (isBuildingType(target) || catalog.byId.has(target));
      if (!isKnown) return fail(i, 'target', 'um tipo ou id do catálogo, só em "build"');
    }
    const reward = (entry['reward'] ?? {}) as Record<string, unknown>;
    return {
      id,
      level: count(entry, 'level', 1),
      goal: { kind, target: target as string | null, amount: count(entry, 'amount', 1) },
      reward: {
        coins: count(reward, 'coins', 0),
        gems: count(reward, 'gems', 0),
        xp: count(reward, 'xp', 0),
      },
    };
  });
}

/** Valor atual do que a meta mede. Nível e população são absolutos; o resto só cresce. */
function goalCounter(state: GameState, catalog: Catalog, { kind, target }: Goal): number {
  switch (kind) {
    case 'build':
      return Object.entries(state.built).reduce((sum, [id, count]) => {
        const type = catalog.byId.get(id)?.type;
        const matches =
          target === null
            ? type === 'house' || type === 'business'
            : target === id || target === type;
        return matches ? sum + count : sum;
      }, 0);
    case 'level':
      return state.level;
    case 'population':
      return state.cities.reduce((sum, city) => sum + cityPopulation(city, catalog).total, 0);
    default:
      return state.stats[kind] ?? 0;
  }
}

export function missionProgress(
  state: GameState,
  catalog: Catalog,
  { goal, baseline }: ActiveMission,
): number {
  return Math.min(goal.amount, Math.max(0, goalCounter(state, catalog, goal) - baseline));
}

export function isMissionDone(state: GameState, catalog: Catalog, mission: ActiveMission): boolean {
  return missionProgress(state, catalog, mission) >= mission.goal.amount;
}

function start(state: GameState, catalog: Catalog, goal: Goal, reward: MissionReward) {
  const isAbsolute = goal.kind === 'level' || goal.kind === 'population';
  return { goal, reward, baseline: isAbsolute ? 0 : goalCounter(state, catalog, goal) };
}

/** Cria uma missão na medida do nível atual. A mesma semente dá sempre a mesma missão. */
function generate(state: GameState, { catalog, levels }: Rules, seed: number): ActiveMission {
  const { level } = state;
  const random = (salt: number): number => hashToUnit(seed, salt);
  const range = (salt: number, min: number, max: number): number =>
    min + Math.floor(random(salt) * (max - min + 1));
  const unlocked = catalog.items.filter((def) => def.level <= level && def.income > 0);
  const bestIncome = Math.max(1, ...unlocked.map((def) => def.income));

  const options: Goal[] = [
    { kind: 'collect', target: null, amount: range(1, 8, 12) + level },
    { kind: 'earn', target: null, amount: roundNicely(bestIncome * range(2, 4, 8)) },
    { kind: 'build', target: 'house', amount: range(3, 1, 2) },
    { kind: 'build', target: 'business', amount: range(4, 1, 2) },
    { kind: 'build', target: 'decoration', amount: range(5, 2, 4) },
    { kind: 'road', target: null, amount: range(6, 5, 12) },
  ];
  if (level >= levels.features.upgrades) {
    options.push({ kind: 'upgrade', target: null, amount: range(7, 1, 3) });
  }
  // Terreno só entra quando cabe no bolso.
  const expansion = expansionCost(currentCity(state));
  if (expansion.gems === 0 && expansion.coins <= bestIncome * 12) {
    options.push({ kind: 'expand', target: null, amount: 1 });
  }
  const isRunning = (goal: Goal): boolean =>
    state.missions.active.some(
      (mission) => mission.goal.kind === goal.kind && mission.goal.target === goal.target,
    );
  const fresh = options.filter((goal) => !isRunning(goal));
  const goal = fresh[Math.floor(random(8) * fresh.length)] ?? options[0];
  if (!goal) throw new Error('Nenhuma missão possível.');
  const isSpecial = seed % SPECIAL_EVERY === SPECIAL_EVERY - 1;
  return start(state, catalog, goal, {
    coins: roundNicely(bestIncome * (1.5 + random(9))),
    gems: isSpecial ? 2 : 0,
    xp: Math.max(5, Math.round(xpForNextLevel(level) * 0.04)),
  });
}

/** Dois algarismos significativos: 4.873 vira 4.900. */
function roundNicely(value: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return Math.max(1, Math.round(value / unit) * unit);
}

function nextMission(state: GameState, rules: Rules): GameState {
  const { active, taken, generated } = state.missions;
  const written = rules.missions.find(
    ({ id, level }) => level <= state.level && !taken.includes(id),
  );
  const missions: MissionState = written
    ? {
        active: [...active, start(state, rules.catalog, written.goal, written.reward)],
        taken: [...taken, written.id],
        generated,
      }
    : { active: [...active, generate(state, rules, generated)], taken, generated: generated + 1 };
  return { ...state, missions };
}

/** Completa a lista de missões: primeiro as escritas, depois as automáticas, sem fim. */
export function fillMissions(state: GameState, rules: Rules): GameState {
  let next = state;
  while (next.missions.active.length < ACTIVE_MISSIONS) next = nextMission(next, rules);
  return next;
}

function withoutMission(state: GameState, index: number): GameState {
  const active = state.missions.active.filter((_, i) => i !== index);
  return { ...state, missions: { ...state.missions, active } };
}

export function claimMission(state: GameState, rules: Rules, index: number): GameState | null {
  const mission = state.missions.active[index];
  if (!mission || !isMissionDone(state, rules.catalog, mission)) return null;
  const { coins, gems, xp } = mission.reward;
  const paid = { ...state, coins: state.coins + coins, gems: state.gems + gems };
  return fillMissions(withoutMission(gainXp(paid, rules.levels, xp), index), rules);
}

/** Troca uma missão por outra, pagando gemas. */
export function swapMission(state: GameState, rules: Rules, index: number): GameState | null {
  if (!state.missions.active[index] || state.gems < SWAP_COST_GEMS) return null;
  // A nova missão é escolhida com a antiga ainda na lista, para não vir a mesma de volta.
  const paid = { ...state, gems: state.gems - SWAP_COST_GEMS };
  return withoutMission(nextMission(paid, rules), index);
}
