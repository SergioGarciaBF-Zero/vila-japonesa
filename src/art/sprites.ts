import type { Catalog } from '../game/catalog';
import { turnedFootprint } from '../iso/coords';
import { getBuildingDef } from '../game/catalog';
import { DETAIL_TYPES } from './details';
import { PHASES } from './detail-kit';
import { FIREWORKS_STILL, fireworkSparks } from './fireworks';
import { buildingLaunchers, buildingVents, generateBuilding, isAnimated } from './generator';
import { PLAIN_LOOK, type Look } from './looks';
import { silhouetteOutline } from './outline';
import { PALETTE } from './palette';
import { colorHex, type PixelImage, type Raster } from './raster';
import { parseArt, type BuildingArt } from './recipe';

/** Sprite de construção. A base central encosta no vértice inferior da área ocupada. */
export interface BuildingSprite {
  readonly image: HTMLCanvasElement;
  /** A mesma imagem como endereço, para usar em <img>. */
  readonly url: string;
  /** Versão quadriculada, para a prévia: deixa ver o que está atrás. */
  readonly ghost: HTMLCanvasElement;
  /** Só as janelas e lâmpadas acesas, ou `null` se nada brilha. */
  readonly lights: HTMLCanvasElement | null;
  /**
   * As luzes de um quadro da animação: todas ou, com `signsOnly`, só as dos letreiros.
   * `null` se nada brilha.
   */
  lightsAt(frame: number, signsOnly: boolean): HTMLCanvasElement | null;
  readonly width: number;
  readonly height: number;
  /** Coluna do sprite que fica sobre o vértice inferior da área. */
  readonly anchorX: number;
  /** Quadros da animação; um só enquanto os outros não ficam prontos. Alturas podem variar. */
  readonly frames: readonly HTMLCanvasElement[];
  /** De onde sai fumaça: coluna do sprite e altura acima da base. */
  readonly vents: readonly { readonly x: number; readonly up: number }[];
  /** De onde saem fogos de artifício, nas mesmas medidas. */
  readonly launchers: readonly { readonly x: number; readonly up: number }[];
  isOpaque(x: number, y: number): boolean;
}

export interface SpriteStore {
  get(defId: string, look?: Look): BuildingSprite;
  /** Começa um quadro do mapa, com um novo prazo para `forMap` gerar sprites. */
  beginFrame(): void;
  /**
   * Como `get`, mas sem travar a tela: passado o prazo do quadro, ou se a construção não está à
   * vista, devolve um canteiro no lugar do que ainda não foi gerado e pede outro quadro.
   */
  forMap(defId: string, look: Look, isInView: boolean): BuildingSprite;
  /** Gera aos poucos, nos momentos livres, os sprites do que já foi liberado até `level`. */
  warmUp(level: number): void;
  /** Canteiro de obra para uma área desse tamanho, já contando o giro. */
  construction(cols: number, rows: number): BuildingSprite;
}

/** Quanto tempo de cada quadro pode ir para gerar sprites que faltam. */
const FRAME_BUDGET_MS = 10;

/** Validação da receita, no formato que o catálogo espera. */
export function readArt(
  raw: unknown,
  footprint: readonly [number, number],
  report: (field: string, expected: string) => void,
): BuildingArt {
  return parseArt(raw, footprint, DETAIL_TYPES, report);
}

function createCanvas(
  width: number,
  height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível criar um sprite.');
  return [canvas, context];
}

/** Cores no formato de memória do canvas (RGBA em bytes). */
const RGBA = Array.from({ length: Object.keys(PALETTE).length + 1 }, (_, index) => {
  const hex = colorHex(index);
  if (!hex) return [0, 0, 0, 0] as const;
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255, 255] as const;
});

/** As mesmas cores, com os 4 bytes de cada pixel em um número só: copiar fica bem mais rápido. */
const PIXELS = new Uint32Array(new Uint8Array(RGBA.flat()).buffer);

export function toCanvas(image: PixelImage): HTMLCanvasElement {
  const [canvas, context] = createCanvas(image.width, image.height);
  const picture = context.createImageData(image.width, image.height);
  const pixels = new Uint32Array(picture.data.buffer);
  for (let i = 0; i < image.data.length; i++) pixels[i] = PIXELS[image.data[i] ?? 0] ?? 0;
  context.putImageData(picture, 0, 0);
  return canvas;
}

type Opacity = (x: number, y: number) => boolean;

const opacities = new WeakMap<HTMLCanvasElement, Opacity>();
/** Diz quais pixels de uma imagem pronta estão pintados. Cada imagem é lida uma vez só. */
function opacityOf(image: HTMLCanvasElement): Opacity {
  const known = opacities.get(image);
  if (known) return known;
  const { width, height } = image;
  const context = image.getContext('2d');
  if (!context) throw new Error('Não foi possível ler um sprite.');
  const { data } = context.getImageData(0, 0, width, height);
  const isOpaque: Opacity = (x, y) =>
    x >= 0 && y >= 0 && x < width && y < height && (data[(y * width + x) * 4 + 3] ?? 0) > 127;
  opacities.set(image, isOpaque);
  return isOpaque;
}

const outlines = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Contorno de um quadro de construção, feito na primeira vez que aparece. */
export function outlineOf(image: HTMLCanvasElement): HTMLCanvasElement {
  const outline =
    outlines.get(image) ?? toCanvas(silhouetteOutline(image.width, image.height, opacityOf(image)));
  outlines.set(image, outline);
  return outline;
}

/** A imagem da loja: com fogos, o céu aparece parado em um instante. */
function pictureOf(
  image: HTMLCanvasElement,
  launchers: BuildingSprite['launchers'],
): HTMLCanvasElement {
  if (launchers.length === 0) return image;
  const sky = 100;
  const [canvas, context] = createCanvas(image.width, image.height + sky);
  context.drawImage(image, 0, sky);
  for (const { x, up } of launchers) {
    for (const spark of fireworkSparks(FIREWORKS_STILL.seconds, FIREWORKS_STILL.seed)) {
      context.globalAlpha = spark.alpha;
      context.fillStyle = PALETTE[spark.color];
      const bottom = canvas.height - up;
      context.fillRect(
        Math.round(x + spark.x),
        Math.round(bottom - spark.up),
        spark.size,
        spark.size,
      );
    }
  }
  return canvas;
}

function createSprite(
  image: HTMLCanvasElement,
  anchorX: number,
  extras: Partial<Pick<BuildingSprite, 'frames' | 'vents' | 'launchers'>> & {
    /** Um por quadro, na mesma ordem; só os sprites gerados têm luzes. */
    readonly rasters?: readonly Raster[];
  } = {},
): BuildingSprite {
  const { width, height } = image;
  const isOpaque = opacityOf(image);

  // A maioria das construções nunca vira prévia nem aparece na loja: cria só quando precisa.
  let ghost: HTMLCanvasElement | null = null;
  let url: string | null = null;
  const { rasters } = extras;
  const known = new Map<string, HTMLCanvasElement | null>();
  const lightsAt = (frame: number, signsOnly: boolean): HTMLCanvasElement | null => {
    const raster = rasters?.[frame] ?? rasters?.[0];
    if (!raster) return null;
    const key = `${rasters?.[frame] ? frame : 0}${signsOnly ? 's' : ''}`;
    let canvas = known.get(key);
    if (canvas === undefined) {
      const data = signsOnly ? raster.signs : raster.lights;
      canvas = data.some(Boolean)
        ? toCanvas({ width: raster.width, height: raster.height, data })
        : null;
      known.set(key, canvas);
    }
    return canvas;
  };
  return {
    image,
    width,
    height,
    anchorX,
    frames: extras.frames ?? [image],
    vents: extras.vents ?? [],
    launchers: extras.launchers ?? [],
    isOpaque,
    get url() {
      return (url ??= pictureOf(image, extras.launchers ?? []).toDataURL());
    },
    get lights() {
      return lightsAt(0, false);
    },
    lightsAt,
    get ghost() {
      if (ghost) return ghost;
      const [canvas, ghostContext] = createCanvas(width, height);
      ghostContext.drawImage(image, 0, 0);
      for (let y = 0; y < height; y++) {
        for (let x = y % 2; x < width; x += 2) ghostContext.clearRect(x, y, 1, 1);
      }
      return (ghost = canvas);
    },
  };
}

/**
 * Gera cada sprite na primeira vez em que ele aparece e guarda o resultado.
 * Os ids listados em public/sprites/manifest.json usam o PNG no lugar do gerado;
 * `onChange` avisa quando um PNG termina de carregar.
 */
export function createSpriteStore(catalog: Catalog, onChange: () => void): SpriteStore {
  const cache = new Map<string, BuildingSprite>();
  /** Ids que usam PNG no lugar do sprite gerado. */
  const replaced = new Set<string>();
  const constructionSites = new Map<string, BuildingSprite>();

  const loadReplacements = async (): Promise<void> => {
    const base = `${import.meta.env.BASE_URL}sprites/`;
    const response = await fetch(`${base}manifest.json`);
    if (!response.ok) return;
    const manifest = (await response.json()) as { sprites?: unknown };
    const ids: unknown[] = Array.isArray(manifest.sprites) ? manifest.sprites : [];
    await Promise.all(
      ids.map(async (id) => {
        const def = typeof id === 'string' ? catalog.byId.get(id) : undefined;
        if (!def) {
          console.warn(`sprites/manifest.json cita uma construção desconhecida: "${String(id)}".`);
          return;
        }
        const file = new Image();
        file.src = `${base}${def.id}.png`;
        try {
          await file.decode();
        } catch {
          console.warn(`Não foi possível abrir sprites/${def.id}.png; o sprite gerado continua.`);
          return;
        }
        const [canvas, context] = createCanvas(file.naturalWidth, file.naturalHeight);
        context.drawImage(file, 0, 0);
        const [cols, rows] = def.footprint;
        const margin = Math.round((canvas.width - (cols + rows) * 16) / 2);
        cache.set(def.id, createSprite(canvas, cols * 16 + margin));
        replaced.add(def.id);
        onChange();
      }),
    );
  };
  loadReplacements().catch(() => {
    console.warn('Não foi possível ler sprites/manifest.json; o jogo usa os sprites gerados.');
  });

  // Uma tarefa por vez, com folga: o jogo continua leve em celulares.
  const tasks: (() => void)[] = [];
  let isWorking = false;
  const work = (): void => {
    const task = tasks.shift();
    isWorking = task !== undefined;
    if (!task) return;
    task();
    window.setTimeout(work, 60);
  };
  const schedule = (task: () => void): void => {
    tasks.push(task);
    if (!isWorking) window.setTimeout(work, 60);
    isWorking = true;
  };

  /**
   * Nome da aparência no cache. Um PNG feito à mão vale para todas as da construção; nos giros
   * de 90 e 270 graus, ele aparece espelhado, para caber na área virada.
   */
  const keyOf = (defId: string, look: Look): string => {
    if (replaced.has(defId)) return look.turn % 2 === 0 ? defId : `${defId}:mirror`;
    return look.stars === 0 && look.variant === 0 && look.turn === 0
      ? defId
      : `${defId}:${look.stars}:${look.variant}:${look.turn}`;
  };

  const mirrored = ({ image, width, height, anchorX }: BuildingSprite): BuildingSprite => {
    const [canvas, context] = createCanvas(width, height);
    context.scale(-1, 1);
    context.drawImage(image, -width, 0);
    return createSprite(canvas, width - anchorX);
  };

  let frameDeadline = 0;

  const store: SpriteStore = {
    beginFrame() {
      frameDeadline = performance.now() + FRAME_BUDGET_MS;
    },

    forMap(defId, look, isInView) {
      const cached = cache.get(keyOf(defId, look));
      if (cached) return cached;
      if (isInView) {
        if (performance.now() < frameDeadline) return store.get(defId, look);
        onChange();
      }
      const [cols, rows] = turnedFootprint(getBuildingDef(catalog, defId).footprint, look.turn);
      return store.construction(cols, rows);
    },

    warmUp(level) {
      for (const def of catalog.items) {
        if (def.level <= level && !cache.has(def.id)) schedule(() => store.get(def.id));
      }
    },

    construction(cols, rows) {
      const key = `${cols}x${rows}`;
      const cached = constructionSites.get(key);
      if (cached) return cached;
      const art = readArt(
        {
          ground: 'soil',
          at: [5, 5],
          size: [cols * 16 - 10, rows * 16 - 10],
          height: 8,
          wall: 'cream',
          texture: 'bricks',
          roofType: 'none',
          details: [{ type: 'scaffold', size: 12 + (cols + rows) * 2 }],
        },
        [cols, rows],
        (field, expected) => {
          throw new Error(`Receita da obra: "${field}" deve ser ${expected}.`);
        },
      );
      const sprite = createSprite(toCanvas(generateBuilding(art, [cols, rows])), cols * 16);
      constructionSites.set(key, sprite);
      return sprite;
    },

    get(defId, look = PLAIN_LOOK) {
      const key = keyOf(defId, look);
      const cached = cache.get(key);
      if (cached) return cached;
      const def = getBuildingDef(catalog, defId);
      const replacement = replaced.has(defId) ? cache.get(defId) : undefined;
      if (replacement) {
        const flipped = mirrored(replacement);
        cache.set(key, flipped);
        return flipped;
      }
      const raster = generateBuilding(def.art, def.footprint, look);
      const first = toCanvas(raster);
      const frames = [first];
      const rasters = [raster];
      if (isAnimated(def.art)) {
        // Os outros quadros vêm depois; até lá a construção só fica parada.
        const rest: Raster[] = [];
        for (let phase = 1; phase < PHASES; phase++) {
          schedule(() => {
            rest.push(generateBuilding(def.art, def.footprint, look, phase));
            if (rest.length < PHASES - 1) return;
            frames.push(...rest.map(toCanvas));
            rasters.push(...rest);
          });
        }
      }
      const vents = buildingVents(def.art, def.footprint, look.turn);
      const launchers = buildingLaunchers(def.art, def.footprint, look.turn);
      const [cols] = turnedFootprint(def.footprint, look.turn);
      const sprite = createSprite(first, cols * 16, { frames, vents, launchers, rasters });
      cache.set(key, sprite);
      return sprite;
    },
  };
  return store;
}
