import { useEffect, useRef, useState } from 'react';
import { NumericKeypad } from '../../components/ui';
import { appendDigits } from '../../lib/digits';
import { formatChips } from '../../lib/format';
import { strings } from '../../lib/strings';
import { MAX_BB, rateProblem } from '../../store/schema';

const MAX_DIGITS = String(MAX_BB).length;
const text = strings.settings;

type Field = 'sb' | 'bb';

/** カスタムレートの入力パネル。保存するまで設定は変わらない。 */
export function RateSheet({
  sb,
  bb,
  onSave,
  onClose,
}: {
  sb: number;
  bb: number;
  onSave: (sb: number, bb: number) => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState({ sb: String(sb), bb: String(bb) });
  const [field, setField] = useState<Field>('sb');
  /** 欄を選んだ直後の 1 打目は、元の数字を置き換える。 */
  const [fresh, setFresh] = useState(true);

  const nextSb = Number(values.sb);
  const nextBb = Number(values.bb);
  const problem = rateProblem(nextSb, nextBb);

  const select = (next: Field) => {
    setField(next);
    setFresh(true);
  };
  const edit = (change: (value: string) => string) => {
    setValues((current) => ({
      ...current,
      [field]: change(current[field]),
    }));
    setFresh(false);
  };
  const type = (digits: string) =>
    edit((value) => appendDigits(fresh ? '' : value, digits, MAX_DIGITS));
  const submit = () => {
    if (field === 'sb') select('bb');
    else if (problem === null) onSave(nextSb, nextBb);
  };

  useEffect(() => panelRef.current?.focus(), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) type(event.key);
      else if (event.key === 'Backspace') edit((value) => value.slice(0, -1));
      else if (event.key === 'Escape') onClose();
      else if (event.key === 'Enter') submit();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const fieldButton = (name: Field, label: string) => {
    const active = field === name;
    const value = values[name];
    return (
      <button
        type="button"
        aria-pressed={active}
        data-testid={`rate-${name}`}
        className={`flex min-h-16 items-center justify-between rounded-md px-3 ${
          active ? 'border-2 border-ink' : 'border border-stroke'
        }`}
        onClick={() => select(name)}
      >
        <span className="text-sm text-muted">{label}</span>
        <span
          className={`text-2xl font-bold tabular-nums ${
            value === '' ? 'text-muted' : active && fresh ? 'bg-stroke' : ''
          }`}
        >
          {value === '' ? '—' : formatChips(Number(value))}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-10 flex items-end justify-center">
      <div
        className="absolute inset-0 bg-black/40"
        data-testid="rate-backdrop"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={text.customTitle}
        tabIndex={-1}
        className="relative w-full max-w-[480px] space-y-3 rounded-t-2xl bg-background px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] outline-none"
      >
        <div className="flex items-center justify-between">
          <h2 className="pl-1 font-bold">{text.customTitle}</h2>
          <button
            type="button"
            className="min-h-11 px-3 text-sm text-muted active:text-ink"
            onClick={onClose}
          >
            {text.cancel}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {fieldButton('sb', text.sb)}
          {fieldButton('bb', text.bb)}
        </div>
        <p
          role="status"
          data-testid="rate-problem"
          className="h-5 pl-1 text-sm font-bold leading-5 text-incorrect"
        >
          {problem === null ? '' : text.rateProblems[problem]}
        </p>
        <NumericKeypad
          submitLabel={field === 'sb' ? text.toBb : text.save}
          submitDisabled={field === 'bb' && problem !== null}
          onDigit={type}
          onBackspace={() => edit((value) => value.slice(0, -1))}
          onClear={() => edit(() => '')}
          onSubmit={submit}
        />
      </div>
    </div>
  );
}
