const COLUMNS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
} as const;

/** 1 つを選ぶボタンの並び。幅をそろえて格子に置く。 */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  columns,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  columns: keyof typeof COLUMNS;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid gap-1.5 ${COLUMNS[columns]}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            className={`min-h-11 whitespace-nowrap rounded-md border px-0.5 text-sm tabular-nums ${
              active
                ? 'border-ink bg-ink font-bold text-background'
                : 'border-stroke active:bg-surface'
            }`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
