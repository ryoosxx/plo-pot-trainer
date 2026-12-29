import { act, fireEvent, screen } from '@testing-library/react';
import {
  DEFAULT_META,
  DEFAULT_SETTINGS,
  type Settings,
} from '../../store/schema';
import { usePersistNoticeStore } from '../../store/notice';
import { useReviewStore } from '../../store/review';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { renderApp as renderAt } from '../../test/renderApp';

function setup(settings: Partial<Settings> = {}): void {
  localStorage.clear();
  usePersistNoticeStore.setState({ message: null });
  useSettingsStore.setState({
    ...DEFAULT_SETTINGS,
    questionCount: 10,
    revealSpeed: 'instant',
    ...settings,
  });
  useStatsStore.setState({ sessions: [], summaries: [], meta: DEFAULT_META });
  useReviewStore.setState({ items: [] });
}

const expected = () => screen.getByTestId('quiz-answer').textContent ?? '';
const phase = () => screen.getByTestId('quiz').getAttribute('data-phase');

function submit(value: string): void {
  for (const ch of value) fireEvent.click(screen.getByTestId(`key-${ch}`));
  fireEvent.click(screen.getByTestId('key-submit'));
}

function next(): void {
  fireEvent.click(screen.getByTestId('next-question'));
}

describe('クイズの進行', () => {
  beforeEach(() => setup());
  afterEach(() => vi.useRealTimers());

  it.each(['max-raise', 'sim', 'chips', 'triple'])(
    '%s を 10 問完走できる',
    (mode) => {
      renderAt(`/quiz/${mode}`);
      for (let i = 0; i < 10; i++) {
        submit(expected());
        next();
      }
      expect(screen.getByTestId('result-accuracy')).toHaveTextContent('100%');
      expect(useStatsStore.getState().sessions).toHaveLength(1);
      expect(useReviewStore.getState().items).toHaveLength(0);
    },
  );

  it('未入力の「決定」では答えたことにならない', () => {
    renderAt('/quiz/triple');
    fireEvent.click(screen.getByTestId('key-submit'));
    expect(phase()).toBe('ask');
  });

  it('途中でやめても、答えた分は結果と統計に残る', () => {
    renderAt('/quiz/max-raise');
    submit(expected());
    next();
    fireEvent.click(screen.getByTestId('quiz-back'));
    expect(screen.getByTestId('result-accuracy')).toHaveTextContent('100%');
    expect(useStatsStore.getState().summaries[0]?.total).toBe(1);
  });

  it('無限モードも終了すれば統計に残る', () => {
    setup({ questionCount: 0 });
    renderAt('/quiz/triple');
    for (let i = 0; i < 3; i++) {
      submit(expected());
      next();
    }
    fireEvent.click(screen.getByTestId('quiz-back'));
    expect(useStatsStore.getState().summaries[0]?.total).toBe(3);
  });

  it('ブラウザの戻るで抜けても 1 回だけ記録する', () => {
    const { goTo } = renderAt('/quiz/triple');
    submit(expected());
    goTo('/');
    expect(useStatsStore.getState().sessions).toHaveLength(1);
  });

  it('1 問も答えずにやめたらホームへ戻り、記録しない', () => {
    renderAt('/quiz/triple');
    fireEvent.click(screen.getByTestId('quiz-back'));
    expect(screen.getByTestId('home-max-raise')).toBeInTheDocument();
    expect(useStatsStore.getState().sessions).toHaveLength(0);
  });

  it('キーボードだけでも答えて次へ進める', () => {
    renderAt('/quiz/triple');
    for (const key of expected()) fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(phase()).toBe('feedback');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(phase()).toBe('ask');
    expect(screen.getByTestId('answer-display')).toHaveTextContent('0');
  });
});

describe('間違えた問題の復習', () => {
  beforeEach(() => setup());

  it.each(['max-raise', 'sim', 'chips', 'triple'])(
    '%s で間違えると同じ答えの問題が復習に出て、正解すると消える',
    (mode) => {
      renderAt(`/quiz/${mode}`);
      const answer = expected();
      submit(`${answer}9`);
      expect(screen.getByTestId('feedback')).toHaveTextContent('不正解');
      fireEvent.click(screen.getByTestId('next-question'));
      fireEvent.click(screen.getByTestId('quiz-back'));
      expect(screen.getByTestId('missed-list')).toBeInTheDocument();
      expect(useReviewStore.getState().items).toHaveLength(1);

      fireEvent.click(screen.getByTestId('result-review'));
      expect(expected()).toBe(answer);
      submit(answer);
      next();
      expect(screen.getByTestId('result-accuracy')).toHaveTextContent('100%');
      expect(useReviewStore.getState().items).toHaveLength(0);
    },
  );

  it('復習する問題がなければ案内を出す', () => {
    renderAt('/quiz/review');
    expect(screen.getByText(/復習する問題はありません/)).toBeInTheDocument();
  });
});

describe('アクションの表示と計時', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('見せている間はキーパッドを使えず、その時間は解答時間に入らない', () => {
    setup({ revealSpeed: 'slow', levels: [4] });
    renderAt('/quiz/max-raise');
    expect(phase()).toBe('reveal');
    expect(screen.getByTestId('key-1')).toBeDisabled();
    let waited = 0;
    while (phase() === 'reveal' && waited < 60) {
      act(() => vi.advanceTimersByTime(500));
      waited += 1;
    }
    expect(waited).toBeGreaterThan(5);
    act(() => vi.advanceTimersByTime(2000));
    submit(expected());
    next();
    fireEvent.click(screen.getByTestId('quiz-back'));
    const elapsed =
      useStatsStore.getState().sessions[0]?.records[0]?.elapsedMs ?? 0;
    expect(elapsed).toBeGreaterThanOrEqual(2000);
    expect(elapsed).toBeLessThan(2600);
  });

  it('タップすると最後まで飛ばして答えられる', () => {
    setup({ revealSpeed: 'slow', levels: [4] });
    renderAt('/quiz/max-raise');
    fireEvent.click(screen.getByTestId('skip-reveal'));
    expect(phase()).toBe('ask');
  });

  it('自動で次へ: 正解なら進み、不正解なら止まる', () => {
    setup({ autoNext: true });
    renderAt('/quiz/triple');
    submit(expected());
    expect(phase()).toBe('feedback');
    act(() => vi.advanceTimersByTime(1300));
    expect(phase()).toBe('ask');
    submit('1');
    act(() => vi.advanceTimersByTime(5000));
    expect(phase()).toBe('feedback');
  });

  it('目標タイムを過ぎても答えられ、達成数が結果に出る', () => {
    setup({ timeLimitSec: 10 });
    renderAt('/quiz/triple');
    act(() => vi.advanceTimersByTime(11_000));
    submit(expected());
    next();
    submit(expected());
    next();
    fireEvent.click(screen.getByTestId('quiz-back'));
    expect(screen.getByText(/10秒以内に回答/)).toHaveTextContent('1 / 2');
  });

  it('画面を閉じていた時間は解答時間に入らない', () => {
    setup();
    renderAt('/quiz/triple');
    const setVisibility = (state: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: state,
      });
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
    };
    act(() => vi.advanceTimersByTime(3000));
    setVisibility('hidden');
    act(() => vi.advanceTimersByTime(600_000));
    setVisibility('visible');
    act(() => vi.advanceTimersByTime(2000));
    submit(expected());
    expect(useStatsStore.getState().sessions[0]?.records[0]?.elapsedMs).toBe(
      5000,
    );
  });
});

describe('保存', () => {
  beforeEach(() => setup());

  it('1 問答えるたびに保存し、セッションも連続正解も二重に数えない', () => {
    renderAt('/quiz/triple');
    for (let i = 1; i <= 3; i++) {
      submit(expected());
      const { sessions, summaries, meta } = useStatsStore.getState();
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.records).toHaveLength(i);
      expect(summaries).toHaveLength(1);
      expect(summaries[0]?.total).toBe(i);
      expect(meta.currentStreak).toBe(i);
      next();
    }
    submit('1');
    expect(useStatsStore.getState().meta).toMatchObject({
      currentStreak: 0,
      bestStreak: 3,
    });
  });
});
