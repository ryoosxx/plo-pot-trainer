import { useState } from 'react';
import {
  Choice,
  DayColumns,
  Figure,
  PageHeader,
  TrendLine,
} from '../../components/ui';
import {
  formatMs,
  formatPercent,
  formatSeconds,
  formatShortDate,
} from '../../lib/format';
import { strings } from '../../lib/strings';
import type { DrillMode } from '../../store/schema';
import { useStatsStore } from '../../store/stats';
import { aggregateSessions, totalsFromSummaries } from './aggregate';
import { accuracyFloor, accuracyTrend, timeCeiling, timeTrend } from './trend';

const FILTERS = (['max-raise', 'sim', 'triple', 'chips', 'all'] as const).map(
  (value) => ({ value, label: strings.stats.filters[value] }),
);
const HISTORY_PREVIEW = 5;
const TREND_SESSIONS = 20;

export function StatsPage() {
  const sessions = useStatsStore((s) => s.sessions);
  const summaries = useStatsStore((s) => s.summaries);
  const meta = useStatsStore((s) => s.meta);
  const [filter, setFilter] = useState<DrillMode | 'all'>('max-raise');
  const [showAll, setShowAll] = useState(false);

  const now = new Date();
  const mode = filter === 'all' ? null : filter;
  const summary = aggregateSessions(sessions, meta, now, mode);
  const history =
    mode === null ? summaries : summaries.filter((item) => item.mode === mode);
  const lifetime = totalsFromSummaries(history);
  const shown = showAll ? history : history.slice(0, HISTORY_PREVIEW);
  const accuracies = accuracyTrend(history, TREND_SESSIONS, now);
  const times = timeTrend(history, TREND_SESSIONS, now);
  const showLevels =
    mode === 'max-raise' && summary.byLevel.some((row) => row.total > 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader title={strings.stats.title} />
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-y-contain px-4 py-4 pb-10">
        <Choice
          label={strings.stats.title}
          columns={5}
          options={FILTERS}
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setShowAll(false);
          }}
        />

        {lifetime.totalQuestions === 0 && summary.totalQuestions === 0 ? (
          <p className="text-muted">{strings.stats.empty}</p>
        ) : (
          <>
            <dl className="grid grid-cols-3">
              <Figure
                label={strings.stats.total}
                value={String(lifetime.totalQuestions)}
              />
              <Figure
                label={strings.stats.accuracy}
                value={
                  lifetime.accuracy === null
                    ? '—'
                    : formatPercent(lifetime.accuracy)
                }
              />
              <Figure
                label={strings.stats.averageTime}
                value={
                  lifetime.averageMs === null
                    ? '—'
                    : formatMs(lifetime.averageMs)
                }
              />
            </dl>

            {mode !== null ? (
              <div className="space-y-5">
                <div className="h-28">
                  <TrendLine
                    title={strings.charts.accuracy}
                    points={accuracies}
                    low={accuracyFloor(accuracies)}
                    high={1}
                    format={formatPercent}
                    emptyText={strings.charts.trendEmpty}
                  />
                </div>
                <div className="h-28">
                  <TrendLine
                    title={strings.charts.time}
                    points={times}
                    low={0}
                    high={timeCeiling(times)}
                    format={formatMs}
                    formatAxis={formatSeconds}
                    emptyText={strings.charts.trendEmpty}
                  />
                </div>
              </div>
            ) : null}

            {showLevels ? (
              <section className="space-y-1">
                <h2 className="text-sm text-muted">{strings.stats.byLevel}</h2>
                <table className="w-full text-sm tabular-nums">
                  <tbody>
                    {summary.byLevel.map((row) => (
                      <tr
                        key={row.level}
                        className={`border-b border-stroke ${row.total === 0 ? 'text-muted' : ''}`}
                      >
                        <th scope="row" className="py-2 text-left font-normal">
                          {strings.common.level}
                          {row.level} {strings.levels[row.level]}
                        </th>
                        <td className="whitespace-nowrap py-2 pl-2 text-right font-bold">
                          {row.accuracy === null
                            ? '—'
                            : formatPercent(row.accuracy)}
                        </td>
                        <td className="whitespace-nowrap py-2 pl-3 text-right">
                          {row.averageMs === null
                            ? '—'
                            : formatMs(row.averageMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}

            {summary.mistakes.length > 0 ? (
              <section className="space-y-1">
                <h2 className="text-sm text-muted">{strings.stats.mistakes}</h2>
                <ul className="text-sm">
                  {summary.mistakes.slice(0, 3).map((item) => (
                    <li
                      key={item.kind}
                      className="flex justify-between gap-3 border-b border-stroke py-2"
                    >
                      <span>{strings.mistakes[item.kind]}</span>
                      <span className="shrink-0 font-bold tabular-nums">
                        {item.count}
                        {strings.stats.times}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="space-y-1">
              <h2 className="text-sm text-muted">{strings.stats.last14}</h2>
              <DayColumns
                days={summary.last14Days.map((day) => ({
                  key: day.date,
                  label: formatShortDate(`${day.date}T00:00:00`, now),
                  value: day.total,
                }))}
              />
            </section>

            {mode === null ? (
              <dl className="grid grid-cols-2">
                <Figure
                  label={strings.stats.currentStreak}
                  value={String(summary.currentStreak)}
                />
                <Figure
                  label={strings.stats.bestStreak}
                  value={String(summary.bestStreak)}
                />
              </dl>
            ) : null}

            {history.length > 0 ? (
              <section className="space-y-1">
                <h2 className="text-sm text-muted">{strings.stats.history}</h2>
                <ul className="text-sm tabular-nums">
                  {shown.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline gap-3 border-b border-stroke py-2"
                    >
                      <span className="w-12 text-muted">
                        {formatShortDate(item.endedAt, now)}
                      </span>
                      <span className="flex-1">{strings.modes[item.mode]}</span>
                      <span className="font-bold">
                        {item.correct} / {item.total}
                      </span>
                      <span className="w-12 text-right text-muted">
                        {formatMs(item.averageMs)}
                      </span>
                    </li>
                  ))}
                </ul>
                {history.length > shown.length ? (
                  <button
                    type="button"
                    className="min-h-11 w-full text-sm underline"
                    onClick={() => setShowAll(true)}
                  >
                    {strings.stats.showAll}（{history.length}）
                  </button>
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
