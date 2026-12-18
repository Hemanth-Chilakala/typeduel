import {
  app,
  el,
  homeScreen,
  joinScreen,
  lobbyScreen,
  soloScreen,
  raceScreen,
  fallingScreen,
  resultScreen,
  toast,
  MODES,
  REACTIONS,
} from "./ui.js";
import {
  BOT_LEVELS,
  DEFAULT_OPTIONS,
  normalizeOptions,
  getModeConfig,
  pbKey,
  decideOutcome,
  escapeHtml,
  sanitizeRoomCode,
  sanitizeName,
  formatShareSummary,
} from "./rules.js";
import { generate, makeSeed } from "./words.js";
import { createRace } from "./race.js";
import { createFalling } from "./falling.js";
import { createNet } from "./net.js";
import {
  loadPrefs,
  savePrefs,
  recordPB,
  addHistory,
  loadHistory,
  getSummaryStats,
  CARET_STYLES,
} from "./storage.js";
import {
  setSoundEnabled,
  playKey,
  playCountdown,
  playClear,
  playMiss,
  playFinish,
} from "./sound.js";
import { launchConfetti } from "./confetti.js";

// ---------------------------------------------------------------------------
// TypeDuel — real-time 1v1 typing duel (WebRTC P2P) + solo arena & ghost bots.
// ---------------------------------------------------------------------------

const prefs = loadPrefs();
setSoundEnabled(prefs.sound);
applyTheme(prefs.theme);

const urlRoom = (() => {
  try {
    const raw = new URLSearchParams(window.location.search).get("room");
    const clean = sanitizeRoomCode(raw);
    return clean.length >= 4 ? clean : "";
  } catch {
    return "";
  }
})();

const state = {
  screen: "home",
  seed: null,
  text: "",
  isHost: false,
  solo: false,
  mode: "classic",
  options: { ...DEFAULT_OPTIONS },
  code: null,
  pendingRoom: urlRoom,
  foeName: "Opponent",
  foeConnected: false,
  ping: null,
  net: null,
  race: null,
  botTimer: null,
  countdown: null,
  themeMenuOpen: false,
  you: null,
  foe: null,
  youDone: false,
  foeDone: false,
  forfeited: false,
  lastProgress: { you: 0, foe: 0, youWpm: 0, foeWpm: 0 },
};

function applyTheme(themeId) {
  document.documentElement.dataset.theme = themeId || "aurora";
}

function setFocusMode(active) {
  document.body.classList.toggle("typing-focus", Boolean(active));
}

function clearTimers() {
  if (state.countdown) {
    clearInterval(state.countdown);
    state.countdown = null;
  }
  if (state.botTimer) {
    clearInterval(state.botTimer);
    state.botTimer = null;
  }
}

function teardownNet() {
  if (state.net) {
    state.net.destroy();
    state.net = null;
  }
  state.ping = null;
  state.foeConnected = false;
}

function resetRoundState() {
  state.you = null;
  state.foe = null;
  state.youDone = false;
  state.foeDone = false;
  state.forfeited = false;
  state.lastProgress = { you: 0, foe: 0, youWpm: 0, foeWpm: 0 };
}

function render(html) {
  app().innerHTML = html;
  wireTopBar();
}

function rerenderCurrent() {
  if (state.screen === "home") renderHome();
  else if (state.screen === "join") renderJoin(el("codeInput")?.value || state.pendingRoom || "");
  else if (state.screen === "solo") renderSolo();
  else if (state.screen === "lobby") renderLobby(state.code || "", state.foeConnected);
  else if (state.screen === "result") renderResult();
}

function copyText(text, okMsg) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast(okMsg))
      .catch(() => fallbackCopy(text, okMsg));
  } else {
    fallbackCopy(text, okMsg);
  }
}

function fallbackCopy(text, okMsg) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast(okMsg);
  } catch {
    toast("Could not copy — copy manually");
  }
}

// ---------------- Top Bar (shared across screens) ----------------
function wireTopBar() {
  const brandBtn = el("brandHomeBtn");
  if (brandBtn && !brandBtn.disabled) {
    brandBtn.onclick = goHome;
  }

  const soundBtn = el("soundToggleBtn");
  if (soundBtn) {
    soundBtn.onclick = () => {
      prefs.sound = !prefs.sound;
      savePrefs({ sound: prefs.sound });
      setSoundEnabled(prefs.sound);
      if (prefs.sound) playKey("correct");
      toast(prefs.sound ? "Sound on" : "Sound muted");
      if (state.screen !== "race") rerenderCurrent();
    };
  }

  const caretBtn = el("caretToggleBtn");
  if (caretBtn) {
    caretBtn.onclick = () => {
      const nextIdx = (CARET_STYLES.indexOf(prefs.caret) + 1) % CARET_STYLES.length;
      prefs.caret = CARET_STYLES[nextIdx];
      savePrefs({ caret: prefs.caret });
      toast(`Caret: ${prefs.caret}`);
      const sc = el("smoothCaret");
      if (sc) sc.className = `smooth-caret caret-${prefs.caret}`;
      else if (state.screen !== "race") rerenderCurrent();
    };
  }

  const nameBtn = el("nameEditBtn");
  if (nameBtn) {
    nameBtn.onclick = () => {
      const next = window.prompt("Display name (shown to your opponent):", prefs.name);
      if (next === null) return;
      const saved = savePrefs({ name: next });
      prefs.name = saved.name;
      if (state.net) state.net.send({ type: "hello", name: prefs.name });
      toast(`Name set to ${prefs.name}`);
      if (state.screen !== "race") rerenderCurrent();
    };
  }

  const themeBtn = el("themeBtn");
  if (themeBtn) {
    themeBtn.onclick = (e) => {
      e.stopPropagation();
      if (state.screen === "race") {
        toast("Theme switcher is available between races");
        return;
      }
      state.themeMenuOpen = !state.themeMenuOpen;
      rerenderCurrent();
    };
  }

  document.querySelectorAll(".theme-opt").forEach((opt) => {
    opt.onclick = (e) => {
      e.stopPropagation();
      const id = opt.dataset.theme;
      const saved = savePrefs({ theme: id });
      prefs.theme = saved.theme;
      applyTheme(prefs.theme);
      state.themeMenuOpen = false;
      rerenderCurrent();
    };
  });
}

document.addEventListener("click", () => {
  if (state.themeMenuOpen && state.screen !== "race") {
    state.themeMenuOpen = false;
    rerenderCurrent();
  }
});

// ---------------- Home ----------------
function goHome() {
  clearTimers();
  teardownNet();
  setFocusMode(false);
  if (state.race) state.race.destroy();
  state.race = null;
  state.code = null;
  state.solo = false;
  state.foeName = "Opponent";
  resetRoundState();
  state.screen = "home";
  renderHome();
}

function renderHome() {
  state.screen = "home";
  render(
    homeScreen({
      prefs,
      stats: getSummaryStats(),
      themeMenuOpen: state.themeMenuOpen,
      pendingRoom: state.pendingRoom,
    })
  );
  el("createCard").onclick = goCreate;
  el("joinCard").onclick = () => goJoin("");
  el("soloBtn").onclick = goSolo;
  const inviteBtn = el("acceptInviteBtn");
  if (inviteBtn) {
    inviteBtn.onclick = () => {
      const code = state.pendingRoom;
      state.pendingRoom = "";
      goJoin(code, true);
    };
  }
  const info = el("netInfoBtn");
  if (info) {
    info.onclick = () =>
      toast(
        "TypeDuel connects browsers directly over WebRTC P2P. Campus or corporate firewalls can block direct links — mobile hotspots work great."
      );
  }
}

// ---------------- Solo Arena ----------------
function goSolo() {
  clearTimers();
  teardownNet();
  setFocusMode(false);
  if (state.race) state.race.destroy();
  state.race = null;
  state.solo = true;
  state.screen = "solo";
  renderSolo();
}

function renderSolo() {
  state.screen = "solo";
  render(
    soloScreen({
      mode: state.mode,
      options: state.options,
      botLevel: prefs.botLevel,
      prefs,
      themeMenuOpen: state.themeMenuOpen,
    })
  );
  el("soloBackBtn").onclick = goHome;
  el("soloStartBtn").onclick = () => startRace({ solo: true });
  wireModeChips({
    onMode: (m) => {
      state.mode = m;
      renderSolo();
    },
    onOption: (key, val) => {
      state.options = normalizeOptions({ ...state.options, [key]: val });
      renderSolo();
    },
  });
  document.querySelectorAll("[data-bot]").forEach((btn) => {
    btn.onclick = () => {
      prefs.botLevel = btn.dataset.bot;
      savePrefs({ botLevel: prefs.botLevel });
      renderSolo();
    };
  });
}

function wireModeChips({ onMode, onOption }) {
  document.querySelectorAll(".mode-chip").forEach((chip) => {
    chip.onclick = () => {
      const m = chip.dataset.mode;
      if (!MODES[m] || m === state.mode) return;
      onMode(m);
    };
  });
  document.querySelectorAll(".seg-btn[data-opt]").forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.opt;
      const val = btn.dataset.val;
      if (btn.disabled) return;
      onOption(key, val);
    };
  });
}

// ---------------- Create (host) ----------------
async function goCreate() {
  clearTimers();
  teardownNet();
  setFocusMode(false);
  state.isHost = true;
  state.solo = false;
  state.foeName = "Opponent";
  state.code = "";
  state.screen = "lobby";
  renderLobby("", false);
  toast("Creating room…");

  state.net = createNet();
  wireNetHandlers();
  const net = state.net;

  try {
    const code = await net.host();
    if (state.net !== net) return;
    state.code = code;
    renderLobby(code, state.foeConnected);
  } catch (err) {
    if (state.net !== net) return;
    toast(err.message || "Could not create room");
    goHome();
  }
}

// ---------------- Join (guest) ----------------
function goJoin(prefill = "", autoConnect = false) {
  clearTimers();
  teardownNet();
  setFocusMode(false);
  state.screen = "join";
  renderJoin(prefill);
  if (autoConnect && prefill.length >= 4) {
    setTimeout(() => el("connectBtn")?.click(), 80);
  }
}

function renderJoin(initialCode = "") {
  render(joinScreen({ prefs, themeMenuOpen: state.themeMenuOpen, initialCode }));
  el("backBtn").onclick = goHome;
  const input = el("codeInput");
  const connectBtn = el("connectBtn");

  input.addEventListener("input", () => {
    input.value = sanitizeRoomCode(input.value);
  });

  const connect = async () => {
    if (connectBtn.disabled) return;
    const code = sanitizeRoomCode(input.value);
    if (code.length < 4) return toast("Enter a valid 6-character code");
    connectBtn.disabled = true;
    connectBtn.textContent = "Connecting…";
    state.isHost = false;
    state.solo = false;
    state.foeName = "Host";

    state.net = createNet();
    wireNetHandlers();
    const net = state.net;
    try {
      await net.join(code);
      if (state.net !== net) return;
      state.code = code;
      state.foeConnected = true;
      state.screen = "lobby";
      renderLobby(code, true);
      net.send({ type: "ready", name: prefs.name });
      // Clear URL ?room= so refreshes don't keep prompting
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("room");
        window.history.replaceState({}, "", cleanUrl);
      } catch {}
    } catch (err) {
      if (state.net !== net) return;
      toast(err.message || "Connection failed");
      teardownNet();
      connectBtn.disabled = false;
      connectBtn.textContent = "Connect";
    }
  };

  connectBtn.onclick = connect;
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") connect();
  });
  input.focus();
}

// ---------------- Networking ----------------
function wireNetHandlers() {
  const net = state.net;

  net.onPing((rtt) => {
    state.ping = rtt;
    const badge = el("pingBadge");
    if (badge) {
      badge.hidden = false;
      badge.textContent = `${rtt} ms`;
      badge.className = `ping-pill ${rtt < 70 ? "good" : rtt < 150 ? "warn" : "bad"}`;
    }
  });

  net.onConnect(() => {
    state.foeConnected = true;
    if (state.isHost) {
      net.send({ type: "hello", name: prefs.name });
      net.send({ type: "config", mode: state.mode, options: state.options });
      if (state.screen === "lobby") renderLobby(state.code, true);
      toast("Opponent connected");
    }
  });

  net.onMessage((msg) => {
    switch (msg.type) {
      case "ready":
        state.foeConnected = true;
        if (msg.name) state.foeName = sanitizeName(msg.name, "Opponent");
        if (state.isHost) {
          net.send({ type: "hello", name: prefs.name });
          net.send({ type: "config", mode: state.mode, options: state.options });
          if (state.screen === "lobby") renderLobby(state.code, true);
        }
        break;
      case "hello":
        if (msg.name) {
          state.foeName = sanitizeName(msg.name, "Opponent");
          if (state.screen === "lobby") renderLobby(state.code, state.foeConnected);
        }
        break;
      case "config":
        if (!state.isHost) {
          if (MODES[msg.mode]) state.mode = msg.mode;
          if (msg.options) state.options = normalizeOptions(msg.options);
          if (state.screen === "lobby" && state.code) renderLobby(state.code, true);
        }
        break;
      case "start": {
        resetRoundState();
        state.mode = MODES[msg.mode] ? msg.mode : "classic";
        state.options = normalizeOptions(msg.options);
        state.seed = msg.seed;
        const cfg = getModeConfig(state.mode, state.options);
        state.text = state.mode === "falling" ? "" : generate(msg.seed, msg.count || cfg.words, state.options.pack);
        launchRace({ solo: false });
        break;
      }
      case "progress":
        updateFoe(msg.progress ?? 0, msg.wpm, msg.cleared, msg.lives);
        break;
      case "finish":
        state.foe = {
          wpm: msg.wpm ?? 0,
          rawWpm: msg.rawWpm ?? msg.wpm ?? 0,
          acc: msg.acc ?? 100,
          time: msg.time ?? "0.0",
          cleared: msg.cleared ?? 0,
          maxCombo: msg.maxCombo ?? 0,
          progress: msg.progress ?? 0,
          survived: Boolean(msg.survived),
          consistency: msg.consistency ?? 100,
          samples: Array.isArray(msg.samples) ? msg.samples.slice(0, 120) : [],
        };
        state.foeDone = true;
        updateFoe(msg.progress ?? 0, msg.wpm, msg.cleared, msg.lives);
        maybeShowResult();
        break;
      case "react":
        if (REACTIONS.includes(msg.text)) {
          toast(`${state.foeName}: ${msg.text}`);
        }
        break;
      case "rematch":
        if (state.isHost) startRace({ solo: false });
        else toast(`${state.foeName} wants a rematch!`);
        break;
    }
  });

  net.onClose(() => {
    state.foeConnected = false;
    state.ping = null;
    if (state.screen === "race" || state.countdown || state.race) {
      clearTimers();
      setFocusMode(false);
      state.forfeited = true;
      state.foeDone = true;
      state.foe = state.foe || { wpm: 0, acc: 100, time: "—", cleared: 0, forfeited: true };
      state.foe.forfeited = true;
      if (!state.youDone) {
        const m = state.race?.metrics();
        state.you = {
          wpm: m?.wpm ?? 0,
          rawWpm: m?.rawWpm ?? 0,
          acc: m?.acc ?? 100,
          time: m?.time ?? "0.0",
          cleared: m?.cleared ?? 0,
          maxCombo: m?.maxCombo ?? 0,
          progress: m?.progress ?? 0,
          survived: Boolean(m?.survived),
          consistency: m?.consistency ?? 100,
          samples: m?.samples ?? [],
        };
        state.youDone = true;
      }
      toast(`${state.foeName} left the duel`);
      showResult();
    } else if (state.screen === "lobby") {
      toast("Opponent disconnected");
      if (state.isHost) renderLobby(state.code, false);
      else goHome();
    } else if (state.screen === "result") {
      toast("Opponent left");
      const rematch = el("rematchBtn");
      if (rematch) rematch.disabled = true;
    }
  });

  net.onError((m) => toast(m));
}

function renderLobby(code, foeConnected) {
  state.screen = "lobby";
  render(
    lobbyScreen({
      code,
      isHost: state.isHost,
      foeConnected,
      foeName: state.foeName,
      mode: state.mode,
      options: state.options,
      prefs,
      themeMenuOpen: state.themeMenuOpen,
      ping: state.ping,
    })
  );

  el("leaveBtn").onclick = goHome;
  const copy = el("copyBtn");
  if (copy) copy.onclick = () => copyText(code, "Room code copied");
  const copyLink = el("copyLinkBtn");
  if (copyLink) {
    copyLink.onclick = () => {
      const link = new URL(window.location.href);
      link.searchParams.set("room", code);
      copyText(link.toString(), "Invite link copied");
    };
  }

  const startBtn = el("startBtn");
  if (startBtn) startBtn.onclick = () => startRace({ solo: false });

  if (state.isHost) {
    wireModeChips({
      onMode: (m) => {
        state.mode = m;
        state.net?.send({ type: "config", mode: state.mode, options: state.options });
        renderLobby(code, foeConnected);
      },
      onOption: (key, val) => {
        state.options = normalizeOptions({ ...state.options, [key]: val });
        state.net?.send({ type: "config", mode: state.mode, options: state.options });
        renderLobby(code, foeConnected);
      },
    });
  }
}

// ---------------- Ghost Bot (solo passage races) ----------------
function activeBotSpec() {
  if (!state.solo || state.mode === "falling") return null;
  const level = BOT_LEVELS.find((b) => b.id === prefs.botLevel);
  return level && level.wpm > 0 ? level : null;
}

function startBot(spec, cfg) {
  if (!spec) return;
  const startMs = performance.now();
  const samples = [];
  let lastSampleSec = 0;
  const totalChars = state.text.length || 200;
  const baseCps = (spec.wpm * 5) / 60;
  let botChars = 0;

  state.botTimer = setInterval(() => {
    const elapsedMs = performance.now() - startMs;
    const elapsedSec = elapsedMs / 1000;
    // Slight natural typing variance
    const jitter = 0.85 + Math.sin(elapsedSec * 1.9 + (state.seed % 7)) * 0.14 + Math.random() * 0.08;
    botChars += baseCps * 0.15 * jitter;
    const liveWpm = Math.max(10, Math.round((botChars / 5) / Math.max(elapsedSec / 60, 1 / 60)));
    const progress = cfg.timeLimit
      ? Math.min(elapsedMs / (cfg.timeLimit * 1000), 1)
      : Math.min(botChars / totalChars, 1);

    updateFoe(progress, liveWpm);

    if (Math.floor(elapsedSec) > lastSampleSec) {
      lastSampleSec = Math.floor(elapsedSec);
      samples.push({ t: Number(elapsedSec.toFixed(1)), wpm: liveWpm, raw: liveWpm });
    }

    const doneByTime = cfg.timeLimit && elapsedMs >= cfg.timeLimit * 1000;
    const doneByChars = !cfg.timeLimit && botChars >= totalChars;
    if (doneByTime || doneByChars) {
      clearInterval(state.botTimer);
      state.botTimer = null;
      state.foe = {
        wpm: liveWpm,
        rawWpm: liveWpm,
        acc: state.mode === "accuracy" ? 100 : 97 + (state.seed % 3),
        time: elapsedSec.toFixed(1),
        progress: 1,
        survived: true,
        correctChars: Math.round(Math.min(botChars, totalChars)),
        consistency: 92,
        samples,
      };
      state.foeDone = true;
      updateFoe(1, liveWpm);
      maybeShowResult();
    }
  }, 150);
}

// ---------------- Race orchestration ----------------
function startRace({ solo }) {
  clearTimers();
  setFocusMode(false);
  if (state.race) state.race.destroy();
  state.race = null;
  resetRoundState();
  state.solo = solo;
  state.options = normalizeOptions(state.options);
  const cfg = getModeConfig(state.mode, state.options);
  state.seed = makeSeed();
  state.text = state.mode === "falling" ? "" : generate(state.seed, cfg.words, state.options.pack);

  if (!solo && state.net) {
    state.net.send({
      type: "start",
      seed: state.seed,
      count: cfg.words,
      mode: state.mode,
      options: state.options,
    });
  }
  launchRace({ solo });
}

function launchRace({ solo }) {
  state.screen = "race";
  const cfg = getModeConfig(state.mode, state.options);
  const bot = activeBotSpec();
  const displayFoeName = solo && bot ? `Bot · ${bot.label}` : state.foeName;

  if (state.mode === "falling") {
    render(
      fallingScreen({
        solo,
        mode: state.mode,
        options: state.options,
        foeName: displayFoeName,
        prefs,
        themeMenuOpen: state.themeMenuOpen,
        ping: state.ping,
      })
    );
  } else {
    render(
      raceScreen({
        text: state.text,
        solo,
        hasBot: Boolean(bot),
        mode: state.mode,
        options: state.options,
        timeLimit: cfg.timeLimit,
        foeName: displayFoeName,
        prefs,
        themeMenuOpen: state.themeMenuOpen,
        ping: state.ping,
      })
    );
  }

  const restartBtn = el("restartBtn");
  if (restartBtn) restartBtn.onclick = () => startRace({ solo: true });
  const leaveBtn = el("raceLeaveBtn");
  if (leaveBtn) leaveBtn.onclick = () => (solo ? goSolo() : goHome());

  const cd = el("countdown");
  let n = 3;
  cd.querySelector(".num").textContent = n;
  playCountdown(n);

  state.countdown = setInterval(() => {
    n--;
    if (n <= 0) {
      clearInterval(state.countdown);
      state.countdown = null;
      cd.style.display = "none";
      playCountdown("go");
      if (state.mode === "falling") beginFalling();
      else beginTyping(bot, cfg);
    } else {
      playCountdown(n);
      const num = cd.querySelector(".num");
      num.textContent = n;
      num.style.animation = "none";
      void num.offsetWidth;
      num.style.animation = "pop 0.9s cubic-bezier(0.16, 1, 0.3, 1)";
    }
  }, 850);
}

function makeProgressSender() {
  let lastSent = 0;
  return (payload) => {
    if (state.solo || !state.net) return;
    const now = performance.now();
    if (now - lastSent > 100) {
      lastSent = now;
      state.net.send({ type: "progress", ...payload });
    }
  };
}

function updateLeadBadge() {
  const badge = el("leadBadge");
  if (!badge) return;
  const diff =
    state.mode === "falling"
      ? state.lastProgress.you - state.lastProgress.foe
      : state.lastProgress.youWpm - state.lastProgress.foeWpm;
  if (Math.abs(diff) < 1 && state.mode !== "falling") {
    badge.textContent = "EVEN";
    badge.className = "lead-badge";
  } else if (diff > 0) {
    badge.textContent = state.mode === "falling" ? "AHEAD" : `+${Math.round(diff)} WPM`;
    badge.className = "lead-badge ahead";
  } else if (diff < 0) {
    badge.textContent = state.mode === "falling" ? "BEHIND" : `${Math.round(diff)} WPM`;
    badge.className = "lead-badge behind";
  } else {
    badge.textContent = "EVEN";
    badge.className = "lead-badge";
  }
}

function updateYouBar(progress, labelText, wpm = 0) {
  const pct = Math.min(Math.max(progress * 100, 0), 100);
  const fill = el("youFill");
  const pip = el("youPip");
  const metric = el("youMetric");
  if (fill) fill.style.width = `${pct}%`;
  if (pip) pip.style.left = `${pct}%`;
  if (metric) metric.textContent = labelText;
  state.lastProgress.you = progress;
  state.lastProgress.youWpm = wpm;
  updateLeadBadge();
}

function updateFoe(progress, wpm, cleared, lives) {
  const pct = Math.min(Math.max(progress * 100, 0), 100);
  const fill = el("foeFill");
  const pip = el("foePip");
  const metric = el("foeMetric");
  if (fill) fill.style.width = `${pct}%`;
  if (pip) pip.style.left = `${pct}%`;
  if (metric) {
    if (state.mode === "falling" && cleared != null) {
      metric.textContent = lives != null ? `${cleared} clr · ${lives}♥` : `${cleared} cleared`;
    } else if (wpm != null) {
      metric.textContent = `${wpm} wpm`;
    }
  }
  state.lastProgress.foe = progress;
  if (wpm != null) state.lastProgress.foeWpm = wpm;
  updateLeadBadge();
}

function flashStageMiss() {
  const stage = el("typeStage");
  if (!stage) return;
  stage.classList.remove("shake", "miss-flash");
  void stage.offsetWidth;
  stage.classList.add("shake", "miss-flash");
  setTimeout(() => stage.classList.remove("miss-flash"), 280);
}

function spawnBurst(fieldEl, x, y) {
  if (!fieldEl || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  for (let i = 0; i < 7; i++) {
    const p = document.createElement("span");
    p.className = "fall-burst";
    const angle = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
    const dist = 26 + Math.random() * 28;
    p.style.left = `${x + 28}px`;
    p.style.top = `${y + 14}px`;
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    fieldEl.appendChild(p);
    setTimeout(() => p.remove(), 440);
  }
}

function updateHearts(lives) {
  const container = el("livesHearts");
  if (!container) return;
  const items = container.querySelectorAll(".heart");
  items.forEach((node, i) => {
    node.classList.toggle("on", i < lives);
    node.classList.toggle("off", i >= lives);
  });
}

function beginTyping(bot, cfg) {
  const wordsEl = el("words");
  const hidden = el("hiddenInput");
  const caret = el("smoothCaret");
  const capsBanner = el("capsBanner");
  const blurOverlay = el("blurOverlay");
  const sendProgress = makeProgressSender();

  if (blurOverlay) {
    blurOverlay.onclick = () => hidden.focus();
  }

  state.race = createRace({
    text: state.text,
    wordsEl,
    hiddenInput: hidden,
    timeLimit: cfg.timeLimit,
    hardMode: cfg.hardMode,
    onCaret: ({ x, y, height }) => {
      if (!caret) return;
      caret.style.transform = `translate3d(${x}px, ${y + Math.round(height * 0.12)}px, 0)`;
      caret.style.height = `${Math.round(height * 0.76)}px`;
    },
    onCapsLock: (on) => {
      if (capsBanner) capsBanner.hidden = !on;
    },
    onFocusChange: (focused) => {
      if (blurOverlay) blurOverlay.hidden = focused;
    },
    onKey: ({ kind }) => {
      setFocusMode(true);
      playKey(kind);
      if (kind === "incorrect") flashStageMiss();
    },
    onProgress: (m) => {
      const wpmEl = el("wpmVal");
      const accEl = el("accVal");
      const timeEl = el("timeVal");
      const leftEl = el("leftVal");
      const leftStat = el("leftStat");
      if (wpmEl) wpmEl.textContent = m.wpm;
      if (accEl) accEl.textContent = m.acc;
      if (timeEl) timeEl.textContent = m.time;
      if (leftEl && m.remaining != null) {
        const secs = Math.ceil(m.remaining);
        leftEl.textContent = secs;
        leftStat?.classList.toggle("urgent", secs <= 5 && secs > 0);
      }
      updateYouBar(m.progress, `${m.wpm} wpm`, m.wpm);
      sendProgress({ progress: m.progress, wpm: m.wpm });
    },
    onFinish: (m) => {
      setFocusMode(false);
      state.you = {
        wpm: m.wpm,
        rawWpm: m.rawWpm,
        acc: m.acc,
        time: m.time,
        progress: m.progress,
        correctChars: m.correctChars,
        incorrectChars: m.incorrectChars,
        mistakes: m.mistakes,
        survived: m.survived,
        consistency: m.consistency,
        samples: m.samples,
      };
      state.youDone = true;
      if (!state.solo && state.net) {
        // Send TRUE progress (do NOT fake 100% if player died in Accuracy mode!)
        state.net.send({ type: "progress", progress: m.progress, wpm: m.wpm });
        state.net.send({ type: "finish", ...state.you });
      }
      maybeShowResult();
    },
  });

  state.race.start();
  if (bot) startBot(bot, cfg);
}

function beginFalling() {
  const fieldEl = el("fallField");
  const hidden = el("hiddenInput");
  const typedEl = el("fallTyped");
  const blurOverlay = el("blurOverlay");
  const sendProgress = makeProgressSender();

  if (blurOverlay) blurOverlay.onclick = () => hidden.focus();

  state.race = createFalling({
    seed: state.seed,
    fieldEl,
    hiddenInput: hidden,
    typedEl,
    pack: state.options.pack,
    onFocusChange: (focused) => {
      if (blurOverlay) blurOverlay.hidden = focused;
    },
    onClear: ({ combo, x, y }) => {
      setFocusMode(true);
      playClear(combo);
      spawnBurst(fieldEl, x, y);
    },
    onMiss: ({ lives }) => {
      playMiss();
      updateHearts(lives);
      flashStageMiss();
    },
    onMistake: () => {
      playKey("incorrect");
    },
    onProgress: (m) => {
      updateYouBar(m.progress, `${m.cleared} clr · ${m.lives}♥`, m.wpm);
      updateHearts(m.lives);
      sendProgress({ progress: m.progress, wpm: m.wpm, cleared: m.cleared, lives: m.lives });
    },
    onFinish: (m) => {
      setFocusMode(false);
      state.you = {
        wpm: m.wpm,
        rawWpm: m.wpm,
        acc: 100,
        time: m.time,
        cleared: m.cleared,
        maxCombo: m.maxCombo,
        lives: 0,
        progress: m.progress,
        consistency: m.consistency,
        samples: m.samples,
      };
      state.youDone = true;
      if (!state.solo && state.net) {
        state.net.send({ type: "progress", progress: m.progress, wpm: m.wpm, cleared: m.cleared, lives: 0 });
        state.net.send({ type: "finish", ...state.you });
      }
      maybeShowResult();
    },
  });
  state.race.start();
}

// ---------------- Results ----------------
function maybeShowResult() {
  const bot = activeBotSpec();
  if (state.solo && !bot) {
    if (state.youDone) showResult();
    return;
  }
  if (state.youDone && state.foeDone) {
    showResult();
  } else if (state.youDone) {
    showWaiting(bot ? `Bot · ${bot.label}` : state.foeName);
  }
}

function showWaiting(who) {
  setFocusMode(false);
  if (state.race) state.race.destroy();
  const stage = el("typeStage");
  if (!stage || el("waitOverlay")) return;
  const ov = document.createElement("div");
  ov.className = "countdown";
  ov.id = "waitOverlay";
  ov.innerHTML = `
    <div style="text-align:center;padding:20px">
      <div style="font-size:40px;font-weight:700">${state.mode === "accuracy" && !state.you?.survived ? "Eliminated!" : "Finished!"}</div>
      <div class="dots-wait" style="margin-top:10px;color:var(--text-dim)">Waiting for ${escapeHtml(who)}</div>
    </div>`;
  stage.appendChild(ov);
}

let lastResultMeta = null;

function showResult() {
  clearTimers();
  setFocusMode(false);
  if (state.race) state.race.destroy();
  state.race = null;

  const bot = activeBotSpec();
  const you = state.you || { wpm: 0, rawWpm: 0, acc: 100, time: "0.0", cleared: 0, maxCombo: 0, samples: [] };
  const foe = state.foe || { wpm: 0, rawWpm: 0, acc: 100, time: "0.0", cleared: 0, maxCombo: 0, samples: [] };

  const hasBot = Boolean(bot);
  const outcome = state.solo && !hasBot ? "solo" : decideOutcome(you, foe, state.mode);

  const pb = recordPB(pbKey(state.mode, state.options), you, state.mode);
  const detail =
    state.mode === "classic"
      ? `${state.options.wordCount}w`
      : state.mode === "sprint"
      ? `${state.options.duration}s`
      : state.options.pack;
  const history = addHistory({
    mode: state.mode,
    detail,
    outcome,
    wpm: you.wpm,
    acc: you.acc,
    cleared: you.cleared,
    foeWpm: hasBot || !state.solo ? foe.wpm : null,
    solo: state.solo && !hasBot,
  });

  lastResultMeta = {
    outcome,
    solo: state.solo && !hasBot,
    hasBot,
    forfeited: state.forfeited,
    you,
    foe,
    foeName: state.solo && hasBot ? `Bot · ${bot.label}` : state.foeName,
    isNewPB: pb.isNewPB,
    history,
  };

  playFinish(outcome);
  if (outcome === "win" || pb.isNewPB) launchConfetti();

  state.screen = "result";
  renderResult();
}

function renderResult() {
  if (!lastResultMeta) return goHome();
  render(
    resultScreen({
      ...lastResultMeta,
      mode: state.mode,
      options: state.options,
      prefs,
      themeMenuOpen: state.themeMenuOpen,
      ping: state.ping,
      history: loadHistory(),
    })
  );

  el("homeBtn").onclick = goHome;
  const shareBtn = el("shareBtn");
  if (shareBtn) {
    shareBtn.onclick = () => {
      const summary = formatShareSummary({
        mode: state.mode,
        options: state.options,
        outcome: lastResultMeta.outcome,
        you: lastResultMeta.you,
        foe: lastResultMeta.foe,
        solo: lastResultMeta.solo,
      });
      copyText(summary, "Result copied to clipboard");
    };
  }

  const rematch = el("rematchBtn");
  if (rematch) {
    if (!state.solo && !state.foeConnected) rematch.disabled = true;
    rematch.onclick = () => {
      if (state.solo) return startRace({ solo: true });
      if (state.isHost) startRace({ solo: false });
      else {
        state.net?.send({ type: "rematch" });
        toast("Rematch requested — waiting for host");
      }
    };
  }

  document.querySelectorAll(".react-btn").forEach((btn) => {
    btn.onclick = () => {
      const text = btn.dataset.react;
      state.net?.send({ type: "react", text });
      toast(`You: ${text}`);
    };
  });
}

// ---------------- Global shortcuts & card hover glow ----------------
document.addEventListener("keydown", (e) => {
  if (state.screen === "race") {
    if (e.key === "Escape" && state.mode !== "falling") {
      e.preventDefault();
      state.solo ? goSolo() : goHome();
    } else if (e.key === "Tab" && state.solo) {
      e.preventDefault();
      startRace({ solo: true });
    }
  } else if (state.screen === "result") {
    if (e.key === "Tab" && state.solo) {
      e.preventDefault();
      startRace({ solo: true });
    } else if (e.key === "Escape") {
      e.preventDefault();
      goHome();
    }
  }
});

document.addEventListener("mousemove", (e) => {
  document.querySelectorAll(".card").forEach((card) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
});

// Boot
goHome();
