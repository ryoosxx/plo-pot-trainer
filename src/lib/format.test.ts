import { formatLevels, formatPercent } from './format';

describe('formatPercent', () => {
  it('切り捨てで、計算誤差には引きずられない', () => {
    expect(formatPercent(0.829)).toBe('82%');
    expect(formatPercent(0.999)).toBe('99%');
    expect(formatPercent(1)).toBe('100%');
    for (let n = 0; n <= 100; n++) {
      expect(formatPercent(n / 100)).toBe(`${n}%`);
    }
  });
});

describe('formatLevels', () => {
  it.each([
    [[1, 2, 3], 'Lv1〜3'],
    [[5], 'Lv5'],
    [[1, 2, 4, 5], 'Lv1・2・4・5'],
    [[2, 4], 'Lv2・4'],
    [[], ''],
  ] as const)('%j → %s', (levels, expected) => {
    expect(formatLevels(levels)).toBe(expected);
  });
});
