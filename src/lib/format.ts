import type { Chips, Level } from '../domain/types';
import { strings } from './strings';

/** 表示用の桁区切り。金額の計算には使わない。 */
export function formatChips(amount: Chips): string {
  return amount.toLocaleString('ja-JP');
}

/** 例: [1,2,3] → Lv1〜3、[2,4] → Lv2・4、[5] → Lv5 */
export function formatLevels(levels: readonly Level[]): string {
  const first = levels[0];
  const last = levels[levels.length - 1];
  if (first === undefined || last === undefined) return '';
  const contiguous = last - first === levels.length - 1;
  const body =
    levels.length === 1
      ? `${first}`
      : contiguous
        ? `${first}〜${last}`
        : levels.join('・');
  return `${strings.common.level}${body}`;
}

export function formatMs(ms: number): string {
  const sec = ms / 1000;
  const rounded = (sec * 10 - ((sec * 10) % 1)) / 10;
  return `${rounded.toFixed(1)}${strings.common.seconds}`;
}

/** 割合を整数の % にする。満点でないのに 100 と出ないよう切り捨てる。 */
export function percentOf(ratio: number): number {
  // 0.29 * 100 が 28.999… になるような誤差を除いてから切り捨てる
  return Math.floor(ratio * 100 + 1e-9);
}

export function formatPercent(ratio: number): string {
  return `${percentOf(ratio)}%`;
}

/** 目盛り用。例: 15000 → 15秒 */
export function formatSeconds(ms: number): string {
  return `${Math.round(ms / 1000)}${strings.common.seconds}`;
}

/** 端末のローカル日付 YYYY-MM-DD。統計の「今日」判定に使う。 */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const day = date.getDate();
  const mm = m < 10 ? `0${m}` : `${m}`;
  const dd = day < 10 ? `0${day}` : `${day}`;
  return `${y}-${mm}-${dd}`;
}

export function todayKey(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return localDateKey(parsed);
}

/** セッション一覧用。同じ年なら M/D、年が違えば YYYY/M/D。 */
export function formatShortDate(iso: string, now: Date): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  const md = `${parsed.getMonth() + 1}/${parsed.getDate()}`;
  if (parsed.getFullYear() !== now.getFullYear()) {
    return `${parsed.getFullYear()}/${md}`;
  }
  return md;
}
