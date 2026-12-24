import { describe, expect, it } from 'vitest';
import document from '../CLAUDE.md?raw';
import { loadGameData } from '../src/core/data';
import { PROFILES, simulate } from '../src/game/simulator';

const data = loadGameData();

/** Converte "1h30", "45min" ou "20s" em segundos. */
function seconds(text: string): number {
  const match = /^(?:(\d+)h)?(\d+)?(min|s)?$/.exec(text);
  if (!match) throw new Error(`Duração inválida: "${text}".`);
  const [, hours = '0', value = '0', unit] = match;
  return Number(hours) * 3600 + Number(value) * (unit === 's' ? 1 : 60);
}

describe('catálogo', () => {
  it('tem os mesmos números das tabelas do CLAUDE.md', () => {
    const integer = (text: string): number => Number(text.replaceAll('.', ''));
    const rows = document
      .split('\n')
      .filter((line) => /^\| \d+ \| [a-z_]+ \|/.test(line))
      .map((line) => line.split('|').map((cell) => cell.trim()));
    expect(rows).toHaveLength(32);
    for (const row of rows) {
      const [, , id = '', name, level, area, cost, build = '', cycle = '', ...rest] = row;
      const [income = '', people = '', xp = ''] = rest;
      const def = data.catalog.byId.get(id);
      expect(
        {
          name: def?.name,
          level: String(def?.level),
          area: def?.footprint.join('x'),
          cost: def?.cost,
          build: def?.buildSeconds,
          cycle: def?.cycleSeconds,
          income: def?.income,
          people: (def?.population ?? 0) + (def?.populationRequired ?? 0),
          xp: def?.xp,
        },
        id,
      ).toEqual({
        name,
        level,
        area,
        cost: { coins: integer(cost ?? ''), gems: 0 },
        build: seconds(build),
        cycle: seconds(cycle),
        income: integer(income),
        people: integer(people),
        xp: integer(xp),
      });
    }
  });

  it('tem pelo menos 15 casas e 15 empreendimentos', () => {
    const count = (type: string): number =>
      data.catalog.items.filter((def) => def.type === type).length;
    expect(count('house')).toBeGreaterThanOrEqual(15);
    expect(count('business')).toBeGreaterThanOrEqual(15);
  });
});

describe('ritmo do jogo', () => {
  const regular = PROFILES[1];
  if (!regular) throw new Error('Falta o perfil regular.');
  const { marks } = simulate(data, regular, 25);
  const mark = (level: number) => marks.find((entry) => entry.level === level);

  it('começa rápido', () => {
    expect(mark(2)?.playedMinutes).toBeLessThan(3);
    expect(mark(5)?.playedMinutes).toBeLessThan(25);
    expect(mark(10)?.hours).toBeLessThan(3 * 24);
  });

  it('libera o último item da tabela em semanas, não em dias nem meses', () => {
    expect(mark(30)?.hours).toBeGreaterThan(6 * 24);
    expect(mark(30)?.hours).toBeLessThan(25 * 24);
  });
});
