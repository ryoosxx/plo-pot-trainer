import { useEffect, useRef } from 'react';
import { formatChips } from '../../lib/format';
import { strings } from '../../lib/strings';

const HOLD_DELAY_MS = 400;
const HOLD_REPEAT_MS = 90;

/** 押し続けると連続で動くボタン。onStep が null なら押せない。 */
function StepButton({
  label,
  sign,
  onStep,
}: {
  label: string;
  sign: string;
  onStep: (() => void) | null;
}) {
  const latest = useRef(onStep);
  const timer = useRef<number | null>(null);
  const repeated = useRef(false);

  useEffect(() => {
    latest.current = onStep;
  }, [onStep]);

  const stop = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  const repeat = () => {
    if (latest.current === null) {
      stop();
      return;
    }
    repeated.current = true;
    latest.current();
    timer.current = window.setTimeout(repeat, HOLD_REPEAT_MS);
  };

  return (
    <button
      type="button"
      aria-label={label}
      disabled={onStep === null}
      className="min-h-11 min-w-12 text-xl active:bg-surface disabled:opacity-30"
      onPointerDown={() => {
        stop();
        repeated.current = false;
        timer.current = window.setTimeout(repeat, HOLD_DELAY_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        // 長押しで動いた分のあと、指を離したときの 1 回は数えない
        if (!repeated.current) onStep?.();
        repeated.current = false;
      }}
    >
      {sign}
    </button>
  );
}

export function Stepper({
  label,
  value,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: number;
  /** null なら、それ以上減らせない。 */
  onDecrease: (() => void) | null;
  onIncrease: (() => void) | null;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 overflow-hidden rounded-md border border-stroke pl-3">
      <span className="text-sm">{label}</span>
      <div className="flex items-center">
        <StepButton
          label={`${label}を${strings.common.minus}`}
          sign="−"
          onStep={onDecrease}
        />
        <span
          className="min-w-16 text-center font-bold tabular-nums"
          aria-live="polite"
        >
          {formatChips(value)}
        </span>
        <StepButton
          label={`${label}を${strings.common.plus}`}
          sign="＋"
          onStep={onIncrease}
        />
      </div>
    </div>
  );
}
