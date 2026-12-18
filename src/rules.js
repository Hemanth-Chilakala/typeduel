// Pure game rules, scoring, sanitization, and configuration helpers.
// Shared across UI, engines, and tests so both peers always compute identical outcomes.

export const MODES = {
  classic: { label: "Classic", desc: "First to finish the passage cleanly." },
  sprint: { label: "Sprint", desc: "Highest net WPM before time runs out." },
  accuracy: { label: "Accuracy", desc: "Sudden death — one mistake ends the run." },
  falling: { label: "Falling Words", desc: "Clear words before they hit the floor." },
};

export const MODE_ORDER = ["classic", "sprint", "accuracy", "falling"];

export const WORD_PACKS = {
  common: "Common",
  code: "Coding",
  hard: "Hard",
};

export const CLASSIC_COUNTS = [25, 40, 60];
export const SPRINT_DURATIONS = [15, 30, 60];

export const BOT_LEVELS = [
  { id: "off", label: "Solo", wpm: 0 },
  { id: "chill", label: "Chill 45", wpm: 45 },
  { id: "steady", label: "Steady 75", wpm: 75 },
  { id: "fast", label: "Fast 105", wpm: 105 },
  { id: "pro", label: "Pro 135", wpm: 135 },
];

export const DEFAULT_OPTIONS = {
  wordCount: 40,
  duration: 30,
  pack: "common",
};

export function normalizeOptions(options = {}) {
  const wordCount = CLASSIC_COUNTS.includes(Number(options.wordCount))
    ? Number(options.wordCount)
    : DEFAULT_OPTIONS.wordCount;
  const duration = SPRINT_DURATIONS.includes(Number(options.duration))
    ? Number(options.duration)
    : DEFAULT_OPTIONS.duration;
  const pack = WORD_PACKS[options.pack] ? options.pack : DEFAULT_OPTIONS.pack;
  return { wordCount, duration, pack };
}

export function getModeConfig(mode, options = {}) {
  const opts = normalizeOptions(options);
  switch (mode) {
    case "sprint":
      return { words: Math.max(120, Math.round(opts.duration * 4.5)), timeLimit: opts.duration, hardMode: false, pack: opts.pack };
    case "accuracy":
      return { words: 50, timeLimit: 0, hardMode: true, pack: opts.pack };
    case "falling":
      return { words: 0, timeLimit: 0, hardMode: false, pack: opts.pack };
    case "classic":
    default:
      return { words: opts.wordCount, timeLimit: 0, hardMode: false, pack: opts.pack };
  }
}

export function pbKey(mode, options = {}) {
  const opts = normalizeOptions(options);
  if (mode === "classic") return `classic:${opts.wordCount}:${opts.pack}`;
  if (mode === "sprint") return `sprint:${opts.duration}:${opts.pack}`;
  if (mode === "accuracy") return `accuracy:${opts.pack}`;
  if (mode === "falling") return `falling:${opts.pack}`;
  return `${mode}:${opts.pack}`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I

export function randomCode(len = 6) {
  let s = "";
  for (let i = 0; i < len; i++) {
    s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return s;
}

export function sanitizeRoomCode(raw) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

export function sanitizeName(raw, fallback = "Player") {
  const cleaned = String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

export function calcWpm(correctChars, elapsedMs) {
  if (!elapsedMs || elapsedMs <= 0 || correctChars <= 0) return 0;
  const minutes = Math.max(elapsedMs / 60000, 1 / 120); // floor at 0.5s to prevent wild spikes
  return Math.round(correctChars / 5 / minutes) || 0;
}

export function calcRawWpm(totalChars, elapsedMs) {
  if (!elapsedMs || elapsedMs <= 0 || totalChars <= 0) return 0;
  const minutes = Math.max(elapsedMs / 60000, 1 / 120);
  return Math.round(totalChars / 5 / minutes) || 0;
}

// Consistency score (0..100) derived from coefficient of variation of WPM samples.
export function calcConsistency(samples = []) {
  const vals = samples
    .map((s) => (typeof s === "number" ? s : s?.wpm))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (vals.length < 2) return 100;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (mean <= 0) return 100;
  const variance = vals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / vals.length;
  const cv = Math.sqrt(variance) / mean;
  return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
}

function safeTime(val) {
  const t = parseFloat(val);
  return Number.isFinite(t) ? t : Infinity;
}

// Symmetric winner resolution: "win" | "lose" | "draw" | "forfeit_win"
// Both peers run the exact same rules so results always agree.
export function decideOutcome(you, foe, mode = "classic") {
  const y = you || {};
  const f = foe || {};

  // Opponent disconnected mid-race.
  if (f.forfeited && !y.forfeited) return "win";
  if (y.forfeited && !f.forfeited) return "lose";

  if (mode === "falling") {
    const yc = y.cleared ?? 0;
    const fc = f.cleared ?? 0;
    if (yc !== fc) return yc > fc ? "win" : "lose";
    const yw = y.wpm ?? 0;
    const fw = f.wpm ?? 0;
    if (yw !== fw) return yw > fw ? "win" : "lose";
    const yCombo = y.maxCombo ?? 0;
    const fCombo = f.maxCombo ?? 0;
    if (yCombo !== fCombo) return yCombo > fCombo ? "win" : "lose";
    return "draw";
  }

  if (mode === "accuracy") {
    // Survival & furthest clean distance comes FIRST in sudden death.
    const ySurv = Boolean(y.survived);
    const fSurv = Boolean(f.survived);
    if (ySurv !== fSurv) return ySurv ? "win" : "lose";
    const yProg = y.progress ?? (ySurv ? 1 : 0);
    const fProg = f.progress ?? (fSurv ? 1 : 0);
    if (Math.abs(yProg - fProg) > 1e-6) return yProg > fProg ? "win" : "lose";
    const yChars = y.correctChars ?? 0;
    const fChars = f.correctChars ?? 0;
    if (yChars !== fChars) return yChars > fChars ? "win" : "lose";
    // Both survived or died at the exact same spot -> faster WPM, then lower time.
    const yw = y.wpm ?? 0;
    const fw = f.wpm ?? 0;
    if (yw !== fw) return yw > fw ? "win" : "lose";
    const yt = safeTime(y.time);
    const ft = safeTime(f.time);
    if (yt !== ft) return yt < ft ? "win" : "lose";
    return "draw";
  }

  // Classic & Sprint: higher net WPM wins -> higher accuracy -> lower time.
  const yw = y.wpm ?? 0;
  const fw = f.wpm ?? 0;
  if (yw !== fw) return yw > fw ? "win" : "lose";
  const ya = y.acc ?? 100;
  const fa = f.acc ?? 100;
  if (ya !== fa) return ya > fa ? "win" : "lose";
  const yt = safeTime(y.time);
  const ft = safeTime(f.time);
  if (yt !== ft) return yt < ft ? "win" : "lose";
  return "draw";
}

export function formatShareSummary({ mode, options, outcome, you, foe, solo }) {
  const modeLabel = MODES[mode]?.label || "Classic";
  const opts = normalizeOptions(options);
  const detail =
    mode === "classic"
      ? `${opts.wordCount}w`
      : mode === "sprint"
      ? `${opts.duration}s`
      : mode === "accuracy"
      ? "sudden death"
      : "survival";
  const outcomeTag = solo
    ? "Solo"
    : outcome === "win"
    ? `Victory vs ${foe?.wpm ?? 0} WPM`
    : outcome === "lose"
    ? `Defeat vs ${foe?.wpm ?? 0} WPM`
    : "Draw";
  if (mode === "falling") {
    return `TypeDuel · ${modeLabel} (${detail}) · ${you?.cleared ?? 0} cleared · ${you?.wpm ?? 0} WPM · x${you?.maxCombo ?? 0} combo · ${outcomeTag}`;
  }
  return `TypeDuel · ${modeLabel} (${detail}) · ${you?.wpm ?? 0} WPM · ${you?.acc ?? 100}% acc · ${you?.time ?? "0.0"}s · ${outcomeTag}`;
}
