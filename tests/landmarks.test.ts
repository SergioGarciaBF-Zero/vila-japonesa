import { beforeEach, describe, expect, it } from 'vitest';
import { generateBuilding } from '../src/art/generator';
import { loadGameData } from '../src/core/data';
import { Editor } from '../src/core/editor';
import { Game } from '../src/core/game';
import { parseSave } from '../src/core/save';
import { NO_CHEST } from '../src/game/chest';
import { isUntouched } from '../src/game/landmarks';
import { ERAS } from '../src/game/eras';
import { CatalogError } from '../src/game/catalog';
import { testCatalog, testData, testItem } from './helpers';

const { catalog } = loadGameData();
const fuji = catalog.byId.get('mount_fuji');

const data = testData([
  testItem('house', 2, 2),
  { id: 'peak', type: 'landmark', name: 'Pico', footprint: [8, 8], at: [0, 0], art: {} },
]);
let game: Game;
let editor: Editor;

beforeEach(() => {
  game = new Game(data, () => 0);
  editor = new Editor(game, () => undefined);
});

describe('marcos da ilha', () => {
  it('o Monte Fuji ocupa um bloco inteiro da ilha', () => {
    expect(fuji).toMatchObject({ type: 'landmark', footprint: [8, 8], at: { col: 0, row: 0 } });
  });

  it('já está na ilha quando a partida começa, pronto e de graça', () => {
    expect(game.city.buildings).toMatchObject([
      { defId: 'peak', tile: { col: 0, row: 0 }, buildEndsAt: null },
    ]);
    expect(game.state).toMatchObject({ coins: 1000, xp: 0, built: {} });
  });

  it('não é vendido, movido, pintado nem comprado', () => {
    const before = game.state;
    expect(game.sell(1)).toBe(false);
    expect(game.move(1, { col: 9, row: 9 })).toBe(false);
    expect(game.repaint(1)).toBe(false);
    expect(game.buy('peak', { col: 12, row: 12 })).toBe(false);
    expect(game.state).toBe(before);
  });

  it('é paisagem: o toque não seleciona, não vende e não move', () => {
    editor.tap({ col: 3, row: 3 }, 1);
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: null });
    for (const [tool, mode] of [
      ['sell', { kind: 'sell', pendingId: null }],
      ['move', { kind: 'pick-move' }],
    ] as const) {
      editor.chooseTool(tool);
      editor.tap({ col: 3, row: 3 }, 1);
      expect(editor.mode).toEqual(mode);
      editor.confirm();
      expect(game.city.buildings).toHaveLength(1);
    }
  });

  it('o Monte Fuji não tem placa: o sopé acaba na grama do mapa', () => {
    if (!fuji) throw new Error('Falta o Monte Fuji.');
    const { width, height, data: pixels } = generateBuilding(fuji.art, fuji.footprint);
    // Perto das quatro beiras do losango, quase tudo é transparente.
    let edge = 0;
    let clear = 0;
    for (let y = height - 128; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const down = y - (height - 128) + 0.5;
        const side = (x + 0.5 - 128) / 2;
        const gap = Math.min(down + side, down - side, 128 - down - side, 128 - down + side);
        if (gap < 1 || gap > 4) continue;
        edge++;
        if (!pixels[y * width + x]) clear++;
      }
    }
    expect(clear / edge).toBeGreaterThan(0.5);
  });

  it('não deixa construir nem abrir rua em cima', () => {
    expect(game.buy('house', { col: 7, row: 7 })).toBe(false);
    game.addRoads([{ col: 7, row: 7 }]);
    expect(game.city.roads.size).toBe(0);
    expect(game.buy('house', { col: 8, row: 7 })).toBe(true);
  });

  it('continua um só depois de salvar, recomeçar e trocar de ilha', () => {
    const peaks = (): number[] =>
      game.state.cities.map(
        ({ buildings }) => buildings.filter(({ defId }) => defId === 'peak').length,
      );
    game.importSave(game.serialize());
    expect(peaks()).toEqual([1]);
    game.reset();
    expect(peaks()).toEqual([1]);
  });

  it('não conta como cidade começada: o presente não abre sozinho na primeira visita', () => {
    const game = new Game(loadGameData(), () => 0, null);
    expect(game.city.buildings.length).toBeGreaterThan(0);
    expect(isUntouched(game.city, loadGameData().catalog)).toBe(true);
  });

  it('não traz baú: ele só surge depois da primeira construção do jogador', () => {
    let now = 0;
    const fresh = new Game(data, () => now);
    const wait = (): void => {
      fresh.tick();
      now += 3_600_000;
      fresh.tick();
    };
    wait();
    expect(fresh.state.chest).toEqual(NO_CHEST);
    fresh.buy('house', { col: 10, row: 10 });
    wait();
    expect(fresh.state.chest.spot).not.toBeNull();
  });

  it('volta para a ilha se faltar no save', () => {
    const save = parseSave(game.serialize(), data.catalog);
    const cities = save.state.cities.map((city) => ({ ...city, buildings: [] }));
    const loaded = new Game(data, () => 0, { ...save, state: { ...save.state, cities } });
    expect(loaded.city.buildings).toMatchObject([{ defId: 'peak' }]);
  });

  it('precisa ter lugar no catálogo', () => {
    const lost = { id: 'peak', type: 'landmark', name: 'Pico', footprint: [8, 8], art: {} };
    expect(() => testCatalog([lost])).toThrow(CatalogError);
  });
});

describe('épocas do Japão', () => {
  it('todas aparecem em casas, empreendimentos e decorações, e toda construção tem a sua', () => {
    const items = catalog.items.filter(({ type }) => type !== 'landmark');
    expect(items.filter(({ era }) => era === null)).toEqual([]);
    for (const { id } of ERAS) {
      const types = items.filter(({ era }) => era?.id === id).map(({ type }) => type);
      expect(new Set(types).size, id).toBe(3);
    }
  });

  it('recusa uma época que não existe', () => {
    expect(() => testCatalog([testItem('a', 1, 1, { era: 'futuro' })])).toThrow(/época/);
  });
});

it('tem várias decorações de cerejeira, do começo ao fim do jogo', () => {
  const cherries = catalog.items.filter(
    ({ type, art }) =>
      type === 'decoration' && art.details.some((detail) => /^(sakura|petal)/.test(detail.type)),
  );
  expect(cherries.length).toBeGreaterThanOrEqual(16);
  expect(Math.min(...cherries.map(({ level }) => level))).toBe(1);
  expect(Math.max(...cherries.map(({ level }) => level))).toBeGreaterThan(60);
});
