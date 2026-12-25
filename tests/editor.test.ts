import { beforeEach, describe, expect, it } from 'vitest';
import { Editor } from '../src/core/editor';
import { Game } from '../src/core/game';
import { testData, testItem } from './helpers';

const data = testData([testItem('small', 2, 2), testItem('big', 4, 4)]);
let game: Game;
let editor: Editor;

beforeEach(() => {
  game = new Game(data, () => 0);
  editor = new Editor(game, () => undefined);
});

function build(defId: string, col: number, row: number): void {
  editor.startPlacing(defId, { col, row });
  editor.movePreviewTo({ col, row });
  editor.confirm();
}

describe('Editor', () => {
  it('coloca só depois de confirmar', () => {
    editor.chooseTool('build');
    editor.startPlacing('big', { col: 6, row: 6 });
    expect(editor.preview?.area).toEqual({ col: 5, row: 5, cols: 4, rows: 4 });
    expect(game.city.buildings).toHaveLength(0);
    editor.confirm();
    expect(game.city.buildings).toHaveLength(1);
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: null });
  });

  it('não confirma em lugar inválido e mantém a prévia', () => {
    build('big', 4, 4);
    editor.startPlacing('small', { col: 5, row: 5 });
    editor.movePreviewTo({ col: 5, row: 5 });
    expect(editor.preview?.check).toBe('occupied');
    editor.confirm();
    expect(game.city.buildings).toHaveLength(1);
    expect(editor.mode.kind).toBe('placing');
  });

  it('começa a prévia no lugar livre mais perto do centro da tela', () => {
    build('big', 4, 4);
    editor.startPlacing('small', { col: 7, row: 5 });
    expect(editor.preview?.check).toBe('ok');
    expect(editor.preview?.area).toMatchObject({ col: 8, row: 5 });
  });

  it('cancelar um movimento deixa a construção no lugar', () => {
    build('small', 2, 2);
    editor.startMoving(1);
    editor.tap({ col: 8, row: 8 }, null);
    editor.cancel();
    expect(game.city.buildings[0]?.tile).toEqual({ col: 2, row: 2 });
  });

  it('pede confirmação para remover construção, mas não para rua', () => {
    build('small', 2, 2);
    editor.startRoad();
    editor.tap({ col: 6, row: 6 }, null);
    editor.chooseTool('sell');
    editor.tap({ col: 6, row: 6 }, null);
    expect(game.city.roads.size).toBe(0);
    editor.tap({ col: 2, row: 2 }, 1);
    expect(game.city.buildings).toHaveLength(1);
    editor.cancel();
    expect(editor.mode).toEqual({ kind: 'sell', pendingId: null });
    editor.tap({ col: 2, row: 2 }, 1);
    editor.confirm();
    expect(game.city.buildings).toHaveLength(0);
  });

  it('traça ruas contínuas mesmo com o ponteiro saltando tiles', () => {
    editor.startRoad();
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.extendRoadStroke({ col: 5, row: 3 });
    editor.endRoadStroke(false);
    expect(game.city.roads.size).toBe(7);
  });

  it('desfaz o traço curto quando o gesto vira pinça, e preserva o longo', () => {
    editor.startRoad();
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.endRoadStroke(true);
    expect(game.city.roads.size).toBe(0);
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.extendRoadStroke({ col: 8, row: 1 });
    editor.endRoadStroke(true);
    expect(game.city.roads.size).toBe(8);
  });

  it('devolve o dinheiro do traço desfeito', () => {
    editor.startRoad();
    editor.beginRoadStroke({ col: 1, row: 1 });
    expect(game.state.coins).toBe(990);
    editor.endRoadStroke(true);
    expect(game.state.coins).toBe(1000);
  });

  it('confirmar um movimento sem sair do lugar só fecha a ferramenta', () => {
    build('small', 2, 2);
    editor.startMoving(1);
    editor.confirm();
    expect(editor.mode.kind).toBe('idle');
  });

  it('na visão das ruas, o toque ignora as construções, mas alcança as ruas', () => {
    build('small', 2, 2);
    game.addRoads([
      { col: 2, row: 3 },
      { col: 8, row: 8 },
    ]);
    const roads = game.city.roads.size;
    editor.tap({ col: 2, row: 2 }, 1);
    editor.toggleRoadView();
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: null });
    editor.tap({ col: 2, row: 2 }, 1);
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: null });
    editor.chooseTool('sell');
    editor.tap({ col: 2, row: 2 }, 1);
    expect(editor.mode).toEqual({ kind: 'sell', pendingId: null });
    editor.tap({ col: 8, row: 8 }, null);
    expect(game.city.roads.size).toBe(roads - 1);
    expect(game.city.buildings).toHaveLength(1);
    editor.toggleRoadView();
    editor.tap({ col: 2, row: 2 }, 1);
    expect(editor.mode).toEqual({ kind: 'sell', pendingId: 1 });
  });

  it('abrir e fechar a visão das ruas não interrompe quem está traçando', () => {
    editor.startRoad();
    editor.toggleRoadView();
    expect(editor.mode.kind).toBe('road');
    editor.toggleRoadView();
    expect(editor.mode.kind).toBe('road');
  });

  it('escolher Mover sai da visão das ruas', () => {
    editor.toggleRoadView();
    editor.chooseTool('move');
    expect(editor.isRoadView).toBe(false);
  });

  it('com a rua ativa, Construir abre a loja', () => {
    editor.startRoad();
    editor.chooseTool('build');
    expect(editor.mode.kind).toBe('shop');
  });

  it('escolher a ferramenta ativa a desliga', () => {
    editor.chooseTool('sell');
    expect(editor.activeTool).toBe('sell');
    editor.chooseTool('sell');
    expect(editor.activeTool).toBeNull();
  });
});
