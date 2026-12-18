import test from "node:test";
import assert from "node:assert/strict";
import { loadPrefs, savePrefs, recordPB, loadPBs, addHistory, loadHistory, getSummaryStats } from "../src/storage.js";
import { randomCode } from "../src/rules.js";

function mockStorage(t) {
  const store = new Map();
  const prev = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  });
  t.after(() => {
    if (prev) Object.defineProperty(globalThis, "localStorage", prev);
    else delete globalThis.localStorage;
  });
}

test("storage saves and validates preferences", (t) => {
  mockStorage(t);
  assert.equal(loadPrefs().theme, "graphite");
  const saved = savePrefs({ theme: "terminal", sound: false, caret: "block", name: "  Nova  " });
  assert.equal(saved.theme, "terminal");
  assert.equal(saved.sound, false);
  assert.equal(saved.caret, "block");
  assert.equal(saved.name, "Nova");
  // Invalid values fall back safely
  const fallback = savePrefs({ theme: "nope", caret: "weird" });
  assert.equal(fallback.theme, "graphite");
  assert.equal(fallback.caret, "bar");
});

test("storage tracks personal bests across classic, accuracy, and falling modes", (t) => {
  mockStorage(t);
  const first = recordPB("classic:40:common", { wpm: 72, acc: 96 }, "classic");
  assert.equal(first.isNewPB, true);
  assert.equal(recordPB("classic:40:common", { wpm: 65, acc: 99 }, "classic").isNewPB, false);
  assert.equal(recordPB("classic:40:common", { wpm: 88, acc: 95 }, "classic").isNewPB, true);
  assert.equal(loadPBs()["classic:40:common"].wpm, 88);

  // Accuracy sudden death prefers survival over raw WPM
  assert.equal(recordPB("accuracy:common", { wpm: 120, progress: 0.2, survived: false }, "accuracy").isNewPB, true);
  assert.equal(recordPB("accuracy:common", { wpm: 75, progress: 1, survived: true }, "accuracy").isNewPB, true);
  assert.equal(loadPBs()["accuracy:common"].survived, true);

  // Falling words tracks cleared count
  assert.equal(recordPB("falling:common", { cleared: 10, wpm: 25 }, "falling").isNewPB, true);
  assert.equal(recordPB("falling:common", { cleared: 8, wpm: 40 }, "falling").isNewPB, false);
  assert.equal(recordPB("falling:common", { cleared: 14, wpm: 30 }, "falling").isNewPB, true);
});

test("storage records history and summary stats", (t) => {
  mockStorage(t);
  recordPB("classic:40:common", { wpm: 94, acc: 98 }, "classic");
  addHistory({ mode: "classic", detail: "40w", outcome: "win", wpm: 94, acc: 98 });
  addHistory({ mode: "sprint", detail: "30s", outcome: "lose", wpm: 80, acc: 94 });
  assert.equal(loadHistory().length, 2);
  const stats = getSummaryStats();
  assert.equal(stats.games, 2);
  assert.equal(stats.wins, 1);
  assert.equal(stats.topWpm, 94);
});

test("randomCode generates unambiguous 6-char room codes", () => {
  for (let i = 0; i < 20; i++) {
    const code = randomCode();
    assert.equal(code.length, 6);
    assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  }
});
