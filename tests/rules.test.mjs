import test from "node:test";
import assert from "node:assert/strict";
import {
  decideOutcome,
  escapeHtml,
  sanitizeRoomCode,
  sanitizeName,
  calcWpm,
  calcRawWpm,
  calcConsistency,
  getModeConfig,
  pbKey,
  formatShareSummary,
} from "../src/rules.js";
import { generate, generateWords, getWordBank } from "../src/words.js";

test("escapeHtml escapes dangerous markup", () => {
  assert.equal(escapeHtml(`<img src="x" onerror='alert(1)'>&`), "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;");
  assert.equal(escapeHtml(null), "");
});

test("sanitizeRoomCode and sanitizeName clean user input", () => {
  assert.equal(sanitizeRoomCode(" ab-12_3456 "), "AB1234");
  assert.equal(sanitizeName("  Alex   Rivera  "), "Alex Rivera");
  assert.equal(sanitizeName("   ", "Guest"), "Guest");
  assert.equal(sanitizeName("a".repeat(30)).length, 18);
});

test("WPM, Raw WPM, and consistency calculations behave accurately", () => {
  assert.equal(calcWpm(0, 10000), 0);
  assert.equal(calcWpm(250, 60000), 50);
  assert.equal(calcRawWpm(300, 60000), 60);
  assert.equal(calcConsistency([60, 60, 60]), 100);
  assert.ok(calcConsistency([40, 80, 40, 80]) < 80);
  assert.equal(calcConsistency([{ wpm: 50 }]), 100);
});

test("decideOutcome enforces accuracy sudden-death survival and disconnects fairly", () => {
  // Survival beats higher WPM early death!
  const survivor = { wpm: 80, acc: 100, time: "25.0", survived: true, progress: 1, correctChars: 200 };
  const crashed = { wpm: 130, acc: 80, time: "1.5", survived: false, progress: 0.08, correctChars: 15 };
  assert.equal(decideOutcome(survivor, crashed, "accuracy"), "win");
  assert.equal(decideOutcome(crashed, survivor, "accuracy"), "lose");

  // Both crashed -> furthest progress wins
  const further = { wpm: 70, acc: 95, time: "10.0", survived: false, progress: 0.6, correctChars: 120 };
  const earlier = { wpm: 110, acc: 90, time: "3.0", survived: false, progress: 0.2, correctChars: 40 };
  assert.equal(decideOutcome(further, earlier, "accuracy"), "win");
  assert.equal(decideOutcome(earlier, further, "accuracy"), "lose");

  // Opponent disconnect yields win (not draw!)
  assert.equal(decideOutcome({ wpm: 0, acc: 100, time: "0.0" }, { forfeited: true, wpm: 0 }, "classic"), "win");
  assert.equal(decideOutcome({ forfeited: true, wpm: 0 }, { wpm: 0, acc: 100, time: "0.0" }, "classic"), "lose");

  // Classic & Sprint tiebreakers
  assert.equal(decideOutcome({ wpm: 90, acc: 98, time: "20.0" }, { wpm: 90, acc: 95, time: "18.0" }, "classic"), "win");
  assert.equal(decideOutcome({ wpm: 90, acc: 98, time: "19.0" }, { wpm: 90, acc: 98, time: "20.0" }, "classic"), "win");
  assert.equal(decideOutcome({ wpm: 90, acc: 98, time: "20.0" }, { wpm: 90, acc: 98, time: "20.0" }, "classic"), "draw");

  // Falling words tiebreakers: cleared -> wpm -> maxCombo
  assert.equal(decideOutcome({ cleared: 12, wpm: 20, maxCombo: 5 }, { cleared: 10, wpm: 30, maxCombo: 10 }, "falling"), "win");
  assert.equal(decideOutcome({ cleared: 12, wpm: 25, maxCombo: 8 }, { cleared: 12, wpm: 25, maxCombo: 4 }, "falling"), "win");
  assert.equal(decideOutcome({ cleared: 12, wpm: 25, maxCombo: 8 }, { cleared: 12, wpm: 25, maxCombo: 8 }, "falling"), "draw");
});

test("word packs are deterministic and never repeat consecutive words", () => {
  for (const pack of ["common", "code", "hard"]) {
    const w1 = generateWords(12345, 80, pack);
    const w2 = generateWords(12345, 80, pack);
    assert.deepEqual(w1, w2);
    assert.equal(generate(12345, 80, pack), w1.join(" "));
    const bank = new Set(getWordBank(pack));
    for (let i = 0; i < w1.length; i++) {
      assert.ok(bank.has(w1[i]));
      if (i > 0) assert.notEqual(w1[i], w1[i - 1]);
    }
  }
});

test("mode config, pbKey, and share summary work cleanly", () => {
  assert.equal(getModeConfig("classic", { wordCount: 60 }).words, 60);
  assert.equal(getModeConfig("sprint", { duration: 15 }).timeLimit, 15);
  assert.equal(pbKey("sprint", { duration: 30, pack: "code" }), "sprint:30:code");
  assert.match(
    formatShareSummary({ mode: "classic", options: { wordCount: 40 }, outcome: "win", you: { wpm: 95, acc: 99, time: "18.2" }, foe: { wpm: 88 } }),
    /TypeDuel · Classic \(40w\) · 95 WPM/
  );
});
