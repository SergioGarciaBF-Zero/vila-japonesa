import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';

/** Números de 6 linhas e letras de 5, alinhados embaixo: só o que aparece em números abreviados como "+1,2 mil". */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['0110', '1001', '1001', '1001', '1001', '0110'],
  '1': ['01', '11', '01', '01', '01', '01'],
  '2': ['1110', '0001', '0001', '0110', '1000', '1111'],
  '3': ['1110', '0001', '0110', '0001', '0001', '1110'],
  '4': ['1001', '1001', '1001', '1111', '0001', '0001'],
  '5': ['1111', '1000', '1110', '0001', '0001', '1110'],
  '6': ['0110', '1000', '1110', '1001', '1001', '0110'],
  '7': ['1111', '0001', '0010', '0010', '0100', '0100'],
  '8': ['0110', '1001', '0110', '1001', '1001', '0110'],
  '9': ['0110', '1001', '1001', '0111', '0001', '0110'],
  '+': ['000', '010', '111', '010', '000'],
  ',': ['0', '0', '0', '1', '1'],
  ' ': ['0', '0', '0', '0', '0'],
  a: ['000', '110', '011', '101', '111'],
  b: ['100', '110', '101', '101', '110'],
  c: ['000', '011', '100', '100', '011'],
  e: ['000', '111', '111', '100', '011'],
  i: ['1', '0', '1', '1', '1'],
  l: ['1', '1', '1', '1', '1'],
  m: ['00000', '11110', '10101', '10101', '10101'],
  n: ['000', '110', '101', '101', '101'],
  o: ['000', '111', '101', '101', '111'],
  q: ['000', '111', '101', '111', '001'],
  r: ['00', '11', '10', '10', '10'],
  s: ['000', '011', '110', '011', '110'],
  t: ['10', '11', '10', '10', '11'],
  u: ['000', '101', '101', '101', '111'],
  x: ['000', '101', '010', '010', '101'],
};

const GLYPH_HEIGHT = 6;

/** Escreve um texto curto com contorno escuro. Letras fora da lista viram espaço. */
export function pixelText(text: string, color: ColorName): PixelImage {
  const glyphs = [...text].map((symbol) => GLYPHS[symbol] ?? ['0', '0', '0', '0', '0']);
  const width = glyphs.reduce((sum, rows) => sum + (rows[0]?.length ?? 0) + 1, 1);
  const height = GLYPH_HEIGHT + 2;
  const data = new Uint8Array(width * height);
  const ink = colorIndex('ink');
  const fill = colorIndex(color);
  const plot = (visit: (x: number, y: number) => void): void => {
    let left = 1;
    for (const rows of glyphs) {
      const top = 1 + GLYPH_HEIGHT - rows.length;
      rows.forEach((row, y) => {
        [...row].forEach((bit, x) => {
          if (bit === '1') visit(left + x, top + y);
        });
      });
      left += (rows[0]?.length ?? 0) + 1;
    }
  };
  plot((x, y) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) data[(y + dy) * width + x + dx] = ink;
    }
  });
  plot((x, y) => {
    data[y * width + x] = fill;
  });
  return { width, height, data };
}
