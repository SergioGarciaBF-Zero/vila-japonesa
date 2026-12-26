import { describe, expect, it } from 'vitest';
import {
  createPadTracker,
  moveCursor,
  nextInDirection,
  shortcutHint,
  stickDirection,
  stickVector,
  type Box,
  type PadButton,
} from '../src/core/gamepad';

describe('analógico', () => {
  it('ignora a folga do meio e não passa de 1', () => {
    expect(stickVector(0.1, -0.1)).toEqual({ x: 0, y: 0 });
    expect(stickVector(1, 0)).toEqual({ x: 1, y: 0 });
    const diagonal = stickVector(1, 1);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1);
    expect(stickVector(0.6, 0).x).toBeCloseTo(0.5);
  });

  it('vale como direcional só quando bem inclinado', () => {
    expect(stickDirection({ x: 0.3, y: 0 })).toBeNull();
    expect(stickDirection({ x: -0.9, y: 0.2 })).toBe('left');
    expect(stickDirection({ x: 0.1, y: 0.8 })).toBe('down');
  });
});

describe('botões', () => {
  const down = (...buttons: PadButton[]) => new Set(buttons);

  it('avisa o aperto e a soltura uma vez só', () => {
    const track = createPadTracker();
    expect(track(down('a'), 0).pressed).toEqual(['a']);
    expect(track(down('a'), 5000)).toEqual({ pressed: [], released: [] });
    expect(track(down(), 5016)).toEqual({ pressed: [], released: ['a'] });
  });

  it('repete o direcional segurado, depois de uma pausa', () => {
    const track = createPadTracker();
    const times = [0, 200, 400, 500, 560, 720].filter(
      (now) => track(down('down'), now).pressed.length > 0,
    );
    expect(times).toEqual([0, 400, 560, 720]);
  });
});

describe('marcas nos botões', () => {
  it('só marca o atalho que tem botão próprio', () => {
    expect((['build', 'hover-collect', 'roads', 'buttons'] as const).map(shortcutHint)).toEqual([
      'Y',
      'X',
      'View',
      'R3',
    ]);
    // Estes estão na barra de baixo, percorrida pelo LB e pelo RB.
    expect((['sell', 'move', 'missions'] as const).map(shortcutHint)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('próximo botão na direção', () => {
  const box = (left: number, top: number): Box => ({
    left,
    top,
    right: left + 40,
    bottom: top + 40,
  });
  const from = box(100, 100);

  it('prefere quem está em frente a quem está mais perto, mas de lado', () => {
    expect(nextInDirection(from, [box(160, 170), box(240, 100)], 'right')).toBe(1);
    expect(nextInDirection(from, [box(100, 10), box(100, 200), box(100, 150)], 'down')).toBe(2);
  });

  it('não anda quando não há nada daquele lado', () => {
    expect(nextInDirection(from, [box(200, 100)], 'left')).toBe(-1);
    expect(nextInDirection(from, [], 'up')).toBe(-1);
  });
});

describe('cursor do controle', () => {
  const view = { width: 1000, height: 500 };

  it('anda pela tela', () => {
    expect(moveCursor({ x: 500, y: 250 }, { x: 30, y: -20 }, view)).toEqual({
      cursor: { x: 530, y: 230 },
      overflow: { x: 0, y: 0 },
    });
  });

  it('para antes da borda e passa o resto para o mapa', () => {
    expect(moveCursor({ x: 890, y: 110 }, { x: 30, y: -20 }, view)).toEqual({
      cursor: { x: 900, y: 100 },
      overflow: { x: 20, y: -10 },
    });
  });
});
