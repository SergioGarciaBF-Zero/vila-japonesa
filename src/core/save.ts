import type { Catalog } from '../game/catalog';
import type { City, PlacedBuilding } from '../game/city';
import type { GameState } from '../game/state';

/** Versão do formato do save. Ao mudar o formato, some 1 e acrescente uma migração. */
export const SAVE_VERSION = 2;

type RawObject = Record<string, unknown>;

/** `MIGRATIONS[n]` leva um save da versão n para a n + 1. */
const MIGRATIONS: Readonly<Record<number, (save: RawObject) => RawObject>> = {
  // 2: níveis, XP e recompensa diária.
  1: (save) => ({ ...save, level: 1, xp: 0, built: {}, daily: { lastDay: null, streak: 0 } }),
};

export class SaveError extends Error {
  override readonly name = 'SaveError';
}

export interface LoadedSave {
  readonly state: GameState;
  /** Quando o save foi feito, pelo relógio do aparelho. */
  readonly savedAt: number;
}

export function serializeState(state: GameState, now: number): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    savedAt: now,
    ...state,
    cities: state.cities.map((city) => ({
      ...city,
      chunks: [...city.chunks],
      roads: [...city.roads],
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

function asCounters(value: unknown, path: string): Record<string, number> {
  return Object.fromEntries(
    Object.entries(asObject(value, path)).map(([key, count]) => [
      key,
      asNumber(count, `${path}.${key}`, 0),
    ]),
  );
}

function readBuilding(value: unknown, path: string): PlacedBuilding {
  const raw = asObject(value, path);
  const tile = asObject(raw['tile'], `${path}.tile`);
  return {
    id: asInteger(raw['id'], `${path}.id`, 1),
    defId: typeof raw['defId'] === 'string' ? raw['defId'] : fail(`${path}.defId`, 'um texto'),
    tile: {
      col: asInteger(tile['col'], `${path}.tile.col`),
      row: asInteger(tile['row'], `${path}.tile.row`),
    },
    buildEndsAt: asTime(raw['buildEndsAt'], `${path}.buildEndsAt`),
    progressMs: asNumber(raw['progressMs'], `${path}.progressMs`, 0),
    runningSince: asTime(raw['runningSince'], `${path}.runningSince`),
  };
}

function readCity(value: unknown, path: string, catalog: Catalog): City {
  const raw = asObject(value, path);
  const chunks = asTileKeys(raw['chunks'], `${path}.chunks`);
  if (chunks.size === 0) fail(`${path}.chunks`, 'uma lista com terra');
  const buildings = asList(raw['buildings'], `${path}.buildings`)
    .map((building, i) => readBuilding(building, `${path}.buildings[${i}]`))
    // Uma construção retirada do catálogo some do mapa, sem invalidar o save inteiro.
    .filter((building) => catalog.byId.has(building.defId));
  const lastId = buildings.reduce((max, { id }) => Math.max(max, id), 0);
  return {
    chunks,
    roads: asTileKeys(raw['roads'], `${path}.roads`),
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
      daily: {
        lastDay: daily['lastDay'] === null ? null : asInteger(daily['lastDay'], 'daily.lastDay'),
        streak: asInteger(daily['streak'], 'daily.streak', 0),
      },
      cities,
      activeCity,
      settings: { isMuted: asBoolean(settings['isMuted'], 'settings.isMuted') },
    },
  };
}
