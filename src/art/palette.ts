/** As 32 cores do jogo. Nenhum pixel do mundo ou da interface usa cor fora desta lista. */
export const PALETTE = {
  ink: '#3a2a44',
  white: '#fffdf5',
  mist: '#d7deec',
  steel: '#a4aec8',
  slate: '#6d7397',
  creamLight: '#fff0c9',
  cream: '#efcf98',
  tan: '#c99f6b',
  woodLight: '#d08d52',
  wood: '#a5643c',
  woodDark: '#713f33',
  yellowLight: '#ffe46b',
  yellow: '#fbb93a',
  amber: '#dc8428',
  orangeLight: '#ffa45a',
  orange: '#f2742f',
  redLight: '#ff7f6b',
  red: '#dd4146',
  redDark: '#9c2c48',
  pinkLight: '#ffbdd3',
  pink: '#ef7fae',
  purpleLight: '#c79cf5',
  purple: '#9463d4',
  purpleDark: '#5f3f99',
  skyLight: '#a5e6ff',
  blue: '#46a6ee',
  blueDark: '#2c65b5',
  tealLight: '#6fe3d2',
  teal: '#25b0b4',
  greenLight: '#9bd955',
  green: '#6cbf45',
  greenDark: '#3a8a47',
} as const;

export type ColorName = keyof typeof PALETTE;

/** Tons de um material: luz, base e sombra. */
export type Ramp = readonly [light: ColorName, base: ColorName, shade: ColorName];

export const MATERIALS = {
  white: ['white', 'mist', 'steel'],
  gray: ['mist', 'steel', 'slate'],
  dark: ['slate', 'purpleDark', 'ink'],
  cream: ['creamLight', 'cream', 'tan'],
  sand: ['creamLight', 'cream', 'tan'],
  wood: ['woodLight', 'wood', 'woodDark'],
  straw: ['yellowLight', 'yellow', 'amber'],
  yellow: ['yellowLight', 'yellow', 'amber'],
  orange: ['orangeLight', 'orange', 'red'],
  red: ['redLight', 'red', 'redDark'],
  pink: ['pinkLight', 'pink', 'purple'],
  purple: ['purpleLight', 'purple', 'purpleDark'],
  blue: ['skyLight', 'blue', 'blueDark'],
  teal: ['tealLight', 'teal', 'blueDark'],
  green: ['greenLight', 'green', 'greenDark'],
  leaf: ['greenLight', 'green', 'greenDark'],
  pine: ['green', 'greenDark', 'greenDark'],
  sakura: ['white', 'pinkLight', 'pink'],
  vermilion: ['orange', 'red', 'redDark'],
  indigo: ['blue', 'blueDark', 'purpleDark'],
  tile: ['steel', 'slate', 'purpleDark'],
  copper: ['tealLight', 'teal', 'greenDark'],
  clay: ['orangeLight', 'amber', 'woodDark'],
  thatch: ['cream', 'tan', 'wood'],
} as const satisfies Record<string, Ramp>;

export type MaterialName = keyof typeof MATERIALS;

export function isMaterialName(value: unknown): value is MaterialName {
  return typeof value === 'string' && Object.hasOwn(MATERIALS, value);
}
