import type { AnteType, Chips, Level, MistakeKind } from '../domain/types';

export const SCHEMA_VERSION = 1 as const;

export const SETTINGS_KEY = 'plo-trainer:settings:v1';
export const SESSIONS_KEY = 'plo-trainer:sessions:v1';
export const META_KEY = 'plo-trainer:meta:v1';
export const SUMMARIES_KEY = 'plo-trainer:summaries:v1';
export const REVIEW_KEY = 'plo-trainer:review:v1';
export const MAX_SUMMARIES = 500;
export const MAX_REVIEW_ITEMS = 100;
/** カスタムレートの上限。答えがキーパッドの桁数に収まる範囲。 */
export const MAX_BB = 10_000;

export type AnswerType = 'raiseTo' | 'addChips' | 'both';
export type StraddleMode = 'none' | 'single' | 'double';
export type QuestionCount = 10 | 20 | 50 | 0;
export type TimeLimitSec = 0 | 10 | 15 | 20;
export type ChipPreset = 'jp' | 'us' | 'custom';
export type RatePreset =
  '1/2' | '1/3' | '2/5' | '5/5' | '100/200' | '200/400' | '500/1000' | 'custom';
/** 1 問ごとの種類。 */
export type DrillMode = 'max-raise' | 'chips' | 'sim' | 'triple';
/** セッションの種類。review は間違えた問題の解き直し（中身は DrillMode の混在）。 */
export type QuizMode = DrillMode | 'review';
export type RevealSpeed = 'slow' | 'normal' | 'fast' | 'instant';

export const REVEAL_SPEEDS: readonly RevealSpeed[] = [
  'slow',
  'normal',
  'fast',
  'instant',
];

export function isDrillMode(value: unknown): value is DrillMode {
  return (
    value === 'max-raise' ||
    value === 'chips' ||
    value === 'sim' ||
    value === 'triple'
  );
}

export function isQuizMode(value: unknown): value is QuizMode {
  return value === 'review' || isDrillMode(value);
}

export function isRevealSpeed(value: unknown): value is RevealSpeed {
  return REVEAL_SPEEDS.some((speed) => speed === value);
}

export interface Settings {
  schemaVersion: typeof SCHEMA_VERSION;
  ratePreset: RatePreset;
  sb: Chips;
  bb: Chips;
  unit: Chips;
  anteType: AnteType;
  ante: Chips;
  straddle: StraddleMode;
  levels: Level[];
  questionCount: QuestionCount;
  answerType: AnswerType;
  timeLimitSec: TimeLimitSec;
  chipPreset: ChipPreset;
  chipDenoms: Chips[];
  sound: boolean;
  vibe: boolean;
  revealSpeed: RevealSpeed;
  /** 正解したら自動で次の問題へ進む。 */
  autoNext: boolean;
}

export interface PersistMeta {
  schemaVersion: typeof SCHEMA_VERSION;
  bestStreak: number;
  currentStreak: number;
}

export interface AnswerRecord {
  questionId: string;
  seed: number;
  /** レベルのない種類（1 ハンド通し・チップ・3 倍）は null。 */
  level: Level | null;
  mode: DrillMode;
  answer: Chips;
  input: Chips;
  correct: boolean;
  /** 考えた時間。アクションを順に見せている間は含まない。 */
  elapsedMs: number;
  timedOut: boolean;
  mistake: MistakeKind | null;
  at: string;
}

export interface SessionSummary {
  id: string;
  endedAt: string;
  mode: QuizMode;
  total: number;
  correct: number;
  averageMs: number;
}

export interface SessionResult {
  id: string;
  mode: QuizMode;
  startedAt: string;
  endedAt: string;
  completed: boolean;
  records: AnswerRecord[];
  settingsSnapshot: Settings;
}

/** 出題を作り直すのに必要な設定。 */
export type DrillSettings = Pick<
  Settings,
  'sb' | 'bb' | 'unit' | 'ante' | 'anteType' | 'straddle' | 'chipDenoms'
>;

/** 間違えた問題。問題文そのものではなく、作り直すための材料だけを持つ。 */
export interface ReviewItem {
  id: string;
  mode: DrillMode;
  level: Level | null;
  seed: number;
  /** 1 ハンド通しで何番目の「ポット」か。それ以外は 0。 */
  step: number;
  settings: DrillSettings;
  addedAt: string;
}

export const JP_DENOMS: Chips[] = [100, 500, 1000, 5000, 10000];
export const US_DENOMS: Chips[] = [1, 5, 25, 100, 500];

export const RATE_PRESETS: {
  id: Exclude<RatePreset, 'custom'>;
  sb: Chips;
  bb: Chips;
}[] = [
  { id: '1/2', sb: 1, bb: 2 },
  { id: '1/3', sb: 1, bb: 3 },
  { id: '2/5', sb: 2, bb: 5 },
  { id: '5/5', sb: 5, bb: 5 },
  { id: '100/200', sb: 100, bb: 200 },
  { id: '200/400', sb: 200, bb: 400 },
  { id: '500/1000', sb: 500, bb: 1000 },
];

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SCHEMA_VERSION,
  ratePreset: '1/2',
  sb: 1,
  bb: 2,
  unit: 1,
  anteType: 'none',
  ante: 0,
  straddle: 'double',
  levels: [1, 2, 3],
  questionCount: 20,
  answerType: 'raiseTo',
  timeLimitSec: 0,
  chipPreset: 'jp',
  chipDenoms: [...JP_DENOMS],
  sound: true,
  vibe: true,
  revealSpeed: 'normal',
  autoNext: false,
};

export function clampLevel(value: number): Level {
  if (value < 1) return 1;
  if (value > 6) return 6;
  return value as Level;
}

/** 出題プールは min 〜 max の連番。 */
export function levelsFromTo(min: Level, max: Level): Level[] {
  const lo = clampLevel(Math.min(min, max));
  const hi = clampLevel(Math.max(min, max));
  const levels: Level[] = [];
  for (let i = lo; i <= hi; i += 1) {
    levels.push(i as Level);
  }
  return levels;
}

export function minLevelOf(levels: readonly Level[]): Level {
  let min: Level = 6;
  if (levels.length === 0) return 1;
  for (const level of levels) {
    if (level < min) min = level;
  }
  return min;
}

export function maxLevelOf(levels: readonly Level[]): Level {
  let max: Level = 1;
  for (const level of levels) {
    if (level > max) max = level;
  }
  return max;
}

export const DEFAULT_META: PersistMeta = {
  schemaVersion: SCHEMA_VERSION,
  bestStreak: 0,
  currentStreak: 0,
};

export function gcd(a: number, b: number): number {
  let x = a < 0 ? -a : a;
  let y = b < 0 ? -b : b;
  while (y !== 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x === 0 ? 1 : x;
}

export function unitOf(sb: Chips, bb: Chips): Chips {
  return gcd(sb, bb);
}

export type RateProblem = 'empty' | 'bb-below-sb' | 'bb-too-large';

/** カスタムレートとして保存できない理由。保存できるなら null。 */
export function rateProblem(sb: Chips, bb: Chips): RateProblem | null {
  if (!Number.isInteger(sb) || !Number.isInteger(bb) || sb <= 0 || bb <= 0) {
    return 'empty';
  }
  if (bb < sb) return 'bb-below-sb';
  if (bb > MAX_BB) return 'bb-too-large';
  return null;
}

export type StakeSettings = Pick<
  Settings,
  'sb' | 'bb' | 'unit' | 'ante' | 'anteType'
>;

export function defaultAnte(anteType: AnteType, bb: Chips, unit: Chips): Chips {
  if (anteType === 'none') return 0;
  return anteType === 'bb' ? bb : unit;
}

/**
 * 出題できるレートに整える。SB は BB 以下、アンティは最小チップの倍数。
 * 崩れたままだと問題を作れず、出題画面が開けなくなる。
 */
export function normalizeStake(
  sb: Chips,
  bb: Chips,
  anteType: AnteType,
  ante: Chips,
): StakeSettings {
  const safeBb = bb > 0 ? bb : DEFAULT_SETTINGS.bb;
  const safeSb =
    sb > 0 ? Math.min(sb, safeBb) : Math.min(DEFAULT_SETTINGS.sb, safeBb);
  const unit = unitOf(safeSb, safeBb);
  const usable = anteType !== 'none' && ante > 0 && ante % unit === 0;
  return {
    sb: safeSb,
    bb: safeBb,
    unit,
    anteType,
    ante: usable ? ante : defaultAnte(anteType, safeBb, unit),
  };
}
