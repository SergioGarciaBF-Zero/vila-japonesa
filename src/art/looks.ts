import { block, stem } from './detail-kit';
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
}

export const PLAIN_LOOK: Look = { stars: 0, variant: 0 };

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

function shiftColor(material: MaterialName, variant: number): MaterialName {
  const index = WHEEL.indexOf(material === 'straw' ? 'yellow' : material);
  // Madeira, pedra e branco continuam iguais: só as cores vivas mudam.
  if (index < 0) return material;
  return WHEEL[(index + (STEPS[variant % STEPS.length] ?? 0)) % WHEEL.length] ?? material;
}

/**
 * Troca as cores vivas de paredes e telhados. Sem paredes, ou com `repaintDetails` na receita,
 * troca as dos enfeites.
 */
export function recolor(art: BuildingArt, variant: number): BuildingArt {
  if (variant === 0) return art;
  const isPainted = art.volumes.some(
    ({ wall, roof, roofType }) =>
      shiftColor(wall, variant) !== wall ||
      (roofType !== 'none' && shiftColor(roof, variant) !== roof),
  );
  return {
    ...art,
    volumes: art.volumes.map((volume) => ({
      ...volume,
      wall: shiftColor(volume.wall, variant),
      roof: shiftColor(volume.roof, variant),
    })),
    details: art.details.map((detail) => {
      if (isPainted && !(art.repaintDetails && detail.color)) return detail;
      return { ...detail, color: shiftColor(detail.color ?? 'red', variant) };
    }),
  };
}

function prop(type: string, at: readonly [number, number], color: MaterialName | null): DetailArt {
  return { type, at, color, z: null, size: 1 };
}

/** Centro da peça mais alta do desenho, onde a estrela aparece sem nada na frente. */
function summit(parts: readonly Part[]): Vec {
  let top: Vec = [0, 0, 0];
  for (const { solid } of parts) {
    const { min, max } = solid;
    if (max[2] > top[2]) top = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, max[2]];
  }
  return top;
}

/** Enfeites que se acumulam a cada estrela, iguais para qualquer construção. */
export function starParts(
  stars: number,
  parts: readonly Part[],
  lot: Lot,
  roofTop: Vec,
): readonly Part[] {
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
  if (stars >= 3) add(prop('lamp', [width - 3.5, depth - 10], 'yellow'));
  if (stars >= 4) {
    // Bandeirinhas coloridas entre dois mastros, na frente.
    const colors: readonly MaterialName[] = ['red', 'yellow', 'blue', 'green'];
    extra.push(
      stem(3, depth - 3, 1, 15, 0.7, 'white'),
      stem(width - 9, depth - 3, 1, 15, 0.7, 'white'),
    );
    const count = Math.floor((width - 14) / 4);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const a = 3 + t * (width - 12);
      const top = 15 - 4 * Math.sin(t * Math.PI);
      extra.push(
        block(
          [a - 1.5, depth - 3.4, top - 3],
          [a + 1.5, depth - 2.6, top],
          colors[i % colors.length] ?? 'red',
        ),
      );
    }
  }
  if (stars >= 5) {
    const [a, b, z] = summit(parts);
    add({ ...prop('star_topper', [a, b], null), z });
  }
  return extra;
}
