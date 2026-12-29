import type { PotLimitResult } from '../../domain/types';
import { formatChips } from '../../lib/format';
import { strings } from '../../lib/strings';

function Row({
  sign,
  label,
  value,
  strong = false,
  ruled = false,
}: {
  sign: string;
  label: string;
  value: number;
  strong?: boolean;
  ruled?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline gap-2 ${ruled ? 'mt-1 border-t border-stroke pt-1' : ''} ${
        strong ? 'font-bold text-ink' : ''
      }`}
    >
      <span className="w-4 text-center" aria-hidden>
        {sign}
      </span>
      <span className="flex-1">{label}</span>
      <span className="tabular-nums">{formatChips(value)}</span>
    </div>
  );
}

/** 最大レイズ額の計算過程。数値はすべて analyze() の結果をそのまま出す。 */
export function Breakdown({ result }: { result: PotLimitResult }) {
  const text = strings.breakdown;
  const hasCall = result.toCall > 0;
  const hasInvested = result.heroInvested > 0;
  const totalLabel = result.currentBet > 0 ? text.raiseTo : text.betTo;
  return (
    <div data-testid="breakdown" className="text-sm leading-6 text-muted">
      <Row sign="" label={text.totalPot} value={result.totalPot} />
      {hasCall ? (
        <Row
          sign="＋"
          label={`${text.call} ${formatChips(result.toCall)} × 2`}
          value={result.doubleCall}
        />
      ) : null}
      {hasInvested ? (
        <>
          <Row
            sign="＝"
            label={text.maxAdd}
            value={result.uncappedAddChips}
            ruled
          />
          <Row sign="＋" label={text.invested} value={result.heroInvested} />
        </>
      ) : null}
      <Row
        sign="＝"
        label={totalLabel}
        value={result.uncappedRaiseTo}
        strong={!result.isAllIn}
        ruled
      />
      {result.isAllIn ? (
        <Row sign="→" label={text.stackCap} value={result.maxRaiseTo} strong />
      ) : null}
      {hasCall ? (
        <p className="mt-1 tabular-nums">
          {text.shortcut}: {formatChips(result.currentBet)} × 3 ＋{' '}
          {formatChips(result.trail)} ＝ {formatChips(result.uncappedRaiseTo)}
        </p>
      ) : null}
    </div>
  );
}
