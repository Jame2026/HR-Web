/**
 * Tiny WebAudio feedback for the check-in button: a soft click on tap and a
 * short ascending two-tone chime when GPS verification succeeds. Kept
 * dependency-free; every call is best-effort and never throws.
 */
let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === "suspended") void audioContext.resume();
    return audioContext;
  } catch {
    return null;
  }
}

type ToneShape = "sine" | "square" | "triangle" | "sawtooth";

function tone(frequency: number, startOffset: number, duration: number, volume: number, type: ToneShape = "sine") {
  const ctx = getContext();
  if (!ctx) return;
  const start = ctx.currentTime + startOffset;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

/** Subtle click when the circular button is tapped. */
export function playTapSound() {
  tone(1200, 0, 0.05, 0.06, "triangle");
}

/** Ascending two-tone confirmation, played once GPS verification succeeds. */
export function playSuccessChime() {
  tone(660, 0, 0.14, 0.09);
  tone(880, 0.12, 0.22, 0.1);
}
