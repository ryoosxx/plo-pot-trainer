import { maxContribution, nextLastRaiseSize } from '../lastRaise';
import type { Scenario, SeatId } from '../types';
import { foldedAtStreetStart } from './validate';

/**
 * アクションログの先頭 count 件までを適用した局面を返す。
 * 最終局面の folded は使わず、ログ上の fold だけを反映する。
 * lastRaiseSize もログから再計算する。
 */
export function replayLog(base: Scenario, count: number): Scenario {
  const max = base.actionLog.length;
  const n = count < 0 ? 0 : count > max ? max : count;
  const log = base.actionLog.slice(0, n);
  const contributions: Partial<Record<SeatId, number>> = {};
  const folded = foldedAtStreetStart(base);
  let lastRaiseSize = 0;
  for (const entry of log) {
    if (entry.type === 'fold') {
      folded.add(entry.seat);
      continue;
    }
    if (entry.type === 'ante' || entry.type === 'check') continue;
    const cBefore = maxContribution(contributions);
    if (entry.amountTo !== undefined) {
      lastRaiseSize = nextLastRaiseSize(
        lastRaiseSize,
        entry.type,
        entry.amountTo,
        cBefore,
        base.stake.bb,
      );
      contributions[entry.seat] = entry.amountTo;
    }
  }
  return {
    ...base,
    contributions,
    lastRaiseSize,
    actionLog: log,
    seats: base.seats.map((seat) => ({
      ...seat,
      folded: folded.has(seat.id),
    })),
  };
}

/** ブラインドのポスト（とその前のアンティ）までの件数。ここまでは最初から場に置いておく。 */
function postedCount(scenario: Scenario): number {
  let count = 0;
  for (const entry of scenario.actionLog) {
    if (entry.type !== 'ante' && entry.type !== 'post') break;
    count += 1;
  }
  return count;
}

/**
 * 1 アクションずつ見せるための局面の列。最後の要素が出題局面になる。
 * 例: SB/BB ポスト → UTG レイズ → MP コール なら 3 コマ。
 */
export function revealFrames(scenario: Scenario): Scenario[] {
  const frames: Scenario[] = [];
  for (let i = postedCount(scenario); i <= scenario.actionLog.length; i++) {
    frames.push(replayLog(scenario, i));
  }
  return frames;
}
