import type { Chips } from '../../domain/types';
import { formatChips } from '../../lib/format';

/** 額面の小さい順に割り当てる。数字も必ず添えるので、色だけでは区別させない。 */
const CHIP_FILLS = [
  'bg-[#9A9A9A]',
  'bg-[#B8433F]',
  'bg-[#3B6EA8]',
  'bg-[#2F7D55]',
  'bg-ink',
];

export function ChipStacks({
  denoms,
  parts,
}: {
  denoms: readonly Chips[];
  parts: readonly { denom: Chips; count: number }[];
}) {
  const ascending = [...denoms].sort((a, b) => a - b);
  return (
    <ul className="flex items-end justify-center gap-3">
      {parts.map((part) => {
        const fill =
          CHIP_FILLS[ascending.indexOf(part.denom) % CHIP_FILLS.length] ??
          'bg-ink';
        return (
          <li
            key={part.denom}
            className="flex w-14 flex-col items-center gap-1"
          >
            <div className="flex w-full flex-col gap-0.5" aria-hidden>
              {Array.from({ length: part.count }, (_, i) => (
                <span key={i} className={`h-2.5 rounded-full ${fill}`} />
              ))}
            </div>
            <span className="text-sm font-bold tabular-nums">
              {formatChips(part.denom)}
            </span>
            <span className="text-sm tabular-nums text-muted">
              × {part.count}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
