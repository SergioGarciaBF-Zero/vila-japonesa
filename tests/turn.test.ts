import { beforeEach, describe, expect, it } from 'vitest';
import { generateBuilding } from '../src/art/generator';
import { Editor } from '../src/core/editor';
import { Game } from '../src/core/game';
import { parseSave } from '../src/core/save';
import rawBuildings from '../src/data/buildings.json';
import { turnedFootprint } from '../src/iso/coords';
import { testCatalog, testData, testItem } from './helpers';

const data = testData([testItem('square', 2, 2), testItem('long', 4, 2)]);
let game: Game;
let editor: Editor;

beforeEach(() => {
  game = new Game(data, () => 0);
  editor = new Editor(game, () => undefined);
});

function build(defId: string, col: number, row: number): void {
  editor.startPlacing(defId, { col, row });
  editor.confirm();
}

const placed = (index = 0) => game.city.buildings[index];

describe('giro no mapa', () => {
  it('nos giros ímpares, a área troca de colunas e linhas', () => {
    expect([0, 1, 2, 3].map((turn) => turnedFootprint([4, 2], turn))).toEqual([
      [4, 2],
      [2, 4],
      [4, 2],
      [2, 4],
    ]);
  });

  it('gira a prévia e compra já virada; quatro giros voltam ao começo', () => {
    editor.startPlacing('long', { col: 10, row: 10 });
    const start = editor.preview?.area;
    editor.rotate();
    expect(editor.preview).toMatchObject({ turn: 1, area: { cols: 2, rows: 4 } });
    for (let i = 0; i < 3; i++) editor.rotate();
    expect(editor.preview).toMatchObject({ turn: 0, area: start });
    editor.rotate();
    editor.confirm();
    expect(placed()?.turn).toBe(1);
  });

  it('depois de girar, a prévia aparece inteira até confirmar ou cancelar', () => {
    editor.startPlacing('long', { col: 10, row: 10 });
    expect(editor.preview?.isTurned).toBe(false);
    editor.rotate();
    editor.movePreviewTo({ col: 4, row: 4 });
    expect(editor.preview?.isTurned).toBe(true);
    editor.cancel();
    editor.startPlacing('long', { col: 10, row: 10 });
    expect(editor.preview?.isTurned).toBe(false);
  });

  it('gira a construção selecionada no lugar', () => {
    build('square', 4, 4);
    editor.tap({ col: 4, row: 4 }, 1);
    editor.rotate();
    expect(placed()).toMatchObject({ turn: 1, tile: { col: 4, row: 4 } });
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: 1 });
  });

  it('se não couber girada, vai para a mão para escolher o lugar', () => {
    build('long', 4, 4);
    const before = placed();
    // Ocupa uma faixa logo abaixo, por onde a construção passaria ao virar.
    build('square', 3, 6);
    editor.tap({ col: 4, row: 4 }, 1);
    editor.rotate();
    expect(editor.mode).toMatchObject({ kind: 'moving', buildingId: 1, turn: 1 });
    expect(editor.preview?.check).toBe('occupied');
    editor.cancel();
    expect(placed()).toEqual(before);
  });

  it('girar na mão, sem sair do lugar, também vale ao confirmar', () => {
    build('square', 4, 4);
    editor.startMoving(1);
    editor.rotate();
    editor.confirm();
    expect(placed()).toMatchObject({ turn: 1, tile: { col: 4, row: 4 } });
  });

  it('sem nada na mão nem selecionado, não há o que girar', () => {
    expect(editor.canRotate).toBe(false);
  });

  it('o Monte Fuji, que é um marco, não gira', () => {
    const island = new Game(
      testData([rawBuildings.find(({ id }) => id === 'mount_fuji')]),
      () => 0,
    );
    const [fuji] = island.city.buildings;
    expect(fuji).toBeDefined();
    expect(island.rotate(fuji?.id ?? 0)).toBe(false);
    const hands = new Editor(island, () => undefined);
    hands.mode = { kind: 'idle', selectedId: fuji?.id ?? 0 };
    expect(hands.canRotate).toBe(false);
    hands.rotate();
    expect(island.city.buildings[0]).toEqual(fuji);
  });

  it('o save guarda o giro, e saves antigos ficam sem giro', () => {
    build('square', 4, 4);
    game.rotate(1);
    const text = game.serialize();
    expect(parseSave(text, data.catalog).state.cities[0]?.buildings[0]?.turn).toBe(1);
    const old = JSON.parse(text) as { version: number; cities: { buildings: object[] }[] };
    old.version = 10;
    for (const building of old.cities[0]?.buildings ?? []) Reflect.deleteProperty(building, 'turn');
    const loaded = parseSave(JSON.stringify(old), data.catalog);
    expect(loaded.state.cities[0]?.buildings[0]?.turn).toBe(0);
  });
});

describe('giro no desenho', () => {
  const catalog = testCatalog(rawBuildings);
  const draw = (id: string, turn: number) => {
    const def = catalog.byId.get(id);
    if (!def) throw new Error(id);
    return generateBuilding(def.art, def.footprint, { stars: 0, variant: 0, turn });
  };

  it('todas as construções são desenhadas nas quatro posições, com a largura da área', () => {
    for (const def of catalog.items) {
      for (const turn of [1, 2, 3]) {
        const [cols, rows] = turnedFootprint(def.footprint, turn);
        const image = draw(def.id, turn);
        expect(image.width, `${def.id} ${turn}`).toBe((cols + rows) * 16);
        expect(image.data.some(Boolean), `${def.id} ${turn}`).toBe(true);
      }
    }
  });

  it('cada posição de um prédio mostra um desenho diferente', () => {
    const images = [0, 1, 2, 3].map((turn) => draw('machiya', turn).data.join());
    expect(new Set(images).size).toBe(4);
  });
});
