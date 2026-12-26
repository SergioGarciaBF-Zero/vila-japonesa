import { block } from './detail-kit';
import { createDetail } from './details';
import type { Lot } from './generator';
import type { MaterialName } from './palette';
import type { Part } from './raster';
import type { BuildingArt, DetailArt } from './recipe';
import type { Vec } from './solids';

/** Aparência de uma construção no mapa: melhorias e combinação de cores. */
export interface Look {
  readonly stars: number;
  readonly variant: number;
  /** Giros de 90 graus para a direita. */
  readonly turn: number;
}

export const PLAIN_LOOK: Look = { stars: 0, variant: 0, turn: 0 };

/** Cores vivas em ordem de matiz; trocar de variação é andar nesta roda. */
const WHEEL: readonly MaterialName[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
];
const STEPS = [0, 3, 5, 6];
/** Telhas de barro, de cobre e esmaltadas; e palhas, da nova à coberta de musgo. */
const TILES: readonly MaterialName[] = ['tile', 'copper', 'clay', 'indigo'];
const THATCHES: readonly MaterialName[] = ['straw', 'thatch', 'leaf', 'sand'];

function turn(wheel: readonly MaterialName[], material: MaterialName, by: number): MaterialName {
  const index = wheel.indexOf(material);
  // Madeira, pedra e branco continuam iguais: só as cores das rodas mudam.
  return index < 0 ? material : (wheel[(index + by) % wheel.length] ?? material);
}

function shiftColor(material: MaterialName, variant: number): MaterialName {
  const step = STEPS[variant % STEPS.length] ?? 0;
  return turn(WHEEL, turn(TILES, material, variant), step);
}

/** Troca as cores de paredes, telhados e enfeites com cor própria; plantas e bichos ficam. */
export function recolor(art: BuildingArt, variant: number): BuildingArt {
  if (variant === 0) return art;
  return {
    ...art,
    volumes: art.volumes.map((volume) => ({
      ...volume,
      wall: shiftColor(volume.wall === 'vermilion' ? 'red' : volume.wall, variant),
      roof: shiftColor(turn(THATCHES, volume.roof, variant), variant),
    })),
    details: art.details.map((detail) => ({
      ...detail,
      color: detail.color && shiftColor(detail.color, variant),
    })),
  };
}

function prop(type: string, at: readonly [number, number], color: MaterialName | null): DetailArt {
  return { type, at, color, z: null, size: 1 };
}

/** Enfeites das três primeiras estrelas, iguais para qualquer construção. A 4ª e a 5ª só rendem. */
export function starParts(stars: number, lot: Lot, roofTop: Vec): readonly Part[] {
  const { width, depth } = lot;
  const extra: Part[] = [];
  const add = (detail: DetailArt): void => {
    extra.push(...createDetail(detail, roofTop, null, lot));
  };
  if (stars >= 1) {
    // Meio-fio dourado nas duas frentes do terreno.
    extra.push(
      block([1, depth - 2, 0], [width - 1, depth - 1, 2], 'yellow'),
      block([width - 2, 1, 0], [width - 1, depth - 1, 2], 'yellow'),
    );
  }
  if (stars >= 2) {
    add(prop('flowers', [4, depth - 4], 'red'));
    add(prop('flowers', [width - 4, 4], 'red'));
  }
  if (stars >= 3) add(prop('stone_lantern', [width - 4, depth - 10], null));
  return extra;
}
