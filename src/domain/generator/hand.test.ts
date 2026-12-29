import { analyze } from '../potLimit';
import {
  generateHand,
  nextToAct,
  validateScenario,
  type GeneratorSettings,
} from './index';

const BASE: GeneratorSettings = {
  stake: { sb: 1, bb: 2, ante: 0, anteType: 'none', unit: 1 },
  tableSize: 6,
  straddle: 'single',
};

const VARIANTS: [string, GeneratorSettings][] = [
  ['1/2', BASE],
  ['ストラドルなし', { ...BASE, straddle: 'none' }],
  [
    '100/200 BB アンティ',
    {
      ...BASE,
      stake: { sb: 100, bb: 200, ante: 200, anteType: 'bb', unit: 100 },
    },
  ],
  [
    '2/5 全員アンティ',
    { ...BASE, stake: { sb: 2, bb: 5, ante: 1, anteType: 'all', unit: 1 } },
  ],
];

describe('generateHand', () => {
  it('同じ seed で同じハンドになる', () => {
    expect(generateHand(BASE, 5)).toEqual(generateHand(BASE, 5));
  });

  it.each(VARIANTS)(
    '%s: 1000 ハンドの全出題が合法で、宣言者の手番になっている',
    (_name, settings) => {
      for (let seed = 1; seed <= 1000; seed++) {
        const { checkpoints } = generateHand(settings, seed);
        expect(checkpoints.length).toBeGreaterThanOrEqual(3);
        for (const { scenario, frames } of checkpoints) {
          expect(validateScenario(scenario)).toBe(true);
          expect(nextToAct(scenario)).toBe(scenario.heroSeat);
          expect(frames[frames.length - 1]).toBe(scenario);
          if (settings.straddle === 'none') {
            expect(scenario.contributions.STR).toBeUndefined();
          }
        }
      }
    },
  );

  it('宣言した席は、次のコマで答えの額ちょうどを出している', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { checkpoints } = generateHand(BASE, seed);
      for (let i = 1; i < checkpoints.length; i++) {
        const asked = checkpoints[i - 1]?.scenario;
        const next = checkpoints[i]?.frames[0];
        if (!asked || !next) throw new Error('missing checkpoint');
        // 宣言直後に次の宣言が続く場合、コマの heroSeat は次の宣言者になる
        expect(next.contributions[asked.heroSeat]).toBe(
          analyze(asked).maxRaiseTo,
        );
      }
    }
  });

  it('中央の額を答えるだけの出題は 2 割未満', () => {
    let trivial = 0;
    let total = 0;
    for (let seed = 1; seed <= 300; seed++) {
      for (const { scenario } of generateHand(BASE, seed).checkpoints) {
        total += 1;
        if (analyze(scenario).currentBet === 0) trivial += 1;
      }
    }
    expect(trivial / total).toBeLessThan(0.2);
  });

  it('フロップ以降の出題も十分に混ざる', () => {
    const streets = new Map<string, number>();
    for (let seed = 1; seed <= 300; seed++) {
      for (const { scenario } of generateHand(BASE, seed).checkpoints) {
        streets.set(scenario.street, (streets.get(scenario.street) ?? 0) + 1);
      }
    }
    for (const street of ['preflop', 'flop', 'turn', 'river']) {
      expect(streets.get(street) ?? 0).toBeGreaterThan(50);
    }
  });
});
