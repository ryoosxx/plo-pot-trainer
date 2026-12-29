import { Link } from 'react-router-dom';
import {
  Chevron,
  Figure,
  LevelColumns,
  PokerTable,
  TrendLine,
  WeekColumns,
} from '../../components/ui';
import { analyze } from '../../domain/potLimit';
import {
  formatChips,
  formatLevels,
  formatMs,
  formatPercent,
} from '../../lib/format';
import { strings } from '../../lib/strings';
import { useReviewStore } from '../../store/review';
import type { QuizMode, Settings } from '../../store/schema';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { eligibleLevels } from '../quiz/generate';
import { exampleScenario } from '../rules/example';
import { aggregateSessions } from '../stats/aggregate';
import { accuracyFloor, accuracyTrend } from '../stats/trend';

const WEEK = 7;
const TREND_SESSIONS = 12;

function conditionsOf(settings: Settings): string[] {
  return [
    formatLevels(eligibleLevels(settings)),
    `${formatChips(settings.sb)}/${formatChips(settings.bb)}`,
    settings.questionCount === 0
      ? strings.settings.infinite
      : `${settings.questionCount}${strings.common.questions}`,
  ];
}

/** 主役の「ポットクイズ」。下の帯から出題条件をすぐ変えられる。 */
function MainCard({ conditions }: { conditions: readonly string[] }) {
  return (
    <div className="overflow-hidden rounded-lg bg-felt text-white">
      <Link
        to="/quiz/max-raise"
        data-testid="home-max-raise"
        className="relative block overflow-hidden px-4 py-[clamp(1rem,3dvh,2.25rem)] active:bg-black/10"
      >
        <svg
          viewBox="0 0 160 100"
          className="absolute -right-32 top-1/2 h-36 -translate-y-1/2 fill-none stroke-white/20"
          aria-hidden
        >
          <ellipse cx="80" cy="50" rx="74" ry="44" strokeWidth="3" />
          <ellipse cx="80" cy="50" rx="64" ry="35" strokeWidth="1" />
        </svg>
        <span className="relative block text-2xl font-bold">
          {strings.modes['max-raise']}
        </span>
        <span className="relative block text-sm leading-6 text-white/90">
          {strings.modeNotes['max-raise']}
        </span>
      </Link>
      <Link
        to="/settings"
        data-testid="home-conditions"
        className="flex min-h-11 items-center justify-between gap-3 border-t border-white/20 px-4 text-sm tabular-nums active:bg-black/10"
      >
        <span className="flex flex-wrap gap-x-4">
          {conditions.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {strings.home.change}
          <Chevron />
        </span>
      </Link>
    </div>
  );
}

/**
 * 記録の欄。ボタンの上に余った高さいっぱいに広がり、
 * 高さに応じて（container query）グラフの数を増やす。
 */
function Record() {
  const sessions = useStatsStore((s) => s.sessions);
  const summaries = useStatsStore((s) => s.summaries);
  const meta = useStatsStore((s) => s.meta);
  const now = new Date();
  const summary = aggregateSessions(sessions, meta, now);
  const pot = aggregateSessions(sessions, meta, now, 'max-raise');
  // 全問正解のレベルは苦手として示さない
  const weakest = pot.weakTop3.find((row) => row.accuracy < 1)?.level ?? null;
  const mistake = pot.mistakes[0];
  const trend = accuracyTrend(
    summaries.filter(
      (item) => item.mode === 'max-raise' || item.mode === 'sim',
    ),
    TREND_SESSIONS,
    now,
  );
  return (
    <section
      aria-label={strings.home.record}
      className="min-h-[9rem] flex-1 [container-type:size]"
    >
      <div className="flex h-full flex-col gap-3">
        <dl className="grid shrink-0 grid-cols-3">
          <Figure
            label={strings.home.accuracy}
            value={
              summary.todayTotal === 0
                ? '—'
                : formatPercent(summary.todayCorrect / summary.todayTotal)
            }
          />
          <Figure
            label={strings.home.averageTime}
            value={
              summary.todayAverageMs === null
                ? '—'
                : formatMs(summary.todayAverageMs)
            }
          />
          <Figure
            label={strings.home.streak}
            value={`${summary.currentStreak}${strings.common.questions}`}
          />
        </dl>
        <div className="min-h-0 flex-1">
          <WeekColumns days={summary.last14Days.slice(-WEEK)} />
        </div>
        <div
          data-testid="home-charts"
          className="hidden min-h-0 flex-1 grid-cols-2 gap-5 [@container(min-height:250px)]:grid"
        >
          <TrendLine
            title={strings.charts.accuracy}
            points={trend}
            low={accuracyFloor(trend)}
            high={1}
            format={formatPercent}
            emptyText={strings.charts.trendEmpty}
          />
          <LevelColumns levels={pot.byLevel} weakest={weakest} />
        </div>
        {mistake ? (
          <p
            data-testid="home-mistake"
            className="hidden min-h-10 shrink-0 items-center gap-3 rounded-md bg-surface px-3 text-sm [@container(min-height:330px)]:flex"
          >
            <span className="shrink-0 text-xs text-muted">
              {strings.home.topMistake}
            </span>
            <span className="min-w-0 flex-1 truncate text-right">
              {strings.mistakes[mistake.kind]}
            </span>
            <span className="shrink-0 font-bold tabular-nums">
              {mistake.count}
              {strings.stats.times}
            </span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

const EXAMPLE = exampleScenario(7, 1, 'BB');

/** 記録がまだないときの案内。余った高さに例題の卓を出す。 */
function Intro() {
  return (
    <section
      data-testid="home-intro"
      className="min-h-[7.5rem] flex-1 text-sm leading-6 [container-type:size]"
    >
      <div className="flex h-full flex-col">
        <p>{strings.home.intro}</p>
        <div className="hidden min-h-0 flex-1 flex-col pt-3 [@container(min-height:270px)]:flex">
          <div className="min-h-0 flex-1">
            <PokerTable
              street={EXAMPLE.street}
              seats={EXAMPLE.seats}
              contributions={EXAMPLE.contributions}
              potBefore={EXAMPLE.potBefore}
              askingSeat={EXAMPLE.heroSeat}
              lastActor={null}
            />
          </div>
          <p className="text-center">
            {strings.home.example}{' '}
            <b className="text-lg tabular-nums">
              {analyze(EXAMPLE).maxRaiseTo}
            </b>
          </p>
        </div>
        <Link
          to="/learn"
          className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
        >
          {strings.home.introLink}
        </Link>
      </div>
    </section>
  );
}

function ModeLink({ mode, badge }: { mode: QuizMode; badge?: string }) {
  return (
    <Link
      to={`/quiz/${mode}`}
      data-testid={`home-${mode}`}
      className="flex min-h-16 items-center gap-3 rounded-lg border border-stroke px-4 py-2 active:bg-surface"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-6">{strings.modes[mode]}</span>
        <span className="block text-xs leading-5 text-muted">
          {strings.modeNotes[mode]}
        </span>
      </span>
      {badge ? (
        <span className="shrink-0 rounded-full bg-incorrect px-2.5 text-sm font-bold leading-6 tabular-nums text-white">
          {badge}
        </span>
      ) : null}
      <Chevron className="text-muted" />
    </Link>
  );
}

export function HomePage() {
  const settings = useSettingsStore();
  const sessions = useStatsStore((s) => s.sessions);
  const reviewCount = useReviewStore((s) => s.items.length);
  const played = sessions.some((session) => session.completed);

  return (
    <div className="mx-auto flex h-full max-h-[60rem] min-h-0 w-full flex-col gap-4 overflow-y-auto overscroll-y-contain px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex shrink-0 items-center justify-between">
        <h1 className="text-lg font-bold">{strings.appTitle}</h1>
        <Link
          to="/settings"
          data-testid="home-settings"
          className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm text-muted active:text-ink"
        >
          {strings.home.settings}
        </Link>
      </header>

      {played ? <Record /> : <Intro />}

      {/* 片手で届くよう、選ぶものは画面の下側に寄せる */}
      <nav className="shrink-0 space-y-2">
        {reviewCount > 0 ? (
          <ModeLink
            mode="review"
            badge={`${reviewCount}${strings.common.questions}`}
          />
        ) : null}
        <MainCard conditions={conditionsOf(settings)} />
        <ModeLink mode="sim" />
        <div className="grid grid-cols-2 gap-2">
          <ModeLink mode="triple" />
          <ModeLink mode="chips" />
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1 text-sm">
          <Link
            to="/stats"
            data-testid="home-stats"
            className="flex min-h-11 items-center justify-center rounded-lg bg-surface active:bg-stroke"
          >
            {strings.home.stats}
          </Link>
          <Link
            to="/learn"
            data-testid="home-learn"
            className="flex min-h-11 items-center justify-center rounded-lg bg-surface active:bg-stroke"
          >
            {strings.home.learn}
          </Link>
        </div>
      </nav>
    </div>
  );
}
