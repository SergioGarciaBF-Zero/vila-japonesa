import { noise } from './noise';

/** Luz do dia: multiplica as cores do mapa. Branco (255) não muda nada. */
export type Tint = readonly [red: number, green: number, blue: number];

/**
 * Cor da luz em cada hora; entre duas horas ela muda aos poucos.
 * É a única exceção à paleta: os sprites não mudam, só a luz sobre eles.
 */
const LIGHT: readonly (readonly [hour: number, tint: Tint])[] = [
  [0, [104, 112, 188]],
  [3, [92, 100, 176]],
  [4.5, [112, 112, 184]],
  [6, [216, 168, 190]],
  [7.5, [255, 226, 196]],
  [10, [255, 248, 236]],
  [11.5, [255, 255, 255]],
  [14, [255, 255, 255]],
  [16, [255, 236, 200]],
  [17.5, [255, 196, 150]],
  [18.8, [196, 142, 176]],
  [20.5, [124, 124, 196]],
  [24, [104, 112, 188]],
];

export function tintAt(hour: number): Tint {
  const next = LIGHT.findIndex(([from]) => from > hour);
  const after = LIGHT[next];
  const before = LIGHT[next - 1];
  if (!after || !before) return LIGHT[0]?.[1] ?? [255, 255, 255];
  const t = (hour - before[0]) / (after[0] - before[0]);
  const mix = (i: 0 | 1 | 2): number => Math.round(before[1][i] + (after[1][i] - before[1][i]) * t);
  return [mix(0), mix(1), mix(2)];
}

/** Postes, faróis e letreiros: do fim da tarde ao nascer do sol. */
export function areLampsLit(hour: number): boolean {
  return hour >= 17.8 || hour < 5.6;
}

/** Cada construção acende e apaga as janelas em um horário próprio, sempre o mesmo. */
export function areWindowsLit(hour: number, buildingId: number): boolean {
  const on = 17.6 + noise(buildingId, 1, 41) * 1.6;
  const off = 22 + noise(buildingId, 2, 41) * 5;
  // O fim pode passar da meia-noite.
  return hour >= on ? hour < off : hour < off - 24;
}
