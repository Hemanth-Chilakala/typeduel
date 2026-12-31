// Falling-words survival mode.
// Words drop in balanced horizontal lanes; type any active word to clear it.
// Both peers share the same seed + pack, so the word stream is identical.

import { generateWords } from "./words.js";
import { calcConsistency } from "./rules.js";

const START_LIVES = 3;
const SPAWN_MS = 1600; // initial gap between spawns
const MIN_SPAWN_MS = 680; // fastest spawn gap after ramping
const FALL_MS = 6500; // initial time for a word to fall top->bottom
const MIN_FALL_MS = 3200; // fastest fall after ramping
const RAMP_EVERY = 5; // speed up every N spawns
const PROGRESS_TARGET = 25; // cleared count that fills the progress bar to 100%

// Balanced lane anchors (% of field width) clamped away from right edge.
const LANES = [4, 22, 40, 58, 72];

export function createFalling({
  seed,
  fieldEl,
  hiddenInput,
  typedEl,
  pack = "common",
  onProgress,
  onFinish,
  onClear,
  onMiss,
  onMistake,
  onFocusChange,
}) {
  const bank = generateWords(seed, 400, pack);
  let spawnIdx = 0;
  let cleared = 0;
  let lives = START_LIVES;
  let combo = 0;
  let maxCombo = 0;
  let buffer = "";
  let startTime = null;
  let raf = null;
  let spawnTimer = null;
  let finished = false;
  let stage = null;
  let lastLane = -1;
  let lastSampleSec = 0;
  const samples = [];
  const laneLastUsed = new Array(LANES.length).fill(-Infinity);
  const focusInput = () => hiddenInput.focus();
  const pendingClears = new Map();

  // Active falling words: { word, el, bornAt, dur, lane, lastY, matchedLen }
  const active = [];

  function fieldHeight() {
    return fieldEl.clientHeight || 360;
  }

  function currentSpawnGap() {
    const steps = Math.floor(spawnIdx / RAMP_EVERY);
    return Math.max(MIN_SPAWN_MS, SPAWN_MS - steps * 115);
  }

  function currentFallDur() {
    const steps = Math.floor(spawnIdx / RAMP_EVERY);
    return Math.max(MIN_FALL_MS, FALL_MS - steps * 240);
  }

  function pickLane() {
    // Prefer a lane that is not the last used and has been idle longest,
    // breaking ties deterministically from spawnIdx.
    const candidates = [];
    for (let i = 0; i < LANES.length; i++) {
      if (i !== lastLane) candidates.push(i);
    }
    candidates.sort((a, b) => laneLastUsed[a] - laneLastUsed[b]);
    const pool = candidates.slice(0, 3);
    const chosen = pool[spawnIdx % pool.length];
    lastLane = chosen;
    laneLastUsed[chosen] = performance.now();
    return chosen;
  }

  function clampLeftPct(lanePct, wordLen) {
    // Reserve ~1.4% per extra character so long words never clip off the right edge.
    const estWidthPct = Math.min(34, Math.max(12, wordLen * 2.1 + 4));
    const maxLeft = Math.max(4, 96 - estWidthPct);
    return Math.min(lanePct, maxLeft);
  }

  function updateWordHighlight(item) {
    const prefixLen = buffer && item.word.startsWith(buffer) ? buffer.length : 0;
    item.el.classList.toggle("match", prefixLen > 0);
    if (prefixLen === item.matchedLen) return;
    item.matchedLen = prefixLen;

    if (prefixLen > 0 && typeof document !== "undefined" && document.createElement) {
      item.el.textContent = "";
      const head = document.createElement("span");
      head.className = "fall-match";
      head.textContent = item.word.slice(0, prefixLen);
      const tail = document.createElement("span");
      tail.className = "fall-rest";
      tail.textContent = item.word.slice(prefixLen);
      item.el.appendChild(head);
      item.el.appendChild(tail);
    } else {
      item.el.textContent = item.word;
    }
  }

  function spawn() {
    if (finished) return;
    const word = bank[spawnIdx % bank.length];
    const lane = pickLane();
    spawnIdx++;
    const node = document.createElement("div");
    node.className = "fall-word";
    node.textContent = word;
    const leftPct = clampLeftPct(LANES[lane], word.length);
    node.style.left = `${leftPct}%`;
    node.style.top = "0px";
    node.style.setProperty?.("--y", "0px");
    fieldEl.appendChild(node);
    const item = {
      word,
      el: node,
      bornAt: performance.now(),
      dur: currentFallDur(),
      lane,
      lastY: 0,
      matchedLen: 0,
    };
    active.push(item);
    if (buffer) updateWordHighlight(item);

    spawnTimer = setTimeout(spawn, currentSpawnGap());
  }

  function tick(now) {
    if (finished) return;
    const h = fieldHeight();
    for (let i = active.length - 1; i >= 0; i--) {
      const a = active[i];
      const t = (now - a.bornAt) / a.dur;
      const y = Math.max(0, t * (h - 38));
      a.lastY = y;
      a.el.style.setProperty?.("--y", `${y}px`);
      a.el.style.transform = `translate3d(0, ${y}px, 0)`;
      a.el.classList.toggle("warn", t >= 0.55 && t < 0.78);
      a.el.classList.toggle("danger", t >= 0.78);
      if (t >= 1) {
        const missedWord = a.word;
        a.el.remove();
        active.splice(i, 1);
        loseLife(missedWord);
        if (finished) return;
      }
    }
    onProgress(metrics());
    raf = requestAnimationFrame(tick);
  }

  function metrics(forceSample = false) {
    const elapsedMs = startTime ? Math.max(0, performance.now() - startTime) : 0;
    const minutes = Math.max(elapsedMs / 60000, 1 / 120);
    const wpm = Math.round(cleared / minutes) || 0;
    const elapsedSec = Math.floor(elapsedMs / 1000);
    if (startTime && (elapsedSec > lastSampleSec || (forceSample && elapsedMs > 0))) {
      const t = Number((elapsedMs / 1000).toFixed(1));
      const last = samples[samples.length - 1];
      if (!last || t > last.t) {
        samples.push({ t, wpm, raw: wpm, cleared });
      }
      lastSampleSec = elapsedSec;
    }
    return {
      cleared,
      lives,
      combo,
      maxCombo,
      wpm,
      rawWpm: wpm,
      acc: 100,
      time: (elapsedMs / 1000).toFixed(1),
      elapsedMs,
      consistency: calcConsistency(samples),
      samples: samples.slice(),
      progress: Math.min(cleared / PROGRESS_TARGET, 1),
    };
  }

  function loseLife(word) {
    lives--;
    combo = 0;
    renderStats();
    onMiss?.({ word, lives: Math.max(0, lives) });
    if (lives <= 0) finish();
  }

  function renderStats() {
    const scoreEl = document.getElementById("scoreVal");
    const livesEl = document.getElementById("livesVal");
    const comboEl = document.getElementById("comboVal");
    if (scoreEl) scoreEl.textContent = cleared;
    if (livesEl) livesEl.textContent = Math.max(0, lives);
    if (comboEl) comboEl.textContent = `x${combo}`;
  }

  function renderBuffer() {
    if (typedEl) typedEl.textContent = buffer;
    active.forEach(updateWordHighlight);
  }

  function flashMistake(key) {
    if (typedEl) {
      typedEl.classList.remove("mistake");
      void typedEl.offsetWidth;
      typedEl.classList.add("mistake");
    }
    onMistake?.({ key });
  }

  function handleKey(e) {
    if (finished || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!startTime) startTime = performance.now();

    if (e.key === "Backspace") {
      buffer = buffer.slice(0, -1);
      renderBuffer();
      e.preventDefault();
      return;
    }
    if (e.key === " " || e.key === "Escape") {
      buffer = "";
      renderBuffer();
      e.preventDefault();
      return;
    }
    if (e.key.length !== 1) return;
    e.preventDefault();

    const candidate = buffer + e.key;
    // Check exact match against the lowest (closest to landing) matching word.
    let hitIdx = -1;
    let bestT = -1;
    for (let i = 0; i < active.length; i++) {
      if (active[i].word === candidate) {
        const t = (performance.now() - active[i].bornAt) / active[i].dur;
        if (t > bestT) {
          bestT = t;
          hitIdx = i;
        }
      }
    }

    if (hitIdx >= 0) {
      const gone = active.splice(hitIdx, 1)[0];
      // Preserve vertical position so clear animation pops cleanly in place.
      gone.el.style.setProperty?.("--y", `${gone.lastY}px`);
      gone.el.style.transform = `translate3d(0, ${gone.lastY}px, 0) scale(1.22)`;
      gone.el.classList.add("cleared");
      const timer = setTimeout(() => {
        pendingClears.delete(timer);
        gone.el.remove();
      }, 200);
      pendingClears.set(timer, gone.el);

      cleared++;
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      buffer = "";
      renderStats();
      renderBuffer();
      onClear?.({
        word: gone.word,
        combo,
        x: gone.el.offsetLeft ?? 0,
        y: gone.lastY,
      });
      onProgress(metrics());
      return;
    }

    if (active.some((a) => a.word.startsWith(candidate))) {
      buffer = candidate;
      renderBuffer();
    } else {
      // Do NOT wipe a valid partial prefix on a single typo — flash error feedback instead!
      flashMistake(e.key);
    }
  }

  const handleFocus = () => onFocusChange?.(true);
  const handleBlur = () => onFocusChange?.(false);

  function start() {
    hiddenInput.focus();
    hiddenInput.addEventListener("keydown", handleKey);
    hiddenInput.addEventListener("focus", handleFocus);
    hiddenInput.addEventListener("blur", handleBlur);
    stage = fieldEl.closest(".type-stage");
    stage?.addEventListener("click", focusInput);
    renderStats();
    startTime = performance.now();
    spawn();
    raf = requestAnimationFrame(tick);
    onFocusChange?.(true);
  }

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    clearTimeout(spawnTimer);
    hiddenInput.removeEventListener("keydown", handleKey);
    hiddenInput.removeEventListener("focus", handleFocus);
    hiddenInput.removeEventListener("blur", handleBlur);
    stage?.removeEventListener("click", focusInput);
    onFinish(metrics(true));
  }

  function destroy() {
    finished = true;
    cancelAnimationFrame(raf);
    clearTimeout(spawnTimer);
    hiddenInput.removeEventListener("keydown", handleKey);
    hiddenInput.removeEventListener("focus", handleFocus);
    hiddenInput.removeEventListener("blur", handleBlur);
    stage?.removeEventListener("click", focusInput);
    pendingClears.forEach((node, timer) => {
      clearTimeout(timer);
      node.remove();
    });
    pendingClears.clear();
    active.forEach((a) => a.el.remove());
    active.length = 0;
  }

  return { start, destroy, finish, metrics, focus: focusInput };
}
