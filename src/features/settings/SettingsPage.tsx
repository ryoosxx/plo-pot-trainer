import { useState, type ReactNode } from 'react';
import { Chevron, Choice, PageHeader, Stepper } from '../../components/ui';
import type { AnteType } from '../../domain/types';
import { canVibrate, resultFeedback } from '../../lib/feedback';
import { formatChips } from '../../lib/format';
import { strings } from '../../lib/strings';
import {
  RATE_PRESETS,
  REVEAL_SPEEDS,
  maxLevelOf,
  minLevelOf,
  type QuestionCount,
  type RatePreset,
  type StraddleMode,
  type TimeLimitSec,
} from '../../store/schema';
import { useReviewStore } from '../../store/review';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { aggregateSessions } from '../stats/aggregate';
import { LevelRange } from './LevelRange';
import { RateSheet } from './RateSheet';

const text = strings.settings;

const RATE_OPTIONS: { value: RatePreset; label: string }[] = [
  ...RATE_PRESETS.map((preset) => ({ value: preset.id, label: preset.id })),
  { value: 'custom', label: text.custom },
];
const ANTE_OPTIONS: { value: AnteType; label: string }[] = [
  { value: 'none', label: text.anteNone },
  { value: 'bb', label: text.anteBb },
  { value: 'all', label: text.anteAll },
];
const STRADDLE_OPTIONS: { value: StraddleMode; label: string }[] = [
  { value: 'none', label: text.straddleNone },
  { value: 'single', label: text.straddleSingle },
  { value: 'double', label: text.straddleDouble },
];
const COUNT_OPTIONS: { value: QuestionCount; label: string }[] = [
  { value: 10, label: `10${strings.common.questions}` },
  { value: 20, label: `20${strings.common.questions}` },
  { value: 50, label: `50${strings.common.questions}` },
  { value: 0, label: text.infinite },
];
const TARGET_OPTIONS: { value: TimeLimitSec; label: string }[] = [
  { value: 0, label: text.timeNone },
  { value: 10, label: `10${strings.common.seconds}` },
  { value: 15, label: `15${strings.common.seconds}` },
  { value: 20, label: `20${strings.common.seconds}` },
];
const SPEED_OPTIONS = REVEAL_SPEEDS.map((speed) => ({
  value: speed,
  label: text.speeds[speed],
}));
const DENOM_OPTIONS: { value: 'jp' | 'us'; label: string }[] = [
  { value: 'jp', label: text.chipJp },
  { value: 'us', label: text.chipUs },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-6 border-t border-stroke py-6 first:border-t-0 first:pt-4">
      <h2 className="text-lg font-bold leading-6">{title}</h2>
      {children}
    </section>
  );
}

function Row({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm leading-5">{label}</h3>
      {children}
      {note ? <p className="text-xs leading-5 text-muted">{note}</p> : null}
    </div>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      className="flex min-h-12 w-full items-center justify-between border-b border-stroke text-left text-sm last:border-b-0"
      onClick={() => onChange(!value)}
    >
      <span>{label}</span>
      <span
        className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${
          value ? 'bg-ink' : 'bg-[#BDBDBD]'
        }`}
        aria-hidden
      >
        <span
          className={`h-6 w-6 rounded-full bg-white transition-transform ${
            value ? 'translate-x-5' : ''
          }`}
        />
      </span>
    </button>
  );
}

function ResetRow() {
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');
  const resetStats = useStatsStore((s) => s.resetStats);
  const clearReview = useReviewStore((s) => s.clear);

  if (step === 'confirm') {
    return (
      <div
        className="space-y-3 rounded-lg border border-incorrect p-4"
        ref={(node) => node?.scrollIntoView?.({ block: 'nearest' })}
      >
        <p className="text-sm leading-6">{text.resetConfirm}</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <button
            type="button"
            className="min-h-11 rounded-md border border-stroke active:bg-surface"
            onClick={() => setStep('idle')}
          >
            {text.resetNo}
          </button>
          <button
            type="button"
            data-testid="reset-confirm"
            className="min-h-11 rounded-md bg-incorrect font-bold text-white"
            onClick={() => {
              resetStats();
              clearReview();
              setStep('done');
            }}
          >
            {text.resetYes}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        data-testid="reset-open"
        disabled={step === 'done'}
        className="min-h-11 w-full rounded-md border border-stroke text-sm text-incorrect active:bg-surface disabled:text-muted"
        onClick={() => setStep('confirm')}
      >
        {step === 'done' ? text.resetDone : text.resetStats}
      </button>
      <p className="text-xs leading-5 text-muted">{text.dataNote}</p>
    </div>
  );
}

export function SettingsPage() {
  const settings = useSettingsStore();
  const sessions = useStatsStore((s) => s.sessions);
  const meta = useStatsStore((s) => s.meta);
  const [editingRate, setEditingRate] = useState(false);
  const { byLevel } = aggregateSessions(
    sessions,
    meta,
    new Date(),
    'max-raise',
  );
  const min = minLevelOf(settings.levels);
  const max = maxLevelOf(settings.levels);
  const nothingLeft = settings.straddle === 'none' && min === 3 && max === 3;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader title={text.title} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-10">
        <Group title={text.groupQuiz}>
          <Row
            label={text.levels}
            note={nothingLeft ? text.levelFallback : undefined}
          >
            <LevelRange
              min={min}
              max={max}
              straddleNone={settings.straddle === 'none'}
              stats={byLevel}
              onChange={settings.setLevelRange}
            />
          </Row>
          <Row label={text.questionCount}>
            <Choice
              label={text.questionCount}
              columns={4}
              options={COUNT_OPTIONS}
              value={settings.questionCount}
              onChange={settings.setQuestionCount}
            />
          </Row>
          <Row label={text.targetTime} note={text.targetNote}>
            <Choice
              label={text.targetTime}
              columns={4}
              options={TARGET_OPTIONS}
              value={settings.timeLimitSec}
              onChange={settings.setTimeLimitSec}
            />
          </Row>
        </Group>

        <Group title={text.groupTable}>
          <Row label={text.rate}>
            <Choice
              label={text.rate}
              columns={4}
              options={RATE_OPTIONS}
              value={settings.ratePreset}
              onChange={(preset) => {
                if (preset === 'custom') setEditingRate(true);
                else settings.setRatePreset(preset);
              }}
            />
            {settings.ratePreset === 'custom' ? (
              <button
                type="button"
                data-testid="rate-edit"
                className="flex min-h-11 w-full items-center gap-5 rounded-md border border-stroke px-3 text-sm tabular-nums active:bg-surface"
                onClick={() => setEditingRate(true)}
              >
                <span>
                  {text.sb} <b>{formatChips(settings.sb)}</b>
                </span>
                <span>
                  {text.bb} <b>{formatChips(settings.bb)}</b>
                </span>
                <span className="ml-auto flex items-center gap-1.5 text-muted">
                  {strings.home.change}
                  <Chevron />
                </span>
              </button>
            ) : null}
          </Row>
          <Row label={text.ante}>
            <Choice
              label={text.ante}
              columns={3}
              options={ANTE_OPTIONS}
              value={settings.anteType}
              onChange={settings.setAnteType}
            />
            {settings.anteType !== 'none' ? (
              <Stepper
                label={
                  settings.anteType === 'bb'
                    ? text.anteAmount
                    : text.antePerSeat
                }
                value={settings.ante}
                onDecrease={
                  settings.ante > settings.unit
                    ? () => settings.setAnte(settings.ante - settings.unit)
                    : null
                }
                onIncrease={
                  settings.ante < settings.bb * 2
                    ? () => settings.setAnte(settings.ante + settings.unit)
                    : null
                }
              />
            ) : null}
          </Row>
          <Row label={text.straddle}>
            <Choice
              label={text.straddle}
              columns={3}
              options={STRADDLE_OPTIONS}
              value={settings.straddle}
              onChange={settings.setStraddle}
            />
          </Row>
          <Row
            label={text.chipDenoms}
            note={settings.chipDenoms.map(formatChips).join('・')}
          >
            <Choice
              label={text.chipDenoms}
              columns={2}
              options={DENOM_OPTIONS}
              value={settings.chipPreset === 'us' ? 'us' : 'jp'}
              onChange={settings.setChipPreset}
            />
          </Row>
        </Group>

        <Group title={text.groupFeel}>
          <Row label={text.revealSpeed} note={text.revealNote}>
            <Choice
              label={text.revealSpeed}
              columns={4}
              options={SPEED_OPTIONS}
              value={settings.revealSpeed}
              onChange={settings.setRevealSpeed}
            />
          </Row>
          <div>
            <Toggle
              label={text.autoNext}
              value={settings.autoNext}
              onChange={settings.setAutoNext}
            />
            <Toggle
              label={text.sound}
              value={settings.sound}
              onChange={(on) => {
                settings.setSound(on);
                resultFeedback(true, on, false);
              }}
            />
            {canVibrate() ? (
              <Toggle
                label={text.vibe}
                value={settings.vibe}
                onChange={(on) => {
                  settings.setVibe(on);
                  resultFeedback(true, false, on);
                }}
              />
            ) : null}
          </div>
        </Group>

        <Group title={text.data}>
          <ResetRow />
        </Group>
      </div>
      {editingRate ? (
        <RateSheet
          sb={settings.sb}
          bb={settings.bb}
          onSave={(sb, bb) => {
            settings.setCustomRate(sb, bb);
            setEditingRate(false);
          }}
          onClose={() => setEditingRate(false)}
        />
      ) : null}
    </div>
  );
}
