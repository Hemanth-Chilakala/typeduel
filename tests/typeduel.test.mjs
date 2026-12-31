import test from "node:test";
import assert from "node:assert/strict";
import { generate, generateWords } from "../src/words.js";
import { createRace } from "../src/race.js";
import { createFalling } from "../src/falling.js";

class Element {
  constructor() {
    this.listeners = new Map();
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => this.classes.add(name)),
      remove: (...names) => names.forEach((name) => this.classes.delete(name)),
      contains: (name) => this.classes.has(name),
      toggle: (name, force) => {
        if (force) this.classes.add(name);
        else this.classes.delete(name);
      },
    };
    this.style = {};
    this.textContent = "";
    this.children = [];
    this.offsetTop = 0;
    this.offsetHeight = 20;
    this.clientHeight = 360;
    this.removed = false;
    this.focusCount = 0;
  }
  addEventListener(name, fn) { this.listeners.set(name, fn); }
  removeEventListener(name, fn) {
    if (this.listeners.get(name) === fn) this.listeners.delete(name);
  }
  dispatch(name, event) { this.listeners.get(name)?.(event); }
  closest() { return this.stage; }
  appendChild(node) { this.children.push(node); }
  remove() { this.removed = true; }
  focus() { this.focusCount++; }
}

function keyboard(key, modifiers = {}) {
  let prevented = false;
  return {
    key, ...modifiers,
    preventDefault() { prevented = true; },
    get prevented() { return prevented; },
  };
}

function environment(t) {
  const original = new Map();
  function replace(name, value) {
    original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  t.after(() => {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });

  let now = 1000;
  let nextId = 1;
  const frames = new Map();
  const timers = new Map();
  const window = new Element();
  const stats = { scoreVal: new Element(), livesVal: new Element() };
  replace("performance", { now: () => now });
  replace("window", window);
  replace("document", {
    createElement: () => new Element(),
    getElementById: (id) => stats[id] || null,
  });
  replace("getComputedStyle", () => ({ lineHeight: "20px" }));
  replace("requestAnimationFrame", (fn) => {
    const id = nextId++;
    frames.set(id, fn);
    return id;
  });
  replace("cancelAnimationFrame", (id) => frames.delete(id));
  replace("setTimeout", (fn, delay) => {
    const id = nextId++;
    timers.set(id, { fn, delay });
    return id;
  });
  replace("clearTimeout", (id) => timers.delete(id));
  return {
    window, frames, timers, stats,
    setNow(value) { now = value; },
    frame(value) {
      const [id, fn] = frames.entries().next().value;
      frames.delete(id);
      fn(value);
    },
    timeout(delay) {
      const [id, entry] = [...timers].find(([, timer]) => timer.delay === delay);
      timers.delete(id);
      entry.fn();
    },
  };
}

test("seeded word generation is repeatable and respects count", () => {
  assert.deepEqual(generateWords(42, 10), generateWords(42, 10));
  assert.notDeepEqual(generateWords(42, 10), generateWords(43, 10));
  assert.equal(generateWords(42, 0).length, 0);
  assert.equal(generate(42, 10), generateWords(42, 10).join(" "));
});

test("race starts on a character, ignores shortcuts, undoes backspace metrics and cleans up", (t) => {
  const env = environment(t);
  const stage = new Element();
  const wordsEl = new Element();
  const hiddenInput = new Element();
  const chars = Array.from("ab", () => new Element());
  wordsEl.stage = stage;
  wordsEl.querySelectorAll = () => chars;
  const progress = [];
  const race = createRace({
    text: "ab", wordsEl, hiddenInput,
    onProgress: (m) => progress.push(m), onFinish: () => {},
  });
  race.start();
  for (const key of ["Shift", "Tab", "CapsLock", "Escape", "Backspace"]) {
    hiddenInput.dispatch("keydown", keyboard(key));
  }
  assert.equal(progress.length, 0);
  assert.equal(env.frames.size, 0);
  assert.equal(race.metrics().time, "0.0");
  hiddenInput.dispatch("keydown", keyboard("a", { ctrlKey: true }));
  hiddenInput.dispatch("keydown", keyboard("b", { metaKey: true }));
  hiddenInput.dispatch("keydown", keyboard("a", { altKey: true }));
  assert.equal(progress.length, 0);

  env.setNow(2000);
  chars[1].offsetTop = 60;
  hiddenInput.dispatch("keydown", keyboard("a"));
  assert.equal(progress.length, 1);
  assert.equal(race.metrics().progress, 0.5);
  assert.equal(race.metrics().acc, 100);
  assert.equal(wordsEl.style.transform, "translateY(-40px)");
  chars[1].offsetTop = 20;
  env.window.dispatch("resize");
  assert.equal(wordsEl.style.transform, "translateY(0px)");
  hiddenInput.dispatch("keydown", keyboard("Backspace"));
  assert.equal(race.metrics().progress, 0);
  assert.equal(race.metrics().acc, 100);
  assert.equal(chars[0].classList.contains("correct"), false);
  env.setNow(3000);
  hiddenInput.dispatch("keydown", keyboard("x"));
  assert.equal(race.metrics().acc, 0);
  hiddenInput.dispatch("keydown", keyboard("Backspace"));
  assert.equal(race.metrics().acc, 100);
  assert.equal(race.metrics().wpm, 0);
  assert.equal(race.metrics().time, "1.0");

  stage.dispatch("click");
  assert.equal(hiddenInput.focusCount, 2);
  race.destroy();
  assert.equal(hiddenInput.listeners.size, 0);
  assert.equal(stage.listeners.size, 0);
  assert.equal(env.window.listeners.size, 0);
  assert.equal(env.frames.size, 0);
  stage.dispatch("click");
  assert.equal(hiddenInput.focusCount, 2);
});

test("falling words match input, ignore shortcuts, and clear pending timers on destroy", (t) => {
  const env = environment(t);
  const stage = new Element();
  const fieldEl = new Element();
  const hiddenInput = new Element();
  const typedEl = new Element();
  fieldEl.stage = stage;
  const falling = createFalling({
    seed: 42, fieldEl, hiddenInput, typedEl,
    onProgress: () => {}, onFinish: () => {},
  });
  falling.start();
  const word = generateWords(42, 1)[0];
  assert.equal(fieldEl.children[0].textContent, word);
  hiddenInput.dispatch("keydown", keyboard("x", { ctrlKey: true }));
  hiddenInput.dispatch("keydown", keyboard("x", { metaKey: true }));
  hiddenInput.dispatch("keydown", keyboard("x", { altKey: true }));
  assert.equal(typedEl.textContent, "");
  for (const char of word) hiddenInput.dispatch("keydown", keyboard(char));
  assert.equal(falling.metrics().cleared, 1);
  assert.equal(env.stats.scoreVal.textContent, 1);
  assert.equal(env.timers.size, 2); // next spawn and delayed removal
  stage.dispatch("click");
  assert.equal(hiddenInput.focusCount, 2);
  falling.destroy();
  assert.equal(env.timers.size, 0);
  assert.equal(env.frames.size, 0);
  assert.equal(hiddenInput.listeners.size, 0);
  assert.equal(stage.listeners.size, 0);
  assert.equal(fieldEl.children[0].removed, true);
});

test("falling words cost lives when they land and end at zero", (t) => {
  const env = environment(t);
  const fieldEl = new Element();
  const hiddenInput = new Element();
  let finished;
  const falling = createFalling({
    seed: 7, fieldEl, hiddenInput, typedEl: null,
    onProgress: () => {}, onFinish: (m) => { finished = m; },
  });
  falling.start(); // spawn at 1000ms
  env.setNow(2600);
  env.timeout(1600);
  env.setNow(4200);
  env.timeout(1600);
  env.frame(12000);
  assert.equal(falling.metrics().lives, 0);
  assert.equal(env.stats.livesVal.textContent, 0);
  assert.equal(finished.lives, 0);
  assert.equal(env.timers.size, 0);
  assert.equal(env.frames.size, 0);
  falling.destroy(); // safe even after finishing
});

test("race supports Ctrl+Backspace word delete, accuracy sudden-death survival, and WPM samples", (t) => {
  const env = environment(t);
  const wordsEl = new Element();
  const hiddenInput = new Element();
  const text = "hi yo";
  const chars = Array.from(text, () => new Element());
  wordsEl.querySelectorAll = () => chars;
  let finished;
  const race = createRace({
    text, wordsEl, hiddenInput, hardMode: false,
    onProgress: () => {}, onFinish: (m) => { finished = m; },
  });
  race.start();
  env.setNow(2000);
  hiddenInput.dispatch("keydown", keyboard("h"));
  hiddenInput.dispatch("keydown", keyboard("i"));
  hiddenInput.dispatch("keydown", keyboard(" "));
  hiddenInput.dispatch("keydown", keyboard("y"));
  // Ctrl+Backspace deletes "y" (stops at space)
  hiddenInput.dispatch("keydown", keyboard("Backspace", { ctrlKey: true }));
  assert.equal(race.metrics().correctChars, 3);
  assert.equal(race.metrics().progress, 3 / text.length);
  // Finish cleanly
  env.setNow(4000);
  hiddenInput.dispatch("keydown", keyboard("y"));
  hiddenInput.dispatch("keydown", keyboard("o"));
  assert.equal(finished.survived, true);
  assert.equal(finished.acc, 100);
  assert.ok(finished.samples.length >= 1);

  // Accuracy sudden death records survived=false and true progress (< 1)
  const chars2 = Array.from("hello", () => new Element());
  const wordsEl2 = new Element();
  wordsEl2.querySelectorAll = () => chars2;
  const input2 = new Element();
  let failed2;
  const sudden2 = createRace({
    text: "hello", wordsEl: wordsEl2, hiddenInput: input2, hardMode: true,
    onProgress: () => {}, onFinish: (m) => { failed2 = m; },
  });
  sudden2.start();
  env.setNow(5000);
  input2.dispatch("keydown", keyboard("h"));
  input2.dispatch("keydown", keyboard("z"));
  assert.equal(failed2.survived, false);
  assert.equal(failed2.progress, 2 / 5);
  assert.equal(failed2.mistakes, 1);
  sudden2.destroy();
});

test("falling words keep valid buffer on single typo, track combo, and clear with Esc", (t) => {
  const env = environment(t);
  const fieldEl = new Element();
  const hiddenInput = new Element();
  const typedEl = new Element();
  let mistakeCount = 0;
  const falling = createFalling({
    seed: 42, fieldEl, hiddenInput, typedEl,
    onProgress: () => {}, onFinish: () => {},
    onMistake: () => { mistakeCount++; },
  });
  falling.start();
  const word = generateWords(42, 1)[0];
  hiddenInput.dispatch("keydown", keyboard(word[0]));
  assert.equal(typedEl.textContent, word[0]);
  // Mistype a bogus character — buffer stays intact!
  hiddenInput.dispatch("keydown", keyboard("~"));
  assert.equal(mistakeCount, 1);
  assert.equal(typedEl.textContent, word[0]);
  // Escape resets buffer
  hiddenInput.dispatch("keydown", keyboard("Escape"));
  assert.equal(typedEl.textContent, "");
  // Type full word to increment combo
  for (const ch of word) hiddenInput.dispatch("keydown", keyboard(ch));
  assert.equal(falling.metrics().combo, 1);
  assert.equal(falling.metrics().maxCombo, 1);
  assert.equal(falling.metrics().cleared, 1);
  falling.destroy();
});
