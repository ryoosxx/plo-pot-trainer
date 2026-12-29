/** キーパッドの入力に数字を足す。先頭の 0 は消し、桁数を超える分は受け付けない。 */
export function appendDigits(
  input: string,
  digits: string,
  maxDigits: number,
): string {
  const next = `${input}${digits}`.replace(/^0+(?=\d)/, '');
  return next.length > maxDigits ? input : next;
}
