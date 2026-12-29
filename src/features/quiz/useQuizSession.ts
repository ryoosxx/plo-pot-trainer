import { useCallback, useEffect, useReducer, useState } from 'react';
import type { MistakeKind } from '../../domain/types';
import { resultFeedback } from '../../lib/feedback';
import { useReviewStore } from '../../store/review';
import type {
  AnswerRecord,
  QuizMode,
  RevealSpeed,
  Settings,
} from '../../store/schema';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { aggregateSessions } from '../stats/aggregate';
import {
  createDrillSource,
  isPotQuestion,
  mistakeOf,
  toReviewItem,
  type DrillQuestion,
} from './generate';

export const REVEAL_MS: Record<RevealSpeed, number> = {
  slow: 1500,
  normal: 1000,
  fast: 450,
  instant: 0,
};
const AUTO_NEXT_MS = 1200;

export interface LastAnswer {
  correct: boolean;
  input: number;
  elapsedMs: number;
  mistake: MistakeKind | null;
}

interface State {
  question: DrillQuestion | null;
  index: number;
  frame: number;
  /** キーパッドを使えるようになった時刻。見せている途中は null。 */
  askedAt: number | null;
  last: LastAnswer | null;
  records: AnswerRecord[];
}

type Action =
  | { type: 'resume'; hiddenAt: number; now: number }
  | { type: 'show-frame'; frame: number; now: number }
  | { type: 'answer'; last: LastAnswer; record: AnswerRecord }
  | { type: 'next'; question: DrillQuestion; now: number; instant: boolean };

function lastFrameOf(question: DrillQuestion): number {
  return isPotQuestion(question) ? question.frames.length - 1 : 0;
}

function enter(
  question: DrillQuestion | null,
  now: number,
  instant: boolean,
): Pick<State, 'question' | 'frame' | 'askedAt' | 'last'> {
  const lastFrame = question ? lastFrameOf(question) : 0;
  const frame = instant ? lastFrame : 0;
  return {
    question,
    frame,
    askedAt: frame >= lastFrame ? now : null,
    last: null,
  };
}

function reducer(state: State, action: Action): State {
  if (action.type === 'show-frame') {
    if (!state.question || state.askedAt !== null) return state;
    const done = action.frame >= lastFrameOf(state.question);
    return { ...state, frame: action.frame, askedAt: done ? action.now : null };
  }
  if (action.type === 'resume') {
    if (state.askedAt === null || state.last !== null) return state;
    const away = action.now - Math.max(action.hiddenAt, state.askedAt);
    return { ...state, askedAt: state.askedAt + away };
  }
  if (action.type === 'answer') {
    if (state.last !== null) return state;
    return {
      ...state,
      last: action.last,
      records: [...state.records, action.record],
    };
  }
  return {
    ...state,
    ...enter(action.question, action.now, action.instant),
    index: state.index + 1,
  };
}

function snapshot(settings: Settings): Settings {
  const {
    schemaVersion,
    ratePreset,
    sb,
    bb,
    unit,
    anteType,
    ante,
    straddle,
    levels,
    questionCount,
    answerType,
    timeLimitSec,
    chipPreset,
    chipDenoms,
    sound,
    vibe,
    revealSpeed,
    autoNext,
  } = settings;
  return {
    schemaVersion,
    ratePreset,
    sb,
    bb,
    unit,
    anteType,
    ante,
    straddle,
    levels,
    questionCount,
    answerType,
    timeLimitSec,
    chipPreset,
    chipDenoms,
    sound,
    vibe,
    revealSpeed,
    autoNext,
  };
}

/** 1 セッションの進行と記録。onFinish にはセッション id（1 問も答えていなければ null）を渡す。 */
export function useQuizSession(
  mode: QuizMode,
  onFinish: (sessionId: string | null) => void,
) {
  const [settings] = useState(() => snapshot(useSettingsStore.getState()));
  const [session] = useState(() => {
    const now = Date.now();
    const { sessions, meta } = useStatsStore.getState();
    const stats = aggregateSessions(sessions, meta, new Date(now)).byLevel;
    const source = createDrillSource(
      mode,
      settings,
      now | 0,
      stats,
      useReviewStore.getState().items,
    );
    return {
      id: `sess-${now}`,
      startedAt: new Date(now).toISOString(),
      source,
      first: source.next(),
    };
  });
  const instant = settings.revealSpeed === 'instant';
  const [state, dispatch] = useReducer(reducer, null, () => ({
    ...enter(session.first, Date.now(), instant),
    index: 0,
    records: [],
  }));

  const { question, frame, askedAt, last, records } = state;
  const { total } = session.source;
  const isLast = total > 0 && state.index + 1 >= total;

  // 1 問ごとに保存する。途中でやめても、アプリが閉じられても、答えた分は残る
  useEffect(() => {
    if (records.length === 0) return;
    useStatsStore.getState().addSession({
      id: session.id,
      mode,
      startedAt: session.startedAt,
      endedAt: records[records.length - 1]?.at ?? session.startedAt,
      completed: true,
      records,
      settingsSnapshot: settings,
    });
  }, [mode, records, session, settings]);

  const answered = records.length > 0;
  const finish = useCallback(
    () => onFinish(answered ? session.id : null),
    [answered, onFinish, session.id],
  );

  // 画面を閉じていた時間は解答時間に入れない
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        dispatch({ type: 'resume', hiddenAt, now: Date.now() });
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const next = useCallback(() => {
    const upcoming = isLast ? null : session.source.next();
    if (!upcoming) {
      finish();
      return;
    }
    dispatch({ type: 'next', question: upcoming, now: Date.now(), instant });
  }, [finish, instant, isLast, session]);

  const answer = (input: number) => {
    if (!question || askedAt === null || last !== null) return;
    const now = Date.now();
    const elapsedMs = now - askedAt;
    const correct = input === question.answer;
    const mistake = correct ? null : mistakeOf(question, input);
    const at = new Date(now).toISOString();
    resultFeedback(correct, settings.sound, settings.vibe);
    if (correct) useReviewStore.getState().remove(question.id);
    else useReviewStore.getState().add(toReviewItem(question, at));
    dispatch({
      type: 'answer',
      last: { correct, input, elapsedMs, mistake },
      record: {
        questionId: question.id,
        seed: question.seed,
        level: question.level,
        mode: question.kind,
        answer: question.answer,
        input,
        correct,
        elapsedMs,
        timedOut:
          settings.timeLimitSec > 0 && elapsedMs > settings.timeLimitSec * 1000,
        mistake,
        at,
      },
    });
  };

  const skipReveal = () => {
    if (!question) return;
    dispatch({
      type: 'show-frame',
      frame: lastFrameOf(question),
      now: Date.now(),
    });
  };

  useEffect(() => {
    if (askedAt !== null || !question) return;
    const id = window.setTimeout(
      () => dispatch({ type: 'show-frame', frame: frame + 1, now: Date.now() }),
      REVEAL_MS[settings.revealSpeed],
    );
    return () => window.clearTimeout(id);
  }, [askedAt, frame, question, settings.revealSpeed]);

  const autoAdvance = settings.autoNext && last !== null && last.correct;
  useEffect(() => {
    if (!autoAdvance) return;
    const id = window.setTimeout(next, AUTO_NEXT_MS);
    return () => window.clearTimeout(id);
  }, [autoAdvance, next]);

  return {
    settings,
    question,
    number: state.index + 1,
    total,
    frame,
    askedAt,
    last,
    isLast,
    answer,
    skipReveal,
    next,
    finish,
  };
}
