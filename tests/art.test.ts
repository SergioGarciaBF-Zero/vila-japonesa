import { chestFrames } from '../src/art/chest';
import { describe, expect, it } from 'vitest';
import type { Step } from '../src/game/roads';
import { buildingVents, generateBuilding, isAnimated } from '../src/art/generator';
import { carImage, headingOf, residentImage } from '../src/art/critters';
import { OUTLINE_MARGIN, silhouetteOutline } from '../src/art/outline';
import { pixelText, textPlate } from '../src/art/pixel-font';
import { MATERIALS, PALETTE } from '../src/art/palette';
import { colorIndex, type PixelImage } from '../src/art/raster';
import { AROUND, SEA_FRAMES, seaImage, SHORE_FRAMES, shoreTile } from '../src/art/sea';
import { grassTile, roadPicture, roadTile, SIDE } from '../src/art/terrain';
import rawBuildings from '../src/data/buildings.json';
import { getBuildingDef } from '../src/game/catalog';
import { testCatalog, testData } from './helpers';

const catalog = testCatalog(rawBuildings);
const roadTypes = testData(rawBuildings).roads;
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

/** Cores das flores de cerejeira. */
const PETALS = new Set(MATERIALS.sakura.map(colorIndex));

describe('construções', () => {
  it.each(catalog.items)('$id: cores, largura e contorno', (def) => {
    const image = generateBuilding(def.art, def.footprint);
    const [cols, rows] = def.footprint;
    expect(image.width).toBe((cols + rows) * 16);
    expect(Math.max(...image.data)).toBeLessThanOrEqual(colorCount);
    // A vegetação é como a que nasce no mapa: sem placa de chão, e as plantas rasteiras sem
    // contorno.
    if (def.onlyOn !== null) return;
    expect(image.height).toBeGreaterThanOrEqual((cols + rows) * 8);

    // Acima do terreno, todo pixel de borda é da cor do contorno.
    const ink = colorIndex('ink');
    const hasPetals = def.art.details.some(({ type }) =>
      ['sakura_falling', 'petal_fall', 'petal_storm'].includes(type),
    );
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
        // Só pétalas soltas no ar não têm contorno.
        if (isBorder && !(hasPetals && PETALS.has(value))) expect(value).toBe(ink);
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
    expect(lit.map(({ id }) => id)).toContain('stone_lantern');
  });

  it('o baú cabe em um tile, usa só a paleta e brilha', () => {
    const frames = chestFrames();
    expect(new Set(frames.map(({ data }) => data.join())).size).toBe(frames.length);
    for (const { width, height, data } of frames) {
      expect(width).toBe(32);
      expect(height).toBeLessThanOrEqual(32);
      expect(data.every((value) => value <= 32)).toBe(true);
      expect(data.filter((value) => value > 0).length).toBeGreaterThan(200);
    }
  });

  it('os letreiros brilham em todos os quadros da animação', () => {
    for (const id of ['neo_tokyo', 'akihabara_arcade', 'showa_street', 'otaku_center']) {
      const def = getBuildingDef(catalog, id);
      for (const phase of [0, 1, 2, 3]) {
        const look = { stars: 0, variant: 0, turn: 0 };
        const { lights, signs } = generateBuilding(def.art, def.footprint, look, phase);
        expect(signs.some(Boolean), id).toBe(true);
        expect(signs.every((sign, i) => sign === 0 || sign === lights[i])).toBe(true);
      }
    }
  });

  it('gera sempre a mesma imagem', () => {
    for (const def of catalog.items) {
      const first = generateBuilding(def.art, def.footprint);
      expect(generateBuilding(def.art, def.footprint).data).toEqual(first.data);
    }
  });

  it('algumas construções e enfeites têm animação', () => {
    expect(catalog.items.filter(({ art }) => isAnimated(art)).length).toBeGreaterThan(4);
  });

  it('a fumaça sai do alto do telhado', () => {
    const def = getBuildingDef(catalog, 'kettle_house');
    const [vent] = buildingVents(def.art, def.footprint);
    const { width, height } = generateBuilding(def.art, def.footprint);
    expect(vent?.x).toBeGreaterThan(0);
    expect(vent?.x).toBeLessThan(width);
    expect(vent?.up).toBeGreaterThan(24);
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
      pixelText('+$1.200', 'greenLight'),
      textPlate([
        { text: '+$1.200', color: 'greenLight' },
        { text: '+12 XP', color: 'purpleLight' },
      ]),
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

describe('mar', () => {
  const white = colorIndex('white');
  const isOdd = false;
  /** Areia ou terra em todos os vizinhos de uma linha: -1 é a de trás. */
  const groundAt = (...rows: number[]): number =>
    AROUND.reduce((bits, { row }, i) => (rows.includes(row) ? bits | (1 << i) : bits), 0);

  it('todo quadro do mar aberto cobre a textura inteira e é diferente do anterior', () => {
    for (let frame = 0; frame < SEA_FRAMES; frame++) {
      const { data } = seaImage(frame);
      expect(data.includes(0)).toBe(false);
      expect(data.join()).not.toBe(seaImage((frame + 1) % SEA_FRAMES).data.join());
    }
    expect(seaImage(SEA_FRAMES).data.join()).toBe(seaImage(0).data.join());
  });

  it('a onda molha a areia e volta, com espuma em todos os quadros', () => {
    const wet: number[] = [];
    for (let frame = 0; frame < SHORE_FRAMES; frame++) {
      const sand = shoreTile({ isSand: true, ground: groundAt(-1, 0), isOdd }, frame);
      const water = shoreTile({ isSand: false, ground: groundAt(-1), isOdd }, frame);
      expect([...sand.data, ...water.data]).toContain(white);
      wet.push(sand.data.filter((color) => color > 0).length);
    }
    expect(Math.max(...wet)).toBeGreaterThan(Math.min(...wet) + 40);
    // Nunca cobre a praia inteira.
    expect(Math.max(...wet)).toBeLessThan(160);
  });

  it('longe da beira não há onda', () => {
    const inland = shoreTile({ isSand: true, ground: groundAt(-1, 0, 1), isOdd }, 0);
    const offshore = shoreTile({ isSand: false, ground: 0, isOdd }, 0);
    expect(Math.max(...inland.data, ...offshore.data)).toBe(0);
  });
});

describe('terreno', () => {
  it('preenche o losango inteiro e nada fora dele', () => {
    const road = roadTile({ sides: 11, corners: 2, lines: [0, 2, 0, 1] });
    const onDeck = { col: 0, row: 0, isOnDeck: true };
    // Fora as folhas e as pedras soltas, toda rua cobre o tile.
    const loose = ['lilies', 'pebbles'];
    const solid = roadTypes.filter(({ art }) => !loose.includes(art.surface));
    const kinds = solid.map(({ art }) =>
      roadTile({ sides: 3 }, art, art.border ? undefined : onDeck),
    );
    const tiles = [grassTile(), roadTile({}), road, ...kinds];
    for (const tile of tiles) {
      expect(tile.data.filter((value) => value > 0)).toHaveLength(256);
    }
  });

  it('sem borda, a rua deixa o chão aparecer nas beiras e cobre o meio', () => {
    const soft = roadTypes.filter(
      ({ art }) => !art.border && !['lilies', 'pebbles'].includes(art.surface),
    );
    expect(soft.map(({ id }) => id)).toEqual(['dirt', 'sand', 'snow']);
    for (const { art } of soft) {
      const place = { col: 1, row: 0, isOnDeck: false };
      const holes = (sides: number): number =>
        256 - roadTile({ sides }, art, place).data.filter((color) => color > 0).length;
      // Nos lados que continuam em outra rua não há beira.
      expect(holes(15)).toBe(0);
      expect(holes(3)).toBeGreaterThan(20);
      expect(holes(3)).toBeLessThan(128);
      const { data } = roadTile({ sides: 3 }, art, place);
      expect(data[8 * 32 + 16]).toBeGreaterThan(0);
      expect(data).not.toEqual(roadTile({ sides: 3 }, art, { ...place, col: 0 }).data);
    }
  });

  it('solta folhas na água, que se ligam aos tiles vizinhos', () => {
    const lily = roadTypes.find(({ art }) => art.surface === 'lilies');
    const painted = (sides: number): number =>
      roadTile({ sides }, lily?.art).data.filter((color) => color > 0).length;
    // A água aparece em volta, e cada lado que continua ganha mais uma folha.
    expect(painted(0)).toBeGreaterThan(30);
    expect(painted(15)).toBeGreaterThan(painted(0));
    expect(painted(15)).toBeLessThan(200);
  });

  it('solta pedras redondas, com o chão aparecendo entre elas', () => {
    const pebbles = roadTypes.find(({ art }) => art.surface === 'pebbles');
    const painted = (sides: number): number =>
      roadTile({ sides }, pebbles?.art).data.filter((color) => color > 0).length;
    expect(painted(0)).toBeGreaterThan(30);
    expect(painted(15)).toBeGreaterThan(painted(0));
    expect(painted(15)).toBeLessThan(220);
  });

  it('dá a cada tipo de rua um desenho e uma amostra na loja diferentes', () => {
    const count = roadTypes.length;
    expect(count).toBeGreaterThanOrEqual(4);
    const tiles = roadTypes.map(({ art }) => roadTile({ sides: 3 }, art).data.join());
    expect(new Set(tiles).size).toBe(count);
    const samples = roadTypes.map(({ art }) => roadPicture(art).data.join());
    expect(new Set(samples).size).toBe(count);
  });

  it('atravessa as tábuas na direção da rua', () => {
    const wood = roadTypes.find(({ id }) => id === 'wood');
    const alongA = roadTile({ sides: SIDE.backA | SIDE.frontA }, wood?.art).data;
    const alongB = roadTile({ sides: SIDE.backB | SIDE.frontB }, wood?.art).data;
    expect(alongA.join()).not.toBe(alongB.join());
  });

  it('só pinta as linhas da mão dupla nos pisos que aceitam', () => {
    for (const { art } of roadTypes) {
      const plain = roadTile({ sides: 11 }, art).data.join();
      const lined = roadTile({ sides: 11, lines: [0, 2, 0, 0] }, art).data.join();
      expect(lined !== plain).toBe(art.hasLines);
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

describe('contorno das construções', () => {
  const outlineOf = (rows: readonly string[]): string[] => {
    const image = silhouetteOutline(
      rows[0]?.length ?? 0,
      rows.length,
      (x, y) => rows[y]?.[x] === '#',
    );
    const symbols = new Map([
      [0, '.'],
      [colorIndex('white'), 'w'],
      [colorIndex('ink'), 'i'],
    ]);
    return Array.from({ length: image.height }, (_, y) =>
      [...image.data.slice(y * image.width, (y + 1) * image.width)]
        .map((color) => symbols.get(color) ?? '?')
        .join(''),
    );
  };

  it('dá a volta por fora, com linha clara e borda escura', () => {
    expect(outlineOf(['##'])).toEqual(['..ii..', '.iwwi.', 'iw..wi', '.iwwi.', '..ii..']);
  });

  it('não marca os vãos fechados do desenho', () => {
    const ring = outlineOf(['####', '#..#', '####']);
    expect(ring[OUTLINE_MARGIN + 1]).toBe('iw....wi');
  });

  it('segue todas as construções sem cobrir nem deixar furos', () => {
    for (const { art, footprint } of catalog.items) {
      const sprite = generateBuilding(art, footprint);
      const outline = silhouetteOutline(
        sprite.width,
        sprite.height,
        (x, y) => pixel(sprite, x, y) !== 0,
      );
      let covered = 0;
      let open = 0;
      for (let y = -OUTLINE_MARGIN; y < sprite.height + OUTLINE_MARGIN; y++) {
        for (let x = -OUTLINE_MARGIN; x < sprite.width + OUTLINE_MARGIN; x++) {
          const line = pixel(outline, x + OUTLINE_MARGIN, y + OUTLINE_MARGIN);
          const isBuilding = pixel(sprite, x, y) !== 0;
          if (isBuilding && line !== 0) covered++;
          // Nas beiradas da imagem, o vizinho de fora é sempre vazio: tem de ter linha.
          const isEdge = x < 0 || y < 0 || x >= sprite.width || y >= sprite.height;
          const touches =
            pixel(sprite, x - 1, y) ||
            pixel(sprite, x + 1, y) ||
            pixel(sprite, x, y - 1) ||
            pixel(sprite, x, y + 1);
          if (isEdge && touches && line !== colorIndex('white')) open++;
        }
      }
      expect([covered, open]).toEqual([0, 0]);
    }
  });
});
