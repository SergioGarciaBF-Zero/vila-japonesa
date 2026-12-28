import { isMaterialName, type MaterialName } from './palette';
import { JAPANESE_ROOFS } from './roofs';

export const ROOF_TYPES = [
  'gable',
  'gable_b',
  'gambrel',
  'hip',
  'mansard',
  'cone',
  'dome',
  'vault',
  'vault_b',
  'shed',
  'flat',
  'none',
  ...JAPANESE_ROOFS,
] as const;
export const TEXTURES = [
  'plain',
  'planks',
  'boards',
  'bricks',
  'stripes',
  'stone',
  'glass',
  'shoji',
  'lattice',
  'timber',
  'namako',
  'rampart',
  'keep',
] as const;
export const GROUNDS = [
  'grass',
  'sand',
  'stone',
  'deck',
  'plaza',
  'water',
  'soil',
  'asphalt',
  'gravel',
  'moss',
  // Sem placa: fica o chão do mapa, só com as sombras.
  'wild',
  // Como o anterior, sem os tufos e com a sombra na cor de cada bioma: é a base da vegetação.
  'shade_meadow',
  'shade_forest',
  'shade_desert',
  'shade_snow',
  'shade_water',
] as const;

export type RoofType = (typeof ROOF_TYPES)[number];
export type Texture = (typeof TEXTURES)[number];
export type Ground = (typeof GROUNDS)[number];

/** Um corpo do prédio: paredes e telhado. Medidas em pixels lógicos; um tile mede 16. */
export interface VolumeArt {
  readonly at: readonly [number, number];
  readonly size: readonly [number, number];
  readonly z: number;
  readonly height: number;
  readonly isRound: boolean;
  readonly wall: MaterialName;
  readonly texture: Texture;
  readonly roof: MaterialName;
  readonly roofType: RoofType;
  readonly roofHeight: number;
  readonly overhang: number;
  readonly windows: readonly [cols: number, rows: number] | null;
  readonly hasDoor: boolean;
}

export interface DetailArt {
  readonly type: string;
  readonly at: readonly [number, number] | null;
  readonly z: number | null;
  readonly color: MaterialName | null;
  readonly size: number;
}

export interface BuildingArt {
  readonly ground: Ground;
  readonly volumes: readonly VolumeArt[];
  readonly details: readonly DetailArt[];
}

type RawObject = Readonly<Record<string, unknown>>;
type Report = (field: string, expected: string) => void;

const VOLUME_KEYS = [
  'at',
  'size',
  'z',
  'height',
  'round',
  'wall',
  'texture',
  'roof',
  'roofType',
  'roofHeight',
  'overhang',
  'windows',
  'door',
];
const DETAIL_KEYS = ['type', 'at', 'z', 'color', 'size'];

function isObject(value: unknown): value is RawObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lê a receita de arte de uma construção. `detailTypes` são os enfeites que existem.
 * Os campos de volume no topo servem de padrão para a lista `volumes`; sem a lista,
 * eles descrevem um volume único que ocupa quase toda a área.
 */
export function parseArt(
  raw: unknown,
  footprint: readonly [number, number],
  detailTypes: ReadonlySet<string>,
  report: Report,
): BuildingArt {
  const source = isObject(raw) ? raw : {};
  if (!isObject(raw)) report('art', 'um objeto com a receita do desenho');

  const rejectUnknown = (object: RawObject, allowed: readonly string[], path: string): void => {
    for (const key of Object.keys(object)) {
      if (!allowed.includes(key))
        report(`${path}.${key}`, `um destes campos: ${allowed.join(', ')}`);
    }
  };
  const read = {
    number(object: RawObject, key: string, path: string, fallback: number): number {
      const value = object[key];
      if (value === undefined) return fallback;
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
      report(`${path}.${key}`, 'um número a partir de 0');
      return fallback;
    },
    pair(object: RawObject, key: string, path: string): [number, number] | null {
      const value = object[key];
      if (value === undefined) return null;
      const list: unknown[] = Array.isArray(value) ? value : [];
      const [first, second] = list;
      if (list.length === 2 && typeof first === 'number' && typeof second === 'number') {
        return [first, second];
      }
      report(`${path}.${key}`, 'uma lista com dois números');
      return null;
    },
    option<T extends string>(
      object: RawObject,
      key: string,
      path: string,
      options: readonly T[],
      fallback: T,
    ): T {
      const value = object[key];
      if (value === undefined) return fallback;
      const match = options.find((option) => option === value);
      if (match === undefined) report(`${path}.${key}`, `um destes valores: ${options.join(', ')}`);
      return match ?? fallback;
    },
    material(object: RawObject, key: string, path: string): MaterialName | null {
      const value = object[key];
      if (value === undefined) return null;
      if (isMaterialName(value)) return value;
      report(`${path}.${key}`, 'o nome de um material da paleta');
      return null;
    },
    flag(object: RawObject, key: string, path: string): boolean {
      const value = object[key];
      if (value === undefined || typeof value === 'boolean') return value ?? false;
      report(`${path}.${key}`, 'true ou false');
      return false;
    },
  };

  rejectUnknown(source, [...VOLUME_KEYS, 'ground', 'volumes', 'details'], 'art');

  const parseVolume = (own: unknown, path: string): VolumeArt => {
    if (!isObject(own)) report(path, 'um objeto');
    const volume = isObject(own) ? own : {};
    rejectUnknown(volume, VOLUME_KEYS, path);
    const merged = { ...source, ...volume };
    const roofType = read.option(merged, 'roofType', path, ROOF_TYPES, 'gable');
    const at = read.pair(merged, 'at', path) ?? [4, 4];
    const size = read.pair(merged, 'size', path) ?? [footprint[0] * 16 - 8, footprint[1] * 16 - 8];
    if (size[0] <= 0 || size[1] <= 0) report(`${path}.size`, 'uma lista com números maiores que 0');
    const isFlat = roofType === 'flat' || roofType === 'none';
    return {
      at,
      size,
      z: read.number(merged, 'z', path, 1),
      height: Math.max(1, read.number(merged, 'height', path, 14)),
      isRound: read.flag(merged, 'round', path),
      wall: read.material(merged, 'wall', path) ?? 'cream',
      texture: read.option(merged, 'texture', path, TEXTURES, 'plain'),
      roof: read.material(merged, 'roof', path) ?? 'red',
      roofType,
      roofHeight: Math.max(1, read.number(merged, 'roofHeight', path, isFlat ? 3 : 10)),
      overhang: read.number(merged, 'overhang', path, isFlat ? 1 : 2),
      windows: read.pair(merged, 'windows', path),
      hasDoor: read.flag(merged, 'door', path),
    };
  };

  const parseDetail = (own: unknown, path: string): DetailArt => {
    const detail: RawObject = isObject(own) ? own : { type: own };
    rejectUnknown(detail, DETAIL_KEYS, path);
    const type = typeof detail['type'] === 'string' ? detail['type'] : '';
    if (!detailTypes.has(type)) {
      report(`${path}`, `um enfeite conhecido, não "${type}"`);
    }
    return {
      type,
      at: read.pair(detail, 'at', path),
      z: detail['z'] === undefined ? null : read.number(detail, 'z', path, 0),
      color: read.material(detail, 'color', path),
      size: read.number(detail, 'size', path, 1),
    };
  };

  const readList = (key: string): unknown[] => {
    const value = source[key];
    if (value === undefined) return [];
    if (Array.isArray(value)) return value as unknown[];
    report(`art.${key}`, 'uma lista');
    return [];
  };

  return {
    ground: read.option(source, 'ground', 'art', GROUNDS, 'grass'),
    volumes:
      source['volumes'] === undefined
        ? [parseVolume({}, 'art')]
        : readList('volumes').map((volume, i) => parseVolume(volume, `art.volumes[${i}]`)),
    details: readList('details').map((detail, i) => parseDetail(detail, `art.details[${i}]`)),
  };
}
