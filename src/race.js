// Typing engine: tracks input, computes WPM/accuracy/progress, fires callbacks.

export function createRace({
  text,
  wordsEl,
  hiddenInput,
  onProgress,
  onFinish,
  timeLimit = 0, // seconds; 0 = no limit (sprint mode uses this)
  hardMode = false, // sudden death: first wrong char ends the run (accuracy mode)
}) {
  const chars = [...wordsEl.querySelectorAll(".ch")];
  let idx = 0;
  let typed = 0;
  let correct = 0;
  let startTime = null;
  let raf = null;
  let finished = false;
  let stage = null;
  const focusInput = () => hiddenInput.focus();

  let firstLineTop = null;
  let lineHeight = 0;

  function setCurrent() {
    chars.forEach((c) => c.classList.remove("current"));
    const cur = chars[idx];
    if (cur) cur.classList.add("current");
    scrollToCurrent(cur);
  }

  // Keep the active line visible by translating the words track upward.
  // Once the caret passes the first line, we scroll so the current line sits
  // on the top row of the 3-line window (mirrors MonkeyType's behaviour).
  function scrollToCurrent(cur) {
    if (!cur) return;
    if (firstLineTop === null) {
      firstLineTop = cur.offsetTop;
      const lh = parseFloat(getComputedStyle(wordsEl).lineHeight);
      lineHeight = lh && !isNaN(lh) ? lh : cur.offsetHeight || 48;
    }
    const line = Math.round((cur.offsetTop - firstLineTop) / lineHeight);
    const shift = Math.max(0, line - 1) * lineHeight; // keep one line of context above
    wordsEl.style.transform = `translateY(${-shift}px)`;
  }

  function handleResize() {
    firstLineTop = null;
    lineHeight = 0;
    scrollToCurrent(chars[0]);
    scrollToCurrent(chars[idx]);
  }

  function metrics() {
    const elapsedMs = startTime !== null ? performance.now() - startTime : 0;
    const minutes = Math.max(elapsedMs / 60000, 1e-6);
    const wpm = Math.round(correct / 5 / minutes) || 0;
    const acc = typed ? Math.round((correct / typed) * 100) : 100;
    const m = { wpm, acc, time: (elapsedMs / 1000).toFixed(1), progress: idx / text.length };
    // Time-limited (sprint) mode: report seconds remaining so the UI can count down.
    if (timeLimit) m.remaining = Math.max(0, timeLimit - elapsedMs / 1000);
    return m;
  }

  function tick() {
    if (finished) return;
    onProgress(metrics());
    // Sprint mode ends when the clock runs out.
    if (timeLimit && startTime !== null && performance.now() - startTime >= timeLimit * 1000) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function handleKey(e) {
    if (finished || e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === "Backspace") {
      if (idx > 0) {
        idx--;
        const c = chars[idx];
        // Undo this keystroke's contribution to the metrics, otherwise
        // corrected characters stay counted and inflate WPM/accuracy.
        if (c.classList.contains("correct")) correct--;
        typed--;
        c.classList.remove("correct", "incorrect");
      }
      setCurrent();
      e.preventDefault();
      return;
    }

    if (e.key.length !== 1) return; // ignore shift, arrows, etc.
    e.preventDefault();
    if (startTime === null) {
      startTime = performance.now();
      tick();
    }

    const expected = text[idx];
    typed++;
    if (e.key === expected) {
      chars[idx].classList.add("correct");
      chars[idx].classList.remove("incorrect");
      correct++;
    } else {
      chars[idx].classList.add("incorrect");
      chars[idx].classList.remove("correct");
      // Accuracy challenge: a single mistake ends the run immediately.
      if (hardMode) {
        idx++;
        setCurrent();
        finish();
        return;
      }
    }
    idx++;
    setCurrent();

    if (idx >= text.length) finish();
  }

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    const m = metrics();
    onFinish(m);
  }

  function start() {
    setCurrent();
    hiddenInput.focus();
    hiddenInput.addEventListener("keydown", handleKey);
    // keep focus on the invisible input
    stage = wordsEl.closest(".type-stage");
    stage?.addEventListener("click", focusInput);
    window.addEventListener("resize", handleResize);
  }

  function destroy() {
    finished = true;
    cancelAnimationFrame(raf);
    hiddenInput.removeEventListener("keydown", handleKey);
    stage?.removeEventListener("click", focusInput);
    window.removeEventListener("resize", handleResize);
  }

  return { start, destroy, finish, metrics };
}
