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

/** Botão com relevo: a borda de baixo é mais grossa e some quando ele afunda. */
function key(light: string, base: string, shade: string, isPressed = false): Frame {
  const row = (symbol: string): string => `k${symbol.repeat(7)}k`;
  const edge = '.kkkkkkk.';
  return isPressed
    ? drawSymbols(
        '.........',
        edge,
        row(shade),
        row(base),
        row(base),
        row(base),
        row(base),
        row(base),
        row(base),
        edge,
      )
    : drawSymbols(
        edge,
        row(light),
        row(base),
        row(base),
        row(base),
        row(base),
        row(base),
        row(shade),
        row(shade),
        edge,
      );
}

/** Tons de botão: luz, base e sombra, nas letras de `icons.ts`. */
const KEYS = {
  plain: 'wwt',
  primary: 'wnN',
  danger: 'pdr',
  selected: 'wyY',
  unavailable: 'cCt',
  locked: 'msS',
} as const;

const keyFrames = Object.fromEntries(
  Object.entries(KEYS).flatMap(([name, [light = '', base = '', shade = '']]) => [
    [`key-${name}`, key(light, base, shade)],
    [`key-${name}-pressed`, key(light, base, shade, true)],
  ]),
);

/** Molduras da interface. Cada uma vira a variável CSS `--frame-<nome>`. */
export const FRAMES: Readonly<Record<string, Frame>> = {
  /** Janelas e painéis: madeira em volta, creme por dentro. */
  panel: drawSymbols(
    '..kkkkkkk..',
    '.kooooooOk.',
    'koOOOOOOODk',
    'koOCCCCCODk',
    'koOcccccODk',
    'koOcccccODk',
    'koOcccccODk',
    'koOcccccODk',
    'kOOOOOOOODk',
    '.kDDDDDDDk.',
    '..kkkkkkk..',
  ),
  'box-cream': box('w', 'c', 'C'),
  'box-white': box('w', 'w', 'm'),
  'box-yellow': box('w', 'y', 'Y'),
  'box-gray': box('m', 's', 'S'),
  bar: drawSymbols('.k.', 'kwk', '.k.'),
  badge: drawSymbols('.k.', 'kYk', '.k.'),
  /** Tecla do teclado, com a letra em cima. Corte: 2 pixels, e 3 embaixo. */
  keycap: drawSymbols('.kkk.', 'kgggk', 'kgggk', 'kbbbk', 'kbbbk', '.kkk.'),
  ...keyFrames,
};
