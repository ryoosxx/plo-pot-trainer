import { analyze } from '../potLimit';
import { maxContribution, nextLastRaiseSize } from '../lastRaise';
import type {
  ActionEntry,
  Chips,
  Level,
  Scenario,
  Seat,
  SeatId,
  Stake,
  Street,
} from '../types';
import type { Rng } from './rng';

/** 開始スタック（BB の倍数）。通常の出題ではスタック上限に当たらない深さ。 */
export const STACK_BB_MULTIPLE = 1000;

export interface GeneratorSettings {
  stake: Stake;
  tableSize: 6 | 9;
  straddle: 'none' | 'single' | 'double';
}

export interface TableState {
  street: Street;
  seats: Seat[];
  potBefore: Chips;
  contributions: Partial<Record<SeatId, Chips>>;
  actionLog: ActionEntry[];
  stake: Stake;
  heroSeat: SeatId;
  lastRaiseSize: Chips;
}

export function sixMax(level: Level): SeatId[] {
  if (level === 3) return ['SB', 'BB', 'STR', 'HJ', 'CO', 'BTN'];
  return ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
}

export function nineMax(level: Level): SeatId[] {
  if (level === 3) {
    return ['SB', 'BB', 'STR', 'UTG1', 'MP', 'LJ', 'HJ', 'CO', 'BTN'];
  }
  return ['SB', 'BB', 'UTG', 'UTG1', 'MP', 'LJ', 'HJ', 'CO', 'BTN'];
}

export function seatedIds(tableSize: 6 | 9, level: Level): SeatId[] {
  return tableSize === 9 ? nineMax(level) : sixMax(level);
}

export function createSeats(
  ids: readonly SeatId[],
  hero: SeatId,
  stack: Chips,
): Seat[] {
  return ids.map((id) => ({
    id,
    label: id,
    stack,
    folded: false,
    isHero: id === hero,
    isButton: id === 'BTN',
  }));
}

export function toScenario(state: TableState, heroSeat: SeatId): Scenario {
  return {
    street: state.street,
    seats: state.seats.map((seat) => ({
      ...seat,
      isHero: seat.id === heroSeat,
    })),
    potBefore: state.potBefore,
    contributions: { ...state.contributions },
    heroSeat,
    lastRaiseSize: state.lastRaiseSize,
    actionLog: state.actionLog.map((entry) => ({ ...entry })),
    stake: state.stake,
  };
}

export function post(
  state: TableState,
  seat: SeatId,
  amount: Chips,
  type: 'post' | 'straddle',
): void {
  const cBefore = maxContribution(state.contributions);
  state.contributions[seat] = amount;
  state.lastRaiseSize = nextLastRaiseSize(
    state.lastRaiseSize,
    type,
    amount,
    cBefore,
    state.stake.bb,
  );
  state.actionLog.push({ seat, type, amountTo: amount });
}

export function applyAntes(state: TableState, ids: readonly SeatId[]): void {
  const { anteType, ante } = state.stake;
  if (anteType === 'none' || ante <= 0) return;
  if (anteType === 'bb') {
    state.potBefore += ante;
    state.actionLog.push({ seat: 'BB', type: 'ante', amountTo: ante });
    return;
  }
  state.potBefore += ante * ids.length;
  for (const id of ids) {
    state.actionLog.push({ seat: id, type: 'ante', amountTo: ante });
  }
}

export function alignToUnit(
  amount: Chips,
  unit: Chips,
  min: Chips,
  max: Chips,
): Chips {
  let aligned = amount - (amount % unit);
  if (aligned < min) aligned = min;
  if (aligned > max) aligned = max;
  return aligned;
}

/** 合法区間 [min, max] から、ポット / ミニ / キリの良い額を選ぶ。 */
export function pickLegalRaiseTo(
  rng: Rng,
  min: Chips,
  max: Chips,
  unit: Chips,
  bb: Chips,
): Chips {
  if (max <= min) return min;
  const kind = rng.int(1, 10);
  if (kind <= 4) return max;
  if (kind <= 7) return min;

  const mid = alignToUnit(
    min + (max - min - ((max - min) % 2)) / 2,
    unit,
    min,
    max,
  );
  const candidates: Chips[] = [min, max];
  if (mid > min && mid < max) candidates.push(mid);

  let step = bb;
  for (let i = 0; i < 8; i++) {
    const value = min + step;
    if (value >= max) break;
    if (value > min) candidates.push(alignToUnit(value, unit, min, max));
    step += bb;
  }

  const unique: Chips[] = [];
  for (const value of candidates) {
    if (
      value >= min &&
      value <= max &&
      value % unit === 0 &&
      !unique.includes(value)
    ) {
      unique.push(value);
    }
  }
  return rng.pick(unique);
}

export function foldSeat(state: TableState, seatId: SeatId): void {
  for (const seat of state.seats) {
    if (seat.id === seatId) {
      seat.folded = true;
      break;
    }
  }
  state.actionLog.push({ seat: seatId, type: 'fold' });
}

export function isFolded(state: TableState, id: SeatId): boolean {
  for (const seat of state.seats) {
    if (seat.id === id) return seat.folded;
  }
  return true;
}

export function liveIds(state: TableState): SeatId[] {
  return state.seats.filter((seat) => !seat.folded).map((seat) => seat.id);
}

export function doCall(state: TableState, actor: SeatId): void {
  const limit = analyze(toScenario(state, actor));
  state.contributions[actor] = limit.currentBet;
  state.actionLog.push({
    seat: actor,
    type: 'call',
    amountTo: limit.currentBet,
  });
}

export function divInt(a: number, b: number): number {
  if (b === 0) return 0;
  return (a - (a % b)) / b;
}

/** ベット／レイズを額どおりに適用する。額の合法性は呼び出し側が保証する。 */
export function putTo(
  state: TableState,
  actor: SeatId,
  type: 'bet' | 'raise',
  amountTo: Chips,
): void {
  const cBefore = maxContribution(state.contributions);
  state.contributions[actor] = amountTo;
  state.lastRaiseSize = nextLastRaiseSize(
    state.lastRaiseSize,
    type,
    amountTo,
    cBefore,
    state.stake.bb,
  );
  state.actionLog.push({ seat: actor, type, amountTo });
}

export function doRaise(state: TableState, actor: SeatId, rng: Rng): boolean {
  const unit = state.stake.unit > 0 ? state.stake.unit : 1;
  const limit = analyze(toScenario(state, actor));
  if (limit.maxRaiseTo < limit.minRaiseTo) return false;
  const raiseTo = pickLegalRaiseTo(
    rng,
    limit.minRaiseTo,
    limit.maxRaiseTo,
    unit,
    state.stake.bb,
  );
  putTo(state, actor, 'raise', raiseTo);
  return true;
}

export function doBet(state: TableState, actor: SeatId, rng: Rng): boolean {
  const unit = state.stake.unit > 0 ? state.stake.unit : 1;
  const limit = analyze(toScenario(state, actor));
  const minBet =
    state.stake.bb <= limit.maxRaiseTo ? state.stake.bb : limit.minRaiseTo;
  if (limit.maxRaiseTo < minBet) return false;
  const betTo = pickLegalRaiseTo(
    rng,
    minBet,
    limit.maxRaiseTo,
    unit,
    state.stake.bb,
  );
  putTo(state, actor, 'bet', betTo);
  return true;
}

export function emptyState(
  ids: readonly SeatId[],
  hero: SeatId,
  stack: Chips,
  stake: Stake,
  street: Street,
): TableState {
  return {
    street,
    seats: createSeats(ids, hero, stack),
    potBefore: 0,
    contributions: {},
    actionLog: [],
    stake,
    heroSeat: hero,
    lastRaiseSize: 0,
  };
}

export function collectStreet(
  state: TableState,
  next: Street,
  hero: SeatId,
): void {
  let pot = state.potBefore;
  for (const seat of state.seats) {
    const amount = state.contributions[seat.id] ?? 0;
    pot += amount;
    seat.stack = seat.stack - amount;
  }
  state.potBefore = pot;
  state.contributions = {};
  state.actionLog = [];
  state.lastRaiseSize = 0;
  state.street = next;
  state.heroSeat = hero;
}

export function startPreflop(
  ids: readonly SeatId[],
  settings: GeneratorSettings,
): TableState {
  const dummy = ids[0] ?? 'UTG';
  const stack = STACK_BB_MULTIPLE * settings.stake.bb;
  const state = emptyState(ids, dummy, stack, settings.stake, 'preflop');
  applyAntes(state, ids);
  post(state, 'SB', settings.stake.sb, 'post');
  post(state, 'BB', settings.stake.bb, 'post');
  return state;
}
