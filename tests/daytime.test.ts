import { describe, expect, it } from 'vitest';
import { areLampsLit, areWindowsLit, tintAt } from '../src/art/daylight';
import { ICONS } from '../src/art/icons';
import { Game } from '../src/core/game';
import {
  clockText,
  deviceClockText,
  deviceDayTime,
  DAY_MS,
  DAY_PHASES,
  dayTime,
  firstMidnight,
  streetActivity,
} from '../src/game/daytime';
import { testData, testItem } from './helpers';

const NOW = 1_700_000_000_000;
const HOUR = DAY_MS / 24;
const at = (hour: number) => dayTime(0, hour * HOUR);

describe('movimento nas ruas', () => {
  it('é cheio de dia, baixo à noite e menor ainda de madrugada', () => {
    for (const hour of [7, 9, 12, 16]) expect(streetActivity(hour)).toBe(1);
    for (const hour of [18, 20, 23.9]) expect(streetActivity(hour)).toBeLessThanOrEqual(0.3);
    for (const hour of [0, 3, 4.9]) expect(streetActivity(hour)).toBeCloseTo(0.1);
  });

  it('muda aos poucos, inclusive na virada do dia', () => {
    for (let hour = 0; hour < 24; hour += 0.1) {
      const change = streetActivity((hour + 0.1) % 24) - streetActivity(hour);
      expect(Math.abs(change)).toBeLessThan(0.06);
    }
  });
});

describe('dia da cidade', () => {
  it('dura 15 minutos', () => {
    expect(DAY_MS).toBe(15 * 60 * 1000);
    expect(at(23.99).day).toBe(1);
    expect(at(24)).toMatchObject({ day: 2, hour: 0 });
  });

  it.each([
    [0, 'Madrugada'],
    [4.9, 'Madrugada'],
    [5, 'Manhã'],
    [11, 'Meio-dia'],
    [14, 'Tarde'],
    [18, 'Noite'],
    [23.9, 'Noite'],
  ])('às %s h é %s', (hour, name) => {
    expect(at(hour).phase.name).toBe(name);
  });

  it('o relógio anda de 10 em 10 minutos', () => {
    expect([0, 7, 9.16, 9.17, 14.5, 23.999].map(clockText)).toEqual([
      '00:00',
      '07:00',
      '09:00',
      '09:10',
      '14:30',
      '23:50',
    ]);
  });

  it('cada fase tem um ícone', () => {
    for (const { id } of DAY_PHASES) expect(ICONS[id].data.length).toBeGreaterThan(0);
  });

  it('uma cidade nova começa de manhã, e o tempo passa com o jogo fechado', () => {
    const data = testData([testItem('casa', 2, 2)]);
    let now = NOW;
    const game = new Game(data, () => now);
    expect(game.dayTime).toMatchObject({ day: 1, phase: { id: 'morning' } });
    expect(clockText(game.dayTime.hour)).toBe('07:00');
    now += DAY_MS + 6 * HOUR;
    expect(game.dayTime).toMatchObject({ day: 2, phase: { id: 'noon' } });
    // Relógio do aparelho atrasado: a hora da cidade não volta.
    now -= 3 * DAY_MS;
    expect(clockText(game.dayTime.hour)).toBe('13:00');
    expect(game.dayTime.day).toBe(2);
    game.skipTime(6 * HOUR);
    expect(clockText(game.dayTime.hour)).toBe('19:00');
    expect(dayTime(firstMidnight(now), now).day).toBe(1);
  });
});

describe('luz do dia', () => {
  it('muda aos poucos o dia inteiro, sem salto na virada', () => {
    const steps = 24 * 60;
    let last = tintAt(0);
    for (let i = 1; i <= steps; i++) {
      const next = tintAt(((i / steps) * 24) % 24);
      next.forEach((part, channel) => {
        expect(Math.abs(part - (last[channel] ?? 0))).toBeLessThanOrEqual(2);
      });
      last = next;
    }
  });

  it('é branca ao meio-dia e azulada de madrugada', () => {
    expect(tintAt(12)).toEqual([255, 255, 255]);
    const [red, , blue] = tintAt(3);
    expect(blue).toBeGreaterThan(red * 1.5);
  });

  it('postes ficam acesos a noite toda; janelas apagam em horas diferentes', () => {
    expect([12, 17, 19, 0, 5, 7].map(areLampsLit)).toEqual([false, false, true, true, true, false]);
    const ids = Array.from({ length: 100 }, (_, id) => id);
    const lit = (hour: number): number => ids.filter((id) => areWindowsLit(hour, id)).length;
    expect(lit(12)).toBe(0);
    expect(lit(21)).toBe(100);
    expect(lit(0.5)).toBeGreaterThan(20);
    expect(lit(0.5)).toBeLessThan(80);
    expect(lit(5)).toBe(0);
  });
});

describe('relógio do aparelho', () => {
  const now = new Date(2026, 11, 28, 21, 37).getTime();

  it('usa a hora e os minutos do aparelho, com a fase correspondente', () => {
    const { hour, phase } = deviceDayTime(now, now);
    expect(deviceClockText(hour)).toBe('21:37');
    expect(phase.id).toBe('night');
  });

  it('não mexe na contagem dos dias da cidade', () => {
    const midnight = now - 3 * DAY_MS;
    expect(deviceDayTime(midnight, now).day).toBe(dayTime(midnight, now).day);
  });
});
