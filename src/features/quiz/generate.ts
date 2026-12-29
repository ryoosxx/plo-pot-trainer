import { analyze, diagnose } from '../../domain/potLimit';
import { breakdown, totalOf } from '../../domain/chips';
import {
  generateHand,
  generateQuestion,
  pickWeightedLevel,
  revealFrames,
  scenarioHash,
  type GeneratorSettings,
  type LevelPerformance,
} from '../../domain/generator';
import { createRng } from '../../domain/generator/rng';
import type { Chips, Level, MistakeKind, Scenario } from '../../domain/types';
import { generateTripleValue, timesThree } from '../../domain/triple';
import {
  JP_DENOMS,
  type DrillMode,
  type DrillSettings,
  type QuizMode,
  type ReviewItem,
  type Settings,
} from '../../store/schema';

interface QuestionBase {
  id: string;
  seed: number;
  level: Level | null;
  /** 1 ハンド通しで何番目の「ポット」か。それ以外は 0。 */
  step: number;
  /** この問題を作った設定。復習で同じ問題を作り直すのに使う。 */
  settings: DrillSettings;
  answer: Chips;
}

export interface ChipQuestion extends QuestionBase {
  kind: 'chips';
  variant: 'breakdown' | 'total';
  denoms: Chips[];
  amount: Chips;
  parts: { denom: Chips; count: number }[];
}

export interface PotQuestion extends QuestionBase {
  kind: 'max-raise' | 'sim';
  scenario: Scenario;
  /** 順に見せるコマ。最後が scenario と同じ局面。 */
  frames: Scenario[];
  /** 1 ハンドの中の「ポット」の総数。max-raise は 1。 */
  stepCount: number;
}

export interface TripleQuestion extends QuestionBase {
  kind: 'triple';
  value: number;
}

export type DrillQuestion = ChipQuestion | PotQuestion | TripleQuestion;

export function isPotQuestion(
  question: DrillQuestion,
): question is PotQuestion {
  return question.kind === 'max-raise' || question.kind === 'sim';
}

export function drillSettingsOf(settings: DrillSettings): DrillSettings {
  const { sb, bb, unit, ante, anteType, straddle, chipDenoms } = settings;
  return { sb, bb, unit, ante, anteType, straddle, chipDenoms };
}

function generatorSettingsFrom(settings: DrillSettings): GeneratorSettings {
  return {
    stake: {
      sb: settings.sb,
      bb: settings.bb,
      ante: settings.ante,
      anteType: settings.anteType,
      unit: settings.unit > 0 ? settings.unit : 1,
    },
    tableSize: 6,
    straddle: settings.straddle,
  };
}

export function eligibleLevels(
  settings: Pick<Settings, 'levels' | 'straddle'>,
): Level[] {
  const raw =
    settings.levels.length > 0 ? settings.levels : ([1, 2, 3] as Level[]);
  const filtered =
    settings.straddle === 'none' ? raw.filter((level) => level !== 3) : raw;
  return filtered.length > 0 ? filtered : ([1, 2] as Level[]);
}

function minDenomOf(denoms: Chips[]): Chips {
  let min = denoms[0] ?? 1;
  for (const denom of denoms) {
    if (denom > 0 && denom < min) min = denom;
  }
  return min > 0 ? min : 1;
}

export function generateChipQuestion(
  settings: DrillSettings,
  seed: number,
): ChipQuestion {
  const rng = createRng(seed);
  const denoms =
    settings.chipDenoms.length > 0 ? [...settings.chipDenoms] : [...JP_DENOMS];
  const base = {
    kind: 'chips' as const,
    id: `chip-${seed}`,
    seed,
    level: null,
    step: 0,
    settings: drillSettingsOf(settings),
    denoms,
  };
  if (rng.int(1, 2) === 2) {
    const parts = denoms.map((denom) => ({ denom, count: rng.int(0, 5) }));
    const first = parts[0];
    if (first && totalOf(parts) === 0) first.count = rng.int(1, 4);
    const visible = parts.filter((part) => part.count > 0);
    const amount = totalOf(visible);
    return {
      ...base,
      variant: 'total',
      amount,
      parts: visible,
      answer: amount,
    };
  }
  const amount = rng.int(1, 80) * minDenomOf(denoms);
  const parts = breakdown(amount, denoms);
  let count = 0;
  for (const part of parts) count += part.count;
  return { ...base, variant: 'breakdown', amount, parts, answer: count };
}

/** レベルを指定して 1 問作る。id には実際に使われた seed が入る。 */
function maxRaiseOfLevel(
  settings: DrillSettings,
  level: Level,
  seed: number,
  recentHashes: readonly string[],
): PotQuestion {
  const generated = generateQuestion(
    level,
    generatorSettingsFrom(settings),
    seed,
    recentHashes,
  );
  return {
    kind: 'max-raise',
    id: generated.id,
    seed: generated.seed,
    level,
    step: 0,
    stepCount: 1,
    settings: drillSettingsOf(settings),
    scenario: generated.scenario,
    frames: revealFrames(generated.scenario),
    answer: generated.answer,
  };
}

export function generateMaxRaiseQuestion(
  settings: Settings,
  seed: number,
  stats: readonly LevelPerformance[] = [],
  recentHashes: readonly string[] = [],
): PotQuestion {
  const rng = createRng(seed ^ 0x9e3779b9);
  const level = pickWeightedLevel(eligibleLevels(settings), stats, rng);
  return maxRaiseOfLevel(settings, level, seed, recentHashes);
}

/** 1 ハンド分の「ポット」を、出てくる順にすべて問題にする。 */
export function generateHandQuestions(
  settings: DrillSettings,
  seed: number,
): PotQuestion[] {
  const hand = generateHand(generatorSettingsFrom(settings), seed);
  return hand.checkpoints.map(({ scenario, frames }, step) => ({
    kind: 'sim',
    id: `hand-${seed}-${step}`,
    seed,
    level: null,
    step,
    stepCount: hand.checkpoints.length,
    settings: drillSettingsOf(settings),
    scenario,
    frames,
    answer: analyze(scenario).maxRaiseTo,
  }));
}

export function generateTripleQuestion(
  settings: DrillSettings,
  seed: number,
): TripleQuestion {
  const value = generateTripleValue(seed);
  return {
    kind: 'triple',
    id: `triple-${seed}`,
    seed,
    level: null,
    step: 0,
    settings: drillSettingsOf(settings),
    value,
    answer: timesThree(value),
  };
}

export function toReviewItem(
  question: DrillQuestion,
  addedAt: string,
): ReviewItem {
  const { id, kind, level, seed, step, settings } = question;
  return { id, mode: kind, level, seed, step, settings, addedAt };
}

/** 復習リストの材料から問題を作り直す。作り直せないものは null。 */
export function rebuildQuestion(item: ReviewItem): DrillQuestion | null {
  if (item.mode === 'chips')
    return generateChipQuestion(item.settings, item.seed);
  if (item.mode === 'triple')
    return generateTripleQuestion(item.settings, item.seed);
  if (item.mode === 'max-raise') {
    return item.level === null
      ? null
      : maxRaiseOfLevel(item.settings, item.level, item.seed, []);
  }
  const question = generateHandQuestions(item.settings, item.seed)[item.step];
  if (!question) return null;
  // 復習ではその場面だけを出すので、同じストリートの頭から見せる
  return { ...question, frames: revealFrames(question.scenario) };
}

export interface DrillSource {
  /** 出題数。0 は無限。 */
  total: number;
  next: () => DrillQuestion | null;
}

const RECENT_LIMIT = 30;
export const REVIEW_SESSION_LIMIT = 20;

/** セッション中の問題を順に取り出す。 */
export function createDrillSource(
  mode: QuizMode,
  settings: Settings,
  seedBase: number,
  stats: readonly LevelPerformance[],
  reviewItems: readonly ReviewItem[],
): DrillSource {
  if (mode === 'review') {
    const questions = reviewItems
      .slice(0, REVIEW_SESSION_LIMIT)
      .map(rebuildQuestion)
      .filter((question): question is DrillQuestion => question !== null);
    let index = 0;
    return { total: questions.length, next: () => questions[index++] ?? null };
  }

  let seed = seedBase;
  let recent: string[] = [];
  let hand: PotQuestion[] = [];
  const nextOf: Record<DrillMode, () => DrillQuestion | null> = {
    chips: () => generateChipQuestion(settings, ++seed),
    triple: () => generateTripleQuestion(settings, ++seed),
    sim: () => {
      if (hand.length === 0) hand = generateHandQuestions(settings, ++seed);
      return hand.shift() ?? null;
    },
    'max-raise': () => {
      const question = generateMaxRaiseQuestion(
        settings,
        ++seed,
        stats,
        recent,
      );
      seed = question.seed;
      recent = [...recent, scenarioHash(question.scenario)].slice(
        -RECENT_LIMIT,
      );
      return question;
    },
  };
  return { total: settings.questionCount, next: nextOf[mode] };
}

export function parseQuizMode(raw: string | undefined): QuizMode | null {
  if (
    raw === 'chips' ||
    raw === 'max-raise' ||
    raw === 'sim' ||
    raw === 'triple' ||
    raw === 'review'
  ) {
    return raw;
  }
  return null;
}

export function mistakeOf(
  question: DrillQuestion,
  input: Chips,
): MistakeKind | null {
  return isPotQuestion(question) ? diagnose(question.scenario, input) : null;
}
