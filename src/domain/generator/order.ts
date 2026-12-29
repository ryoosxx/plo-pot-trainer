import type { ActionType, Scenario, SeatId, Street } from '../types';

const VOLUNTARY: ReadonlySet<ActionType> = new Set([
  'fold',
  'check',
  'call',
  'bet',
  'raise',
]);

export function isVoluntary(type: ActionType): boolean {
  return VOLUNTARY.has(type);
}

export function straddleCountOf(scenario: Scenario): number {
  let n = 0;
  for (const entry of scenario.actionLog) {
    if (entry.type === 'straddle') n += 1;
  }
  return n;
}

export function preflopActionOrder(
  ids: readonly SeatId[],
  straddleCount: number,
): SeatId[] {
  const start = 2 + straddleCount;
  const order: SeatId[] = [];
  for (let k = 0; k < ids.length; k++) {
    const id = ids[(start + k) % ids.length];
    if (id !== undefined) order.push(id);
  }
  return order;
}

export function streetActionOrder(
  ids: readonly SeatId[],
  street: Street,
  straddleCount: number,
): SeatId[] {
  if (street === 'preflop') return preflopActionOrder(ids, straddleCount);
  return [...ids];
}

/** 次に行動する席。ラウンドが閉じていれば null。 */
export function nextToAct(scenario: Scenario): SeatId | null {
  const ids = scenario.seats.map((seat) => seat.id);
  const order = streetActionOrder(
    ids,
    scenario.street,
    straddleCountOf(scenario),
  );
  const folded = new Set(
    scenario.seats.filter((seat) => seat.folded).map((seat) => seat.id),
  );
  let lastVol: SeatId | null = null;
  for (const entry of scenario.actionLog) {
    if (isVoluntary(entry.type)) lastVol = entry.seat;
  }
  const start = lastVol === null ? 0 : order.indexOf(lastVol) + 1;
  if (lastVol !== null && order.indexOf(lastVol) < 0) return null;
  for (let k = 0; k < order.length; k++) {
    const id = order[(start + k) % order.length];
    if (id === undefined) continue;
    if (folded.has(id)) continue;
    if (lastVol === null) return id;
    if (id === lastVol) return null;
    return id;
  }
  return null;
}
