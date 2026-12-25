import { describe, expect, it } from 'vitest';
import { formatDuration, formatNumber, money, plural } from '../src/ui/format';

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [999.9, '999'],
    [1000, '1.000'],
    [12_345, '12.345'],
    [999_999.9, '999.999'],
    [3_400_000, '3.400.000'],
    [2.5e12, '2.500.000.000.000'],
    [2 ** 70, '1.180.591.620.717.411.303.424'],
    [-1500, '-1.500'],
  ])('%d vira "%s"', (value, text) => {
    expect(formatNumber(value)).toBe(text);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0s'],
    [400, '1s'],
    [45_000, '45s'],
    [60_000, '1min'],
    [310_000, '5min 10s'],
    [3_600_000, '1h'],
    [5_400_000, '1h 30min'],
  ])('%d ms vira "%s"', (value, text) => {
    expect(formatDuration(value)).toBe(text);
  });
});

it('plural', () => {
  expect(plural(1, 'gema', 'gemas')).toBe('1 gema');
  expect(plural(2000, 'gema', 'gemas')).toBe('2.000 gemas');
});

it('money', () => {
  expect(money(1200)).toBe('1.200 de dinheiro');
});
