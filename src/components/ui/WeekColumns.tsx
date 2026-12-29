import { strings } from '../../lib/strings';

export interface WeekDay {
  /** YYYY-MM-DD（端末のローカル日付） */
  date: string;
  total: number;
  correct: number;
}

function weekdayOf(date: string): string {
  return strings.weekdays[new Date(`${date}T00:00:00`).getDay()] ?? '';
}

function LegendItem({ fill, label }: { fill: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-2 w-2 rounded-sm ${fill}`} aria-hidden />
      {label}
    </span>
  );
}

const CORRECT_FILL = 'bg-felt';
const WRONG_FILL = 'bg-[#8F8F8F]';

/** 直近 7 日の問題数を、正解と不正解に分けて積む。右端が今日。高さは親に合わせる。 */
export function WeekColumns({ days }: { days: readonly WeekDay[] }) {
  const max = days.reduce((m, day) => (day.total > m ? day.total : m), 0);
  return (
    <figure className="flex h-full min-h-0 flex-col">
      <figcaption className="flex justify-between text-xs leading-5 text-muted">
        <span>{strings.charts.week}</span>
        <span className="flex gap-3">
          <LegendItem fill={CORRECT_FILL} label={strings.quiz.correct} />
          <LegendItem fill={WRONG_FILL} label={strings.quiz.incorrect} />
        </span>
      </figcaption>
      <ol
        className="grid min-h-0 flex-1 grid-cols-7"
        data-testid="week-columns"
      >
        {days.map((day, index) => {
          const today = index === days.length - 1;
          const name = today ? strings.home.today : weekdayOf(day.date);
          const wrong = day.total - day.correct;
          const text = `${name} ${day.total}${strings.common.questions}（${strings.quiz.correct} ${day.correct}）`;
          return (
            <li
              key={day.date}
              aria-label={text}
              title={text}
              className="flex min-h-0 flex-col items-center text-xs leading-4 tabular-nums"
            >
              <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end border-b border-stroke">
                {day.total > 0 ? (
                  <>
                    <span className="font-bold">{day.total}</span>
                    <div
                      className="flex w-6 flex-col gap-0.5"
                      style={{
                        height: `calc((100% - 1rem) * ${day.total / max})`,
                        minHeight: 4,
                      }}
                    >
                      {wrong > 0 ? (
                        <span
                          className={`min-h-0.5 rounded-t ${WRONG_FILL}`}
                          style={{ flex: wrong }}
                        />
                      ) : null}
                      {day.correct > 0 ? (
                        <span
                          className={`min-h-0.5 ${wrong > 0 ? '' : 'rounded-t'} ${CORRECT_FILL}`}
                          style={{ flex: day.correct }}
                        />
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
              <span className={`pt-0.5 ${today ? 'font-bold' : 'text-muted'}`}>
                {name}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
