import { useRef, type PointerEvent } from 'react';
import type { Level } from '../../domain/types';
import { formatPercent } from '../../lib/format';
import { strings } from '../../lib/strings';
import { clampLevel } from '../../store/schema';
import type { LevelStat } from '../stats/aggregate';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5, 6];
const DRAG_THRESHOLD_PX = 4;

function percentOf(level: Level): number {
  return ((level - 1) / (LEVELS.length - 1)) * 100;
}

function Handle({ level }: { level: Level }) {
  return (
    <div
      className="absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-sm font-bold tabular-nums text-background"
      style={{ left: `${percentOf(level)}%` }}
    >
      {level}
    </div>
  );
}

/** 出題レベルの最低と最高をつまんで決める。全レベルの内容と自分の正答率を下に並べる。 */
export function LevelRange({
  min,
  max,
  straddleNone,
  stats,
  onChange,
}: {
  min: Level;
  max: Level;
  straddleNone: boolean;
  stats: readonly LevelStat[];
  onChange: (min: Level, max: Level) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<'min' | 'max' | 'undecided' | null>(null);
  const startXRef = useRef(0);

  const setMin = (next: Level) => onChange(next <= max ? next : max, max);
  const setMax = (next: Level) => onChange(min, next >= min ? next : min);

  const levelFromX = (clientX: number): Level => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return min;
    const ratio = (clientX - rect.left) / rect.width;
    return clampLevel(1 + Math.round(ratio * (LEVELS.length - 1)));
  };

  const moveTo = (clientX: number) => {
    // 2 つのつまみが重なっているときは、動かした向きでどちらかを決める
    if (dragRef.current === 'undecided') {
      const dx = clientX - startXRef.current;
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      dragRef.current = dx < 0 ? 'min' : 'max';
    }
    if (dragRef.current === 'min') setMin(levelFromX(clientX));
    if (dragRef.current === 'max') setMax(levelFromX(clientX));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    startXRef.current = event.clientX;
    const next = levelFromX(event.clientX);
    if (min === max) {
      dragRef.current = next === min ? 'undecided' : next < min ? 'min' : 'max';
    } else {
      dragRef.current = next - min < max - next ? 'min' : 'max';
    }
    moveTo(event.clientX);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  const rangeInput = (
    name: 'min' | 'max',
    label: string,
    value: Level,
    set: (next: Level) => void,
  ) => (
    <input
      type="range"
      min={1}
      max={LEVELS.length}
      step={1}
      value={value}
      aria-label={label}
      data-testid={`level-slider-${name}`}
      className="sr-only"
      onChange={(event) => set(clampLevel(Number(event.target.value)))}
    />
  );

  return (
    <div role="group" aria-label={strings.settings.levels}>
      <div className="rounded-full px-4 focus-within:outline focus-within:outline-2 focus-within:outline-ink">
        <div
          ref={trackRef}
          className="relative h-12 cursor-pointer touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={(event) => {
            if (dragRef.current !== null) moveTo(event.clientX);
          }}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-stroke" />
          <div
            className="absolute top-1/2 h-1 -translate-y-1/2 bg-ink"
            style={{
              left: `${percentOf(min)}%`,
              width: `${percentOf(max) - percentOf(min)}%`,
            }}
          />
          {LEVELS.map((level) => (
            <span
              key={level}
              className={`absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                level >= min && level <= max ? 'bg-ink' : 'bg-[#BDBDBD]'
              }`}
              style={{ left: `${percentOf(level)}%` }}
            />
          ))}
          <Handle level={min} />
          <Handle level={max} />
        </div>
        {rangeInput('min', strings.settings.levelsMin, min, setMin)}
        {rangeInput('max', strings.settings.levelsMax, max, setMax)}
      </div>

      <ol className="mt-1 text-sm" data-testid="level-list">
        {LEVELS.map((level) => {
          const excluded = level === 3 && straddleNone;
          const active = level >= min && level <= max && !excluded;
          const accuracy = stats.find((row) => row.level === level)?.accuracy;
          return (
            <li
              key={level}
              data-active={active ? 'true' : 'false'}
              className={`flex min-h-9 items-center gap-3 border-b border-stroke ${
                active ? 'font-bold' : 'text-muted'
              }`}
            >
              <span className="w-8 tabular-nums">
                {strings.common.level}
                {level}
              </span>
              <span className="flex-1">
                {strings.levels[level]}
                {excluded ? (
                  <span className="block text-xs font-normal">
                    {strings.settings.straddleOff}
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-normal tabular-nums text-muted">
                {accuracy === undefined || accuracy === null
                  ? ''
                  : `${strings.stats.accuracy} ${formatPercent(accuracy)}`}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
