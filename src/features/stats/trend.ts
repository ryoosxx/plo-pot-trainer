import type { TrendPoint } from '../../components/ui/TrendLine';
import { formatMs, formatPercent, formatShortDate } from '../../lib/format';
import type { SessionSummary } from '../../store/schema';

/** 数問だけのセッションは 0% や 100% に振れやすいので、推移には入れない。 */
const MIN_QUESTIONS = 5;

/** 新しい順の要約から、古い順の直近 limit 件を取り出す。 */
function recent(
  summaries: readonly SessionSummary[],
  limit: number,
): SessionSummary[] {
  return summaries
    .filter((item) => item.total >= MIN_QUESTIONS)
    .slice(0, limit)
    .reverse();
}

export function accuracyTrend(
  summaries: readonly SessionSummary[],
  limit: number,
  now: Date,
): TrendPoint[] {
  return recent(summaries, limit).map((item) => {
    const value = item.correct / item.total;
    return {
      key: item.id,
      value,
      label: `${formatShortDate(item.endedAt, now)} ${formatPercent(value)}`,
    };
  });
}

export function timeTrend(
  summaries: readonly SessionSummary[],
  limit: number,
  now: Date,
): TrendPoint[] {
  return recent(summaries, limit).map((item) => ({
    key: item.id,
    value: item.averageMs,
    label: `${formatShortDate(item.endedAt, now)} ${formatMs(item.averageMs)}`,
  }));
}

/** 正答率の軸の下端。50% か、それを下回る値があれば 0%。 */
export function accuracyFloor(points: readonly TrendPoint[]): number {
  return points.some((point) => point.value < 0.5) ? 0 : 0.5;
}

/** 時間の軸の上端。5 秒刻みで、いちばん長い値が収まる額。 */
export function timeCeiling(points: readonly TrendPoint[]): number {
  const max = points.reduce((m, point) => Math.max(m, point.value), 0);
  return Math.max(1, Math.ceil(max / 5000)) * 5000;
}
