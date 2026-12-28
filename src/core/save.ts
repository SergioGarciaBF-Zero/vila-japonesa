import { MAX_STARS } from '../game/bonus';
import type { Catalog } from '../game/catalog';
import { NO_CHEST, type ChestState } from '../game/chest';
import type { City, PlacedBuilding } from '../game/city';
import { TURNS, type Tile } from '../iso/coords';
import { GOAL_KINDS, NO_MISSIONS, type ActiveMission, type MissionState } from '../game/missions';
import type { GameState } from '../game/state';
import { firstMidnight } from '../game/daytime';
import { START_TERRAIN } from './config';

/** Versão do formato do save. Ao mudar o formato, some 1 e acrescente uma migração. */
export const SAVE_VERSION = 13;

type RawObject = Record<string, unknown>;

/** `MIGRATIONS[n]` leva um save da versão n para a n + 1. */
const MIGRATIONS: Readonly<Record<number, (save: RawObject) => RawObject>> = {
  // 2: níveis, XP e recompensa diária.
  1: (save) => ({ ...save, level: 1, xp: 0, built: {}, daily: { lastDay: null, streak: 0 } }),
  // 3: missões, baús, estrelas e cores.
  2: (save) => ({
    ...save,
    stats: {},
    missions: NO_MISSIONS,
    chest: NO_CHEST,
    cities: asList(save['cities'], 'cities').map((city) => {
      const raw = asObject(city, 'cities');
      const buildings = asList(raw['buildings'], 'buildings').map((building) => ({
        ...asObject(building, 'buildings'),
        stars: 0,
        variant: 0,
      }));
      return { ...raw, buildings };
    }),
  }),
  // 4: tutorial. Quem já tinha uma cidade não precisa dele.
  3: (save) => ({
    ...save,
    settings: { ...asObject(save['settings'], 'settings'), isTutorialDone: true },
  }),
  // 5: hora do dia. Cidades antigas continuam de manhã.
  4: (save) => ({ ...save, midnight: firstMidnight(asNumber(save['savedAt'], 'savedAt', 0)) }),
  // 6: tipos de rua. Antes, todas eram de asfalto.
  5: (save) => ({
    ...save,
    cities: asList(save['cities'], 'cities').map((city) => {
      const raw = asObject(city, 'cities');
      return { ...raw, roads: { asphalt: asList(raw['roads'], 'roads') } };
    }),
  }),
  // 7: coleta ao passar o mouse, desligada até o jogador pedir.
  6: (save) => ({
    ...save,
    settings: { ...asObject(save['settings'], 'settings'), isHoverCollect: false },
  }),
  // 8: botões à vista até o jogador escondê-los.
  7: (save) => ({
    ...save,
    settings: { ...asObject(save['settings'], 'settings'), areButtonsHidden: false },
  }),
  // 9: tipos de terreno. Antes, tudo era campo.
  8: (save) => ({
    ...save,
    cities: asList(save['cities'], 'cities').map((city) => {
      const raw = asObject(city, 'cities');
      return { ...raw, chunks: { [START_TERRAIN]: asList(raw['chunks'], 'chunks') } };
    }),
  }),
  // 10: a rua de grama saiu do jogo e virou rua de terra.
  9: (save) => ({
    ...save,
    cities: asList(save['cities'], 'cities').map((city) => {
      const raw = asObject(city, 'cities');
      const { grass, ...roads } = asObject(raw['roads'], 'roads');
      if (grass === undefined) return raw;
      const dirt = [...asList(roads['dirt'] ?? [], 'roads.dirt'), ...asList(grass, 'roads.grass')];
      return { ...raw, roads: { ...roads, dirt } };
    }),
  }),
  // 11: giro das construções. Antes, todas ficavam na posição original.
  10: (save) => ({
    ...save,
    cities: asList(save['cities'], 'cities').map((city) => {
      const raw = asObject(city, 'cities');
      const buildings = asList(raw['buildings'], 'buildings').map((building) => ({
        ...asObject(building, 'buildings'),
        turn: 0,
      }));
      return { ...raw, buildings };
    }),
  }),
  // 12: relógio do aparelho, desligado até o jogador pedir.
  11: (save) => ({
    ...save,
    settings: { ...asObject(save['settings'], 'settings'), isClockSynced: false },
  }),
  // 13: música, ligada até o jogador desligar.
  12: (save) => ({
    ...save,
    settings: { ...asObject(save['settings'], 'settings'), isMusicOff: false },
  }),
};

export class SaveError extends Error {
  override readonly name = 'SaveError';
}

export interface LoadedSave {
  readonly state: GameState;
  /** Quando o save foi feito, pelo relógio do aparelho. */
  readonly savedAt: number;
}

/** Posições agrupadas por tipo: ocupa menos espaço que repetir o tipo em cada uma. */
function groupByType(places: ReadonlyMap<string, string>): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const [key, type] of places) (groups[type] ??= []).push(key);
  return groups;
}

export function serializeState(state: GameState, now: number): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    savedAt: now,
    ...state,
    cities: state.cities.map((city) => ({
      ...city,
      chunks: groupByType(city.chunks),
      roads: groupByType(city.roads),
    })),
  });
}

function fail(path: string, expected: string): never {
  throw new SaveError(`"${path}" deveria ser ${expected}.`);
}

function asObject(value: unknown, path: string): RawObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(path, 'um objeto');
  return value as RawObject;
}

function asList(value: unknown, path: string): readonly unknown[] {
  return Array.isArray(value) ? (value as unknown[]) : fail(path, 'uma lista');
}

function asNumber(value: unknown, path: string, min = -Infinity): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min) fail(path, 'um número');
  return value;
}

function asInteger(value: unknown, path: string, min = -Infinity): number {
  const number = asNumber(value, path, min);
  return Number.isInteger(number) ? number : fail(path, 'um número inteiro');
}

function asTime(value: unknown, path: string): number | null {
  return value === null ? null : asNumber(value, path);
}

function asBoolean(value: unknown, path: string): boolean {
  return typeof value === 'boolean' ? value : fail(path, 'verdadeiro ou falso');
}

function asTileKeys(value: unknown, path: string): ReadonlySet<string> {
  return new Set(
    asList(value, path).map((key) =>
      typeof key === 'string' && /^-?\d+,-?\d+$/.test(key) ? key : fail(path, 'posições do mapa'),
    ),
  );
}

function readGroups(value: unknown, path: string): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(asObject(value, path)).flatMap(([type, tiles]) =>
      [...asTileKeys(tiles, `${path}.${type}`)].map((key) => [key, type] as const),
    ),
  );
}

function asCounters(value: unknown, path: string): Record<string, number> {
  return Object.fromEntries(
    Object.entries(asObject(value, path)).map(([key, count]) => [
      key,
      asNumber(count, `${path}.${key}`, 0),
    ]),
  );
}

function asTile(value: unknown, path: string): Tile {
  const tile = asObject(value, path);
  return { col: asInteger(tile['col'], `${path}.col`), row: asInteger(tile['row'], `${path}.row`) };
}

function readMission(value: unknown, path: string): ActiveMission {
  const raw = asObject(value, path);
  const goal = asObject(raw['goal'], `${path}.goal`);
  const reward = asObject(raw['reward'], `${path}.reward`);
  const { target } = goal;
  return {
    goal: {
      kind: GOAL_KINDS.find((kind) => kind === goal['kind']) ?? fail(`${path}.goal`, 'uma meta'),
      target: target === null || typeof target === 'string' ? target : fail(path, 'uma meta'),
      amount: asInteger(goal['amount'], `${path}.goal.amount`, 1),
    },
    reward: {
      coins: asNumber(reward['coins'], `${path}.reward.coins`, 0),
      gems: asNumber(reward['gems'], `${path}.reward.gems`, 0),
      xp: asNumber(reward['xp'], `${path}.reward.xp`, 0),
    },
    baseline: asNumber(raw['baseline'], `${path}.baseline`, 0),
  };
}

function readMissions(value: unknown): MissionState {
  const raw = asObject(value, 'missions');
  return {
    active: asList(raw['active'], 'missions.active').map((mission, i) =>
      readMission(mission, `missions.active[${i}]`),
    ),
    taken: asList(raw['taken'], 'missions.taken').map(String),
    generated: asInteger(raw['generated'], 'missions.generated', 0),
  };
}

function readChest(value: unknown): ChestState {
  const raw = asObject(value, 'chest');
  const spot = raw['spot'] === null ? null : asObject(raw['spot'], 'chest.spot');
  return {
    day: raw['day'] === null ? null : asInteger(raw['day'], 'chest.day'),
    opened: asInteger(raw['opened'], 'chest.opened', 0),
    nextAt: asNumber(raw['nextAt'], 'chest.nextAt'),
    spot: spot && {
      island: asInteger(spot['island'], 'chest.spot.island', 0),
      tile: asTile(spot['tile'], 'chest.spot.tile'),
    },
  };
}

function readBuilding(value: unknown, path: string): PlacedBuilding {
  const raw = asObject(value, path);
  return {
    id: asInteger(raw['id'], `${path}.id`, 1),
    defId: typeof raw['defId'] === 'string' ? raw['defId'] : fail(`${path}.defId`, 'um texto'),
    tile: asTile(raw['tile'], `${path}.tile`),
    buildEndsAt: asTime(raw['buildEndsAt'], `${path}.buildEndsAt`),
    progressMs: asNumber(raw['progressMs'], `${path}.progressMs`, 0),
    runningSince: asTime(raw['runningSince'], `${path}.runningSince`),
    stars: Math.min(MAX_STARS, asInteger(raw['stars'], `${path}.stars`, 0)),
    variant: asInteger(raw['variant'], `${path}.variant`, 0),
    turn: asInteger(raw['turn'], `${path}.turn`, 0) % TURNS,
  };
}

function readCity(value: unknown, path: string, catalog: Catalog): City {
  const raw = asObject(value, path);
  const chunks = readGroups(raw['chunks'], `${path}.chunks`);
  if (chunks.size === 0) fail(`${path}.chunks`, 'um mapa com terra');
  const buildings = asList(raw['buildings'], `${path}.buildings`)
    .map((building, i) => readBuilding(building, `${path}.buildings[${i}]`))
    // Uma construção retirada do catálogo some do mapa, sem invalidar o save inteiro.
    .filter((building) => catalog.byId.has(building.defId));
  const lastId = buildings.reduce((max, { id }) => Math.max(max, id), 0);
  return {
    chunks,
    roads: readGroups(raw['roads'], `${path}.roads`),
    buildings,
    nextId: Math.max(lastId + 1, asInteger(raw['nextId'], `${path}.nextId`, 1)),
  };
}

/** Lê um save, migrando versões antigas. Lança `SaveError` se algo estiver errado. */
export function parseSave(text: string, catalog: Catalog): LoadedSave {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new SaveError('O arquivo não é um save válido.');
  }
  let raw = asObject(json, 'save');
  let version = asInteger(raw['version'], 'version', 1);
  if (version > SAVE_VERSION) {
    throw new SaveError('Este save foi feito em uma versão mais nova do jogo.');
  }
  for (; version < SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveError(`Não há como atualizar um save da versão ${version}.`);
    raw = migrate(raw);
  }

  const cities = asList(raw['cities'], 'cities').map((city, i) =>
    readCity(city, `cities[${i}]`, catalog),
  );
  const activeCity = asInteger(raw['activeCity'], 'activeCity', 0);
  if (activeCity >= cities.length) fail('activeCity', 'uma ilha existente');
  const settings = asObject(raw['settings'], 'settings');
  const daily = asObject(raw['daily'], 'daily');
  return {
    savedAt: asNumber(raw['savedAt'], 'savedAt', 0),
    state: {
      coins: asNumber(raw['coins'], 'coins', 0),
      gems: asNumber(raw['gems'], 'gems', 0),
      level: asInteger(raw['level'], 'level', 1),
      xp: asNumber(raw['xp'], 'xp', 0),
      built: asCounters(raw['built'], 'built'),
      stats: asCounters(raw['stats'], 'stats'),
      missions: readMissions(raw['missions']),
      chest: readChest(raw['chest']),
      daily: {
        lastDay: daily['lastDay'] === null ? null : asInteger(daily['lastDay'], 'daily.lastDay'),
        streak: asInteger(daily['streak'], 'daily.streak', 0),
      },
      cities,
      activeCity,
      settings: {
        isMuted: asBoolean(settings['isMuted'], 'settings.isMuted'),
        isTutorialDone: asBoolean(settings['isTutorialDone'], 'settings.isTutorialDone'),
        isHoverCollect: asBoolean(settings['isHoverCollect'], 'settings.isHoverCollect'),
        areButtonsHidden: asBoolean(settings['areButtonsHidden'], 'settings.areButtonsHidden'),
        isClockSynced: asBoolean(settings['isClockSynced'], 'settings.isClockSynced'),
        isMusicOff: asBoolean(settings['isMusicOff'], 'settings.isMusicOff'),
      },
      midnight: asNumber(raw['midnight'], 'midnight'),
    },
  };
}
