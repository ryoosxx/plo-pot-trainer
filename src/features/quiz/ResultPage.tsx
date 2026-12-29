import { Link, useParams } from 'react-router-dom';
import { formatChips, formatMs, percentOf } from '../../lib/format';
import { strings } from '../../lib/strings';
import { useReviewStore } from '../../store/review';
import type { AnswerRecord } from '../../store/schema';
import { useStatsStore } from '../../store/stats';

function recordLabel(record: AnswerRecord): string {
  if (record.level === null) return strings.modes[record.mode];
  return `${strings.common.level}${record.level} ${strings.levels[record.level]}`;
}

function MissedRow({ record }: { record: AnswerRecord }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-stroke py-2 text-sm">
      <div className="min-w-0">
        <p>{recordLabel(record)}</p>
        {record.mistake !== null &&
        record.mode !== 'chips' &&
        record.mode !== 'triple' ? (
          <p className="text-xs text-caution">
            {strings.mistakes[record.mistake]}
          </p>
        ) : null}
      </div>
      <p className="shrink-0 text-right tabular-nums">
        <span className="font-bold">
          {strings.result.correctAnswer} {formatChips(record.answer)}
        </span>
        <span className="block text-xs text-muted">
          {strings.quiz.yourAnswer} {formatChips(record.input)}
        </span>
      </p>
    </li>
  );
}

export function ResultPage() {
  const { sessionId } = useParams();
  const session = useStatsStore((s) =>
    s.sessions.find((item) => item.id === sessionId),
  );
  const reviewItems = useReviewStore((s) => s.items);
  if (!session) {
    return (
      <div className="space-y-4 p-4">
        <p>{strings.result.missing}</p>
        <Link to="/" className="inline-flex min-h-11 items-center underline">
          {strings.common.home}
        </Link>
      </div>
    );
  }

  const { records } = session;
  const total = records.length;
  const missed = records.filter((record) => !record.correct);
  const correct = total - missed.length;
  const accuracy = total === 0 ? 0 : percentOf(correct / total);
  const average =
    total === 0
      ? 0
      : records.reduce((sum, record) => sum + record.elapsedMs, 0) / total;
  const target = session.settingsSnapshot.timeLimitSec;
  const inTime = records.filter((record) => !record.timedOut).length;
  const canReview =
    reviewItems.length > 0 && (missed.length > 0 || session.mode === 'review');
  const secondary =
    'flex min-h-14 items-center justify-center rounded-md border border-stroke font-bold';
  const primary =
    'flex min-h-14 items-center justify-center rounded-md bg-ink font-bold text-background';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-y-contain px-4 py-6">
        <header>
          <h1 className="text-sm text-muted">
            {strings.modes[session.mode]}の{strings.result.title}
          </h1>
          <p
            data-testid="result-accuracy"
            className="text-6xl font-bold tabular-nums"
          >
            {accuracy}%
          </p>
          <p className="mt-1 tabular-nums text-muted">
            {correct} / {total}
            {strings.common.questions} ・ {strings.result.averageTime}{' '}
            {formatMs(average)}
          </p>
          {target > 0 ? (
            <p className="tabular-nums text-muted">
              {target}
              {strings.common.seconds}
              {strings.result.withinTarget} {inTime} / {total}
              {strings.common.questions}
            </p>
          ) : null}
        </header>

        {missed.length === 0 ? (
          <p className="font-bold text-correct">
            ✓ {strings.result.allCorrect}
          </p>
        ) : (
          <section>
            <h2 className="text-sm text-muted">{strings.result.missed}</h2>
            <ul data-testid="missed-list">
              {missed.map((record, index) => (
                <MissedRow
                  key={`${record.questionId}-${index}`}
                  record={record}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      <nav className="grid shrink-0 gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {canReview ? (
          <Link
            to="/quiz/review"
            data-testid="result-review"
            className={primary}
          >
            {strings.result.review}
          </Link>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Link to="/" className={secondary}>
            {strings.common.home}
          </Link>
          <Link
            to={
              session.mode === 'review'
                ? '/quiz/max-raise'
                : `/quiz/${session.mode}`
            }
            data-testid="result-retry"
            className={canReview ? secondary : primary}
          >
            {session.mode === 'review'
              ? strings.modes['max-raise']
              : strings.result.retry}
          </Link>
        </div>
      </nav>
    </div>
  );
}
