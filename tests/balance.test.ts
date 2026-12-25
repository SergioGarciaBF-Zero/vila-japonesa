import { describe, expect, it } from 'vitest';
import document from '../CLAUDE.md?raw';
import { loadGameData } from '../src/core/data';
import { MAX_DECORATION_BONUS } from '../src/game/bonus';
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
    const priced = data.catalog.items.filter(
      ({ type, cost }) => type !== 'decoration' && cost.coins > 0,
    );
    expect(rows.map(([, , id]) => id)).toEqual(priced.map(({ id }) => id));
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

  it('tem as decorações do CLAUDE.md', () => {
    const rows = document
      .slice(document.indexOf('### Decorações'))
      .split('\n')
      .filter((line) => /^\| (?!id )[a-z_]+ \|/.test(line))
      .map((line) => line.split('|').map((cell) => cell.trim()));
    const written = rows.map(([, id, name, level, area, cost, bonus, radius, xp]) =>
      [
        id,
        name,
        level,
        area,
        cost?.replaceAll('.', ''),
        bonus,
        radius,
        xp?.replaceAll('.', ''),
      ].join(' | '),
    );
    const real = data.catalog.items
      .filter((def) => def.type === 'decoration')
      .map(({ id, name, level, footprint, cost, bonus, xp }) =>
        [
          id,
          name,
          level,
          footprint.join('x'),
          cost.coins,
          `+${bonus?.percent}%`,
          bonus?.radius,
          xp,
        ].join(' | '),
      );
    expect(written).toEqual(real);
  });

  it('tem decorações para todos os momentos do jogo', () => {
    const decorations = data.catalog.items.filter((def) => def.type === 'decoration');
    expect(decorations.length).toBeGreaterThanOrEqual(56);
    // Nunca se passa muito tempo sem uma novidade, do começo ao fim do catálogo.
    const levels = decorations.map(({ level }) => level);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    levels.slice(1).forEach((level, i) => expect(level - (levels[i] ?? 0)).toBeLessThanOrEqual(3));
    // Uma só não passa do limite de todas somadas, e cada uma alcança ao menos os vizinhos.
    for (const { id, bonus } of decorations) {
      expect((bonus?.percent ?? 0) / 100, id).toBeLessThanOrEqual(MAX_DECORATION_BONUS);
      expect(bonus?.radius, id).toBeGreaterThanOrEqual(2);
    }
  });

  it('tem pelo menos 66 casas e 66 empreendimentos', () => {
    const count = (type: string): number =>
      data.catalog.items.filter((def) => def.type === type).length;
    expect(count('house')).toBeGreaterThanOrEqual(66);
    expect(count('business')).toBeGreaterThanOrEqual(66);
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

  it('chega ao nível 30 em alguns dias, e ao último item da tabela em semanas', () => {
    expect(mark(30)?.hours).toBeGreaterThan(4 * 24);
    expect(mark(30)?.hours).toBeLessThan(25 * 24);
    const last = Math.max(...data.catalog.items.map((def) => def.level));
    expect(mark(last)?.hours ?? Infinity).toBeGreaterThan(14 * 24);
  });
});
