export interface TrendPoint {
  key: string;
  /** 読み上げとホバー用。例: 12/29 85% */
  label: string;
  value: number;
}

/**
 * 1 本の折れ線。左が古く、右端が最新。最新の値だけ文字で出す。
 * 高さは親に合わせる。2 点に満たなければ案内を出す。
 */
export function TrendLine({
  title,
  points,
  low,
  high,
  format,
  formatAxis = format,
  emptyText,
}: {
  title: string;
  points: readonly TrendPoint[];
  low: number;
  high: number;
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  emptyText: string;
}) {
  const last = points[points.length - 1];
  const xOf = (index: number) => (index / (points.length - 1)) * 100;
  const yOf = (value: number) => {
    const clamped = Math.min(high, Math.max(low, value));
    return ((high - clamped) / (high - low)) * 100;
  };
  const enough = points.length >= 2 && last !== undefined;
  return (
    <figure className="flex h-full min-h-0 flex-col" data-testid="trend">
      <figcaption className="flex items-baseline justify-between text-xs leading-5 text-muted">
        <span>{title}</span>
        {enough ? (
          <span className="font-bold tabular-nums text-ink">
            {format(last.value)}
          </span>
        ) : null}
      </figcaption>
      {enough ? (
        <div className="flex min-h-0 flex-1 gap-1.5 pb-1 pt-1.5">
          <div
            className="flex flex-col justify-between text-right text-[10px] leading-none tabular-nums text-muted"
            aria-hidden
          >
            <span>{formatAxis(high)}</span>
            <span>{formatAxis(low)}</span>
          </div>
          <div className="relative mr-1.5 min-w-0 flex-1 border-b border-t border-stroke">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible fill-none stroke-felt"
              aria-hidden
            >
              <polyline
                points={points
                  .map((point, i) => `${xOf(i)},${yOf(point.value)}`)
                  .join(' ')}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-felt ring-2 ring-background"
              style={{ left: '100%', top: `${yOf(last.value)}%` }}
              aria-hidden
            />
            <ol className="absolute inset-0 flex">
              {points.map((point) => (
                <li
                  key={point.key}
                  className="flex-1"
                  title={point.label}
                  aria-label={point.label}
                />
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <p className="flex flex-1 items-center rounded-md bg-surface px-3 text-xs leading-5 text-muted">
          {emptyText}
        </p>
      )}
    </figure>
  );
}
