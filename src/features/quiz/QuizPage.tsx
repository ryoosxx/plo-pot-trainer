import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ActionLog,
  Breakdown,
  ChipStacks,
  FeedbackPanel,
  NumericKeypad,
  PokerTable,
  ProgressBar,
  SumRows,
} from '../../components/ui';
import { totalOf } from '../../domain/chips';
import { analyze } from '../../domain/potLimit';
import { tripleParts } from '../../domain/triple';
import type { ActionEntry, Scenario, SeatId } from '../../domain/types';
import { appendDigits } from '../../lib/digits';
import { tapFeedback } from '../../lib/feedback';
import { formatChips } from '../../lib/format';
import { seatDisplayName } from '../../lib/seats';
import { strings } from '../../lib/strings';
import type { QuizMode } from '../../store/schema';
import {
  isPotQuestion,
  parseQuizMode,
  type ChipQuestion,
  type DrillQuestion,
  type PotQuestion,
  type TripleQuestion,
} from './generate';
import { useQuizSession, type LastAnswer } from './useQuizSession';

const MAX_DIGITS = 9;

function actionText(entry: ActionEntry, present: readonly SeatId[]): string {
  const amount =
    entry.amountTo === undefined ? '' : ` ${formatChips(entry.amountTo)}`;
  return `${seatDisplayName(entry.seat, present)} ${strings.quiz.actions[entry.type]}${amount}`;
}

/** フォールドは卓の表示で分かるので、直前の 1 件だけ文字でも出す。 */
function logItems(scenario: Scenario): string[] {
  const present = scenario.seats.map((seat) => seat.id);
  const log = scenario.actionLog;
  return log
    .filter((entry, index) => {
      if (entry.type === 'post' || entry.type === 'ante') return false;
      return entry.type !== 'fold' || index === log.length - 1;
    })
    .map((entry) => actionText(entry, present));
}

/** まだ誰も動いていないコマで、何が始まったかを示す。 */
function openingText(question: PotQuestion, scenario: Scenario): string[] {
  if (scenario.street !== 'preflop') return [strings.streets[scenario.street]];
  return question.kind === 'sim' ? [strings.quiz.newHand] : [];
}

function PotScene({
  question,
  frame,
  asking,
}: {
  question: PotQuestion;
  frame: number;
  asking: boolean;
}) {
  const scenario = question.frames[frame] ?? question.scenario;
  const items = logItems(scenario);
  const lastEntry = scenario.actionLog[scenario.actionLog.length - 1];
  const lastActor =
    lastEntry && lastEntry.type !== 'post' && lastEntry.type !== 'ante'
      ? lastEntry.seat
      : null;
  return (
    <>
      <div className="min-h-0 flex-1">
        <PokerTable
          street={scenario.street}
          seats={scenario.seats}
          contributions={scenario.contributions}
          potBefore={scenario.potBefore}
          askingSeat={asking ? scenario.heroSeat : null}
          lastActor={lastActor}
        />
      </div>
      <ActionLog
        items={items.length > 0 ? items : openingText(question, scenario)}
      />
    </>
  );
}

function ChipScene({ question }: { question: ChipQuestion }) {
  if (question.variant === 'total') {
    return <ChipStacks denoms={question.denoms} parts={question.parts} />;
  }
  return (
    <div className="space-y-3 text-center">
      <p className="text-5xl font-bold tabular-nums">
        {formatChips(question.amount)}
      </p>
      <p className="text-sm tabular-nums text-muted">
        {question.denoms.map(formatChips).join(' / ')}
      </p>
    </div>
  );
}

function TripleScene({ question }: { question: TripleQuestion }) {
  return (
    <p className="text-center text-7xl font-bold tabular-nums">
      {question.value}
      <span className="text-3xl text-muted"> × 3</span>
    </p>
  );
}

function Scene({
  question,
  frame,
  asking,
}: {
  question: DrillQuestion;
  frame: number;
  asking: boolean;
}) {
  if (isPotQuestion(question)) {
    return <PotScene question={question} frame={frame} asking={asking} />;
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
      {question.kind === 'chips' ? (
        <ChipScene question={question} />
      ) : (
        <TripleScene question={question} />
      )}
    </div>
  );
}

/** 答えを入れる行。左に何を聞いているか、右に入力中の数字。 */
function AnswerRow({
  question,
  input,
}: {
  question: DrillQuestion;
  input: string;
}) {
  let title: string = strings.quiz.askTriple;
  let note = '';
  if (question.kind === 'chips') {
    title =
      question.variant === 'total'
        ? strings.quiz.askChipTotal
        : strings.quiz.askChipCount;
  }
  if (isPotQuestion(question)) {
    const { scenario } = question;
    const seat = scenario.seats.find((item) => item.id === scenario.heroSeat);
    const present = scenario.seats.map((item) => item.id);
    const remaining =
      (seat?.stack ?? 0) - (scenario.contributions[scenario.heroSeat] ?? 0);
    title = `${seatDisplayName(scenario.heroSeat, present)}「${strings.quiz.pot}」`;
    note = `${strings.quiz.askRaiseTo} ・ ${strings.quiz.remaining} ${formatChips(remaining)}`;
  }
  return (
    <div className="flex h-14 items-center justify-between gap-3 border-b-2 border-ink">
      <div className="min-w-0" data-testid="quiz-prompt">
        <p className="font-bold leading-6">{title}</p>
        {note ? (
          <p className="text-xs leading-4 tabular-nums text-muted">{note}</p>
        ) : null}
      </div>
      <output
        data-testid="answer-display"
        className={`shrink-0 font-bold tabular-nums ${
          input.length > 6 ? 'text-2xl' : 'text-4xl'
        } ${input === '' ? 'text-stroke' : ''}`}
      >
        {formatChips(Number(input === '' ? '0' : input))}
      </output>
    </div>
  );
}

function Explanation({ question }: { question: DrillQuestion }) {
  if (isPotQuestion(question))
    return <Breakdown result={analyze(question.scenario)} />;
  if (question.kind === 'triple') {
    return (
      <SumRows
        rows={tripleParts(question.value).map((part) => ({
          label: `${part.base} × 3`,
          value: formatChips(part.tripled),
        }))}
        totalLabel={`${question.value} × 3`}
        total={formatChips(question.answer)}
      />
    );
  }
  const counting = question.variant === 'breakdown';
  return (
    <SumRows
      rows={question.parts.map((part) => ({
        label: counting
          ? formatChips(part.denom)
          : `${formatChips(part.denom)} × ${part.count}`,
        value: counting
          ? `${part.count}${strings.quiz.chipUnit}`
          : formatChips(totalOf([part])),
      }))}
      totalLabel={strings.quiz.total}
      total={
        counting
          ? `${question.answer}${strings.quiz.chipUnit}`
          : formatChips(question.answer)
      }
    />
  );
}

function hintOf(last: LastAnswer): string | null {
  if (last.mistake === null || last.mistake === 'unknown') return null;
  return strings.mistakes[last.mistake];
}

function QuizSession({ mode }: { mode: QuizMode }) {
  const navigate = useNavigate();
  const onFinish = useCallback(
    (sessionId: string | null) =>
      void navigate(sessionId === null ? '/' : `/result/${sessionId}`, {
        replace: true,
      }),
    [navigate],
  );
  const quiz = useQuizSession(mode, onFinish);
  const { question, askedAt, last, settings } = quiz;
  const [input, setInput] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const asking = askedAt !== null && last === null;
  const next = () => {
    setInput('');
    quiz.next();
  };
  const press = (change: (value: string) => string) => {
    if (!asking) return;
    tapFeedback(settings.vibe);
    setInput(change);
  };
  const submit = () => {
    if (!asking || input === '') return;
    tapFeedback(settings.vibe);
    quiz.answer(Number(input));
  };

  // PC ではキーボードでも答えられる
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[0-9]$/.test(event.key))
      press((value) => appendDigits(value, event.key, MAX_DIGITS));
    else if (event.key === 'Backspace') press((value) => value.slice(0, -1));
    else if (event.key === 'Enter') {
      event.preventDefault();
      if (last !== null) next();
      else if (askedAt === null) quiz.skipReveal();
      else submit();
    }
  };
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // 自動で次へ進んだときも入力を空にする
  useEffect(() => setInput(''), [quiz.number]);

  if (!question) {
    return (
      <div className="flex h-full flex-col justify-center gap-6 px-6 text-center">
        <p>{strings.quiz.reviewEmpty}</p>
        <Link
          to="/"
          className="flex min-h-14 items-center justify-center rounded-md bg-ink font-bold text-background"
        >
          {strings.common.home}
        </Link>
      </div>
    );
  }

  const elapsedMs = last?.elapsedMs ?? (askedAt === null ? 0 : now - askedAt);
  const overTarget =
    settings.timeLimitSec > 0 && elapsedMs > settings.timeLimitSec * 1000;
  const phase = last !== null ? 'feedback' : asking ? 'ask' : 'reveal';

  return (
    <div
      className="flex h-full min-h-0 select-none flex-col overflow-hidden"
      data-testid="quiz"
      data-phase={phase}
    >
      <header className="flex shrink-0 items-center gap-2 px-2 py-1">
        <button
          type="button"
          data-testid="quiz-back"
          className="min-h-11 min-w-11 px-2 text-sm text-muted"
          onClick={quiz.finish}
        >
          {strings.quiz.quit}
        </button>
        <div className="flex-1 pr-2">
          <ProgressBar
            current={quiz.number}
            total={quiz.total}
            elapsedMs={elapsedMs}
            overTarget={overTarget}
          />
        </div>
      </header>

      <div
        className="flex min-h-0 flex-1 flex-col px-3"
        onClick={phase === 'reveal' ? quiz.skipReveal : undefined}
      >
        <p className="h-5 shrink-0 text-center text-xs leading-5 text-muted">
          {question.kind === 'sim'
            ? `${strings.quiz.handStep} ${question.step + 1} / ${question.stepCount}`
            : question.level !== null
              ? `${strings.common.level}${question.level} ${strings.levels[question.level]}`
              : ''}
        </p>
        <Scene
          question={question}
          frame={quiz.frame}
          asking={askedAt !== null}
        />
        {import.meta.env.MODE === 'test' ? (
          <span data-testid="quiz-answer" className="hidden">
            {question.answer}
          </span>
        ) : null}
      </div>

      <div className="flex max-h-[65%] shrink-0 flex-col gap-2 px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {last !== null ? (
          <FeedbackPanel
            correct={last.correct}
            answer={question.answer}
            input={last.input}
            elapsedMs={last.elapsedMs}
            hint={hintOf(last)}
            nextLabel={quiz.isLast ? strings.quiz.finish : strings.quiz.next}
            onNext={next}
          >
            <Explanation question={question} />
          </FeedbackPanel>
        ) : (
          <>
            {asking ? (
              <AnswerRow question={question} input={input} />
            ) : (
              <button
                type="button"
                data-testid="skip-reveal"
                className="h-14 shrink-0 rounded-md bg-surface text-sm font-bold"
                onClick={quiz.skipReveal}
              >
                {strings.quiz.skip}
              </button>
            )}
            <NumericKeypad
              disabled={!asking}
              onDigit={(digits) =>
                press((value) => appendDigits(value, digits, MAX_DIGITS))
              }
              onBackspace={() => press((value) => value.slice(0, -1))}
              onClear={() => press(() => '')}
              onSubmit={submit}
            />
          </>
        )}
      </div>
    </div>
  );
}

export function QuizPage() {
  const mode = parseQuizMode(useParams().mode);
  if (!mode) return <p className="p-4">{strings.quiz.unknownMode}</p>;
  return <QuizSession key={mode} mode={mode} />;
}
