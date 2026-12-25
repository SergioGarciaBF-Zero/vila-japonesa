import { describe, expect, it } from 'vitest';
import {
  CHUNK_IMAGE,
  chunkImage,
  groundAt,
  ownSurface,
  plainChunkImage,
  spotAt,
  SURFACES,
  type SurfaceMap,
  type SurfaceName,
} from '../src/art/ground-art';
import { PALETTE } from '../src/art/palette';
import type { PixelImage } from '../src/art/raster';
import {
  islandPicture,
  pierTile,
  readTerrainArt,
  terrainPicture,
  wildAt,
  wildImage,
} from '../src/art/wilds';
import { CHUNK_SIZE, START_TERRAIN } from '../src/core/config';
import rawTerrains from '../src/data/terrains.json';
import { createCity, withChunk } from '../src/game/city';
import { getTerrain, parseTerrains, terrainAt } from '../src/game/terrains';
import type { Tile } from '../src/iso/coords';
import { surfaceMap } from '../src/render/ground';

const parse = (raw: unknown) => parseTerrains(raw, readTerrainArt);
const terrains = parse(rawTerrains);
const [first] = rawTerrains;
const CHUNK = CHUNK_SIZE * 16;
const colorCount = Object.keys(PALETTE).length;
/** Terreno de cada tile em um mapa feito só de chãos, com o primeiro de cada tipo. */
const terrainsOn = (map: SurfaceMap) => (tile: Tile) =>
  terrains.find(({ art }) => art.surface === ownSurface(map, tile.col, tile.row))?.art;

/** Dois chãos lado a lado, sem mar por perto. */
const pair =
  (left: SurfaceName, right: SurfaceName): SurfaceMap =>
  (col) =>
    col < 2 ? left : right;
const pairs = SURFACES.flatMap((left, i) =>
  SURFACES.slice(i + 1).map((right) => [left, right] as const),
);
/** Parte de `kind` em uma faixa de um tile, a `tiles` da divisa (negativo: antes dela). */
function shareOf(map: SurfaceMap, kind: string, tiles: number): number {
  let count = 0;
  let total = 0;
  for (let a = 0; a < 16; a += 2) {
    for (let b = 0; b < CHUNK * 2; b += 3) {
      total++;
      if (spotAt(map, CHUNK * 2 + tiles * 16 + a + 0.5, b + 0.5).kind === kind) count++;
    }
  }
  return count / total;
}
const filled = (image: PixelImage) => image.data.filter((color) => color > 0).length;

describe('terrains.json', () => {
  it('tem campo, floresta, deserto, neve e água, liberados desde o começo', () => {
    expect(terrains[0].id).toBe(START_TERRAIN);
    expect(new Set(terrains.map(({ art }) => art.surface))).toEqual(new Set(SURFACES));
    expect(terrains.every(({ level }) => level === 1)).toBe(true);
    expect(new Set(terrains.map(({ name }) => name)).size).toBe(terrains.length);
  });

  it.each([
    ['lista vazia', [], 'vazia'],
    ['id repetido', [first, first], 'repetido'],
    ['sem descrição', [{ ...first, description: '' }], '"description"'],
    ['nível quebrado', [{ ...first, level: 1.5 }], '"level"'],
    ['desconto', [{ ...first, priceFactor: 0.5 }], '"priceFactor"'],
    ['sem arte', [{ ...first, art: undefined }], '"art.surface"'],
    ['chão desconhecido', [{ ...first, art: { ...first?.art, surface: 'lava' } }], '"art.surface"'],
    ['densidade alta', [{ ...first, art: { ...first?.art, density: 2 } }], '"art.density"'],
    ['sem objetos', [{ ...first, art: { ...first?.art, objects: [] } }], '"art.objects"'],
    [
      'objeto desconhecido',
      [{ ...first, art: { ...first?.art, objects: [{ type: 'dragon', weight: 1 }] } }],
      '"art.objects[0]"',
    ],
    [
      'objeto sem peso',
      [{ ...first, art: { ...first?.art, objects: [{ type: 'oak' }] } }],
      '"art.objects[0].weight"',
    ],
  ])('explica o problema: %s', (_, raw, text) => {
    expect(() => parse(raw)).toThrow(text);
  });

  it('usa o primeiro no lugar de um que saiu do jogo', () => {
    expect(getTerrain(terrains, 'gone')).toBe(terrains[0]);
    expect(getTerrain(terrains, undefined)).toBe(terrains[0]);
  });
});

describe('chão', () => {
  it.each(SURFACES)('%s preenche o losango inteiro, com cores da paleta', (surface) => {
    const image = chunkImage(() => surface, 0, 0);
    expect(filled(image)).toBe((CHUNK_IMAGE.width * CHUNK_IMAGE.height) / 2);
    expect(image.data.every((color) => color <= colorCount)).toBe(true);
    expect(new Set(image.data).size).toBeGreaterThan(4);
    const plain = plainChunkImage(surface);
    expect(plain.data.map((color) => (color > 0 ? 1 : 0))).toEqual(
      image.data.map((color) => (color > 0 ? 1 : 0)),
    );
  });

  it('fora da ilha, só a faixa de um tile encostada na terra é praia', () => {
    const map: SurfaceMap = (col, row) => (col === 0 && row === 0 ? 'meadow' : null);
    expect(filled(chunkImage(map, 1, 0))).toBe(16 * CHUNK);
    expect(filled(chunkImage(map, 1, 1))).toBe(16 * 16);
    expect(filled(chunkImage(map, 2, 0))).toBe(0);
  });

  it('é igual em qualquer lugar com os mesmos vizinhos, a cada dois blocos', () => {
    const map: SurfaceMap = (col, row) => SURFACES[(col + row * 2) % SURFACES.length] ?? null;
    const moved: SurfaceMap = (col, row) => map(col - 4, row - 6);
    expect(chunkImage(moved, 5, 7).data).toEqual(chunkImage(map, 1, 1).data);
  });

  it.each(pairs)('%s e %s se misturam só na beira, sem invadir o vizinho', (left, right) => {
    const map = pair(left, right);
    // A mais de um tile da divisa, cada lado é puro.
    expect(shareOf(map, right, -2)).toBeLessThan(0.01);
    expect(shareOf(map, left, 1)).toBeLessThan(0.01);
    // No tile encostado, o vizinho aparece, mas o dono do bloco continua mandando.
    for (const share of [shareOf(map, right, -1), shareOf(map, left, 0)]) {
      expect(share).toBeGreaterThan(0.02);
      expect(share).toBeLessThan(0.35);
    }
  });

  it.each(pairs)('um bloco de %s cercado de %s mantém o seu espaço', (inside, outside) => {
    for (const [own, around] of [
      [inside, outside],
      [outside, inside],
    ] as const) {
      const map: SurfaceMap = (col, row) => (col === 1 && row === 1 ? own : around);
      let count = 0;
      for (let i = 0; i < 64 * 64; i++) {
        const [a, b] = [(i % 64) * 2 + 1, Math.floor(i / 64) * 2 + 1];
        if (spotAt(map, CHUNK + a, CHUNK + b).kind === own) count++;
      }
      expect(count / 64 ** 2).toBeGreaterThan(0.85);
    }
  });

  it('não tem emenda na divisa dos blocos', () => {
    const map: SurfaceMap = (col, row) =>
      col < 0 || row < 0 ? null : (SURFACES[(col * 2 + row) % SURFACES.length] ?? null);
    let changes = 0;
    let inside = 0;
    for (let b = 0; b < CHUNK * 3; b++) {
      const kinds = [-1.5, -0.5, 0.5].map((da) => spotAt(map, CHUNK * 2 + da, b + 0.5).kind);
      if (kinds[1] !== kinds[2]) changes++;
      if (kinds[0] !== kinds[1]) inside++;
    }
    expect(changes).toBeLessThan(inside * 1.5 + 12);
  });
});

describe('o que nasce nos terrenos', () => {
  it('cada objeto tem um desenho próprio, que cabe na largura de um tile', () => {
    for (const { id, art } of terrains) {
      const images = art.objects.map((object) => wildImage(object, art.surface));
      for (const image of images) {
        expect(image.width, id).toBe(32);
        expect(filled(image), id).toBeGreaterThan(40);
      }
      expect(new Set(images.map(({ data }) => data.join())).size, id).toBe(images.length);
    }
  });

  it.each(SURFACES)('%s tem objetos na medida, no seco ou na água', (surface) => {
    const map: SurfaceMap = () => surface;
    let count = 0;
    for (let i = 0; i < 1600; i++) {
      const [col, row] = [i % 40, Math.floor(i / 40)];
      const wild = wildAt(map, terrainsOn(map), col, row);
      if (!wild) continue;
      count++;
      expect(wild.terrain.objects[wild.index]?.isInWater).toBe(groundAt(map, col, row).isWet);
      expect(wildAt(map, terrainsOn(map), col, row)).toEqual(wild);
    }
    const density = terrains.find(({ art }) => art.surface === surface)?.art.density ?? 0;
    expect(count / 1600).toBeGreaterThan(density * 0.7);
    expect(count / 1600).toBeLessThan(density * 1.3);
  });

  it('cada objeto fica no bloco do seu terreno', () => {
    const map: SurfaceMap = (col, row) => SURFACES[(col + row * 2) % SURFACES.length] ?? null;
    for (let i = 0; i < 1600; i++) {
      const [col, row] = [i % 40, Math.floor(i / 40)];
      const wild = wildAt(map, terrainsOn(map), col, row);
      if (wild) expect(wild.terrain.surface).toBe(ownSurface(map, col, row));
    }
  });

  it('dois terrenos com o mesmo chão têm cada um os seus objetos', () => {
    const [plain] = rawTerrains;
    const objects = [{ type: 'cactus', weight: 1 }];
    const list = parse([plain, { ...plain, id: 'cactus_field', art: { ...plain?.art, objects } }]);
    const city = withChunk(createCity(), { col: 3, row: 0 }, 'cactus_field');
    const found = { own: 0, other: 0 };
    for (let i = 0; i < 32 * CHUNK_SIZE; i++) {
      const [col, row] = [i % 32, Math.floor(i / 32)];
      const wild = wildAt(
        surfaceMap(city, list),
        (tile) => terrainAt(city, list, tile)?.art,
        col,
        row,
      );
      if (!wild) continue;
      const isNew = col >= 3 * CHUNK_SIZE;
      expect(wild.terrain).toBe(list[isNew ? 1 : 0]?.art);
      found[isNew ? 'own' : 'other']++;
    }
    expect(found.own).toBeGreaterThan(0);
    expect(found.other).toBeGreaterThan(0);
  });

  it('nada nasce no mar nem na praia', () => {
    const map: SurfaceMap = (col, row) => (col === 0 && row === 0 ? 'forest' : null);
    for (let i = 0; i < 400; i++) {
      const [col, row] = [(i % 20) - 6, Math.floor(i / 20) - 6];
      const isInland = col >= 0 && row >= 0 && col < CHUNK_SIZE && row < CHUNK_SIZE;
      if (!isInland) expect(wildAt(map, terrainsOn(map), col, row)).toBeNull();
    }
  });
});

describe('amostras da loja', () => {
  it('cada terreno tem a sua', () => {
    const pictures = terrains.map(({ art }) => terrainPicture(art));
    expect(new Set(pictures.map(({ data }) => data.join())).size).toBe(terrains.length);
    for (const { data } of pictures) expect(data.every((color) => color <= colorCount)).toBe(true);
  });

  it('a miniatura de uma ilha cabe no cartão e muda com as construções', () => {
    const small = { col: 0, row: 0, cols: 3, rows: 3 };
    const empty = islandPicture(small, () => 'meadow');
    const built = islandPicture(small, (col) => (col === 5 ? 'road' : 'meadow'));
    expect(built.data).not.toEqual(empty.data);
    const large = islandPicture({ col: -9, row: 4, cols: 20, rows: 12 }, () => 'snow');
    expect(large.width).toBeLessThanOrEqual(86);
  });
});

describe('decks sobre a água', () => {
  it('mostram as estacas só nos lados livres; embaixo da rua, só a beirada', () => {
    const full = filled(pierTile(0, false));
    expect(full).toBe(256);
    expect(filled(pierTile(1, false))).toBeGreaterThan(full);
    expect(filled(pierTile(3, false))).toBeGreaterThan(filled(pierTile(1, false)));
    expect(filled(pierTile(0, true))).toBe(0);
    expect(filled(pierTile(3, true))).toBe(filled(pierTile(3, false)) - full);
  });
});
