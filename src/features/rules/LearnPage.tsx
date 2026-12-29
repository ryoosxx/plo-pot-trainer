import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Breakdown,
  Choice,
  PageHeader,
  PokerTable,
  Stepper,
} from '../../components/ui';
import { analyze } from '../../domain/potLimit';
import { strings } from '../../lib/strings';
import { CALLER_SEATS, exampleScenario, type ExampleHero } from './example';

const RAISE_MIN = 4;
const RAISE_MAX = 7;
const HEROES = [
  { value: 'BTN' as const, label: 'BTN' },
  { value: 'SB' as const, label: 'SB' },
  { value: 'BB' as const, label: 'BB' },
];

const STEPS = [
  { title: strings.learn.step1Title, body: strings.learn.step1 },
  { title: strings.learn.step2Title, body: strings.learn.step2 },
  { title: strings.learn.step3Title, body: strings.learn.step3 },
];

export function LearnPage() {
  const [raiseTo, setRaiseTo] = useState(RAISE_MAX);
  const [callers, setCallers] = useState(1);
  const [hero, setHero] = useState<ExampleHero>('BB');
  const scenario = exampleScenario(raiseTo, callers, hero);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader title={strings.learn.title} />
      <div className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-y-contain px-4 py-4 pb-10">
        <section className="space-y-3">
          <h2 className="font-bold">{strings.learn.basicTitle}</h2>
          <ol className="space-y-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-background"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <div className="text-sm leading-6">
                  <p className="font-bold">{step.title}</p>
                  <p className="text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold">{strings.learn.shortcutTitle}</h2>
          <p className="rounded-md bg-surface p-3 text-center font-bold">
            {strings.learn.shortcut}
          </p>
          <p className="text-sm leading-6 text-muted">
            {strings.learn.shortcutNote}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-bold">{strings.learn.example}</h2>
          <PokerTable
            street={scenario.street}
            seats={scenario.seats}
            contributions={scenario.contributions}
            potBefore={0}
            askingSeat={hero}
            lastActor={null}
          />
          <Breakdown result={analyze(scenario)} />
          <Stepper
            label={strings.learn.raiser}
            value={raiseTo}
            onDecrease={
              raiseTo > RAISE_MIN ? () => setRaiseTo(raiseTo - 1) : null
            }
            onIncrease={
              raiseTo < RAISE_MAX ? () => setRaiseTo(raiseTo + 1) : null
            }
          />
          <Stepper
            label={strings.learn.callers}
            value={callers}
            onDecrease={callers > 0 ? () => setCallers(callers - 1) : null}
            onIncrease={
              callers < CALLER_SEATS.length
                ? () => setCallers(callers + 1)
                : null
            }
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{strings.learn.hero}</span>
            <Choice
              label={strings.learn.hero}
              columns={3}
              options={HEROES}
              value={hero}
              onChange={setHero}
            />
          </div>
        </section>

        <Link
          to="/quiz/max-raise"
          className="flex min-h-14 items-center justify-center rounded-md bg-ink font-bold text-background"
        >
          {strings.learn.practice}
        </Link>
      </div>
    </div>
  );
}
