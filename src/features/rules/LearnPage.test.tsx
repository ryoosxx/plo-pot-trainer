import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LearnPage } from './LearnPage';

describe('LearnPage', () => {
  it('人数と席を変えると計算過程が変わる', () => {
    render(
      <MemoryRouter>
        <LearnPage />
      </MemoryRouter>,
    );
    const breakdown = screen.getByTestId('breakdown');
    // PF-08: UTG 7、コール 1 人、BB
    expect(breakdown).toHaveTextContent('レイズ合計29');
    fireEvent.click(
      screen.getByRole('button', { name: 'コールした人数を減らす' }),
    );
    // PF-07
    expect(breakdown).toHaveTextContent('レイズ合計22');
    fireEvent.click(screen.getByRole('button', { name: 'SB' }));
    // PF-09
    expect(breakdown).toHaveTextContent('レイズ合計23');
  });
});
