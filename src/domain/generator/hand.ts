import { analyze } from '../potLimit';
import type { Chips, Scenario, SeatId, Stake, Street } from '../types';
import { streetActionOrder } from './order';
import { createRng, type Rng } from './rng';
import {
  STACK_BB_MULTIPLE,
  alignToUnit,
  applyAntes,
  collectStreet,
  divInt,
  doCall,
  emptyState,
  foldSeat,
  liveIds,
  post,
  putTo,
  seatedIds,
  toScenario,
  type GeneratorSettings,
  type TableState,
} from './table';
import { validateScenario } from './validate';

/** プレイヤーが「ポット」と宣言した瞬間。 */
export interface HandCheckpoint {
  /** 宣言した席を heroSeat とする出題局面。 */
  scenario: Scenario;
  /** 前の宣言の直後から、この局面までの各コマ。最後の要素が出題局面。 */
  frames: Scenario[];
}

export interface Hand {
  seed: number;
  checkpoints: HandCheckpoint[];
}

const STREETS: readonly Street[] = ['preflop', 'flop', 'turn', 'river'];
const MIN_CHECKPOINTS = 3;
const MAX_CHECKPOINTS = 7;
const MAX_ATTEMPTS = 400;
const MAX_RAISES: Record<Street, number> = {
  preflop: 3,
  flop: 2,
  turn: 2,
  river: 2,
};

/**
 * 「ポット」と宣言する割合（%）。最初のベットは中央の額をそのまま答えるだけなので少なめにし、
 * 計算が要るレイズの場面を多くする。
 */
const POT_CALL_ON_BET = 15;
const POT_CALL_ON_RAISE = 80;

type Move = 'fold' | 'check' | 'call' | 'aggressive';

function chance(rng: Rng, percent: number): boolean {
  return rng.int(1, 100) <= percent;
}

function chooseMove(
  rng: Rng,
  street: Street,
  raises: number,
  facingBet: boolean,
  canRaise: boolean,
  canFold: boolean,
): Move {
  if (!facingBet) {
    return canRaise && chance(rng, street === 'preflop' ? 30 : 55)
      ? 'aggressive'
      : 'check';
  }
  const raisePercent = raises === 0 ? 35 : raises === 1 ? 25 : 12;
  if (canRaise && chance(rng, raisePercent)) return 'aggressive';
  if (canFold && chance(rng, street === 'preflop' ? 55 : 40)) return 'fold';
  return 'call';
}

/** 卓で実際に出てきそうな、キリの良い額に丸める単位。 */
function roundingStep(amount: Chips, unit: Chips): Chips {
  if (amount < 20 * unit) return unit;
  if (amount < 200 * unit) return 5 * unit;
  return 25 * unit;
}

/** 「ポット」と言わずに出す額。[min, max] の 2〜8 割あたり。 */
function pickSize(rng: Rng, min: Chips, max: Chips, unit: Chips): Chips {
  if (max <= min) return min;
  const target = min + divInt((max - min) * rng.int(20, 80), 100);
  return alignToUnit(target, roundingStep(target, unit), min, max);
}

function startHand(settings: GeneratorSettings, rng: Rng): TableState {
  const { stake } = settings;
  const straddled = settings.straddle !== 'none' && chance(rng, 25);
  const ids = seatedIds(settings.tableSize, straddled ? 3 : 1);
  const state = emptyState(
    ids,
    'BTN',
    STACK_BB_MULTIPLE * stake.bb,
    stake,
    'preflop',
  );
  applyAntes(state, ids);
  post(state, 'SB', stake.sb, 'post');
  post(state, 'BB', stake.bb, 'post');
  if (straddled) post(state, 'STR', 2 * stake.bb, 'straddle');
  return state;
}

function minimumBet(stake: Stake, minRaiseTo: Chips, currentBet: Chips): Chips {
  return currentBet === 0 ? stake.bb : minRaiseTo;
}

function playHand(settings: GeneratorSettings, rng: Rng): HandCheckpoint[] {
  const state = startHand(settings, rng);
  const ids = state.seats.map((seat) => seat.id);
  const unit = state.stake.unit > 0 ? state.stake.unit : 1;
  const checkpoints: HandCheckpoint[] = [];
  let frames: Scenario[] = [toScenario(state, 'BTN')];

  for (const street of STREETS) {
    if (street !== 'preflop') {
      collectStreet(state, street, 'BTN');
      frames.push(toScenario(state, 'BTN'));
    }
    const straddles = state.contributions.STR === undefined ? 0 : 1;
    const order = streetActionOrder(ids, street, straddles);
    const isLive = (id: SeatId) => liveIds(state).includes(id);
    let pending = order.filter(isLive);
    let raises = 0;

    for (
      let actor = pending.shift();
      actor !== undefined;
      actor = pending.shift()
    ) {
      const limit = analyze(toScenario(state, actor));
      const min = minimumBet(state.stake, limit.minRaiseTo, limit.currentBet);
      const canRaise =
        !limit.isAllIn &&
        raises < MAX_RAISES[street] &&
        limit.maxRaiseTo >= min;
      const move = chooseMove(
        rng,
        street,
        raises,
        limit.toCall > 0,
        canRaise,
        liveIds(state).length > 2,
      );

      if (move === 'fold') {
        foldSeat(state, actor);
      } else if (move === 'check') {
        state.actionLog.push({ seat: actor, type: 'check' });
      } else if (move === 'call') {
        doCall(state, actor);
      } else {
        const type = limit.currentBet === 0 ? 'bet' : 'raise';
        if (chance(rng, type === 'bet' ? POT_CALL_ON_BET : POT_CALL_ON_RAISE)) {
          const scenario = toScenario(state, actor);
          checkpoints.push({
            scenario,
            frames: [...frames.slice(0, -1), scenario],
          });
          frames = [];
          putTo(state, actor, type, limit.maxRaiseTo);
        } else {
          putTo(state, actor, type, pickSize(rng, min, limit.maxRaiseTo, unit));
        }
        raises += 1;
        const at = order.indexOf(actor);
        pending = [...order.slice(at + 1), ...order.slice(0, at)].filter(
          isLive,
        );
      }
      frames.push(toScenario(state, actor));
    }
  }
  return checkpoints;
}

/**
 * 1 ハンドを最後まで進め、「ポット」と宣言された局面をすべて出題にする。
 * 宣言したプレイヤーは、答えの額ちょうどを出してハンドが続く。
 * 例: seed を固定すると同じハンドが返る。
 */
export function generateHand(settings: GeneratorSettings, seed: number): Hand {
  const rng = createRng(seed);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const checkpoints = playHand(settings, rng);
    if (
      checkpoints.length < MIN_CHECKPOINTS ||
      checkpoints.length > MAX_CHECKPOINTS
    ) {
      continue;
    }
    if (!checkpoints.every((item) => validateScenario(item.scenario))) continue;
    return { seed, checkpoints };
  }
  throw new Error(`failed to generate a hand for seed ${seed}`);
}
