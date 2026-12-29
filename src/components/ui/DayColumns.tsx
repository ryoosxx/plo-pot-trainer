export interface DayColumn {
  key: string;
  label: string;
  value: number;
}

/** 日ごとの本数を縦棒で並べる。値はその日の棒の上に出す。 */
export function DayColumns({ days }: { days: readonly DayColumn[] }) {
  const max = days.reduce((m, day) => (day.value > m ? day.value : m), 0);
  return (
    <ol className="flex h-28 items-stretch gap-0.5">
      {days.map((day, index) => {
        const height = max === 0 ? 0 : Math.round((day.value / max) * 100);
        const showLabel = (days.length - 1 - index) % 3 === 0;
        return (
          <li
            key={day.key}
            title={`${day.label}: ${day.value}`}
            aria-label={`${day.label}: ${day.value}`}
            className="flex min-w-0 flex-1 flex-col items-center text-[10px] leading-4 tabular-nums text-muted"
          >
            <div className="flex w-full flex-1 flex-col items-center justify-end border-b border-stroke">
              {day.value > 0 ? (
                <>
                  <span>{day.value}</span>
                  <span
                    className="w-3/4 rounded-t bg-ink"
                    style={{
                      height: `calc((100% - 1rem) * ${height} / 100)`,
                      minHeight: 2,
                    }}
                  />
                </>
              ) : null}
            </div>
            <span className="h-4 whitespace-nowrap">
              {showLabel ? day.label : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
