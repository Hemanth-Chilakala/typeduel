// Lightweight synthesized Web Audio SFX (zero external files).
// Unlocked cleanly on first user interaction; respects mute toggle.

let ctx = null;
let enabled = true;

function ensureContext() {
  if (!enabled || typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    ctx.resume?.().catch(() => {});
  }
  return ctx;
}

function tone({ freq = 440, endFreq = null, dur = 0.05, type = "sine", gain = 0.05, delay = 0 }) {
  const c = ensureContext();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
}

export function playKey(kind = "correct") {
  if (!enabled) return;
  if (kind === "correct") {
    const jitter = (Math.random() - 0.5) * 40;
    tone({ freq: 520 + jitter, endFreq: 210, dur: 0.032, type: "triangle", gain: 0.038 });
  } else if (kind === "space") {
    tone({ freq: 240, endFreq: 95, dur: 0.045, type: "triangle", gain: 0.05 });
  } else if (kind === "backspace") {
    tone({ freq: 310, endFreq: 160, dur: 0.035, type: "sine", gain: 0.032 });
  } else if (kind === "incorrect") {
    tone({ freq: 155, endFreq: 92, dur: 0.085, type: "sawtooth", gain: 0.04 });
  }
}

export function playCountdown(step) {
  if (!enabled) return;
  if (step === "go") {
    tone({ freq: 660, dur: 0.14, type: "triangle", gain: 0.07 });
    tone({ freq: 880, dur: 0.18, type: "triangle", gain: 0.06, delay: 0.05 });
  } else {
    tone({ freq: 440, dur: 0.09, type: "triangle", gain: 0.055 });
  }
}

export function playClear(combo = 1) {
  if (!enabled) return;
  const semitones = Math.min(12, Math.max(0, combo - 1));
  const base = 440 * Math.pow(2, semitones / 12);
  tone({ freq: base, dur: 0.08, type: "triangle", gain: 0.055 });
  tone({ freq: base * 1.25, dur: 0.12, type: "sine", gain: 0.045, delay: 0.035 });
}

export function playMiss() {
  if (!enabled) return;
  tone({ freq: 190, endFreq: 68, dur: 0.22, type: "sawtooth", gain: 0.065 });
}

export function playFinish(outcome = "solo") {
  if (!enabled) return;
  if (outcome === "win") {
    tone({ freq: 523.25, dur: 0.14, type: "triangle", gain: 0.065, delay: 0 });
    tone({ freq: 659.25, dur: 0.14, type: "triangle", gain: 0.065, delay: 0.08 });
    tone({ freq: 783.99, dur: 0.22, type: "triangle", gain: 0.07, delay: 0.16 });
    tone({ freq: 1046.5, dur: 0.34, type: "sine", gain: 0.06, delay: 0.25 });
  } else if (outcome === "lose") {
    tone({ freq: 392, dur: 0.15, type: "triangle", gain: 0.05, delay: 0 });
    tone({ freq: 311.13, dur: 0.28, type: "triangle", gain: 0.045, delay: 0.11 });
  } else {
    tone({ freq: 523.25, dur: 0.12, type: "triangle", gain: 0.05, delay: 0 });
    tone({ freq: 659.25, dur: 0.2, type: "triangle", gain: 0.05, delay: 0.09 });
  }
}
