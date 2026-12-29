function clock(ms: number): string {
  const sec = ms < 0 ? 0 : (ms - (ms % 1000)) / 1000;
  const rest = sec % 60;
  return `${(sec - rest) / 60}:${rest < 10 ? `0${rest}` : rest}`;
}

export function ProgressBar({
  current,
  total,
  elapsedMs,
  overTarget = false,
}: {
  current: number;
  total: number;
  elapsedMs: number;
  overTarget?: boolean;
}) {
  const pct =
    total <= 0 ? 0 : Math.min(100, Math.round((current / total) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm tabular-nums text-muted">
        <span>
          {current}
          {total > 0 ? ` / ${total}` : ''}
        </span>
        <span className={overTarget ? 'font-bold text-caution' : ''}>
          {clock(elapsedMs)}
        </span>
      </div>
      <div className="h-0.5 overflow-hidden rounded-full bg-stroke">
        <div className="h-full bg-ink" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
