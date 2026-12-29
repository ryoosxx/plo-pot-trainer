import { render, screen } from '@testing-library/react';
import { analyze } from '../../domain/potLimit';
import type { Scenario, Seat, SeatId } from '../../domain/types';
import { Breakdown } from './Breakdown';

function scenario(
  contributions: Scenario['contributions'],
  heroSeat: SeatId,
  stack = 1000,
  potBefore = 0,
): Scenario {
  const hero: Seat = {
    id: heroSeat,
    label: heroSeat,
    stack,
    folded: false,
    isHero: true,
    isButton: false,
  };
  return {
    street: potBefore > 0 ? 'flop' : 'preflop',
    seats: [hero],
    potBefore,
    contributions,
    heroSeat,
    lastRaiseSize: 2,
    actionLog: [],
    stake: { sb: 1, bb: 2, ante: 0, anteType: 'none', unit: 1 },
  };
}

function lines(s: Scenario): string {
  render(<Breakdown result={analyze(s)} />);
  return screen.getByTestId('breakdown').textContent ?? '';
}

describe('Breakdown', () => {
  it('PF-08: 5 行と近道がすべて同じ答えになる', () => {
    const text = lines(scenario({ SB: 1, BB: 2, UTG: 7, MP: 7 }, 'BB'));
    expect(text).toContain('今のポット（場の全額）17');
    expect(text).toContain('コール 5 × 210');
    expect(text).toContain('今出せる最大27');
    expect(text).toContain('すでに出している分2');
    expect(text).toContain('レイズ合計29');
    expect(text).toContain('近道: 7 × 3 ＋ 8 ＝ 29');
  });

  it('FL-01: 最初のベットはポット額だけを示す', () => {
    const text = lines(scenario({}, 'BTN', 1000, 23));
    expect(text).toContain('ベット23');
    expect(text).not.toContain('コール');
    expect(text).not.toContain('近道');
  });

  it('FL-06: スタック上限の前と後を両方示す', () => {
    const text = lines(scenario({ UTG: 30 }, 'BTN', 100, 50));
    expect(text).toContain('レイズ合計140');
    expect(text).toContain('スタック上限100');
  });
});
