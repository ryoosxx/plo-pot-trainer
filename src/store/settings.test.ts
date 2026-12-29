import {
  DEFAULT_SETTINGS,
  RATE_PRESETS,
  normalizeStake,
  type Settings,
} from './schema';
import { decodeReviewItems, decodeSessions, decodeSettings } from './persist';
import { useSettingsStore } from './settings';
import {
  generateHandQuestions,
  generateMaxRaiseQuestion,
} from '../features/quiz/generate';
import type { AnteType, Level } from '../domain/types';

const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

function expectPlayable(settings: Settings): void {
  for (const level of LEVELS) {
    expect(() =>
      generateMaxRaiseQuestion({ ...settings, levels: [level] }, 7),
    ).not.toThrow();
  }
  expect(() => generateHandQuestions(settings, 7)).not.toThrow();
}

describe('どの設定でも出題できる', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  });

  it('アンティ設定後にレートを変えても作れる', () => {
    const store = () => useSettingsStore.getState();
    for (const ante of ['bb', 'all'] as AnteType[]) {
      store().setRatePreset('1/2');
      store().setAnteType(ante);
      for (const { id } of RATE_PRESETS) {
        store().setRatePreset(id);
        expect(store().ante % store().unit).toBe(0);
        expectPlayable(store());
      }
    }
  });

  it('アンティ額は最小チップの倍数にそろう', () => {
    const store = () => useSettingsStore.getState();
    store().setRatePreset('100/200');
    store().setAnteType('bb');
    store().setAnte(300);
    expect(store().ante).toBe(300);
    store().setAnte(201);
    expect(store().ante).toBe(200);
  });

  it('カスタムは BB が SB 以上のときだけ保存する', () => {
    const store = () => useSettingsStore.getState();
    store().setCustomRate(25, 50);
    for (const [sb, bb] of [
      [5, 2],
      [0, 2],
      [1, 0],
      [1, 10_001],
    ] as const) {
      store().setCustomRate(sb, bb);
      expect([store().sb, store().bb]).toEqual([25, 50]);
    }
    store().setCustomRate(50, 50);
    expect([store().sb, store().bb]).toEqual([50, 50]);
  });

  it.each([
    [1, 10_000],
    [7, 9_999],
    [10_000, 10_000],
    [3, 100],
  ])('入力できる額ならどの組み合わせでも出題できる: %i/%i', (sb, bb) => {
    const store = () => useSettingsStore.getState();
    store().setCustomRate(sb, bb);
    expect([store().sb, store().bb]).toEqual([sb, bb]);
    for (const ante of ['none', 'bb', 'all'] as AnteType[]) {
      store().setAnteType(ante);
      expectPlayable(store());
    }
  });

  it.each([
    [1, 2, 'bb', 0],
    [25, 50, 'all', 25],
    [3, 7, 'bb', 7],
    [500, 1000, 'all', 3],
  ] as const)(
    'normalizeStake(%i, %i, %s, %i) で作れる',
    (sb, bb, anteType, ante) => {
      expectPlayable({
        ...DEFAULT_SETTINGS,
        ...normalizeStake(sb, bb, anteType, ante),
      });
    },
  );
});

describe('旧データの読み込み', () => {
  it('新しい項目が無い設定は、初期化せず既定値で補う', () => {
    const old: Record<string, unknown> = {
      ...DEFAULT_SETTINGS,
      ratePreset: '2/5',
      sb: 2,
      bb: 5,
    };
    delete old.revealSpeed;
    delete old.autoNext;
    const { value, notice } = decodeSettings(JSON.stringify(old));
    expect(notice).toBeNull();
    expect(value.bb).toBe(5);
    expect(value.ratePreset).toBe('2/5');
    expect(value.revealSpeed).toBe('normal');
    expect(value.autoNext).toBe(false);
  });

  it('出題できない組み合わせで保存された設定は直して読む', () => {
    const { value, notice } = decodeSettings(
      JSON.stringify({
        ...DEFAULT_SETTINGS,
        ratePreset: '100/200',
        sb: 100,
        bb: 200,
        unit: 100,
        anteType: 'bb',
        ante: 2,
      }),
    );
    expect(notice).toBeNull();
    expect(value.ante).toBe(200);
    expectPlayable(value);
  });

  it('チップ・3 倍に付いていた Lv1 を外し、ポットクイズのレベルは残す', () => {
    const record = (mode: string) => ({
      questionId: mode,
      seed: 1,
      level: 1,
      mode,
      answer: 7,
      input: 7,
      correct: true,
      elapsedMs: 1000,
      timedOut: false,
      mistake: null,
      at: '2026-09-08T00:00:30.000Z',
    });
    const { value } = decodeSessions(
      JSON.stringify([
        {
          id: 'old',
          mode: 'max-raise',
          startedAt: '2026-09-08T00:00:00.000Z',
          endedAt: '2026-09-08T00:01:00.000Z',
          completed: true,
          records: [record('max-raise'), record('chips'), record('triple')],
          settingsSnapshot: DEFAULT_SETTINGS,
        },
      ]),
    );
    expect(value[0]?.records.map((item) => item.level)).toEqual([
      1,
      null,
      null,
    ]);
  });

  it('復習リストは壊れた 1 件だけ捨てる', () => {
    const good = {
      id: 'l1-s1',
      mode: 'max-raise',
      level: 1,
      seed: 1,
      step: 0,
      settings: DEFAULT_SETTINGS,
      addedAt: '2026-09-08T00:00:00.000Z',
    };
    const { value, notice } = decodeReviewItems(
      JSON.stringify([
        good,
        { id: 'bad' },
        { ...good, id: 'no-level', level: null },
      ]),
    );
    expect(notice).toBeNull();
    expect(value.map((item) => item.id)).toEqual(['l1-s1']);
    expect(decodeReviewItems('[').notice).toBe('corrupt');
  });
});
