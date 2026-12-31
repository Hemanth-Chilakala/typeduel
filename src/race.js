// Typing engine: tracks input, computes WPM/raw/accuracy/consistency/progress,
// emits caret & WPM time-series samples, handles word-delete, CapsLock & mobile input.

import { calcWpm, calcRawWpm, calcConsistency } from "./rules.js";

export function createRace({
  text,
  wordsEl,
  hiddenInput,
  onProgress,
  onFinish,
  onKey,
  onCaret,
  onCapsLock,
  onFocusChange,
  timeLimit = 0, // seconds; 0 = no limit (sprint mode uses this)
  hardMode = false, // sudden death: first wrong char ends the run (accuracy mode)
}) {
  const chars = [...wordsEl.querySelectorAll(".ch")];
  let idx = 0;
  let typed = 0; // active chars typed (undone on backspace)
  let rawTyped = 0; // total keystrokes for raw WPM
  let correct = 0;
  let mistakes = 0; // total wrong keystrokes (including corrected ones)
  let startTime = null;
  let raf = null;
  let finished = false;
  let survived = false;
  let stage = null;
  let keydownHandled = false;
  let lastSampleSec = 0;
  const samples = [];

  const focusInput = () => hiddenInput.focus();

  let firstLineTop = null;
  let lineHeight = 0;

  function setCurrent() {
    for (let i = 0; i < chars.length; i++) {
      chars[i].classList.remove("current");
    }
    const cur = chars[idx];
    if (cur) cur.classList.add("current");
    const shift = scrollToCurrent(cur);
    if (onCaret && cur) {
      onCaret({
        x: cur.offsetLeft ?? 0,
        y: (cur.offsetTop ?? 0) - shift,
        height: cur.offsetHeight || lineHeight || 32,
        index: idx,
      });
    }
  }

  // Keep the active line visible by translating the words track upward.
  function scrollToCurrent(cur) {
    if (!cur) return 0;
    if (firstLineTop === null) {
      firstLineTop = cur.offsetTop;
      const lh = parseFloat(getComputedStyle(wordsEl).lineHeight);
      lineHeight = lh && !isNaN(lh) ? lh : cur.offsetHeight || 48;
    }
    const line = Math.round((cur.offsetTop - firstLineTop) / lineHeight);
    const shift = Math.max(0, line - 1) * lineHeight; // keep one line of context above
    wordsEl.style.transform = `translateY(${-shift}px)`;
    return shift;
  }

  function handleResize() {
    firstLineTop = null;
    lineHeight = 0;
    scrollToCurrent(chars[0]);
    const shift = scrollToCurrent(chars[idx]);
    const cur = chars[idx];
    if (onCaret && cur) {
      onCaret({
        x: cur.offsetLeft ?? 0,
        y: (cur.offsetTop ?? 0) - shift,
        height: cur.offsetHeight || lineHeight || 32,
        index: idx,
      });
    }
  }

  function metrics(forceSample = false) {
    const elapsedMs = startTime !== null ? Math.max(0, performance.now() - startTime) : 0;
    const wpm = calcWpm(correct, elapsedMs);
    const rawWpm = calcRawWpm(Math.max(typed, rawTyped), elapsedMs);
    const acc = typed ? Math.round((correct / typed) * 100) : 100;
    const charProgress = text.length > 0 ? idx / text.length : 0;
    const progress = timeLimit
      ? Math.min(elapsedMs / (timeLimit * 1000), 1)
      : charProgress;

    const elapsedSec = Math.floor(elapsedMs / 1000);
    if (startTime !== null && (elapsedSec > lastSampleSec || (forceSample && elapsedMs > 0))) {
      const t = Number((elapsedMs / 1000).toFixed(1));
      const last = samples[samples.length - 1];
      if (!last || t > last.t) {
        samples.push({ t, wpm, raw: rawWpm });
      }
      lastSampleSec = elapsedSec;
    }

    const m = {
      wpm,
      rawWpm,
      acc,
      time: (elapsedMs / 1000).toFixed(1),
      elapsedMs,
      progress,
      charProgress,
      correctChars: correct,
      incorrectChars: Math.max(0, typed - correct),
      totalTyped: typed,
      mistakes,
      survived,
      consistency: calcConsistency(samples),
      samples: samples.slice(),
    };
    if (timeLimit) m.remaining = Math.max(0, timeLimit - elapsedMs / 1000);
    return m;
  }

  function tick() {
    if (finished) return;
    onProgress(metrics());
    if (timeLimit && startTime !== null && performance.now() - startTime >= timeLimit * 1000) {
      survived = true;
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function deleteOneChar() {
    if (idx <= 0) return false;
    idx--;
    const c = chars[idx];
    if (c.classList.contains("correct")) correct--;
    typed--;
    c.classList.remove("correct", "incorrect");
    return true;
  }

  function deleteWord() {
    let deleted = false;
    // Skip trailing spaces first, then delete back to the next space or start.
    while (idx > 0 && text[idx - 1] === " ") {
      deleted = deleteOneChar() || deleted;
    }
    while (idx > 0 && text[idx - 1] !== " ") {
      deleted = deleteOneChar() || deleted;
    }
    if (deleted) {
      setCurrent();
      onKey?.({ kind: "backspace" });
    }
  }

  function processChar(ch) {
    if (finished || !ch || ch.length !== 1) return;
    if (startTime === null) {
      startTime = performance.now();
      tick();
    }

    const expected = text[idx];
    typed++;
    rawTyped++;
    if (ch === expected) {
      chars[idx].classList.add("correct");
      chars[idx].classList.remove("incorrect");
      correct++;
      onKey?.({ kind: ch === " " ? "space" : "correct", char: ch });
    } else {
      chars[idx].classList.add("incorrect");
      chars[idx].classList.remove("correct");
      mistakes++;
      onKey?.({ kind: "incorrect", char: ch });
      if (hardMode) {
        idx++;
        setCurrent();
        survived = false;
        finish();
        return;
      }
    }
    idx++;
    setCurrent();

    if (idx >= text.length) {
      survived = true;
      finish();
    }
  }

  function reportCapsLock(e) {
    if (onCapsLock && typeof e.getModifierState === "function") {
      onCapsLock(Boolean(e.getModifierState("CapsLock")));
    }
  }

  function handleKey(e) {
    if (finished) return;
    reportCapsLock(e);

    // Allow Ctrl+Backspace / Alt+Backspace word delete (standard editor behavior).
    if (e.key === "Backspace" && (e.ctrlKey || e.altKey)) {
      e.preventDefault();
      keydownHandled = true;
      deleteWord();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      keydownHandled = true;
      if (deleteOneChar()) {
        setCurrent();
        onKey?.({ kind: "backspace" });
      }
      return;
    }

    if (e.key.length !== 1) return; // ignore shift, arrows, etc.
    e.preventDefault();
    keydownHandled = true;
    processChar(e.key);
  }

  function handleKeyUp(e) {
    reportCapsLock(e);
    keydownHandled = false;
  }

  // Fallback for mobile / soft keyboards that emit `input` with key === "Unidentified".
  function handleInput() {
    if (finished) return;
    const val = hiddenInput.value;
    if (hiddenInput.value) hiddenInput.value = "";
    if (keydownHandled) {
      keydownHandled = false;
      return;
    }
    if (!val) return;
    for (const ch of val) {
      if (finished) break;
      processChar(ch);
    }
  }

  const handleFocus = () => onFocusChange?.(true);
  const handleBlur = () => onFocusChange?.(false);

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    const m = metrics(true);
    onFinish(m);
  }

  function start() {
    setCurrent();
    hiddenInput.focus();
    hiddenInput.addEventListener("keydown", handleKey);
    hiddenInput.addEventListener("keyup", handleKeyUp);
    hiddenInput.addEventListener("input", handleInput);
    hiddenInput.addEventListener("focus", handleFocus);
    hiddenInput.addEventListener("blur", handleBlur);
    stage = wordsEl.closest(".type-stage");
    stage?.addEventListener("click", focusInput);
    window.addEventListener("resize", handleResize);
    onFocusChange?.(true);
  }

  function destroy() {
    finished = true;
    cancelAnimationFrame(raf);
    hiddenInput.removeEventListener("keydown", handleKey);
    hiddenInput.removeEventListener("keyup", handleKeyUp);
    hiddenInput.removeEventListener("input", handleInput);
    hiddenInput.removeEventListener("focus", handleFocus);
    hiddenInput.removeEventListener("blur", handleBlur);
    stage?.removeEventListener("click", focusInput);
    window.removeEventListener("resize", handleResize);
  }

  return { start, destroy, finish, metrics, focus: focusInput };
}
