import { puffImage } from '../art/critters';
import type { ColorName } from '../art/palette';
import { pixelText } from '../art/pixel-font';
import { toCanvas } from '../art/sprites';
import type { Point } from '../iso/coords';

type DrawImage = (image: HTMLCanvasElement, x: number, y: number) => void;

interface Effect {
  readonly start: number;
  readonly duration: number;
  /** `t` vai de 0 a 1. */
  draw(drawImage: DrawImage, t: number): void;
}

const FLOAT_MS = 1200;
const PUFF_MS = 450;

const puffs = new Map<string, HTMLCanvasElement>();
/** Nuvem de fumaça de `size` 0 a 3, guardada em cache. */
export function puff(size: number, color: ColorName): HTMLCanvasElement {
  const key = `${size}${color}`;
  const image = puffs.get(key) ?? toCanvas(puffImage(size as 0 | 1 | 2 | 3, color));
  puffs.set(key, image);
  return image;
}

/** Efeitos rápidos que respondem a uma ação. Posições em pixels do mundo. */
/** Uma linha de texto que sobe, como "+42". */
export interface FloatLine {
  readonly text: string;
  readonly color: ColorName;
}

export function createEffects(): {
  /** Linhas de texto que sobem juntas e somem, uma embaixo da outra. */
  float(position: Point, lines: readonly FloatLine[], now: number): void;
  /** Nuvens que se abrem em volta da base de uma área. */
  burst(points: readonly Point[], color: ColorName, now: number): void;
  isActive(now: number): boolean;
  draw(drawImage: DrawImage, now: number): void;
} {
  let effects: Effect[] = [];
  return {
    float(position, lines, now) {
      const images = lines.map(({ text, color }) => toCanvas(pixelText(text, color)));
      effects.push({
        start: now,
        duration: FLOAT_MS,
        draw(drawImage, t) {
          // Sobe rápido e para, para dar tempo de ler.
          const rise = Math.round(16 * (1 - (1 - t) ** 3));
          let y = position.y - rise;
          for (const image of images) {
            drawImage(image, position.x - Math.floor(image.width / 2), y);
            y += image.height;
          }
        },
      });
    },
    burst(points, color, now) {
      effects.push({
        start: now,
        duration: PUFF_MS,
        draw(drawImage, t) {
          const image = puff(Math.min(3, Math.floor(t * 4)), color);
          for (const { x, y } of points) {
            drawImage(image, x - (image.width >> 1), y - (image.height >> 1) - Math.round(t * 5));
          }
        },
      });
    },
    isActive(now) {
      effects = effects.filter(({ start, duration }) => now - start < duration);
      return effects.length > 0;
    },
    draw(drawImage, now) {
      for (const { start, duration, draw } of effects) {
        const t = (now - start) / duration;
        if (t >= 0 && t < 1) draw(drawImage, t);
      }
    },
  };
}
