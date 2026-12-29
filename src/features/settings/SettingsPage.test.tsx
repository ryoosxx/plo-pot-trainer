import { act, fireEvent, screen, within } from '@testing-library/react';
import { DEFAULT_META, DEFAULT_SETTINGS } from '../../store/schema';
import { useReviewStore } from '../../store/review';
import { useSettingsStore } from '../../store/settings';
import { useStatsStore } from '../../store/stats';
import { renderApp } from '../../test/renderApp';
import { generateTripleQuestion, toReviewItem } from '../quiz/generate';

const settings = () => useSettingsStore.getState();
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const pick = (group: string, name: string) =>
  fireEvent.click(
    within(screen.getByRole('group', { name: group })).getByRole('button', {
      name,
    }),
  );

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.setState({ ...DEFAULT_SETTINGS });
    useStatsStore.setState({ sessions: [], summaries: [], meta: DEFAULT_META });
    useReviewStore.setState({ items: [] });
    renderApp('/settings');
  });
  afterEach(() => vi.useRealTimers());

  it('レベルを変えても 6 行のまま、対象だけが切り替わる', () => {
    fireEvent.change(screen.getByTestId('level-slider-max'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByTestId('level-slider-min'), {
      target: { value: '2' },
    });
    expect(settings().levels).toEqual([2, 3, 4, 5]);
    const rows = [...screen.getByTestId('level-list').children];
    expect(rows.map((row) => row.getAttribute('data-active'))).toEqual([
      'false',
      'true',
      'true',
      'true',
      'true',
      'false',
    ]);
  });

  it('ストラドル「なし」なら Lv3 が出ないことを示す', () => {
    pick('ストラドル', 'なし');
    const row = screen.getByTestId('level-list').children[2];
    expect(row).toHaveAttribute('data-active', 'false');
    expect(row).toHaveTextContent('出ません');
  });

  it('Lv3 だけでストラドル「なし」なら、代わりの出題を知らせる', () => {
    act(() => settings().setLevelRange(3, 3));
    pick('ストラドル', 'なし');
    expect(screen.getByText(/代わりに Lv1〜2/)).toBeInTheDocument();
  });

  describe('カスタムレート', () => {
    const type = (keys: string) => {
      for (const key of keys) fireEvent.click(screen.getByTestId(`key-${key}`));
    };
    const submit = () => screen.getByTestId('key-submit');
    const rate = () => `${settings().sb}/${settings().bb}`;

    beforeEach(() => press('カスタム'));

    it('SB と BB を数字で入れて保存できる', () => {
      type('25');
      fireEvent.click(submit());
      type('50');
      expect(rate()).toBe('1/2');
      fireEvent.click(submit());
      expect(settings().ratePreset).toBe('custom');
      expect(rate()).toBe('25/50');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByTestId('rate-edit')).toHaveTextContent('SB 25');
    });

    it('BB が SB より小さい間は保存できず、直すと保存できる', () => {
      type('50');
      fireEvent.click(submit());
      type('25');
      expect(submit()).toBeDisabled();
      expect(screen.getByTestId('rate-problem')).toHaveTextContent(
        'BB は SB 以上にしてください',
      );
      fireEvent.keyDown(window, { key: 'Enter' });
      expect(rate()).toBe('1/2');

      fireEvent.click(screen.getByTestId('key-clear'));
      expect(submit()).toBeDisabled();
      type('50');
      expect(submit()).toBeEnabled();
      fireEvent.click(submit());
      expect(rate()).toBe('50/50');
    });

    it('キャンセルなら元のレートのまま', () => {
      type('25');
      press('キャンセル');
      expect(settings().ratePreset).toBe('1/2');
      expect(rate()).toBe('1/2');
    });

    it('キーボードでも入れられる', () => {
      for (const key of ['1', '0', 'Enter', '2', '5', 'Enter']) {
        fireEvent.keyDown(window, { key });
      }
      expect(rate()).toBe('10/25');
    });
  });

  it('アンティ額は長押しで続けて増える', () => {
    vi.useFakeTimers();
    act(() => settings().setCustomRate(1, 50));
    pick('アンティ', '全員アンティ');
    const up = screen.getByRole('button', { name: '1 人あたりの額を増やす' });
    fireEvent.pointerDown(up);
    for (let i = 0; i < 20; i++) act(() => vi.advanceTimersByTime(50));
    fireEvent.pointerUp(up);
    fireEvent.click(up);
    const held = settings().ante;
    expect(held).toBeGreaterThan(4);
    act(() => vi.advanceTimersByTime(2000));
    expect(settings().ante).toBe(held);
    fireEvent.click(up);
    expect(settings().ante).toBe(held + 1);
  });

  it('バイブに対応しない端末では、その項目を出さない', () => {
    expect(screen.getByRole('switch', { name: '効果音' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'バイブ' })).toBeNull();
  });

  it('記録は確認してから消し、消したことを示す。設定は残す', () => {
    act(() => settings().setRatePreset('2/5'));
    useReviewStore
      .getState()
      .add(
        toReviewItem(
          generateTripleQuestion(DEFAULT_SETTINGS, 1),
          new Date().toISOString(),
        ),
      );
    fireEvent.click(screen.getByTestId('reset-open'));
    press('やめる');
    expect(useReviewStore.getState().items).toHaveLength(1);

    fireEvent.click(screen.getByTestId('reset-open'));
    fireEvent.click(screen.getByTestId('reset-confirm'));
    expect(useReviewStore.getState().items).toHaveLength(0);
    expect(screen.getByTestId('reset-open')).toHaveTextContent('消しました');
    expect(settings().ratePreset).toBe('2/5');
  });
});
