/** 「足して合計」の計算過程。チップと 3 倍の解説に使う。 */
export function SumRows({
  rows,
  totalLabel,
  total,
}: {
  rows: readonly { label: string; value: string }[];
  totalLabel: string;
  total: string;
}) {
  return (
    <div className="text-sm leading-6 text-muted" data-testid="sum-rows">
      {rows.map((row) => (
        <p key={row.label} className="flex justify-between tabular-nums">
          <span>{row.label}</span>
          <span>{row.value}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between border-t border-stroke pt-1 font-bold tabular-nums text-ink">
        <span>{totalLabel}</span>
        <span>{total}</span>
      </p>
    </div>
  );
}
