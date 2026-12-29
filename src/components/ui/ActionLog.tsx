import { useEffect, useRef } from 'react';

/** この回のアクションを横に流して並べる。最新だけ濃く出す。 */
export function ActionLog({ items }: { items: readonly string[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  return (
    <ol
      ref={ref}
      data-testid="action-log"
      aria-live="polite"
      className="flex h-10 flex-wrap content-end justify-center gap-x-3 overflow-y-auto overscroll-y-contain text-sm leading-5 tabular-nums text-muted"
    >
      {items.map((item, index) => (
        <li
          key={`${index}-${item}`}
          className={index === items.length - 1 ? 'font-bold text-ink' : ''}
        >
          {item}
        </li>
      ))}
    </ol>
  );
}
