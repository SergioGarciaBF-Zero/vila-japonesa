import type { Lot } from './generator';
import type { MaterialName } from './palette';
import type { Painter, Part } from './raster';
import type { VolumeArt } from './recipe';
import { box, column, ellipsoid, type Vec } from './solids';

export interface DetailContext {
  readonly a: number;
  readonly b: number;
  readonly z: number;
  readonly color: MaterialName | null;
  readonly size: number;
  readonly main: VolumeArt | null;
  readonly lot: Lot;
  /** Quadro da animação, de 0 a 3. Só alguns enfeites se mexem. */
  readonly phase: number;
}

/** Quadros da animação de um sprite. */
export const PHASES = 4;

export interface DetailType {
  /**
   * Altura quando a receita não diz: no chão, no topo do telhado ou na fachada.
   * Na fachada, `z` chega como 0 e o próprio enfeite escolhe a altura.
   */
  readonly place: 'ground' | 'roof' | 'wall';
  create(context: DetailContext): Part[];
  /** Ponto de onde sai fumaça, se sair. */
  vent?(context: DetailContext): Vec;
  /** Diz que o desenho muda com `phase`. */
  readonly isAnimated?: boolean;
}

export function animated(type: DetailType): DetailType {
  return { ...type, isAnimated: true };
}

export const stripes =
  (axis: 0 | 1, width = 4): Painter =>
  (p, _, tone) =>
    Math.floor(p[axis] / width) % 2 === 0 ? { tone } : { material: 'white', tone };

/** Gomos alternados em volta de um eixo vertical, como em guarda-sóis e tendas. */
export const segments =
  (a: number, b: number, count = 8, turn = 0): Painter =>
  (p, _, tone) =>
    Math.floor(((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 3) * count) / 2 - turn * 2) % 2 === 0
      ? { tone }
      : { material: 'white', tone };

export const stem = (
  a: number,
  b: number,
  z0: number,
  z1: number,
  radius: number,
  material: MaterialName,
): Part => ({ solid: column([a, b], radius, radius, z0, z1), material });

export const ball = (
  center: Vec,
  radius: number,
  material: MaterialName,
  paint?: Painter,
): Part => ({
  solid: ellipsoid(center, [radius, radius, radius]),
  material,
  ...(paint && { paint }),
});

export const oval = (center: Vec, radii: Vec, material: MaterialName, paint?: Painter): Part => ({
  solid: ellipsoid(center, radii),
  material,
  ...(paint && { paint }),
});

export const block = (min: Vec, max: Vec, material: MaterialName, paint?: Painter): Part => ({
  solid: box(min, max),
  material,
  ...(paint && { paint }),
});

export const ground = (create: DetailType['create']): DetailType => ({ place: 'ground', create });
export const wall = (create: DetailType['create']): DetailType => ({ place: 'wall', create });
export const roof = (create: DetailType['create']): DetailType => ({ place: 'roof', create });
