import type { ReactNode } from 'react';
import { formatChips, formatMs } from '../../lib/format';
import { strings } from '../../lib/strings';

export function FeedbackPanel({
  correct,
  answer,
  input,
  elapsedMs,
  hint,
  nextLabel,
  onNext,
  children,
}: {
  correct: boolean;
  answer: number;
  input: number;
  elapsedMs: number;
  hint: string | null;
  nextLabel: string;
  onNext: () => void;
  children: ReactNode;
}) {
  return (
    <div data-testid="feedback" className="flex min-h-0 flex-col gap-2">
      <div
        className={`flex items-center gap-3 border-t-2 pt-2 ${
          correct ? 'border-correct' : 'border-incorrect'
        }`}
      >
        <p
          role="status"
          className={`font-bold ${correct ? 'text-correct' : 'text-incorrect'}`}
        >
          <span aria-hidden>{correct ? '✓ ' : '✗ '}</span>
          {correct ? strings.quiz.correct : strings.quiz.incorrect}
        </p>
        <p className="text-3xl font-bold tabular-nums">{formatChips(answer)}</p>
        <p className="ml-auto text-right text-sm tabular-nums text-muted">
          {correct
            ? formatMs(elapsedMs)
            : `${strings.quiz.yourAnswer} ${formatChips(input)}`}
        </p>
      </div>
      {hint ? <p className="text-sm font-bold text-caution">{hint}</p> : null}
      <div className="min-h-0 overflow-y-auto overscroll-y-contain">
        {children}
      </div>
      <button
        type="button"
        data-testid="next-question"
        className="min-h-14 w-full shrink-0 rounded-md bg-ink font-bold text-background active:opacity-80"
        onClick={onNext}
      >
        {nextLabel}
      </button>
    </div>
  );
}
