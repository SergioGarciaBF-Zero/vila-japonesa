import type { BuildingSprite } from '../art/sprites';

/*
 * A luz não é arte: como a luz do dia, ela usa queda contínua, fora da paleta. Os pixels dos
 * sprites não mudam, só o quanto aparecem.
 */

/** Folga em volta do sprite para o que ele ilumina. */
export const SPILL_PAD = 52;
/** Folga do brilho junto de janelas e lâmpadas. */
export const BLOOM = 6;

/** Cores multiplicadas pela própria opacidade, para borrar sem escurecer as beiras. */
interface Buffer {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
}

const createBuffer = (width: number, height: number): Buffer => ({
  width,
  height,
  data: new Float32Array(width * height * 4),
});

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível criar as luzes.');
  return [canvas, context] as const;
}

function readLights(lights: HTMLCanvasElement, pad: number): Buffer {
  const [, context] = createCanvas(lights.width, lights.height);
  context.drawImage(lights, 0, 0);
  const { data } = context.getImageData(0, 0, lights.width, lights.height);
  const buffer = createBuffer(lights.width + pad * 2, lights.height + pad * 2);
  for (let y = 0; y < lights.height; y++) {
    for (let x = 0; x < lights.width; x++) {
      const from = (y * lights.width + x) * 4;
      const alpha = (data[from + 3] ?? 0) / 255;
      if (!alpha) continue;
      const to = ((y + pad) * buffer.width + x + pad) * 4;
      for (let c = 0; c < 3; c++) buffer.data[to + c] = ((data[from + c] ?? 0) / 255) * alpha;
      buffer.data[to + 3] = alpha;
    }
  }
  return buffer;
}

/** Três médias móveis seguidas, nas duas direções: quase um borrão gaussiano. */
function blur({ width, height, data }: Buffer, radius: number): Buffer {
  let source = data.slice();
  let target = new Float32Array(data.length);
  const pass = (lines: number, length: number, lineStep: number, step: number): void => {
    for (let line = 0; line < lines; line++) {
      for (let c = 0; c < 4; c++) {
        const start = line * lineStep + c;
        let sum = 0;
        for (let i = 0; i < radius; i++) sum += source[start + i * step] ?? 0;
        for (let i = 0; i < length; i++) {
          if (i + radius < length) sum += source[start + (i + radius) * step] ?? 0;
          if (i > radius) sum -= source[start + (i - radius - 1) * step] ?? 0;
          target[start + i * step] = sum / (radius * 2 + 1);
        }
      }
    }
    [source, target] = [target, source];
  };
  for (let n = 0; n < 3; n++) {
    pass(height, width, width * 4, 4);
    pass(width, height, 4, width * 4);
  }
  return { width, height, data: source };
}

/** Soma uma camada de luz à outra sem estourar: quanto mais claro, menos cada uma acrescenta. */
function addLight(into: Buffer, layer: Buffer, gain: number, max: number): void {
  for (let i = 0; i < into.data.length; i += 4) {
    const alpha = layer.data[i + 3] ?? 0;
    if (alpha <= 0.0005) continue;
    const added = Math.min(max, alpha * gain);
    const scale = (added / alpha) * (1 - (into.data[i + 3] ?? 0));
    for (let c = 0; c < 4; c++) {
      into.data[i + c] = (into.data[i + c] ?? 0) + (layer.data[i + c] ?? 0) * scale;
    }
  }
}

/** `warmth` puxa as luzes amarelas para o laranja, como fogo e lâmpada antiga. */
function toCanvas({ width, height, data }: Buffer, warmth: number): HTMLCanvasElement {
  const [canvas, context] = createCanvas(width, height);
  const picture = context.createImageData(width, height);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] ?? 0;
    if (alpha <= 0.002) continue;
    const red = (data[i] ?? 0) / alpha;
    let green = (data[i + 1] ?? 0) / alpha;
    let blue = (data[i + 2] ?? 0) / alpha;
    if (red > blue) {
      green *= 1 - 0.14 * warmth;
      blue *= 1 - 0.1 * warmth;
    }
    picture.data[i] = red * 255;
    picture.data[i + 1] = green * 255;
    picture.data[i + 2] = blue * 255;
    picture.data[i + 3] = alpha * 255;
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

/**
 * O que as janelas jogam no chão: cada coluna acesa do desenho ilumina o trecho logo à frente
 * da beira do terreno, então a mancha segue as duas fachadas e a posição das janelas.
 */
function windowSpill(lights: Buffer, sprite: BuildingSprite): Buffer {
  const ground = createBuffer(lights.width, lights.height);
  const sum = [0, 0, 0, 0];
  for (let x = 0; x < lights.width; x++) {
    sum.fill(0);
    for (let y = 0; y < lights.height; y++) {
      for (let c = 0; c < 4; c++) {
        sum[c] = (sum[c] ?? 0) + (lights.data[(y * lights.width + x) * 4 + c] ?? 0);
      }
    }
    const lit = sum[3] ?? 0;
    if (!lit) continue;
    const edge = SPILL_PAD + sprite.height - Math.abs(x - SPILL_PAD - sprite.anchorX) / 2;
    const strength = Math.min(1, lit / 6);
    for (let step = -6; step < 12; step++) {
      const y = Math.round(edge) + step;
      if (y < 0 || y >= lights.height) continue;
      const alpha = strength * (step < 0 ? 1 : 1 - step / 12);
      for (let c = 0; c < 4; c++) {
        ground.data[(y * lights.width + x) * 4 + c] = ((sum[c] ?? 0) / lit) * alpha;
      }
    }
  }
  return blur(ground, 4);
}

/**
 * O clarão de um poste no chão: oval deitada como um tile, tão larga quanto as luzes dele, e
 * que some aos poucos.
 */
function postSpill(lights: Buffer, sprite: BuildingSprite, size: number): Buffer {
  const { width, height, data } = lights;
  let left = width;
  let right = 0;
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    left = Math.min(left, (i / 4) % width);
    right = Math.max(right, (i / 4) % width);
    for (let c = 0; c < 4; c++) sum[c] = (sum[c] ?? 0) + (data[i + c] ?? 0);
  }
  const ground = createBuffer(width, height);
  const lit = sum[3] ?? 0;
  if (!lit) return ground;
  const centerX = (left + right) / 2;
  const centerY = SPILL_PAD + sprite.height - size * 4;
  const reachX = Math.min(SPILL_PAD + 8, (right - left) / 2 + 30 + size * 2);
  const reachY = reachX / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const far = ((x - centerX) / reachX) ** 2 + ((y - centerY) / reachY) ** 2;
      if (far >= 1) continue;
      const alpha = (1 - far) ** 2;
      for (let c = 0; c < 4; c++) {
        ground.data[(y * width + x) * 4 + c] = ((sum[c] ?? 0) / lit) * alpha;
      }
    }
  }
  return ground;
}

const spills = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/**
 * Tudo o que um sprite ilumina em volta, do tamanho dele mais a folga. `size` é a soma dos
 * lados da área, em tiles.
 */
export function spillOf(
  sprite: BuildingSprite,
  lights: HTMLCanvasElement,
  isPost: boolean,
  size: number,
): HTMLCanvasElement {
  const known = spills.get(lights);
  if (known) return known;
  const source = readLights(lights, SPILL_PAD);
  const spill = createBuffer(source.width, source.height);
  if (isPost) {
    addLight(spill, postSpill(source, sprite, size), 0.8, 0.8);
    addLight(spill, blur(source, 6), 3, 0.6);
  } else {
    addLight(spill, windowSpill(source, sprite), 0.9, 0.55);
    addLight(spill, blur(source, 5), 1.6, 0.4);
  }
  const canvas = toCanvas(spill, 1);
  spills.set(lights, canvas);
  return canvas;
}

const blooms = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Brilho suave junto do que está aceso. */
export function bloomOf(lights: HTMLCanvasElement): HTMLCanvasElement {
  const known = blooms.get(lights);
  if (known) return known;
  const source = readLights(lights, BLOOM);
  const bloom = createBuffer(source.width, source.height);
  addLight(bloom, blur(source, 2), 0.8, 0.3);
  const canvas = toCanvas(bloom, 0.5);
  blooms.set(lights, canvas);
  return canvas;
}
