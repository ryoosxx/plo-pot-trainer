import { strings } from '../../lib/strings';

const ROW_KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

const KEY_CLASS =
  'rounded-md border border-stroke bg-background text-xl font-medium tabular-nums active:bg-stroke';

/** 右手の親指で「決定」まで届くよう、操作キーを右端の列に置く。 */
export function NumericKeypad({
  disabled = false,
  submitLabel = strings.quiz.submit,
  submitDisabled = false,
  onDigit,
  onBackspace,
  onClear,
  onSubmit,
}: {
  disabled?: boolean;
  submitLabel?: string;
  submitDisabled?: boolean;
  onDigit: (digits: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
}) {
  const digit = (value: string, extra = '') => (
    <button
      key={value}
      type="button"
      disabled={disabled}
      data-testid={`key-${value}`}
      className={`${KEY_CLASS} ${extra}`}
      onClick={() => onDigit(value)}
    >
      {value}
    </button>
  );
  return (
    <div
      className={`grid auto-rows-[clamp(44px,8.6dvh,64px)] grid-cols-4 gap-1.5 touch-manipulation ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      {ROW_KEYS[0].map((key) => digit(key))}
      <button
        type="button"
        disabled={disabled}
        data-testid="key-back"
        aria-label={strings.quiz.backspaceLabel}
        className={KEY_CLASS}
        onClick={onBackspace}
      >
        ←
      </button>
      {ROW_KEYS[1].map((key) => digit(key))}
      <button
        type="button"
        disabled={disabled}
        data-testid="key-clear"
        aria-label={strings.quiz.clearLabel}
        className={KEY_CLASS}
        onClick={onClear}
      >
        {strings.quiz.clear}
      </button>
      {ROW_KEYS[2].map((key) => digit(key))}
      <button
        type="button"
        disabled={disabled || submitDisabled}
        data-testid="key-submit"
        className="row-span-2 rounded-md bg-ink text-base font-bold text-background active:opacity-80 disabled:bg-stroke disabled:text-muted"
        onClick={onSubmit}
      >
        {submitLabel}
      </button>
      {digit('0', 'col-span-2')}
      {digit('00')}
    </div>
  );
}
