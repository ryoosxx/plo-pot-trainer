let sharedContext: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (sharedContext) return sharedContext;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  sharedContext = new Ctor();
  return sharedContext;
}

function playTone(frequency: number, durationMs: number): void {
  const ctx = audioContext();
  if (!ctx) return;
  // iOS は画面を閉じて戻ると止まったままになる
  if (ctx.state !== 'running') void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const end = ctx.currentTime + durationMs / 1000;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(end);
}

/** iPhone の Safari はバイブに対応していない。 */
export function canVibrate(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
  );
}

function vibrate(pattern: number | number[]): void {
  if (canVibrate()) navigator.vibrate(pattern);
}

export function tapFeedback(vibe: boolean): void {
  if (vibe) vibrate(12);
}

export function resultFeedback(
  correct: boolean,
  sound: boolean,
  vibe: boolean,
): void {
  if (vibe) vibrate(correct ? 20 : [40, 30, 40]);
  if (sound) playTone(correct ? 880 : 196, correct ? 120 : 220);
}
