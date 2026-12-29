import { render, screen } from '@testing-library/react';
import type { Seat } from '../../domain/types';
import { PokerTable } from './PokerTable';

function seat(id: Seat['id'], folded = false): Seat {
  return {
    id,
    label: id,
    stack: 200,
    folded,
    isHero: false,
    isButton: id === 'BTN',
  };
}

describe('PokerTable', () => {
  it('投入額・中央のポット・D ボタン・「ポット」と言った席を出す', () => {
    render(
      <PokerTable
        street="flop"
        seats={[
          seat('SB'),
          seat('BB'),
          seat('UTG', true),
          seat('HJ'),
          seat('CO'),
          seat('BTN'),
        ]}
        contributions={{ SB: 100, BB: 1500 }}
        potBefore={600}
        askingSeat="HJ"
        lastActor="BB"
      />,
    );
    expect(screen.getByTestId('table-amount-SB')).toHaveTextContent('100');
    expect(screen.getByTestId('table-amount-BB')).toHaveTextContent('1,500');
    expect(screen.getByTestId('table-center-pot')).toHaveTextContent('600');
    expect(screen.getByTestId('dealer-button')).toBeInTheDocument();
    expect(screen.getByTestId('table-seat-HJ')).toHaveAttribute(
      'data-asking',
      'true',
    );
    expect(screen.getByTestId('table-seat-BB')).toHaveAttribute(
      'data-asking',
      'false',
    );
    expect(screen.getByTestId('table-seat-UTG')).toHaveAttribute(
      'data-folded',
      'true',
    );
  });

  it('STR は UTG、MP は HJ と表示する', () => {
    render(
      <PokerTable
        street="preflop"
        seats={[
          seat('SB'),
          seat('BB'),
          seat('STR'),
          seat('MP'),
          seat('CO'),
          seat('BTN'),
        ]}
        contributions={{ STR: 4 }}
        potBefore={0}
        askingSeat={null}
        lastActor={null}
      />,
    );
    expect(screen.getByTestId('table-seat-STR')).toHaveTextContent('UTG');
    expect(screen.getByTestId('table-seat-MP')).toHaveTextContent('HJ');
    expect(screen.queryByTestId('table-center-pot')).not.toBeInTheDocument();
  });
});
