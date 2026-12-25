import { describe, expect, it } from 'vitest';
import { CURSORS, MAX_CURSOR_SIZE, type Cursor } from '../src/art/cursors';
import { FRAMES } from '../src/art/frames';
import { drawSymbols, ICONS } from '../src/art/icons';
import { FONT_ASCENT, FONT_DESCENT, UI_GLYPHS } from '../src/art/ui-font';
import { pixelScale } from '../src/ui/skin';

/** Tudo o que pode aparecer na tela: textos do código e nomes dos dados. */
const sources: Record<string, string> = import.meta.glob(
  ['../src/{ui,core,game}/**/*.ts', '../src/main.ts', '../src/data/*.json'],
  { query: '?raw', import: 'default', eager: true },
);

describe('fonte da interface', () => {
  it('tem todas as letras usadas pelo jogo', () => {
    const missing = new Set<string>();
    for (const text of Object.values(sources)) {
      for (const symbol of text) {
        if (symbol.trim() !== '' && symbol !== '`' && symbol !== '^' && !UI_GLYPHS.has(symbol)) {
          missing.add(symbol);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('cabe na altura da linha e não repete desenhos parecidos', () => {
    const drawings = new Map<string, string>();
    for (const [symbol, { pixels, advance }] of UI_GLYPHS) {
      for (const [x, y] of pixels) {
        expect(x, symbol).toBeGreaterThanOrEqual(0);
        expect(x, symbol).toBeLessThan(advance);
        expect(y, symbol).toBeGreaterThanOrEqual(-FONT_DESCENT);
        expect(y, symbol).toBeLessThan(FONT_ASCENT);
      }
      if (symbol.trim() === '' || '"“”'.includes(symbol)) continue;
      const key = pixels.map(String).sort().join(' ');
      expect(drawings.get(key), `${symbol} é igual a outra letra`).toBeUndefined();
      drawings.set(key, symbol);
    }
  });

  it('usa a mesma largura em todos os números, para eles não dançarem', () => {
    const widths = [...'0123456789'].map((digit) => UI_GLYPHS.get(digit)?.advance);
    expect(new Set(widths).size).toBe(1);
  });
});

describe('aparência', () => {
  it('desenha molduras e ícones com linhas do mesmo tamanho', () => {
    for (const [name, { width, height, data }] of Object.entries({ ...FRAMES, ...ICONS })) {
      expect(data.length, name).toBe(width * height);
    }
    expect(() => drawSymbols('kk', 'kkk')).toThrow('linha 2');
    expect(() => drawSymbols('kk', 'k')).toThrow('linha 2');
  });

  it.each([
    ['celular de 320 px', 2, 320, 568, 3],
    ['celular moderno', 3, 390, 844, 5],
    ['computador', 1, 1280, 720, 2],
    ['Windows em 125%', 1.25, 1536, 864, 2],
    ['Full HD', 1, 1920, 1080, 2],
    ['4K sem escala', 1, 3840, 2160, 3],
  ])('%s usa pixels inteiros', (_, dpr, width, height, expected) => {
    expect(pixelScale(dpr, width, height)).toBe(expected);
  });

  it('acompanha o texto maior do navegador', () => {
    expect(pixelScale(2, 390, 844, 1.5)).toBeGreaterThan(pixelScale(2, 390, 844));
  });
});

describe('cursores do mouse', () => {
  it.each(Object.entries<Cursor>(CURSORS))(
    '%s cabe no limite e aponta para o desenho',
    (_, cursor) => {
      const { image, hotspot } = cursor;
      const [x, y] = hotspot;
      expect(Math.max(image.width, image.height)).toBeLessThanOrEqual(MAX_CURSOR_SIZE);
      expect(image.data.length).toBe(image.width * image.height);
      expect(image.data[y * image.width + x]).not.toBe(0);
    },
  );
});
