import { colorIndex, type PixelImage } from './raster';

/** Folga em volta do desenho: uma linha branca e, por fora dela, uma escura. */
export const OUTLINE_MARGIN = 2;

/**
 * Contorno por fora de um desenho inteiro, com `OUTLINE_MARGIN` pixels a mais de cada lado.
 * Os vãos fechados, como os de uma cerca ou de um arco, ficam sem linha.
 */
export function silhouetteOutline(
  innerWidth: number,
  innerHeight: number,
  isOpaque: (x: number, y: number) => boolean,
): PixelImage {
  const width = innerWidth + OUTLINE_MARGIN * 2;
  const height = innerHeight + OUTLINE_MARGIN * 2;
  const isFilled = (x: number, y: number): boolean => {
    const left = x - OUTLINE_MARGIN;
    const top = y - OUTLINE_MARGIN;
    return left >= 0 && top >= 0 && left < innerWidth && top < innerHeight && isOpaque(left, top);
  };
  const neighbors = (i: number): number[] => {
    const x = i % width;
    return [
      ...(x > 0 ? [i - 1] : []),
      ...(x < width - 1 ? [i + 1] : []),
      ...(i >= width ? [i - width] : []),
      ...(i < width * (height - 1) ? [i + width] : []),
    ];
  };

  // Anda pelo vazio a partir do canto, que está sempre livre, e anota onde encosta no desenho.
  const outside = new Uint8Array(width * height);
  outside[0] = 1;
  const queue = [0];
  const line = new Set<number>();
  for (const i of queue) {
    for (const next of neighbors(i)) {
      if (outside[next]) continue;
      if (isFilled(next % width, Math.floor(next / width))) {
        line.add(i);
      } else {
        outside[next] = 1;
        queue.push(next);
      }
    }
  }

  const data = new Uint8Array(width * height);
  const white = colorIndex('white');
  const ink = colorIndex('ink');
  for (const i of line) {
    data[i] = white;
    for (const next of neighbors(i)) if (outside[next] && !line.has(next)) data[next] = ink;
  }
  return { width, height, data };
}
