import type { Lot } from './generator';
import type { MaterialName } from './palette';
import type { Paint, Painter, Part, Tone } from './raster';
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
  /** Ponto de onde saem fogos de artifício, se saírem. */
  launcher?(context: DetailContext): Vec;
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

/** Vara reta entre dois pontos: serve de cano, braço, pescoço ou cabo. */
export function rod(
  from: Vec,
  to: Vec,
  radius: number,
  material: MaterialName,
  end = radius,
): Part[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const steps = Math.max(1, Math.round(length / Math.max(1, radius * 0.8)));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const at = (k: 0 | 1 | 2): number => from[k] + (to[k] - from[k]) * t;
    return ball([at(0), at(1), at(2)], radius + (end - radius) * t, material);
  });
}

/** Vidro redondo com moldura; à noite acende. `reach` vai de 0 no centro a 1 na borda. */
export function porthole(reach: number, tone: Tone): Paint | null {
  if (reach > 1) return null;
  if (reach > 0.62) return { color: tone === 2 ? 'mist' : 'white' };
  return { color: tone === 2 ? 'blueDark' : 'blue', glow: 'yellowLight' };
}

/**
 * Transforma qualquer forma arredondada em casinha: porta em arco no meio da frente e
 * janelas redondas dos lados. `base` pinta o resto.
 */
export function cottage(
  [a, b, z]: Vec,
  size: number,
  base: Painter = (_, __, tone) => ({ tone }),
): Painter {
  return (p, normal, tone) => {
    const v = (p[2] - z) / size;
    if (normal[1] > 0 && normal[1] > normal[0] * 0.8) {
      const u = (p[0] - a) / size;
      const door = v < 5.5 ? Math.abs(u) : Math.hypot(u, v - 5.5);
      if (door < 4.2 && v < 10) {
        if (door > 3) return { color: tone === 2 ? 'mist' : 'white' };
        return { material: 'wood', tone: u > 1 && v > 3.5 && v < 5 ? 0 : 1 };
      }
      const glass = porthole(Math.hypot(Math.abs(u) - 8.5, v - 9) / 2.9, tone);
      if (glass) return glass;
    } else if (normal[0] > 0) {
      const glass = porthole(Math.hypot((p[1] - b) / size, v - 9) / 3, tone);
      if (glass) return glass;
    }
    return base(p, normal, tone);
  };
}

export const ground = (create: DetailType['create']): DetailType => ({ place: 'ground', create });
export const wall = (create: DetailType['create']): DetailType => ({ place: 'wall', create });
export const roof = (create: DetailType['create']): DetailType => ({ place: 'roof', create });

/**
 * Pontos medidos por quem olha a tela: `x` para a direita, `front` na direção de quem olha e
 * `up` para cima. Serve para bichos e estátuas, que ficam de frente para o jogador.
 */
export const facing =
  ([a, b, z]: Vec, size = 1) =>
  (x: number, front: number, up: number): Vec => [
    a + (x / 2 + front) * size,
    b + (front - x / 2) * size,
    z + up * size,
  ];

/** Distância na tela entre um ponto e um centro: para a direita e para cima. */
export function onScreen(p: Vec, center: Vec): [x: number, y: number] {
  const [da, db, dz] = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
  return [da - db, dz - (da + db) / 2];
}

/** Dois olhos escuros, a `gap` do meio e `lift` acima do centro da cabeça. */
export const eyes =
  (center: Vec, gap: number, lift = 0, base: Painter = (_, __, tone) => ({ tone })): Painter =>
  (p, normal, tone) => {
    const [x, y] = onScreen(p, center);
    return Math.abs(Math.abs(x) - gap) < 0.8 && Math.abs(y - lift) < 1
      ? { color: 'ink' }
      : base(p, normal, tone);
  };
