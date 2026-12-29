import { act, screen } from '@testing-library/react';
import {
  DEFAULT_META,
  DEFAULT_SETTINGS,
  type SessionResult,
} from '../../store/schema';
import { useReviewStore } from '../../store/review';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { renderApp } from '../../test/renderApp';
import { generateTripleQuestion, toReviewItem } from '../quiz/generate';

function sessionToday(): SessionResult {
  const at = new Date().toISOString();
  const record = (id: string, correct: boolean) => ({
    questionId: id,
    seed: 1,
    level: null,
    mode: 'triple' as const,
    answer: 42,
    input: correct ? 42 : 1,
    correct,
    elapsedMs: 1000,
    timedOut: false,
    mistake: null,
    at,
  });
  return {
    id: 's',
    mode: 'triple',
    startedAt: at,
    endedAt: at,
    completed: true,
    records: [record('a', true), record('b', false)],
    settingsSnapshot: DEFAULT_SETTINGS,
  };
}

describe('HomePage', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.setState({ ...DEFAULT_SETTINGS });
    useStatsStore.setState({ sessions: [], summaries: [], meta: DEFAULT_META });
    useReviewStore.setState({ items: [] });
  });

  it('記録がなければ、数字の代わりに使い方の案内を出す', () => {
    renderApp('/');
    expect(screen.getByTestId('home-intro')).toBeInTheDocument();
    expect(screen.queryByTestId('week-columns')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-review')).not.toBeInTheDocument();
  });

  it('記録があれば 1 週間分と今日の正答率を出す', () => {
    useStatsStore.getState().addSession(sessionToday());
    renderApp('/');
    expect(screen.getByLabelText('今日 2問（正解 1）')).toBeInTheDocument();
    expect(screen.getByTestId('week-columns').children).toHaveLength(7);
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('ポットクイズの成績から、レベル別の正答率と多いミスを出す', () => {
    const base = sessionToday();
    const record = (level: 1 | 4, wrong: boolean, id: string) => ({
      questionId: id,
      seed: 1,
      level,
      mode: 'max-raise' as const,
      answer: 29,
      input: wrong ? 27 : 29,
      correct: !wrong,
      elapsedMs: 1000,
      timedOut: false,
      mistake: wrong ? ('forgot_own_investment' as const) : null,
      at: base.startedAt,
    });
    useStatsStore.getState().addSession({
      ...base,
      mode: 'max-raise',
      records: [
        record(1, false, 'a'),
        record(4, true, 'b'),
        record(4, false, 'c'),
      ],
    });
    renderApp('/');
    const levels = screen.getByTestId('level-columns');
    expect(levels).toContainElement(
      screen.getByLabelText('Lv4 3ベット・4ベット 50%'),
    );
    expect(levels).toContainElement(
      screen.getByLabelText('Lv2 SB・BB からのレイズ —'),
    );
    expect(screen.getByTestId('home-mistake')).toHaveTextContent(
      'すでに出している分の足し忘れ1回',
    );
  });

  it('5 問以上のセッションが 2 回になったら、正答率の推移を出す', () => {
    const play = (id: string, correct: number) => {
      const base = sessionToday();
      const sample = base.records[0];
      if (!sample) throw new Error('no record');
      useStatsStore.getState().addSession({
        ...base,
        id,
        mode: 'max-raise',
        records: Array.from({ length: 10 }, (_, i) => ({
          ...sample,
          questionId: `${id}-${i}`,
          correct: i < correct,
        })),
      });
    };
    play('first', 6);
    renderApp('/');
    expect(screen.getByTestId('trend')).toHaveTextContent('2回解くと出ます');
    act(() => play('second', 8));
    expect(screen.getByTestId('trend')).toHaveTextContent('正答率の推移80%');
  });

  it('復習があるときだけ件数つきで出す', () => {
    useReviewStore
      .getState()
      .add(
        toReviewItem(
          generateTripleQuestion(DEFAULT_SETTINGS, 1),
          new Date().toISOString(),
        ),
      );
    renderApp('/');
    expect(screen.getByTestId('home-review')).toHaveTextContent('1問');
  });

  it('実際に出題される条件を示し、設定へつながる', () => {
    useSettingsStore.setState({
      straddle: 'none',
      levels: [2, 3, 4],
      questionCount: 0,
    });
    renderApp('/');
    const conditions = screen.getByTestId('home-conditions');
    expect(conditions).toHaveTextContent('Lv2・4');
    expect(conditions).toHaveTextContent('1/2');
    expect(conditions).toHaveTextContent('無限');
    expect(conditions).toHaveAttribute('href', '/settings');
  });
});
