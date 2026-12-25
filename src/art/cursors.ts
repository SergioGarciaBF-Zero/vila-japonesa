import { drawSymbols } from './icons';
import type { PixelImage } from './raster';

export interface Cursor {
  readonly image: PixelImage;
  /** Pixel do desenho que aponta: é ali que o clique acontece. */
  readonly hotspot: readonly [x: number, y: number];
}

/** Lado máximo dos desenhos. Acima de 32 pixels na tela, o navegador pode recusar o cursor. */
export const MAX_CURSOR_SIZE = 16;

/** Ponteiros do mouse. Cada um vira a variável CSS `--cursor-<nome>`. */
export const CURSORS = {
  arrow: {
    hotspot: [0, 0],
    image: drawSymbols(
      'kk..........',
      'kwk.........',
      'kwyk........',
      'kwyyk.......',
      'kwyyyk......',
      'kwyyyyk.....',
      'kwyyyyyk....',
      'kwyyyyyyk...',
      'kwyyyyyyYk..',
      'kwyyyyYYYak.',
      'kwyyyYkkkkkk',
      'kwykyYk.....',
      'kyk.kyYk....',
      'kk..kyYk....',
      '.....kYak...',
      '.....kkkk...',
    ),
  },
  /** Luva apontando: em cima de algo que dá para clicar. */
  hand: {
    hotspot: [5, 0],
    image: drawSymbols(
      '....kk........',
      '...kwwk.......',
      '...kwwk.......',
      '...kwwk.......',
      '...kwwkkk.....',
      '...kwwkwwkkk..',
      '.kkkwwkwwkwwk.',
      'kwwkwwwwwwwwmk',
      'kwwwwwwwwwwwmk',
      '.kwwwwwwwwwwmk',
      '..kwwwwwwwwwmk',
      '..kwwwwwwwwmk.',
      '...kwwwwwwmmk.',
      '...kkkkkkkkkk.',
      '...kdrrrrrrRk.',
      '...kkkkkkkkkk.',
    ),
  },
  /** Luva fechada: arrastando o mapa. */
  grab: {
    hotspot: [7, 5],
    image: drawSymbols(
      '...kkkkkkk....',
      '..kwwkwwkwkkk.',
      '..kwwkwwkwwkwk',
      '.kkwwkwwkwwkwk',
      'kwkwwwwwwwwwmk',
      'kwwwwwwwwwwwmk',
      '.kwwwwwwwwwwmk',
      '..kwwwwwwwwmk.',
      '...kwwwwwwmmk.',
      '...kkkkkkkkkk.',
      '...kdrrrrrrRk.',
      '...kkkkkkkkkk.',
    ),
  },
  blocked: {
    hotspot: [5, 5],
    image: drawSymbols(
      '...kkkkk...',
      '..kdddrrk..',
      '.kddwwwrrk.',
      'kdrrrwwwrrk',
      'kdwrrrwwwrk',
      'kdwwrrrwwrk',
      'krwwwrrrwrk',
      'krrwwwrrrRk',
      '.krrwwwrRk.',
      '..krrrRRk..',
      '...kkkkk...',
    ),
  },
} as const satisfies Record<string, Cursor>;
