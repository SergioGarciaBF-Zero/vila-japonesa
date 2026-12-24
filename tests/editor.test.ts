import { beforeEach, describe, expect, it } from 'vitest';
import { Editor } from '../src/core/editor';
import { parseCatalog } from '../src/game/catalog';
import { createCity } from '../src/game/city';
import { testItem } from './helpers';

const catalog = parseCatalog([testItem('small', 2, 2), testItem('big', 4, 4)]);
let editor: Editor;

beforeEach(() => {
  editor = new Editor(catalog, createCity({ cols: 12, rows: 12 }), () => undefined);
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
    expect(editor.city.buildings).toHaveLength(0);
    editor.confirm();
    expect(editor.city.buildings).toHaveLength(1);
    expect(editor.mode).toEqual({ kind: 'idle', selectedId: null });
  });

  it('não confirma em lugar inválido e mantém a prévia', () => {
    build('big', 4, 4);
    editor.startPlacing('small', { col: 5, row: 5 });
    expect(editor.preview?.check).toBe('occupied');
    editor.confirm();
    expect(editor.city.buildings).toHaveLength(1);
    expect(editor.mode.kind).toBe('placing');
  });

  it('cancelar um movimento deixa a construção no lugar', () => {
    build('small', 2, 2);
    editor.startMoving(1);
    editor.tap({ col: 8, row: 8 }, null);
    editor.cancel();
    expect(editor.city.buildings[0]?.tile).toEqual({ col: 2, row: 2 });
  });

  it('pede confirmação para remover construção, mas não para rua', () => {
    build('small', 2, 2);
    editor.chooseTool('road');
    editor.tap({ col: 6, row: 6 }, null);
    editor.chooseTool('remove');
    editor.tap({ col: 6, row: 6 }, null);
    expect(editor.city.roads.size).toBe(0);
    editor.tap({ col: 2, row: 2 }, 1);
    expect(editor.city.buildings).toHaveLength(1);
    editor.cancel();
    expect(editor.mode).toEqual({ kind: 'remove', pendingId: null });
    editor.tap({ col: 2, row: 2 }, 1);
    editor.confirm();
    expect(editor.city.buildings).toHaveLength(0);
  });

  it('traça ruas contínuas mesmo com o ponteiro saltando tiles', () => {
    editor.chooseTool('road');
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.extendRoadStroke({ col: 5, row: 3 });
    editor.endRoadStroke(false);
    expect(editor.city.roads.size).toBe(7);
  });

  it('desfaz o traço curto quando o gesto vira pinça, e preserva o longo', () => {
    editor.chooseTool('road');
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.endRoadStroke(true);
    expect(editor.city.roads.size).toBe(0);
    editor.beginRoadStroke({ col: 1, row: 1 });
    editor.extendRoadStroke({ col: 8, row: 1 });
    editor.endRoadStroke(true);
    expect(editor.city.roads.size).toBe(8);
  });

  it('escolher a ferramenta ativa a desliga', () => {
    editor.chooseTool('road');
    expect(editor.activeTool).toBe('road');
    editor.chooseTool('road');
    expect(editor.activeTool).toBeNull();
  });
});
