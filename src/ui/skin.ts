import { CURSORS, MAX_CURSOR_SIZE, type Cursor } from '../art/cursors';
import { FRAMES } from '../art/frames';
import { colorHex, type PixelImage } from '../art/raster';

/** Tamanho desejado, em pixels CSS, de um pixel desenhado da interface. */
const TARGET_UNIT = 1.5;
/** Lado menor da tela, em pixels CSS, a partir do qual a interface cresce. */
const LARGE_SCREEN = 1067;

/**
 * Quantos pixels do aparelho formam um pixel da interface. É sempre um número inteiro, para
 * letras e molduras ficarem nítidas. `textScale` é o ajuste de texto do navegador (1 = normal).
 */
export function pixelScale(dpr: number, width: number, height: number, textScale = 1): number {
  const growth = Math.max(textScale, Math.min(width, height) / LARGE_SCREEN);
  return Math.max(1, Math.round(TARGET_UNIT * dpr * growth));
}

/** Desenha a moldura já ampliada: assim o navegador não precisa esticar os cantos. */
function frameUrl(image: PixelImage, scale: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Este navegador não oferece suporte a Canvas 2D.');
  image.data.forEach((value, i) => {
    const color = colorHex(value);
    if (!color) return;
    context.fillStyle = color;
    context.fillRect((i % image.width) * scale, Math.floor(i / image.width) * scale, scale, scale);
  });
  return canvas.toDataURL();
}

/** Molduras da primeira tela. As outras esperam, para o jogo abrir mais rápido. */
const FIRST_FRAMES = new Set([
  'panel',
  'bar',
  'plaque',
  'badge',
  'keycap',
  'box-cream',
  'box-yellow',
  'key-plain',
  'key-primary',
  'key-selected',
]);
const LATER_MS = 300;

/** Tamanho máximo de um cursor, em pixels CSS: maior que isso, o navegador o troca perto da borda. */
const CURSOR_LIMIT = 32;

/** Cursor na mesma medida da interface, ou um pouco menor onde ele passaria do limite. */
function installCursors(root: HTMLElement, unit: number, dpr: number): void {
  const pixels = Math.max(1, Math.min(unit, Math.floor((CURSOR_LIMIT * dpr) / MAX_CURSOR_SIZE)));
  for (const [name, { image, hotspot }] of Object.entries<Cursor>(CURSORS)) {
    const [x, y] = hotspot.map((value) => Math.round((value * pixels) / dpr));
    const url = `url(${frameUrl(image, pixels)})`;
    // A densidade evita que o navegador estique o desenho em telas de alta resolução.
    const picture = dpr === 1 ? url : `image-set(${url} ${dpr}x)`;
    root.style.setProperty(`--cursor-${name}`, `${picture} ${x} ${y}`);
  }
}

let cursorDpr = 0;
let scale = 0;
/** Mantém as molduras decodificadas; sem isso, um botão piscaria ao ser apertado pela primeira vez. */
const preloaded = new Map<string, HTMLImageElement>();

/**
 * Ampliação inteira, em pixels do aparelho, para um desenho caber em `width` x `height`
 * pixels da interface. Nunca fica maior que os outros desenhos da interface.
 */
export function fitScale(image: { width: number; height: number }, width: number, height: number) {
  const fit = Math.min((width * scale) / image.width, (height * scale) / image.height);
  return Math.max(1, Math.min(scale, Math.floor(fit)));
}

/** Medida em pixels CSS convertida para pixels da interface. */
export function toUnits(css: number): number {
  return (css * window.devicePixelRatio) / Math.max(1, scale);
}

/** Prepara cursores, molduras e o tamanho do pixel no CSS, e refaz tudo se a tela mudar. */
export function installSkin(): void {
  const root = document.documentElement;
  const update = (): void => {
    const dpr = window.devicePixelRatio;
    const textScale = Number.parseFloat(getComputedStyle(root).fontSize) / 16;
    const next = pixelScale(dpr, window.innerWidth, window.innerHeight, textScale);
    // A folga mínima evita que o navegador arredonde bordas para um pixel a menos.
    root.style.setProperty('--px', `${(next + 0.002) / dpr}px`);
    if (next !== scale || dpr !== cursorDpr) installCursors(root, next, dpr);
    cursorDpr = dpr;
    if (next === scale) return;
    scale = next;
    root.style.setProperty('--scale', String(next));
    const install = (name: string, image: PixelImage): void => {
      const url = frameUrl(image, next);
      root.style.setProperty(`--frame-${name}`, `url(${url})`);
      const picture = new Image();
      picture.src = url;
      preloaded.set(name, picture);
    };
    for (const [name, image] of Object.entries(FRAMES)) {
      if (FIRST_FRAMES.has(name)) {
        install(name, image);
        continue;
      }
      window.setTimeout(() => {
        // A tela pode ter mudado de novo enquanto esta moldura esperava.
        if (scale === next) install(name, image);
      }, LATER_MS);
    }
  };
  update();
  window.addEventListener('resize', update);
}
