import type { BuildingArt } from '../art/recipe';
import type { Tile } from '../iso/coords';
import { ERAS, type Era } from './eras';

export type BuildingType = 'house' | 'business' | 'decoration' | 'landmark';

/** Rendimento extra que uma decoração dá às construções próximas. */
export interface DecorationBonus {
  readonly percent: number;
  /** Alcance em tiles, a partir da borda da decoração. */
  readonly radius: number;
}

export interface BuildingDef {
  readonly id: string;
  readonly type: BuildingType;
  readonly name: string;
  /** Época do Japão que a construção lembra. */
  readonly era: Era | null;
  readonly level: number;
  /** Colunas e linhas ocupadas na grade. */
  readonly footprint: readonly [cols: number, rows: number];
  readonly cost: { readonly coins: number; readonly gems: number };
  readonly buildSeconds: number;
  readonly cycleSeconds: number;
  readonly income: number;
  /** Habitantes que a construção fornece (só casas). */
  readonly population: number;
  /** Habitantes livres que a construção exige (só empreendimentos). */
  readonly populationRequired: number;
  readonly xp: number;
  /** Só decorações. */
  readonly bonus: DecorationBonus | null;
  /** Chão fora do qual não pode ficar, como "forest" (a vegetação); `null` vale em qualquer um. */
  readonly onlyOn: string | null;
  /** Só marcos: o canto de trás do lugar fixo deles na primeira ilha. */
  readonly at: Tile | null;
  /** Receita do sprite, já validada. */
  readonly art: BuildingArt;
}

/** Lê e valida o campo "art"; quem conhece os desenhos é a camada de arte. */
export type ArtParser = (
  raw: unknown,
  footprint: readonly [number, number],
  report: (field: string, expected: string) => void,
) => BuildingArt;

export interface Catalog {
  readonly items: readonly BuildingDef[];
  readonly byId: ReadonlyMap<string, BuildingDef>;
}

/** Maior lado aceito para uma construção, em tiles. */
const MAX_FOOTPRINT = 8;

export class CatalogError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Problemas em buildings.json:\n- ${problems.join('\n- ')}`);
    this.name = 'CatalogError';
  }
}

type RawObject = Readonly<Record<string, unknown>>;

function isObject(value: unknown): value is RawObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseItem(
  raw: unknown,
  index: number,
  problems: string[],
  parseArt: ArtParser,
): BuildingDef | null {
  const id = isObject(raw) && typeof raw['id'] === 'string' ? raw['id'] : '';
  const label = id ? `item ${index + 1} ("${id}")` : `item ${index + 1}`;
  if (!isObject(raw)) {
    problems.push(`${label}: deve ser um objeto.`);
    return null;
  }

  const problemsBefore = problems.length;
  const report = (field: string, expected: string): void => {
    problems.push(`${label}: "${field}" deve ser ${expected}.`);
  };
  const integer = (source: RawObject, key: string, min: number, field = key): number => {
    const value = source[key];
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= min) return value;
    report(field, `um número inteiro a partir de ${min}`);
    return min;
  };

  if (!/^[a-z][a-z0-9_]*$/.test(id)) report('id', 'um texto em minúsculas, como "wood_house"');

  const name = typeof raw['name'] === 'string' ? raw['name'].trim() : '';
  if (!name) report('name', 'um texto não vazio');

  const type = raw['type'];
  const isHouse = type === 'house';
  const isDecoration = type === 'decoration';
  const isLandmark = type === 'landmark';
  if (!isHouse && !isDecoration && !isLandmark && type !== 'business') {
    report('type', '"house", "business", "decoration" ou "landmark"');
  }
  // Decorações e marcos ficam prontos na hora e não rendem por conta própria.
  const isStill = isDecoration || isLandmark;

  const era = ERAS.find(({ id: eraId }) => eraId === raw['era']) ?? null;
  if (raw['era'] !== undefined && !era) {
    report('era', `uma destas épocas: ${ERAS.map(({ id: eraId }) => eraId).join(', ')}`);
  }

  const rawFootprint = raw['footprint'];
  const sides: unknown[] = Array.isArray(rawFootprint) ? rawFootprint : [];
  const [cols, rows] = sides;
  const isSide = (side: unknown): side is number =>
    typeof side === 'number' && Number.isInteger(side) && side >= 1 && side <= MAX_FOOTPRINT;
  const hasValidFootprint = sides.length === 2 && isSide(cols) && isSide(rows);
  if (!hasValidFootprint) {
    report('footprint', `[colunas, linhas], com inteiros de 1 a ${MAX_FOOTPRINT}`);
  }

  const rawCost = isObject(raw['cost']) ? raw['cost'] : {};
  const coins = 'coins' in rawCost ? integer(rawCost, 'coins', 1, 'cost.coins') : 0;
  const gems = 'gems' in rawCost ? integer(rawCost, 'gems', 1, 'cost.gems') : 0;
  if (!isLandmark && !('coins' in rawCost) && !('gems' in rawCost))
    report('cost', 'um objeto com "coins" ou "gems"');

  const rawAt: unknown[] = Array.isArray(raw['at']) ? raw['at'] : [];
  const [atCol, atRow] = rawAt;
  const hasPlace = Number.isInteger(atCol) && Number.isInteger(atRow);
  if (isLandmark && !hasPlace) report('at', '[coluna, linha], com o lugar fixo do marco');

  const rawBonus = isObject(raw['bonus']) ? raw['bonus'] : {};

  const onlyOn = typeof raw['onlyOn'] === 'string' ? raw['onlyOn'] : null;
  if (raw['onlyOn'] !== undefined && (!onlyOn || !isDecoration)) {
    report('onlyOn', 'o chão de uma decoração, como "forest"');
  }

  const item: BuildingDef = {
    id,
    type: isHouse ? 'house' : isDecoration ? 'decoration' : isLandmark ? 'landmark' : 'business',
    name,
    era,
    level: isLandmark ? 1 : integer(raw, 'level', 1),
    footprint: hasValidFootprint ? [cols, rows] : [1, 1],
    cost: { coins, gems },
    buildSeconds: isStill ? 0 : integer(raw, 'buildSeconds', 0),
    cycleSeconds: isStill ? 0 : integer(raw, 'cycleSeconds', 1),
    income: isStill ? 0 : integer(raw, 'income', 1),
    population: isHouse ? integer(raw, 'population', 1) : 0,
    populationRequired: type === 'business' ? integer(raw, 'populationRequired', 0) : 0,
    xp: isLandmark ? 0 : integer(raw, 'xp', 1),
    bonus: isDecoration
      ? {
          percent: integer(rawBonus, 'percent', 1, 'bonus.percent'),
          radius: integer(rawBonus, 'radius', 1, 'bonus.radius'),
        }
      : null,
    onlyOn,
    at: isLandmark && hasPlace ? { col: Number(atCol), row: Number(atRow) } : null,
    art: parseArt(raw['art'], hasValidFootprint ? [cols, rows] : [1, 1], report),
  };
  return problems.length === problemsBefore ? item : null;
}

/** Valida o conteúdo de buildings.json e lista todos os problemas de uma vez. */
export function parseCatalog(raw: unknown, parseArt: ArtParser): Catalog {
  if (!Array.isArray(raw)) throw new CatalogError(['o arquivo deve conter uma lista [ ... ].']);
  const problems: string[] = [];
  const byId = new Map<string, BuildingDef>();
  raw.forEach((entry: unknown, index) => {
    const item = parseItem(entry, index, problems, parseArt);
    if (!item) return;
    if (byId.has(item.id)) problems.push(`item ${index + 1} ("${item.id}"): "id" repetido.`);
    else byId.set(item.id, item);
  });
  if (raw.length === 0) problems.push('a lista está vazia.');
  if (problems.length > 0) throw new CatalogError(problems);
  return { items: [...byId.values()], byId };
}

export function getBuildingDef(catalog: Catalog, defId: string): BuildingDef {
  const def = catalog.byId.get(defId);
  if (!def) throw new Error(`Construção desconhecida: "${defId}".`);
  return def;
}
