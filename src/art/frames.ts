import { drawSymbols } from './icons';
import type { PixelImage } from './raster';

/** Moldura que estica pelo meio: os cantos ficam do tamanho certo em qualquer caixa. */
type Frame = PixelImage;

/** Caixa simples: contorno, uma linha de luz em cima e uma de sombra embaixo. */
function box(light: string, base: string, shade: string): Frame {
  const middle = `k${base.repeat(7)}k`;
  return drawSymbols(
    '..kkkkk..',
    `.k${light.repeat(5)}k.`,
    `k${light}${base.repeat(6)}k`,
    middle,
    middle,
    middle,
    `k${base.repeat(6)}${shade}k`,
    `.k${shade.repeat(5)}k.`,
    '..kkkkk..',
  );
}

/**
 * Caixa laqueada com filete dourado, para os contadores e avisos: luz em cima e à esquerda, sombra
 * por dentro e embaixo.
 */
const lacquer = drawSymbols(
  '..kkkkk..',
  '.kyyyyyk.',
  'kyYDDDYak',
  'kyDwwwDak',
  'kyDcccDak',
  'kyDCCCDak',
  'kYaDDDaak',
  '.kaaaaak.',
  '..kkkkk..',
);

/** Tons de um botão: brilho, luz, base, sombra e a beirada de baixo. */
type Tones = readonly [shine: string, light: string, base: string, shade: string, deep: string];

/** Botão com volume: a borda de baixo é mais grossa e some quando ele afunda. */
function key([shine, light, base, shade, deep]: Tones, isPressed = false): Frame {
  const row = (left: string, middle: string, right: string): string =>
    `k${left}${middle.repeat(5)}${right}k`;
  const edge = '.kkkkkkk.';
  const face = row(light, base, shade);
  return isPressed
    ? drawSymbols(
        '.........',
        edge,
        row(deep, deep, deep),
        row(shade, shade, base),
        face,
        face,
        face,
        face,
        row(base, light, base),
        edge,
      )
    : drawSymbols(
        edge,
        row(light, shine, light),
        row(shine, light, shade),
        face,
        face,
        face,
        face,
        row(shade, shade, shade),
        row(deep, deep, deep),
        edge,
      );
}

/** Tons de botão, nas letras de `icons.ts`; a base é a cor de `--fill` no CSS. */
const KEYS: Readonly<Record<string, Tones>> = {
  plain: ['w', 'w', 'w', 'C', 't'],
  primary: ['w', 'n', 'n', 'N', 'M'],
  danger: ['p', 'd', 'd', 'r', 'R'],
  selected: ['w', 'w', 'y', 'Y', 'a'],
  unavailable: ['c', 'c', 'C', 't', 'o'],
  locked: ['w', 'm', 's', 'S', 'S'],
};

const keyFrames = Object.fromEntries(
  Object.entries(KEYS).flatMap(([name, tones]) => [
    [`key-${name}`, key(tones)],
    [`key-${name}-pressed`, key(tones, true)],
  ]),
);

/** Molduras da interface. Cada uma vira a variável CSS `--frame-<nome>`. */
export const FRAMES: Readonly<Record<string, Frame>> = {
  /** Janelas e painéis: madeira chanfrada, com cantoneiras douradas. */
  panel: drawSymbols(
    '..kkkkkkk..',
    '.kyyoooyyk.',
    'kywYOOOYwak',
    'kyYkkkkkYak',
    'koOkCCCkODk',
    'koOkCccwODk',
    'koOkCccwODk',
    'kyYkwwwkYak',
    'kawYOOOYwak',
    '.kaaDDDaak.',
    '..kkkkkkk..',
  ),
  /** Placa de madeira escura dos títulos. */
  plaque: drawSymbols(
    '..kkkkk..',
    '.kyoooyk.',
    'kyaOOOyak',
    'koOOOOODk',
    'koOOOOODk',
    'koOOOOODk',
    'kyaOOOyak',
    '.kyDDDyk.',
    '..kkkkk..',
  ),
  'box-cream': lacquer,
  'box-white': box('w', 'w', 'm'),
  'box-yellow': box('w', 'y', 'Y'),
  'box-gray': box('m', 's', 'S'),
  bar: drawSymbols('.k.', 'kwk', '.k.'),
  badge: drawSymbols('.k.', 'kYk', '.k.'),
  /** Tecla do teclado, com a letra em cima. Corte: 2 pixels, e 3 embaixo. */
  keycap: drawSymbols('.kkk.', 'kgggk', 'kgggk', 'kbbbk', 'kbbbk', '.kkk.'),
  ...keyFrames,
};
