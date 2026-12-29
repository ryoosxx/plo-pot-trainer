import { analyze } from '../../domain/potLimit';
import { breakdown, totalOf } from '../../domain/chips';
import { generateQuestion, scenarioHash } from '../../domain/generator';
import type { Level } from '../../domain/types';
import { DEFAULT_SETTINGS } from '../../store/schema';
import {
  createDrillSource,
  eligibleLevels,
  generateChipQuestion,
  generateHandQuestions,
  generateMaxRaiseQuestion,
  generateTripleQuestion,
  rebuildQuestion,
  toReviewItem,
} from './generate';
import { timesThree } from '../../domain/triple';

describe('generateDrill の答えは domain 関数と一致する', () => {
  it('チップ分解は breakdown の枚数、合計は totalOf', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const q = generateChipQuestion(DEFAULT_SETTINGS, seed);
      if (q.variant === 'breakdown') {
        const parts = breakdown(q.amount, q.denoms);
        let count = 0;
        for (const part of parts) count += part.count;
        expect(q.answer).toBe(count);
      } else {
        expect(q.answer).toBe(totalOf(q.parts));
      }
    }
  });

  it('最大レイズは analyze().maxRaiseTo', () => {
    const q = generateMaxRaiseQuestion(DEFAULT_SETTINGS, 11);
    expect(q.answer).toBe(analyze(q.scenario).maxRaiseTo);
  });

  it('保存された addChips 設定でも答えは raise-to', () => {
    const q = generateMaxRaiseQuestion(
      { ...DEFAULT_SETTINGS, answerType: 'addChips' },
      11,
    );
    expect(q.answer).toBe(analyze(q.scenario).maxRaiseTo);
  });

  it('1 ハンド通しの答えは、宣言された局面の analyze().maxRaiseTo', () => {
    const questions = generateHandQuestions(DEFAULT_SETTINGS, 13);
    expect(questions.length).toBeGreaterThanOrEqual(3);
    questions.forEach((q, step) => {
      expect(q.answer).toBe(analyze(q.scenario).maxRaiseTo);
      expect(q.step).toBe(step);
      expect(q.stepCount).toBe(questions.length);
    });
  });

  it('復習の材料から同じ問題を作り直せる', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const originals = [
        generateMaxRaiseQuestion(
          { ...DEFAULT_SETTINGS, levels: [1, 2, 3, 4, 5, 6] },
          seed,
        ),
        generateChipQuestion(DEFAULT_SETTINGS, seed),
        generateTripleQuestion(DEFAULT_SETTINGS, seed),
        ...generateHandQuestions(DEFAULT_SETTINGS, seed),
      ];
      for (const question of originals) {
        const rebuilt = rebuildQuestion(
          toReviewItem(question, '2026-09-08T00:00:00.000Z'),
        );
        expect(rebuilt?.id).toBe(question.id);
        expect(rebuilt?.answer).toBe(question.answer);
      }
    }
  });

  it('復習は指定した問題だけを出して終わる', () => {
    const items = [3, 4].map((seed) =>
      toReviewItem(
        generateTripleQuestion(DEFAULT_SETTINGS, seed),
        '2026-09-08T00:00:00.000Z',
      ),
    );
    const source = createDrillSource('review', DEFAULT_SETTINGS, 1, [], items);
    expect(source.total).toBe(2);
    expect(source.next()?.id).toBe('triple-3');
    expect(source.next()?.id).toBe('triple-4');
    expect(source.next()).toBeNull();
  });

  it('3倍ドリルの答えは timesThree', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const q = generateTripleQuestion(DEFAULT_SETTINGS, seed);
      expect(q.value).toBeGreaterThanOrEqual(14);
      expect(q.value).toBeLessThanOrEqual(99);
      expect(q.answer).toBe(timesThree(q.value));
    }
  });

  it('苦手レベルの重みで出題レベルが偏る', () => {
    const weak = [
      { level: 1 as const, total: 20, correct: 19, averageMs: 3000 },
      { level: 2 as const, total: 20, correct: 2, averageMs: 18000 },
      { level: 3 as const, total: 20, correct: 18, averageMs: 4000 },
    ];
    const counts: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
    for (let seed = 1; seed <= 80; seed++) {
      const q = generateMaxRaiseQuestion(DEFAULT_SETTINGS, seed, weak);
      if (q.level === 1 || q.level === 2 || q.level === 3) {
        counts[q.level] += 1;
      }
    }
    expect(counts[2]).toBeGreaterThan(counts[1]);
    expect(counts[2]).toBeGreaterThan(counts[3]);
  });
});

describe('P1-4 出題設定', () => {
  it('straddle none では Lv3 を出題対象から外す', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      straddle: 'none' as const,
      levels: [1, 2, 3] as Level[],
    };
    expect(eligibleLevels(settings)).toEqual([1, 2]);
    for (let seed = 1; seed <= 40; seed++) {
      expect(generateMaxRaiseQuestion(settings, seed).level).not.toBe(3);
    }
  });

  it('下限以上のレベルだけを出題する', () => {
    const settings = { ...DEFAULT_SETTINGS, levels: [4, 5, 6] as Level[] };
    expect(eligibleLevels(settings)).toEqual([4, 5, 6]);
    for (let seed = 1; seed <= 40; seed++) {
      expect(
        generateMaxRaiseQuestion(settings, seed).level,
      ).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('Lv5 の人数', () => {
  it('フォールドした席がある、少人数のポットも出る', () => {
    const live = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const q = generateMaxRaiseQuestion(
        { ...DEFAULT_SETTINGS, levels: [5] },
        seed,
      );
      live.add(q.scenario.seats.filter((seat) => !seat.folded).length);
    }
    expect([...live].some((count) => count <= 3)).toBe(true);
    expect(live.size).toBeGreaterThanOrEqual(4);
  });
});

describe('P2-1 重複排除とバリエーション', () => {
  it('Lv1〜3 混合 20 問セッション 300 回でハッシュ重複 0', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      levels: [1, 2, 3] as Level[],
      questionCount: 20 as const,
    };
    for (let sess = 0; sess < 300; sess++) {
      const hashes: string[] = [];
      const recent: string[] = [];
      for (let i = 0; i < 20; i++) {
        const q = generateMaxRaiseQuestion(
          settings,
          sess * 1000 + i + 1,
          [],
          recent,
        );
        const hash = scenarioHash(q.scenario);
        expect(hashes).not.toContain(hash);
        hashes.push(hash);
        recent.push(hash);
        if (recent.length > 30) recent.shift();
      }
    }
  }, 120_000);

  it('Lv5 の前ポットが 10 種類以上', () => {
    const pots = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) {
      const q = generateQuestion(
        5,
        {
          stake: {
            sb: 1,
            bb: 2,
            ante: 0,
            anteType: 'none',
            unit: 1,
          },
          tableSize: 6,
          straddle: 'double',
        },
        seed,
      );
      pots.add(q.scenario.potBefore);
    }
    expect(pots.size).toBeGreaterThanOrEqual(10);
  }, 30_000);
});
