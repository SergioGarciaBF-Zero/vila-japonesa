import { describe, expect, it } from 'vitest';
import type { Step } from '../src/game/roads';
import { buildingVents, generateBuilding, isAnimated } from '../src/art/generator';
import { carImage, headingOf, residentImage } from '../src/art/critters';
import { pixelText } from '../src/art/pixel-font';
import { MATERIALS, PALETTE } from '../src/art/palette';
import { colorIndex, type PixelImage } from '../src/art/raster';
import { grassTile, roadTile, sandTile, waterTile } from '../src/art/terrain';
import rawBuildings from '../src/data/buildings.json';
import { getBuildingDef } from '../src/game/catalog';
import { testCatalog } from './helpers';

const catalog = testCatalog(rawBuildings);
const colorCount = Object.keys(PALETTE).length;

function pixel(image: PixelImage, x: number, y: number): number {
  return x < 0 || y < 0 || x >= image.width || y >= image.height
    ? 0
    : (image.data[y * image.width + x] ?? 0);
}

describe('paleta', () => {
  it('tem exatamente 32 cores, sem repetição e sem preto puro', () => {
    const colors = Object.values(PALETTE);
    expect(new Set(colors).size).toBe(32);
    expect(colors).toHaveLength(32);
    expect(colors).not.toContain('#000000');
  });

  it('usa todas as cores em algum material', () => {
    const used = new Set(Object.values(MATERIALS).flat());
    expect([...used].sort()).toEqual(Object.keys(PALETTE).sort());
  });

  it('é a única fonte de cores do código, do CSS e das páginas', () => {
    const allowed = new Set<string>(Object.values(PALETTE));
    const files: Record<string, string> = import.meta.glob(
      ['../src/**/*.{ts,css}', '../*.html', '!../src/art/palette.ts'],
      { query: '?raw', import: 'default', eager: true },
    );
    expect(files['../src/style.css']).toContain('--ink');
    for (const [file, text] of Object.entries(files)) {
      const colors = text.match(/#[0-9a-f]{6}\b/gi) ?? [];
      const strange = colors.filter((color) => !allowed.has(color.toLowerCase()));
      expect(strange, file).toEqual([]);
    }
  });
});

describe('construções', () => {
  it.each(catalog.items)('$id: cores, largura e contorno', (def) => {
    const image = generateBuilding(def.art, def.footprint);
    const [cols, rows] = def.footprint;
    expect(image.width).toBe((cols + rows) * 16);
    expect(image.height).toBeGreaterThanOrEqual((cols + rows) * 8);
    expect(Math.max(...image.data)).toBeLessThanOrEqual(colorCount);

    // Acima do terreno, todo pixel de borda é da cor do contorno.
    const ink = colorIndex('ink');
    const lotTop = image.height - (cols + rows) * 8;
    for (let y = 0; y < lotTop; y++) {
      for (let x = 0; x < image.width; x++) {
        const value = pixel(image, x, y);
        if (value === 0) continue;
        const isBorder = [
          pixel(image, x - 1, y),
          pixel(image, x + 1, y),
          pixel(image, x, y - 1),
        ].includes(0);
        if (isBorder) expect(value).toBe(ink);
      }
    }
    // O centro do terreno é sempre desenhado: serve de base para o toque.
    expect(pixel(image, cols * 16, image.height - (cols + rows) * 4)).toBeGreaterThan(0);
  });

  it('à noite, casas e comércios com janelas têm luzes, sempre sobre o desenho', () => {
    const lit = catalog.items.filter((def) => {
      const { data, lights } = generateBuilding(def.art, def.footprint);
      expect(lights).toHaveLength(data.length);
      expect(lights.every((light, i) => light === 0 || (data[i] ?? 0) > 0)).toBe(true);
      return lights.some(Boolean);
    });
    expect(lit.filter(({ type }) => type !== 'decoration').length).toBeGreaterThan(24);
    expect(lit.map(({ id }) => id)).toContain('street_lamp');
  });

  it('gera sempre a mesma imagem', () => {
    for (const def of catalog.items) {
      const first = generateBuilding(def.art, def.footprint);
      expect(generateBuilding(def.art, def.footprint).data).toEqual(first.data);
    }
  });

  it('animações, estrelas e cores mudam a imagem sem mudar a largura', () => {
    const draw = (id: string, stars: number, variant: number, phase = 0) => {
      const def = getBuildingDef(catalog, id);
      return generateBuilding(def.art, def.footprint, { stars, variant }, phase);
    };
    for (const def of catalog.items.filter(({ income }) => income > 0)) {
      const looks = [
        draw(def.id, 0, 0),
        ...[1, 2, 3, 4, 5].map((stars) => draw(def.id, stars, 0)),
        ...[1, 2, 3].map((variant) => draw(def.id, 0, variant)),
      ];
      expect(new Set(looks.map(({ width }) => width)).size, def.id).toBe(1);
      expect(new Set(looks.map(({ data }) => data.join())).size, def.id).toBe(looks.length);
    }
    const animatedItems = catalog.items.filter(({ art }) => isAnimated(art));
    expect(animatedItems.length).toBeGreaterThan(4);
    for (const { id } of animatedItems) {
      const frames = [0, 1, 2, 3].map((phase) => draw(id, 0, 0, phase).data.join());
      expect(new Set(frames).size, id).toBeGreaterThan(2);
    }
  });

  it('a fumaça sai do alto do telhado', () => {
    const def = getBuildingDef(catalog, 'brick_house');
    const [vent] = buildingVents(def.art, def.footprint);
    const { width, height } = generateBuilding(def.art, def.footprint);
    expect(vent?.x).toBeGreaterThan(0);
    expect(vent?.x).toBeLessThan(width);
    expect(vent?.up).toBeGreaterThan(32);
    expect(vent?.up).toBeLessThan(height + 6);
  });

  it('dá uma silhueta diferente a cada construção', () => {
    const shapes = catalog.items.map((def) => {
      const { width, height, data } = generateBuilding(def.art, def.footprint);
      return `${width}x${height}:${data.map((value) => (value > 0 ? 1 : 0)).join('')}`;
    });
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});

describe('figuras pequenas', () => {
  it('texto, moradores e carros usam só a paleta e têm contorno', () => {
    const ink = colorIndex('ink');
    const images = [
      pixelText('+1.200', 'yellowLight'),
      residentImage(2, 0),
      residentImage(5, 1),
      carImage(1, { col: 1, row: 0 }),
      carImage(3, { col: 0, row: -1 }),
    ];
    for (const image of images) {
      expect(image.data).toHaveLength(image.width * image.height);
      expect([...image.data]).toContain(ink);
      expect(Math.max(...image.data)).toBeLessThanOrEqual(colorCount);
    }
  });
});

describe('terreno', () => {
  it('preenche o losango inteiro e nada fora dele', () => {
    const road = roadTile({ sides: 11, corners: 2, lines: [0, 2, 0, 1] });
    const tiles = [grassTile(0), waterTile(1), sandTile(0), roadTile({}), road];
    for (const tile of tiles) {
      expect(tile.data.filter((value) => value > 0)).toHaveLength(256);
    }
  });
});

describe('moradores', () => {
  const rowsOf = ({ width, height, data }: PixelImage): number[][] =>
    Array.from({ length: height }, (_, y) => [...data.slice(y * width, (y + 1) * width)]);

  it.each([
    ['direita e frente', { col: 1, row: 0 }, { isLeft: false, isBack: false }],
    ['esquerda e frente', { col: 0, row: 1 }, { isLeft: true, isBack: false }],
    ['esquerda e fundo', { col: -1, row: 0 }, { isLeft: true, isBack: true }],
    ['direita e fundo', { col: 0, row: -1 }, { isLeft: false, isBack: true }],
  ])('olham para onde andam: %s', (_, step, heading) => {
    expect(headingOf(step as Step)).toEqual(heading);
  });

  it('têm um desenho para cada lado, para nunca andar de ré', () => {
    for (const isBack of [false, true]) {
      const right = residentImage(1, 0, { isLeft: false, isBack });
      const left = residentImage(1, 0, { isLeft: true, isBack });
      expect(rowsOf(left)).toEqual(rowsOf(right).map((row) => row.reverse()));
      expect(left.data).not.toEqual(right.data);
    }
  });
});
