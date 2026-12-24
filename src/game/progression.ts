import type { BuildingDef } from './catalog';
import type { GameState } from './state';

export const GEMS_PER_LEVEL = 3;
/** Parte do XP da construção ganha em cada coleta. */
const COLLECT_XP_SHARE = 0.1;
/** A cada tantas construções iguais, o XP da próxima cai pela metade. */
export const COPIES_WITH_FULL_XP = 5;

export interface Reward {
  readonly coins: number;
  readonly gems: number;
}

/** Nível que libera cada recurso do jogo. */
export interface FeatureLevels {
  readonly variants: number;
  readonly upgrades: number;
  readonly islands: number;
}

export interface LevelRewards {
  readonly features: FeatureLevels;
  /** Prêmio extra por nível. */
  readonly special: ReadonlyMap<number, Reward>;
  /** Depois do último prêmio fixo, um extra a cada `every` níveis. */
  readonly endless: { readonly every: number; readonly from: number; readonly gems: number };
}

function readCount(value: unknown, path: string, min: number): number {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= min) return value;
  throw new Error(`levels.json: "${path}" deve ser um número inteiro a partir de ${min}.`);
}

export function parseLevels(raw: unknown): LevelRewards {
  const { special, endless, features } = raw as {
    special?: unknown;
    endless?: Record<string, unknown>;
    features?: Record<string, unknown>;
  };
  if (!Array.isArray(special) || !endless || !features) {
    throw new Error('levels.json: deve ter a lista "special" e os objetos "endless" e "features".');
  }
  return {
    special: new Map(
      special.map((entry: Record<string, unknown>, i) => [
        readCount(entry['level'], `special[${i}].level`, 2),
        {
          coins: readCount(entry['coins'], `special[${i}].coins`, 0),
          gems: readCount(entry['gems'], `special[${i}].gems`, 0),
        },
      ]),
    ),
    features: {
      variants: readCount(features['variants'], 'features.variants', 1),
      upgrades: readCount(features['upgrades'], 'features.upgrades', 1),
      islands: readCount(features['islands'], 'features.islands', 1),
    },
    endless: {
      every: readCount(endless['every'], 'endless.every', 1),
      from: readCount(endless['from'], 'endless.from', 2),
      gems: readCount(endless['gems'], 'endless.gems', 0),
    },
  };
}

/** XP para ir do nível `level` ao seguinte. Não há nível máximo. */
export function xpForNextLevel(level: number): number {
  return Math.round(50 * level ** 1.6);
}

/** Prêmio por chegar a um nível, já com as gemas de todo nível. */
export function levelReward(level: number, { special, endless }: LevelRewards): Reward {
  const extra = special.get(level);
  const isEndless = level >= endless.from && (level - endless.from) % endless.every === 0;
  return {
    coins: extra?.coins ?? 0,
    gems: GEMS_PER_LEVEL + (extra?.gems ?? 0) + (isEndless ? endless.gems : 0),
  };
}

/** XP de construir. Repetir a mesma construção rende cada vez menos, com mínimo de 1. */
export function buildXp(def: BuildingDef, alreadyBuilt: number): number {
  const halvings = Math.floor(alreadyBuilt / COPIES_WITH_FULL_XP);
  return Math.max(1, Math.round(def.xp / 2 ** halvings));
}

export function collectXp(def: BuildingDef): number {
  return Math.max(1, Math.round(def.xp * COLLECT_XP_SHARE));
}

/** Soma XP e aplica todos os níveis alcançados, com os prêmios. */
export function gainXp(state: GameState, levels: LevelRewards, amount: number): GameState {
  let { level, coins, gems } = state;
  let xp = state.xp + amount;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level++;
    const reward = levelReward(level, levels);
    coins += reward.coins;
    gems += reward.gems;
  }
  return { ...state, level, xp, coins, gems };
}

const DAY_MS = 86_400_000;
export const MAX_DAILY_GEMS = 5;

/** Número do dia no calendário local do jogador. */
export function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/**
 * Gemas da recompensa de hoje, ou 0 se já foi recebida. Começa em 1 e sobe a cada dia
 * seguido, até 5; pular um dia volta ao começo. Relógio atrasado não libera outra.
 */
export function dailyGems({ daily }: GameState, today: number): number {
  if (daily.lastDay !== null && today <= daily.lastDay) return 0;
  return daily.lastDay === today - 1 ? Math.min(MAX_DAILY_GEMS, daily.streak + 1) : 1;
}

export function claimDaily(state: GameState, today: number): GameState | null {
  const gems = dailyGems(state, today);
  if (gems === 0) return null;
  return { ...state, gems: state.gems + gems, daily: { lastDay: today, streak: gems } };
}
