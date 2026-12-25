import { describe, expect, it } from 'vitest';
import { SHORTCUTS, shortcutFor } from '../src/core/shortcuts';

describe('atalhos do teclado', () => {
  it.each([
    ['build', ['KeyC', 'Digit1', 'Numpad1']],
    ['sell', ['KeyV', 'Digit2', 'Numpad2']],
    ['move', ['KeyB', 'Digit3', 'Numpad3']],
    ['missions', ['KeyN', 'Digit4', 'Numpad4']],
    ['roads', ['KeyR', 'Digit6', 'Numpad6']],
    ['hover-collect', ['KeyF', 'Digit5', 'Numpad5']],
    ['buttons', ['KeyO', 'Digit7', 'Numpad7']],
  ])('%s', (id, codes) => {
    expect(codes.map(shortcutFor)).toEqual(codes.map(() => id));
  });

  it('não usa as letras que movem o mapa nem repete tecla', () => {
    const keys = Object.values(SHORTCUTS).flatMap(({ letter, digit }) => [letter, digit]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyH', 'Digit8', 'Escape']) {
      expect(shortcutFor(code)).toBeNull();
    }
  });
});
