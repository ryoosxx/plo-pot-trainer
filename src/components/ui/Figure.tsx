/** 見出しつきの大きな数字。dl の中で使う。 */
export function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs leading-5 text-muted">{label}</dt>
      <dd className="text-2xl font-bold leading-8 tabular-nums">{value}</dd>
    </div>
  );
}
