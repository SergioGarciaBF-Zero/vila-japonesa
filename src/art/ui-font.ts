/**
 * Desenho das letras da interface. `npm run font` transforma isto em src/assets/pixel.woff.
 *
 * Maiúsculas e números têm 7 pixels de altura; minúsculas, 5. As linhas vêm de cima para
 * baixo e terminam na linha de base, exceto as letras de DESCENDERS, que descem mais 2.
 */
const LETTERS: Readonly<Record<string, string>> = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '#### #... #... ###. #... #... ####',
  F: '#### #... #... ###. #... #... #...',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '### .#. .#. .#. .#. .#. ###',
  J: '..## ...# ...# ...# ...# #..# .##.',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#... #... #... #... #... #... ####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...# #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
  a: '.##. ...# .### #..# .###',
  b: '#... #... ###. #..# #..# #..# ###.',
  c: '.### #... #... #... .###',
  d: '...# ...# .### #..# #..# #..# .###',
  e: '.##. #..# #### #... .###',
  f: '.## #.. ### #.. #.. #.. #..',
  h: '#... #... ###. #..# #..# #..# #..#',
  i: '# . # # # # #',
  k: '#... #... #..# #.#. ##.. #.#. #..#',
  l: '#. #. #. #. #. #. .#',
  m: '####. #.#.# #.#.# #.#.# #.#.#',
  n: '###. #..# #..# #..# #..#',
  o: '.##. #..# #..# #..# .##.',
  r: '#.# ##. #.. #.. #..',
  s: '.### #... .##. ...# ###.',
  t: '.#. .#. ### .#. .#. .#. .##',
  u: '#..# #..# #..# #..# .###',
  v: '#...# #...# #...# .#.#. ..#..',
  w: '#...# #...# #.#.# #.#.# .#.#.',
  x: '#..# #..# .##. #..# #..#',
  z: '#### ...# .##. #... ####',
  0: '.##. #..# #..# #..# #..# #..# .##.',
  1: '..#. .##. ..#. ..#. ..#. ..#. .###',
  2: '.##. #..# ...# ..#. .#.. #... ####',
  3: '###. ...# ...# .##. ...# ...# ###.',
  4: '#..# #..# #..# #### ...# ...# ...#',
  5: '#### #... ###. ...# ...# #..# .##.',
  6: '.##. #... #... ###. #..# #..# .##.',
  7: '#### ...# ...# ..#. ..#. .#.. .#..',
  8: '.##. #..# #..# .##. #..# #..# .##.',
  9: '.##. #..# #..# .### ...# ...# .##.',
  '.': '#',
  ':': '# . . #',
  '·': '# . .',
  '…': '#.#.#',
  '!': '# # # # # . #',
  '?': '.##. #..# ...# ..#. .#.. .... .#..',
  "'": '# # . . . . .',
  '"': '#.# #.# ... ... ... ... ...',
  '“': '#.# #.# ... ... ... ... ...',
  '”': '#.# #.# ... ... ... ... ...',
  '(': '.# #. #. #. #. #. .#',
  ')': '#. .# .# .# .# .# #.',
  '[': '## #. #. #. #. #. ##',
  ']': '## .# .# .# .# .# ##',
  '{': '.## .#. .#. #.. .#. .#. .##',
  '}': '##. .#. .#. ..# .#. .#. ##.',
  '%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
  '+': '..#.. ..#.. ##### ..#.. ..#..',
  '-': '### ... ...',
  '–': '#### .... ....',
  '—': '###### ...... ......',
  '=': '#### .... #### ....',
  '<': '..# .#. #.. .#. ..#',
  '>': '#.. .#. ..# .#. #..',
  '/': '..# ..# .#. .#. .#. #.. #..',
  '\\': '#.. #.. .#. .#. .#. ..# ..#',
  '*': '#.# .#. #.# ... ... ...',
  '×': '#...# .#.#. ..#.. .#.#. #...#',
  '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
  '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#',
  '@': '.###. #...# #.### #.#.# #.### #.... .###.',
  $: '..#.. .#### #.#.. .###. ..#.# ####. ..#..',
  _: '####',
  '|': '# # # # # # #',
  '★': '...#... ..###.. ####### .#####. ..###.. .##.##. .#...#.',
  // Bases dos acentos.
  ı: '# # # # #',
};

/** Letras que descem 2 pixels abaixo da linha de base. */
const DESCENDERS: Readonly<Record<string, string>> = {
  g: '.### #..# #..# #..# .### ...# .##.',
  j: '.# .. .# .# .# .# .# .# #.',
  p: '###. #..# #..# #..# ###. #... #...',
  q: '.### #..# #..# #..# .### ...# ...#',
  y: '#..# #..# #..# #..# .### ...# .##.',
  ',': '.# .# #.',
  ';': '.# .. .. .# .# #.',
};
const DESCENT = 2;

const MARKS = {
  acute: '.# #.',
  grave: '#. .#',
  circumflex: '.#. #.#',
  tilde: '.#..# #.##.',
  dots: '#.#',
} as const;

const ACCENTED: readonly (readonly [keyof typeof MARKS, bases: string, results: string])[] = [
  ['acute', 'AEIOUaeıou', 'ÁÉÍÓÚáéíóú'],
  ['grave', 'Aa', 'Àà'],
  ['circumflex', 'AEOaeo', 'ÂÊÔâêô'],
  ['tilde', 'ANOano', 'ÃÑÕãñõ'],
  ['dots', 'Uu', 'Üü'],
];

export interface Glyph {
  /** Largura até a próxima letra, já com o espaço entre elas. */
  readonly advance: number;
  /** Pixels cheios. `y` cresce para cima; 0 é a linha logo acima da linha de base. */
  readonly pixels: readonly (readonly [x: number, y: number])[];
}

/** Pixels acima e abaixo da linha de base; a soma é o tamanho da fonte. */
export const FONT_ASCENT = 10;
export const FONT_DESCENT = 2;

function parse(rows: string, bottom: number, left = 0): (readonly [number, number])[] {
  const lines = rows.split(' ');
  return lines.flatMap((line, i) =>
    [...line].flatMap((cell, x) =>
      cell === '#' ? [[left + x, bottom + lines.length - 1 - i] as const] : [],
    ),
  );
}

const widthOf = (rows: string): number => rows.split(' ')[0]?.length ?? 0;

function createGlyphs(): ReadonlyMap<string, Glyph> {
  const glyphs = new Map<string, Glyph>();
  for (const space of [' ', '\u00a0']) glyphs.set(space, { advance: 4, pixels: [] });
  for (const [symbol, rows] of Object.entries(LETTERS)) {
    // O sinal de mais e o xis ficam na altura do meio dos números.
    const bottom = '+×=<>'.includes(symbol) || '-–—'.includes(symbol) ? 1 : 0;
    glyphs.set(symbol, { advance: widthOf(rows) + 1, pixels: parse(rows, bottom) });
  }
  for (const [symbol, rows] of Object.entries(DESCENDERS)) {
    glyphs.set(symbol, { advance: widthOf(rows) + 1, pixels: parse(rows, -DESCENT) });
  }
  for (const [mark, bases, results] of ACCENTED) {
    [...bases].forEach((base, i) => {
      const letter = glyphs.get(base);
      const result = [...results][i];
      if (!letter || !result) return;
      const width = letter.advance - 1;
      const markWidth = widthOf(MARKS[mark]);
      // Acento mais largo que a letra, como em "í", empurra a letra para o lado.
      const shift = Math.max(0, Math.floor((markWidth - width) / 2));
      const left = Math.max(0, Math.ceil((width - markWidth) / 2));
      const top = Math.max(...letter.pixels.map(([, y]) => y));
      glyphs.set(result, {
        advance: Math.max(width, markWidth) + 1,
        pixels: [
          ...letter.pixels.map(([x, y]) => [x + shift, y] as const),
          ...parse(MARKS[mark], top + 2, left),
        ],
      });
    });
  }
  for (const [base, result] of [
    ['C', 'Ç'],
    ['c', 'ç'],
  ] as const) {
    const letter = glyphs.get(base);
    if (letter) {
      glyphs.set(result, { ...letter, pixels: [...letter.pixels, ...parse('.# #.', -2, 1)] });
    }
  }
  return glyphs;
}

export const UI_GLYPHS = createGlyphs();
