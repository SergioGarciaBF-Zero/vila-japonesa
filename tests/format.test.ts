import { describe, expect, it } from 'vitest';
import { formatDuration, formatNumber, plural } from '../src/ui/format';

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [999.9, '999'],
    [1000, '1 mil'],
    [1290, '1,2 mil'],
    [12_345, '12,3 mil'],
    [999_999, '999,9 mil'],
    [1_000_000, '1 mi'],
    [3_400_000, '3,4 mi'],
    [1e9, '1 bi'],
    [2.5e12, '2,5 tri'],
    [1e36, '1000000 non'],
    [-1500, '-1,5 mil'],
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
  expect(plural(1, 'moeda', 'moedas')).toBe('1 moeda');
  expect(plural(2000, 'moeda', 'moedas')).toBe('2 mil moedas');
});
