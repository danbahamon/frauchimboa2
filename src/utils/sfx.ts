let muted = false;
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxMuted(): boolean {
  return muted;
}

export function setSfxMuted(value: boolean): void {
  muted = value;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'triangle',
  volume = 0.14,
  delaySec = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTap(): void {
  playTone(520, 0.05, 'sine', 0.08);
}

export function playCorrect(combo = 1): void {
  const pitchBoost = Math.min(combo - 1, 8) * 32;
  playTone(523.25 + pitchBoost, 0.11, 'triangle', 0.14, 0);
  playTone(659.25 + pitchBoost, 0.14, 'triangle', 0.15, 0.07);
  if (combo >= 3) {
    playTone(783.99 + pitchBoost, 0.18, 'triangle', 0.14, 0.14);
  }
}

export function playWrong(): void {
  playTone(230, 0.14, 'sawtooth', 0.09, 0);
  playTone(185, 0.2, 'sawtooth', 0.09, 0.1);
}

export function playBoom(): void {
  playTone(160, 0.18, 'sawtooth', 0.12, 0);
  playTone(90, 0.32, 'square', 0.08, 0.06);
}

export function playFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone(freq, idx === notes.length - 1 ? 0.38 : 0.13, 'triangle', 0.16, idx * 0.1);
  });
}
