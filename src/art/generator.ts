import { createDetail, detailLauncher, detailVent, isAnimatedDetail } from './details';
import { noise } from './noise';
import { TURNS, turnedFootprint } from '../iso/coords';
import {
  darker,
  rasterize,
  turnPart,
  type Paint,
  type Painter,
  type Part,
  type Raster,
} from './raster';
import type { BuildingArt, Ground, Texture, VolumeArt } from './recipe';
import { isJapaneseRoof, isThatch, japaneseRoof, roofPainter } from './roofs';
import { isJapaneseTexture, japaneseWall } from './walls';
import { PLAIN_LOOK, recolor, starParts, type Look } from './looks';
import type { MaterialName } from './palette';
import {
  box,
  column,
  ellipsoid,
  gable,
  gambrel,
  hip,
  taper,
  turnPoint,
  vault,
  wedge,
  type Solid,
  type Vec,
} from './solids';

/** Medidas da área ocupada, em pixels lógicos. */
export interface Lot {
  readonly width: number;
  readonly depth: number;
}

/** Desenha uma construção a partir da receita. A mesma receita sempre dá a mesma imagem. */
export function generateBuilding(
  art: BuildingArt,
  footprint: readonly [number, number],
  look = PLAIN_LOOK,
  phase = 0,
): Raster {
  const [cols, rows] = turnedFootprint(footprint, look.turn);
  return rasterize(buildingParts(art, lotOf(footprint), look, phase), cols * 16, rows * 16);
}

function lotOf([cols, rows]: readonly [number, number]): Lot {
  return { width: cols * 16, depth: rows * 16 };
}

/** Centro do topo do corpo principal, onde ficam os enfeites de telhado. */
function roofTopOf(art: BuildingArt, lot: Lot): Vec {
  const main = art.volumes[0];
  return main
    ? [
        main.at[0] + main.size[0] / 2,
        main.at[1] + main.size[1] / 2,
        main.z + main.height + (main.roofType === 'none' ? 0 : main.roofHeight),
      ]
    : [lot.width / 2, lot.depth / 2, 1];
}

export function isAnimated(art: BuildingArt): boolean {
  return art.details.some(isAnimatedDetail);
}

/** De onde sai fumaça: coluna do sprite e altura acima da base dele, em pixels. */
export function buildingVents(
  art: BuildingArt,
  footprint: readonly [number, number],
  turn = 0,
  find = detailVent,
): { readonly x: number; readonly up: number }[] {
  const lot = lotOf(footprint);
  const roofTop = roofTopOf(art, lot);
  return art.details.flatMap((detail) => {
    const vent = find(detail, roofTop, lot);
    if (!vent) return [];
    const [[a, b, z], turned] = turnedPoint(vent, lot, turn);
    return [{ x: a - b + turned.depth, up: (turned.width + turned.depth - a - b) / 2 + z }];
  });
}

/** De onde saem os fogos de artifício, nas mesmas medidas da fumaça. */
export function buildingLaunchers(
  art: BuildingArt,
  footprint: readonly [number, number],
  turn = 0,
): { readonly x: number; readonly up: number }[] {
  return buildingVents(art, footprint, turn, detailLauncher);
}

/** Um ponto e a área depois dos giros. */
function turnedPoint(point: Vec, lot: Lot, turn: number): [Vec, Lot] {
  let [turned, area] = [point, lot];
  for (let step = 0; step < turn % TURNS; step++) {
    turned = turnPoint(turned, area.depth);
    area = { width: area.depth, depth: area.width };
  }
  return [turned, area];
}

/** Peças já nas posições finais: com giro de 90 graus ou 270°, a área fica `depth` x `width`. */
export function buildingParts(
  original: BuildingArt,
  lot: Lot,
  look: Look = PLAIN_LOOK,
  phase = 0,
): Part[] {
  const art = recolor(original, look.variant);
  const main = art.volumes[0];
  const roofTop = roofTopOf(art, lot);
  let parts = [
    groundPart(art.ground, lot),
    ...art.volumes.flatMap(volumeParts),
    ...art.details.flatMap((detail) => createDetail(detail, roofTop, main ?? null, lot, phase)),
  ];
  let area = lot;
  for (let step = 0; step < look.turn % TURNS; step++) {
    const { width, depth } = area;
    parts = parts.map((part) => turnPart(part, depth));
    area = { width: depth, depth: width };
  }
  // Os enfeites das estrelas não giram: ficam sempre nas frentes, à vista.
  const [turnedTop] = turnedPoint(roofTop, lot, look.turn);
  return [...parts, ...starParts(look.stars, area, turnedTop)];
}

const GROUND_MATERIALS: Readonly<Record<Ground, MaterialName>> = {
  grass: 'green',
  sand: 'sand',
  stone: 'gray',
  deck: 'wood',
  plaza: 'cream',
  water: 'teal',
  soil: 'wood',
  asphalt: 'gray',
  gravel: 'white',
  moss: 'pine',
  wild: 'green',
  shade_meadow: 'green',
  shade_forest: 'green',
  shade_desert: 'sand',
  shade_snow: 'white',
  shade_water: 'blue',
};

/** Cor da sombra nos chãos que só desenham a sombra, a mesma dos objetos nativos. */
const SHADE_COLORS = {
  shade_meadow: 'green',
  shade_forest: 'greenDark',
  shade_desert: 'tan',
  shade_snow: 'steel',
  shade_water: 'blueDark',
} as const;

export function groundPart(ground: Ground, lot: Lot): Part {
  const inset = 1;
  return {
    solid: box([inset, inset, 0], [lot.width - inset, lot.depth - inset, 1]),
    material: GROUND_MATERIALS[ground],
    isGround: true,
    paint: (p, normal, tone) => {
      const shade =
        ground in SHADE_COLORS ? SHADE_COLORS[ground as keyof typeof SHADE_COLORS] : null;
      if (normal[2] === 0) return shade || ground === 'wild' ? { isClear: true } : { tone: 2 };
      if (shade) return tone === 0 ? { isClear: true } : { color: shade };
      const [a, b] = p;
      switch (ground) {
        case 'wild':
          return tone === 0 || noise(a, b, 9) > 0.86 ? { isClear: true } : { tone: 1 };
        case 'grass':
          return { tone: tone === 0 ? (noise(a, b) > 0.93 ? 0 : 1) : 2 };
        case 'sand':
          return noise(a / 2, b / 2) > 0.9 ? { tone: darker(tone) } : {};
        case 'stone':
        case 'plaza':
          return a % 8 < 1 || b % 8 < 1 ? { tone: darker(tone) } : {};
        case 'deck':
          return b % 4 < 1 ? { tone: darker(tone) } : {};
        case 'soil':
          return { tone: b % 5 < 2.5 ? darker(tone) : tone };
        case 'gravel': {
          // Areia rastelada: ondas largas que atravessam o terreno.
          const wave = b + Math.sin(a / 5) * 2;
          return { tone: wave % 4 < 1 ? 1 : 0 };
        }
        case 'moss':
          return { material: 'green', tone: noise(a / 2, b / 2, 7) > 0.6 ? 2 : 1 };
        case 'asphalt':
          return { tone: darker(tone) };
        case 'water':
          return noise(a / 5, b / 2, 3) > 0.86 ? { color: 'white' } : { tone };
        default:
          // Os chãos só de sombra já saíram acima.
          return null;
      }
    },
  };
}

function volumeParts(volume: VolumeArt): Part[] {
  const { at, size, z, height, isRound } = volume;
  const min: Vec = [at[0], at[1], z];
  const max: Vec = [at[0] + size[0], at[1] + size[1], z + height];
  const center: [number, number] = [at[0] + size[0] / 2, at[1] + size[1] / 2];
  const radius = Math.min(size[0], size[1]) / 2;
  const body: Part = {
    solid: isRound ? column(center, radius, radius, z, z + height) : box(min, max),
    material: volume.wall,
    paint: wallPainter(volume, min, max, center, radius),
  };
  const roof = roofPart(volume, min, max, center, radius);
  return roof ? [body, roof] : [body];
}

/** Decide se um ponto da parede tem linha de textura. */
function hasTextureLine(texture: Texture, u: number, v: number): boolean {
  switch (texture) {
    case 'planks':
      return v % 4 >= 3;
    case 'boards':
      return u % 4 < 1;
    case 'bricks':
      return v % 4 >= 3 || (u + (Math.floor(v / 4) % 2) * 4) % 8 < 1;
    case 'stone':
      return noise(u / 3, v / 2, 5) > 0.82;
    default:
      return false;
  }
}

/** Luz de uma janela à noite. Algumas ficam apagadas, sempre as mesmas. */
function windowGlow(
  col: number,
  floor: number,
  isShine: boolean,
  isBright: boolean,
): Pick<Paint, 'glow'> {
  if (noise(col, floor, 23) > 0.72) return {};
  return { glow: isShine === isBright ? 'yellowLight' : isBright ? 'yellow' : 'amber' };
}

function wallPainter(
  volume: VolumeArt,
  min: Vec,
  max: Vec,
  center: readonly [number, number],
  radius: number,
): Painter {
  const { texture, windows, hasDoor, isRound, height } = volume;
  return (p, normal, tone) => {
    if (normal[2] > 0.5) return { tone };
    const facesA = !isRound && Math.abs(normal[0]) > Math.abs(normal[1]);
    // `u` percorre a parede da esquerda para a direita da tela; `v` sobe a partir do chão.
    const length = isRound ? Math.PI * radius : facesA ? max[1] - min[1] : max[0] - min[0];
    const angle = Math.atan2(p[1] - center[1], p[0] - center[0]);
    const u = isRound ? length * (0.75 - angle / Math.PI) : facesA ? max[1] - p[1] : p[0] - min[0];
    const v = p[2] - min[2];
    const isLit = tone < 2;

    if (isJapaneseTexture(texture)) {
      return japaneseWall(texture, u, v, length, height, hasDoor && !facesA, tone);
    }

    if (hasDoor && !facesA) {
      const du = Math.abs(u - length / 2);
      if (du < 4 && v < 11) {
        if (du > 3 || v > 10) return { color: isLit ? 'white' : 'mist' };
        return { material: 'wood', tone: u - length / 2 > 1 && v > 4 && v < 6 ? 0 : 1 };
      }
    }

    if (texture === 'glass') {
      if (u % 6 < 1 || v % 7 < 1) return { color: isLit ? 'mist' : 'steel' };
      const shine = (u + v) % 18 < 5;
      const glow = windowGlow(Math.floor(u / 6), Math.floor(v / 7), shine, isLit);
      return {
        color: isLit ? (shine ? 'white' : 'skyLight') : shine ? 'skyLight' : 'blue',
        ...glow,
      };
    }

    if (windows) {
      // Na parede lateral, a quantidade de janelas acompanha o comprimento dela.
      const frontLength = isRound ? length : max[0] - min[0];
      const cellWidth = length / Math.max(1, Math.round((windows[0] * length) / frontLength));
      const cellHeight = height / windows[1];
      const width = Math.min(8, Math.floor(cellWidth) - 2);
      const tall = Math.min(9, Math.floor(cellHeight) - 2);
      const du = Math.floor((u % cellWidth) - (cellWidth - width) / 2);
      const dv = Math.floor((v % cellHeight) - (cellHeight - tall) / 2 - 0.5);
      const overlapsDoor =
        hasDoor &&
        !facesA &&
        Math.floor(v / cellHeight) === 0 &&
        Math.abs((Math.floor(u / cellWidth) + 0.5) * cellWidth - length / 2) < 4 + width / 2;
      if (!overlapsDoor && du >= 0 && du < width && dv >= 0 && dv < tall) {
        if (du === 0 || dv === 0 || du === width - 1 || dv === tall - 1) {
          return { color: isLit ? 'white' : 'mist' };
        }
        const isShine = du + dv > (width + tall) / 2 - 1;
        const glow = windowGlow(
          Math.floor(u / cellWidth),
          Math.floor(v / cellHeight),
          isShine,
          isLit,
        );
        return {
          color: isLit ? (isShine ? 'skyLight' : 'blue') : isShine ? 'blue' : 'blueDark',
          ...glow,
        };
      }
    }

    if (texture === 'stripes')
      return Math.floor(u / 4) % 2 === 0 ? { tone } : { material: 'white' };
    if (v < 2 || hasTextureLine(texture, u, v)) return { tone: darker(tone) };
    return { tone };
  };
}

function roofPart(
  volume: VolumeArt,
  bodyMin: Vec,
  bodyMax: Vec,
  center: readonly [number, number],
  radius: number,
): Part | null {
  const { roofType, roofHeight, overhang, isRound, roof, wall } = volume;
  if (roofType === 'none') return null;
  const z0 = bodyMax[2];
  const z1 = z0 + roofHeight;
  const min: Vec = [bodyMin[0] - overhang, bodyMin[1] - overhang, z0];
  const max: Vec = [bodyMax[0] + overhang, bodyMax[1] + overhang, z1];
  const wide = radius + overhang;
  if (isJapaneseRoof(roofType)) {
    // Folga em cima para os cantos levantados não serem cortados.
    const shape = { type: roofType, min, max, isThatch: isThatch(roof) };
    return {
      solid: japaneseRoof(shape),
      material: roof,
      paint: roofPainter(shape, wall === 'dark' || wall === 'wood' ? 'cream' : 'white'),
    };
  }

  const solidFor = (): Solid => {
    switch (roofType) {
      case 'gable':
        return gable(min, max, 'a');
      case 'gable_b':
        return gable(min, max, 'b');
      case 'gambrel':
        return gambrel(min, max, 'a');
      case 'hip':
        return hip(min, max);
      case 'mansard':
        return taper(min, max, Math.min(6, wide / 2));
      case 'cone':
        return column(center, wide, 0.5, z0, z1);
      case 'dome':
        return isRound
          ? ellipsoid([center[0], center[1], z0], [wide, wide, roofHeight], z0)
          : ellipsoid(
              [center[0], center[1], z0],
              [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, roofHeight],
              z0,
            );
      case 'vault':
        return vault(min, max, 'a');
      case 'vault_b':
        return vault(min, max, 'b');
      case 'shed':
        return wedge(min, max);
      case 'flat':
        return isRound ? column(center, wide, wide, z0, z1) : box(min, max);
    }
  };

  const isGabled = roofType === 'gable' || roofType === 'gable_b' || roofType === 'gambrel';
  const across = roofType === 'gable_b' ? 0 : 1;
  const middle = (min[across] + max[across]) / 2;
  const half = (max[across] - min[across]) / 2;

  const paint: Painter = (p, normal, tone) => {
    const rise = p[2] - z0;
    if (isGabled && Math.abs(normal[2]) < 1e-6) {
      // Lateral triangular: parede com a borda do telhado aparecendo.
      const reach = Math.abs(p[across] - middle) / half;
      const edge =
        roofType === 'gambrel'
          ? roofHeight * Math.min((1 - reach) * (0.65 / 0.3), 1 - 0.35 * (reach / 0.7))
          : roofHeight * (1 - reach);
      if (edge - rise < 3 || rise < 1) return { tone };
      // Janelinha redonda no sótão, quando há espaço.
      const attic = Math.hypot(p[across] - middle, rise - roofHeight * 0.36);
      if (half > 7 && roofHeight > 9 && attic < 3.2)
        return attic < 2.2 ? { color: 'blue', glow: 'yellowLight' } : { color: 'white' };
      return { material: wall, tone };
    }
    if ((roofType === 'vault' && normal[0] === 1) || (roofType === 'vault_b' && normal[1] === 1)) {
      // Frente da abóbada: vidraça em leque, com a borda do telhado aparecendo.
      const cross = roofType === 'vault' ? 1 : 0;
      const u = (p[cross] - (min[cross] + max[cross]) / 2) / ((max[cross] - min[cross]) / 2);
      const reach = Math.hypot(u, rise / roofHeight);
      if (reach > 0.82 || rise < 1) return { tone };
      const isBar = reach > 0.42 && reach < 0.5;
      const spoke = (Math.atan2(rise / roofHeight, u) / Math.PI) * 6;
      if (isBar || (reach > 0.5 && Math.abs(spoke - Math.round(spoke)) < 0.12)) {
        return { color: 'white' };
      }
      return { color: tone === 2 ? 'blueDark' : 'blue', glow: 'yellowLight' };
    }
    if (roofType === 'shed' && normal[2] === 0) return { material: wall, tone };
    if (roofType === 'flat') {
      if (normal[2] < 0.5) return { tone };
      const border = isRound
        ? wide - Math.hypot(p[0] - center[0], p[1] - center[1])
        : Math.min(p[0] - min[0], max[0] - p[0], p[1] - min[1], max[1] - p[1]);
      return { tone: border > 2 ? 1 : 0 };
    }
    if (isThatch(roof))
      return noise((p[0] - p[1]) / 1.5, p[2] / 5) > 0.7 ? { tone: darker(tone) } : { tone };
    if (roofType === 'mansard' && normal[2] > 0 && normal[0] === 0 && normal[1] === 0)
      return { tone };
    // Na sombra, a linha das telhas é mais clara; escurecer não teria efeito.
    return rise % 4 < 1 ? { tone: tone === 2 ? 1 : darker(tone) } : { tone };
  };
  return { solid: solidFor(), material: roof, paint };
}
