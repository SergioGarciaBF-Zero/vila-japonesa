import { describe, expect, it } from 'vitest';
import { SHORTCUTS, shortcutFor } from '../src/core/shortcuts';

describe('atalhos do teclado', () => {
  it.each([
    ['build', ['KeyC', 'Digit1', 'Numpad1']],
    ['sell', ['KeyV', 'Digit2', 'Numpad2']],
    ['move', ['KeyB', 'Digit3', 'Numpad3']],
    ['missions', ['KeyN', 'Digit4', 'Numpad4']],
    ['roads', ['KeyR']],
    ['hover-collect', ['KeyF']],
    ['buttons', ['KeyO']],
  ])('%s', (id, codes) => {
    expect(codes.map(shortcutFor)).toEqual(codes.map(() => id));
  });

  it('não usa as letras que movem o mapa nem repete tecla', () => {
    const letters = Object.values(SHORTCUTS).map(({ letter }) => letter);
    expect(new Set(letters).size).toBe(letters.length);
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyH', 'Digit5', 'Escape']) {
      expect(shortcutFor(code)).toBeNull();
    }
  });
});
