const MUTE_KEY = "zombix.soundMuted";

type ToneStep = { frequency: number; duration: number; delay?: number; endFrequency?: number; volume?: number; type?: OscillatorType };

let audioContext: AudioContext | null = null;

function readMuted(): boolean {
  return localStorage.getItem(MUTE_KEY) === "true";
}

let muted = readMuted();

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean) {
  muted = next;
  localStorage.setItem(MUTE_KEY, String(next));
}

function getAudioContext(): AudioContext | null {
  if (!audioContext) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  return audioContext;
}

function scheduleSteps(ctx: AudioContext, steps: ToneStep[]) {
  const start = ctx.currentTime;
  for (const step of steps) {
    const t = start + (step.delay ?? 0);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = step.type ?? "sine";
    oscillator.frequency.setValueAtTime(step.frequency, t);
    if (step.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(step.endFrequency, t + step.duration);
    }
    const peak = step.volume ?? 0.2;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + step.duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(t);
    oscillator.stop(t + step.duration + 0.02);
  }
}

function playSteps(steps: ToneStep[]) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    scheduleSteps(ctx, steps);
    return;
  }
  void ctx.resume().then(() => scheduleSteps(ctx, steps)).catch(() => undefined);
}

export const sounds = {
  click: () =>
    playSteps([
      { frequency: 1046, duration: 0.035, type: "square", volume: 0.06 },
      { frequency: 1396, duration: 0.045, delay: 0.025, type: "triangle", volume: 0.04 },
    ]),
  open: () =>
    playSteps([
      { frequency: 165, duration: 0.12, type: "triangle", volume: 0.14 },
      { frequency: 220, duration: 0.12, delay: 0.08, type: "triangle", volume: 0.15 },
      { frequency: 330, duration: 0.14, delay: 0.16, type: "triangle", volume: 0.16 },
      { frequency: 494, endFrequency: 660, duration: 0.34, delay: 0.25, type: "sawtooth", volume: 0.08 },
    ]),
  win: () =>
    playSteps([
      { frequency: 523, duration: 0.1, type: "triangle", volume: 0.14 },
      { frequency: 659, duration: 0.1, delay: 0.08, type: "triangle", volume: 0.16 },
      { frequency: 784, duration: 0.1, delay: 0.16, type: "triangle", volume: 0.18 },
      { frequency: 1046, duration: 0.28, delay: 0.24, type: "sine", volume: 0.2 },
    ]),
  lose: () =>
    playSteps([
      { frequency: 294, duration: 0.16, type: "sawtooth", volume: 0.1 },
      { frequency: 196, endFrequency: 130, duration: 0.32, delay: 0.12, type: "triangle", volume: 0.1 },
    ]),
  error: () =>
    playSteps([
      { frequency: 196, duration: 0.08, type: "square", volume: 0.07 },
      { frequency: 156, duration: 0.08, delay: 0.1, type: "square", volume: 0.07 },
      { frequency: 117, duration: 0.16, delay: 0.2, type: "sawtooth", volume: 0.06 },
    ]),
};

export function installButtonClickSound() {
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (target?.closest("button:not(:disabled)")) sounds.click();
  });
}
