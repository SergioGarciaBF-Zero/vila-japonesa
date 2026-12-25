import type { ColorName } from './palette';
import { colorIndex, type PixelImage } from './raster';

/** Só o que aparece em ganhos como "+$1.200" e "+12 XP". Quase tudo tem até 6 linhas de altura; o cifrão, 7. */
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
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '.': ['0', '0', '0', '0', '0', '1'],
  X: ['1001', '1001', '0110', '0110', '1001', '1001'],
  P: ['1110', '1001', '1001', '1110', '1000', '1000'],
  ' ': ['0', '0', '0', '0', '0', '0'],
};

const MIN_HEIGHT = 6;

/** Escreve um texto curto com contorno escuro. Letras fora da lista viram espaço. */
export function pixelText(text: string, color: ColorName): PixelImage {
  const glyphs = [...text].map((symbol) => GLYPHS[symbol] ?? ['0', '0', '0', '0', '0']);
  const width = glyphs.reduce((sum, rows) => sum + (rows[0]?.length ?? 0) + 1, 1);
  const lines = Math.max(MIN_HEIGHT, ...glyphs.map((rows) => rows.length));
  const height = lines + 2;
  const data = new Uint8Array(width * height);
  const ink = colorIndex('ink');
  const fill = colorIndex(color);
  const plot = (visit: (x: number, y: number) => void): void => {
    let left = 1;
    for (const rows of glyphs) {
      const top = 1 + lines - rows.length;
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

export interface TextLine {
  readonly text: string;
  readonly color: ColorName;
}

/**
 * Linhas de texto centralizadas em uma plaquinha escura, para qualquer cor ser legível sobre
 * qualquer chão: o verde do dinheiro, por exemplo, é o mesmo da grama.
 */
export function textPlate(lines: readonly TextLine[]): PixelImage {
  const images = lines.map(({ text, color }) => pixelText(text, color));
  const width = Math.max(...images.map((image) => image.width)) + 4;
  const height = images.reduce((sum, image) => sum + image.height, 2);
  const data = new Uint8Array(width * height).fill(colorIndex('ink'));
  for (const corner of [0, width - 1, width * (height - 1), width * height - 1]) data[corner] = 0;
  let top = 1;
  for (const image of images) {
    const left = (width - image.width) >> 1;
    image.data.forEach((color, i) => {
      if (color === 0) return;
      data[(top + Math.floor(i / image.width)) * width + left + (i % image.width)] = color;
    });
    top += image.height;
  }
  return { width, height, data };
}
