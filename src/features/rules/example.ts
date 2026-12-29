import type { Scenario, Seat, SeatId } from '../../domain/types';

export const EXAMPLE_STAKE = {
  sb: 1,
  bb: 2,
  ante: 0,
  anteType: 'none' as const,
  unit: 1,
};
export type ExampleHero = 'BTN' | 'SB' | 'BB';

const SEATS: readonly SeatId[] = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
export const CALLER_SEATS: readonly SeatId[] = ['HJ', 'CO'];

/** 解説用の局面。UTG がレイズし、callers 人がコールして hero が「ポット」と言う。 */
export function exampleScenario(
  raiseTo: number,
  callers: number,
  hero: ExampleHero,
): Scenario {
  const contributions: Scenario['contributions'] = {
    SB: EXAMPLE_STAKE.sb,
    BB: EXAMPLE_STAKE.bb,
    UTG: raiseTo,
  };
  for (const id of CALLER_SEATS.slice(0, callers)) contributions[id] = raiseTo;
  const seats: Seat[] = SEATS.map((id) => ({
    id,
    label: id,
    stack: 1000,
    folded: CALLER_SEATS.includes(id) && contributions[id] === undefined,
    isHero: id === hero,
    isButton: id === 'BTN',
  }));
  return {
    street: 'preflop',
    seats,
    potBefore: 0,
    contributions,
    heroSeat: hero,
    lastRaiseSize: raiseTo - EXAMPLE_STAKE.bb,
    actionLog: [],
    stake: EXAMPLE_STAKE,
  };
}
