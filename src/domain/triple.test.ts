import {
  TRIPLE_MAX,
  TRIPLE_MIN,
  generateTripleValue,
  timesThree,
  tripleParts,
} from './triple';

describe('tripleParts', () => {
  it('分けて足すと 3 倍と一致する', () => {
    expect(tripleParts(47)).toEqual([
      { base: 40, tripled: 120 },
      { base: 7, tripled: 21 },
    ]);
    expect(tripleParts(50)).toEqual([{ base: 50, tripled: 150 }]);
    for (let n = TRIPLE_MIN; n <= TRIPLE_MAX; n++) {
      const sum = tripleParts(n).reduce(
        (total, part) => total + part.tripled,
        0,
      );
      expect(sum).toBe(timesThree(n));
    }
  });
});

describe('timesThree', () => {
  it('14 と 99 の 3 倍', () => {
    expect(timesThree(14)).toBe(42);
    expect(timesThree(99)).toBe(297);
  });

  it('生成値は 14〜99 で、答えは timesThree と一致する', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const value = generateTripleValue(seed);
      expect(value).toBeGreaterThanOrEqual(TRIPLE_MIN);
      expect(value).toBeLessThanOrEqual(TRIPLE_MAX);
      expect(Number.isInteger(value)).toBe(true);
      expect(timesThree(value)).toBe(value * 3);
    }
  });
});
