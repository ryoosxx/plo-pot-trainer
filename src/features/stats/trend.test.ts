import type { SessionSummary } from '../../store/schema';
import { accuracyFloor, accuracyTrend, timeCeiling, timeTrend } from './trend';

const now = new Date('2026-09-10T12:00:00');
const item = (
  id: string,
  correct: number,
  total: number,
  averageMs = 6000,
): SessionSummary => ({
  id,
  endedAt: '2026-09-08T03:00:00.000Z',
  mode: 'max-raise',
  total,
  correct,
  averageMs,
});

describe('推移', () => {
  // 保存は新しい順
  const summaries = [
    item('new', 9, 10, 4000),
    item('tiny', 0, 2),
    item('mid', 7, 10, 7000),
    item('old', 4, 10, 12_000),
  ];

  it('古い順に並べ、数問だけのセッションは除く', () => {
    const points = accuracyTrend(summaries, 10, now);
    expect(points.map((point) => point.key)).toEqual(['old', 'mid', 'new']);
    expect(points.map((point) => point.value)).toEqual([0.4, 0.7, 0.9]);
    expect(points[2]?.label).toBe('9/8 90%');
  });

  it('件数を超えたら新しいほうを残す', () => {
    const points = accuracyTrend(summaries, 2, now);
    expect(points.map((point) => point.key)).toEqual(['mid', 'new']);
    expect(accuracyFloor(points)).toBe(0.5);
  });

  it('軸は値が収まる範囲にする', () => {
    expect(accuracyFloor(accuracyTrend(summaries, 10, now))).toBe(0);
    expect(timeCeiling(timeTrend(summaries, 10, now))).toBe(15_000);
    expect(timeCeiling([])).toBe(5000);
  });
});
