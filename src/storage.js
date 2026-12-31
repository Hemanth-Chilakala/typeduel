// Safe localStorage persistence for preferences, player name, personal bests, and history.
// Gracefully degrades to in-memory defaults if localStorage is blocked or unavailable.

import { sanitizeName } from "./rules.js";

const KEY_PREFS = "typeduel:prefs:v1";
const KEY_PBS = "typeduel:pbs:v1";
const KEY_HISTORY = "typeduel:history:v1";
const MAX_HISTORY = 12;

export const THEMES = [
  { id: "aurora", label: "Aurora", swatch: ["#7c5cff", "#21d4fd"] },
  { id: "carbon", label: "Carbon", swatch: ["#e2b714", "#f59e0b"] },
  { id: "cyber", label: "Cyber", swatch: ["#ff2e97", "#00f0ff"] },
  { id: "nord", label: "Nord", swatch: ["#88c0d0", "#a3be8c"] },
  { id: "matcha", label: "Matcha", swatch: ["#52d1a0", "#c8e99e"] },
];

export const CARET_STYLES = ["bar", "block", "underline"];

export const DEFAULT_PREFS = {
  theme: "aurora",
  sound: true,
  caret: "bar",
  name: "Player",
  botLevel: "steady",
};

function getStorage() {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readJson(key, fallback) {
  const s = getStorage();
  if (!s) return fallback;
  try {
    const raw = s.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const s = getStorage();
  if (!s) return;
  try {
    s.setItem(key, JSON.stringify(value));
  } catch {}
}

export function loadPrefs() {
  const raw = readJson(KEY_PREFS, {});
  const validTheme = THEMES.some((t) => t.id === raw.theme) ? raw.theme : DEFAULT_PREFS.theme;
  const validCaret = CARET_STYLES.includes(raw.caret) ? raw.caret : DEFAULT_PREFS.caret;
  return {
    theme: validTheme,
    sound: typeof raw.sound === "boolean" ? raw.sound : DEFAULT_PREFS.sound,
    caret: validCaret,
    name: sanitizeName(raw.name, DEFAULT_PREFS.name),
    botLevel: typeof raw.botLevel === "string" ? raw.botLevel : DEFAULT_PREFS.botLevel,
  };
}

export function savePrefs(patch) {
  const next = { ...loadPrefs(), ...patch };
  next.name = sanitizeName(next.name, DEFAULT_PREFS.name);
  if (!THEMES.some((t) => t.id === next.theme)) next.theme = DEFAULT_PREFS.theme;
  if (!CARET_STYLES.includes(next.caret)) next.caret = DEFAULT_PREFS.caret;
  writeJson(KEY_PREFS, next);
  return next;
}

export function loadPBs() {
  const raw = readJson(KEY_PBS, {});
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

// Updates PB if this run beats the previous best. Returns { isNewPB, prev, best }.
export function recordPB(key, entry, mode = "classic") {
  const pbs = loadPBs();
  const prev = pbs[key] || null;
  const score = mode === "falling" ? entry.cleared ?? 0 : entry.wpm ?? 0;
  const prevScore = prev ? (mode === "falling" ? prev.cleared ?? 0 : prev.wpm ?? 0) : -1;

  let better = false;
  if (mode === "accuracy") {
    // Only survived or higher progress beats previous PB in sudden death.
    const prevSurv = Boolean(prev?.survived);
    const curSurv = Boolean(entry.survived);
    if (!prev) better = score > 0 || (entry.progress ?? 0) > 0;
    else if (curSurv && !prevSurv) better = true;
    else if (curSurv === prevSurv) {
      if ((entry.progress ?? 0) > (prev.progress ?? 0) + 1e-6) better = true;
      else if (Math.abs((entry.progress ?? 0) - (prev.progress ?? 0)) <= 1e-6 && score > prevScore) {
        better = true;
      }
    }
  } else if (score > prevScore && score > 0) {
    better = true;
  } else if (score === prevScore && score > 0 && (entry.acc ?? 0) > (prev?.acc ?? 0)) {
    better = true;
  }

  if (better) {
    const saved = {
      wpm: entry.wpm ?? 0,
      acc: entry.acc ?? 100,
      cleared: entry.cleared ?? 0,
      maxCombo: entry.maxCombo ?? 0,
      progress: entry.progress ?? 0,
      survived: Boolean(entry.survived),
      at: Date.now(),
    };
    pbs[key] = saved;
    writeJson(KEY_PBS, pbs);
    return { isNewPB: true, prev, best: saved };
  }
  return { isNewPB: false, prev, best: prev };
}

export function loadHistory() {
  const raw = readJson(KEY_HISTORY, []);
  return Array.isArray(raw) ? raw : [];
}

export function addHistory(entry) {
  const list = loadHistory();
  list.unshift({
    mode: entry.mode,
    detail: entry.detail || "",
    outcome: entry.outcome,
    wpm: entry.wpm ?? 0,
    acc: entry.acc ?? 100,
    cleared: entry.cleared ?? 0,
    foeWpm: entry.foeWpm ?? null,
    solo: Boolean(entry.solo),
    at: Date.now(),
  });
  const trimmed = list.slice(0, MAX_HISTORY);
  writeJson(KEY_HISTORY, trimmed);
  return trimmed;
}

export function getSummaryStats() {
  const history = loadHistory();
  const pbs = loadPBs();
  let topWpm = 0;
  let wins = 0;
  for (const k of Object.keys(pbs)) {
    if ((pbs[k]?.wpm ?? 0) > topWpm) topWpm = pbs[k].wpm;
  }
  for (const h of history) {
    if (h.outcome === "win") wins++;
  }
  return { games: history.length, topWpm, wins };
}
