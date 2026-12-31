// Pure rendering helpers for TypeDuel.
// Restraint-first editorial UI: crisp typography, neutral hairline borders, single accent.

import {
  MODES,
  MODE_ORDER,
  WORD_PACKS,
  CLASSIC_COUNTS,
  SPRINT_DURATIONS,
  BOT_LEVELS,
  normalizeOptions,
  escapeHtml,
} from "./rules.js";
import { THEMES } from "./storage.js";

export { MODES, MODE_ORDER };
export const el = (id) => document.getElementById(id);
export const app = () => document.getElementById("app");

export const REACTIONS = ["GG", "Nice run", "Close one", "Rematch?"];

const icon = {
  mark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M5 7h14M12 7v11"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-6.8-4.3-9.2-8.2C.6 8.6 2.6 4.7 6.5 4.7c2.1 0 3.7 1.1 5.5 3 1.8-1.9 3.4-3 5.5-3 3.9 0 5.9 3.9 3.7 7.6-2.4 3.9-9.2 8.2-9.2 8.2z"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/></svg>`,
};

function modeLabel(mode, options) {
  const opts = normalizeOptions(options);
  if (mode === "sprint") return `Sprint ${opts.duration}s`;
  if (mode === "classic") return `Classic · ${opts.wordCount}w`;
  if (mode === "accuracy") return `Accuracy`;
  return `Falling Words`;
}

function renderTopBar({ prefs, themeMenuOpen = false, ping = null, showHome = true } = {}) {
  const caretLabel = prefs.caret === "bar" ? "|" : prefs.caret === "block" ? "█" : "_";
  const pingClass = ping == null ? "" : ping < 70 ? "good" : ping < 150 ? "warn" : "bad";
  const pingBadge =
    ping != null
      ? `<span class="ping-text ${pingClass}" id="pingBadge" title="Peer-to-peer latency">${ping}ms</span>`
      : `<span class="ping-text" id="pingBadge" hidden></span>`;

  return `
  <header class="topbar">
    <button class="brand" id="brandHomeBtn" ${showHome ? "" : "disabled"} aria-label="typeduel home">
      <span class="brand-mark">${icon.mark}</span>
      <span class="brand-name">typeduel</span>
    </button>
    <nav class="topbar-nav" aria-label="Controls">
      ${pingBadge}
      <button class="nav-btn" id="nameEditBtn" title="Display name">${escapeHtml(prefs.name)}</button>
      <span class="nav-sep" aria-hidden="true"></span>
      <button class="nav-icon" id="caretToggleBtn" title="Caret style: ${prefs.caret}" aria-label="Cycle caret style">
        <span class="caret-glyph">${caretLabel}</span>
      </button>
      <button class="nav-icon" id="soundToggleBtn" title="${prefs.sound ? "Mute sound" : "Enable sound"}" aria-label="${prefs.sound ? "Mute sound" : "Enable sound"}">
        ${prefs.sound ? icon.soundOn : icon.soundOff}
      </button>
      <div class="theme-wrap">
        <button class="nav-icon" id="themeBtn" title="Theme: ${escapeHtml(prefs.theme)}" aria-label="Switch theme" aria-expanded="${themeMenuOpen}">
          ${icon.palette}
        </button>
        ${
          themeMenuOpen
            ? `<div class="theme-pop" role="menu">
                ${THEMES.map(
                  (t) => `
                  <button class="theme-opt ${t.id === prefs.theme ? "active" : ""}" data-theme="${t.id}" role="menuitem">
                    <span class="swatch-pair">
                      <i style="background:${t.swatch[0]}"></i>
                      <i style="background:${t.swatch[1]}"></i>
                    </span>
                    <span>${t.label}</span>
                  </button>`
                ).join("")}
              </div>`
            : ""
        }
      </div>
    </nav>
  </header>`;
}

export function homeScreen({ prefs, stats, themeMenuOpen, pendingRoom }) {
  const statsLine =
    stats && stats.games > 0
      ? `<div class="meta-line">
          <span>Best <strong>${stats.topWpm}</strong> wpm</span>
          <span class="sep">·</span>
          <span><strong>${stats.games}</strong> races</span>
          ${stats.wins > 0 ? `<span class="sep">·</span><span><strong>${stats.wins}</strong> won</span>` : ""}
        </div>`
      : "";

  const inviteRow = pendingRoom
    ? `<button class="invite-row" id="acceptInviteBtn" type="button">
        <span>Room invite <strong class="mono">${escapeHtml(pendingRoom)}</strong></span>
        <span class="invite-go">Join room</span>
      </button>`
    : "";

  return `
  <div class="shell">
    ${renderTopBar({ prefs, themeMenuOpen, showHome: false })}

    <main class="home-main">
      <div class="home-intro">
        <h1>Head-to-head typing races.</h1>
        <p>Direct browser-to-browser multiplayer over WebRTC. Same seeded passage, net WPM scoring, no accounts.</p>
        ${statsLine}
      </div>

      ${inviteRow}

      <div class="entry-grid">
        <button class="entry-panel primary" id="createCard" type="button">
          <div class="entry-kicker">Multiplayer</div>
          <div class="entry-title">Create room</div>
          <div class="entry-desc">Generate a 6-character code and invite link. Choose mode, length, and word pack.</div>
          <div class="entry-foot">Start lobby <span aria-hidden="true">→</span></div>
        </button>

        <button class="entry-panel" id="joinCard" type="button">
          <div class="entry-kicker">Multiplayer</div>
          <div class="entry-title">Join room</div>
          <div class="entry-desc">Enter an opponent's room code or follow a shared link to enter their lobby.</div>
          <div class="entry-foot">Enter code <span aria-hidden="true">→</span></div>
        </button>
      </div>

      <div class="solo-strip">
        <div class="solo-copy">
          <strong>Solo practice</strong>
          <span>Run any mode offline against the clock or a ghost bot (45–135 wpm).</span>
        </div>
        <button class="btn btn-secondary" id="soloBtn" type="button">Open practice</button>
      </div>

      <footer class="home-foot">
        <span>Peer-to-peer WebRTC — works best on home Wi-Fi or mobile data.</span>
        <button class="text-link" id="netInfoBtn" type="button">Network notes</button>
      </footer>
    </main>
  </div>`;
}

export function joinScreen({ prefs, themeMenuOpen, initialCode = "" }) {
  return `
  <div class="shell narrow">
    ${renderTopBar({ prefs, themeMenuOpen })}
    <div class="panel">
      <div class="panel-label">Join multiplayer room</div>
      <h2 class="panel-title">Enter room code</h2>
      <p class="panel-desc">6 characters, case-insensitive. Ambiguous letters (0, O, 1, I) are excluded.</p>
      <div class="field">
        <input
          class="code-input"
          id="codeInput"
          maxlength="6"
          value="${escapeHtml(initialCode)}"
          placeholder="K7M4P9"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
        />
      </div>
      <div class="panel-actions">
        <button class="btn btn-ghost" id="backBtn" type="button">${icon.back}<span>Back</span></button>
        <button class="btn btn-primary" id="connectBtn" type="button">Connect</button>
      </div>
    </div>
  </div>`;
}

function renderModePicker({ mode, options, disabled = false }) {
  const opts = normalizeOptions(options);

  const subLength =
    mode === "classic"
      ? `<div class="opt-group">
          <span class="opt-label">Words</span>
          <div class="seg">
            ${CLASSIC_COUNTS.map(
              (c) =>
                `<button class="seg-btn ${opts.wordCount === c ? "active" : ""}" data-opt="wordCount" data-val="${c}" ${disabled ? "disabled" : ""} type="button">${c}</button>`
            ).join("")}
          </div>
        </div>`
      : mode === "sprint"
      ? `<div class="opt-group">
          <span class="opt-label">Duration</span>
          <div class="seg">
            ${SPRINT_DURATIONS.map(
              (d) =>
                `<button class="seg-btn ${opts.duration === d ? "active" : ""}" data-opt="duration" data-val="${d}" ${disabled ? "disabled" : ""} type="button">${d}s</button>`
            ).join("")}
          </div>
        </div>`
      : "";

  return `
    <div class="section-row">
      <span class="panel-label">Mode</span>
      <div class="seg wrap">
        ${MODE_ORDER.map(
          (k) =>
            `<button class="seg-btn ${k === mode ? "active" : ""}" data-mode="${k}" ${disabled ? "disabled" : ""} type="button">${MODES[k].label}</button>`
        ).join("")}
      </div>
    </div>
    <p class="mode-summary">${escapeHtml(MODES[mode]?.desc || "")}</p>

    <div class="opt-bar">
      ${subLength}
      <div class="opt-group">
        <span class="opt-label">Word pack</span>
        <div class="seg">
          ${Object.entries(WORD_PACKS)
            .map(
              ([id, label]) =>
                `<button class="seg-btn ${opts.pack === id ? "active" : ""}" data-opt="pack" data-val="${id}" ${disabled ? "disabled" : ""} type="button">${label}</button>`
            )
            .join("")}
        </div>
      </div>
    </div>`;
}

export function lobbyScreen({
  code,
  isHost,
  foeConnected,
  foeName = "Opponent",
  mode = "classic",
  options,
  prefs,
  themeMenuOpen,
  ping,
}) {
  return `
  <div class="shell medium">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}
    <div class="panel">
      <div class="code-row">
        <div>
          <div class="panel-label">Room code</div>
          <div class="code-display">${escapeHtml(code || "······")}</div>
        </div>
        <div class="code-btns">
          <button class="btn btn-secondary btn-sm" id="copyBtn" type="button" ${code ? "" : "disabled"}>${icon.copy}<span>Copy code</span></button>
          <button class="btn btn-secondary btn-sm" id="copyLinkBtn" type="button" ${code ? "" : "disabled"}>${icon.link}<span>Copy link</span></button>
        </div>
      </div>

      <div class="divider"></div>

      ${renderModePicker({ mode, options, disabled: !isHost })}
      ${isHost ? "" : `<p class="subtle-note">Host selects mode and word pack.</p>`}

      <div class="divider"></div>

      <div class="panel-label" style="margin-bottom:10px">Players</div>
      <div class="roster">
        <div class="roster-row">
          <span class="roster-dot you"></span>
          <span class="roster-name">${escapeHtml(prefs.name)}</span>
          <span class="roster-role">${isHost ? "Host" : "Guest"}</span>
          <span class="roster-state ok">Ready</span>
        </div>
        <div class="roster-row">
          <span class="roster-dot ${foeConnected ? "foe" : ""}"></span>
          <span class="roster-name ${foeConnected ? "" : "muted"}">${foeConnected ? escapeHtml(foeName) : "Waiting for opponent…"}</span>
          <span class="roster-role">${isHost ? "Guest" : "Host"}</span>
          <span class="roster-state ${foeConnected ? "ok" : ""}">${foeConnected ? "Connected" : "Pending"}</span>
        </div>
      </div>

      <div class="panel-actions split">
        <button class="btn btn-ghost" id="leaveBtn" type="button">${icon.back}<span>Leave</span></button>
        ${
          isHost
            ? `<button class="btn btn-primary" id="startBtn" type="button" ${foeConnected ? "" : "disabled"}>Start match</button>`
            : `<span class="subtle-note">Waiting for host to start…</span>`
        }
      </div>
    </div>
  </div>`;
}

export function soloScreen({ mode = "classic", options, botLevel = "steady", prefs, themeMenuOpen }) {
  return `
  <div class="shell medium">
    ${renderTopBar({ prefs, themeMenuOpen })}
    <div class="panel">
      <div class="panel-label">Practice</div>
      <h2 class="panel-title">Solo configuration</h2>
      <div class="divider"></div>

      ${renderModePicker({ mode, options, disabled: false })}

      ${
        mode === "falling"
          ? ""
          : `<div class="opt-group" style="margin-top:16px">
              <span class="opt-label">Ghost bot</span>
              <div class="seg wrap">
                ${BOT_LEVELS.map(
                  (b) =>
                    `<button class="seg-btn ${botLevel === b.id ? "active" : ""}" data-bot="${b.id}" type="button">${b.label}</button>`
                ).join("")}
              </div>
            </div>`
      }

      <div class="panel-actions split" style="margin-top:28px">
        <button class="btn btn-ghost" id="soloBackBtn" type="button">${icon.back}<span>Back</span></button>
        <button class="btn btn-primary" id="soloStartBtn" type="button">Start run</button>
      </div>
    </div>
  </div>`;
}

function renderText(text) {
  let html = "";
  let i = 0;
  const words = text.split(" ");
  words.forEach((word, w) => {
    html += `<span class="word">`;
    for (const c of word) {
      html += `<span class="ch" data-i="${i}">${escapeHtml(c)}</span>`;
      i++;
    }
    html += `</span>`;
    if (w < words.length - 1) {
      html += `<span class="ch space" data-i="${i}"> </span>`;
      i++;
    }
  });
  return html;
}

function renderRaceBars({ solo, hasBot, mode, youName, foeName, metricUnit }) {
  const showFoe = !solo || hasBot;
  return `
  <div class="progress-panel">
    <div class="prog-row">
      <div class="prog-meta">
        <span class="prog-dot you"></span>
        <span class="prog-name">${escapeHtml(youName)}</span>
        <span class="prog-val" id="youMetric">0 ${metricUnit}</span>
      </div>
      <div class="prog-track you">
        <div class="fill" id="youFill"></div>
        <div class="pip" id="youPip"></div>
      </div>
    </div>
    ${
      showFoe
        ? `<div class="prog-row">
            <div class="prog-meta">
              <span class="prog-dot foe"></span>
              <span class="prog-name">${escapeHtml(foeName)}</span>
              <span class="prog-val" id="foeMetric">${mode === "falling" ? "0 cleared" : "0 wpm"}</span>
            </div>
            <div class="prog-track foe">
              <div class="fill" id="foeFill"></div>
              <div class="pip" id="foePip"></div>
            </div>
          </div>`
        : ""
    }
  </div>`;
}

export function raceScreen({
  text,
  solo,
  hasBot = false,
  mode = "classic",
  options,
  timeLimit = 0,
  foeName = "Opponent",
  prefs,
  themeMenuOpen,
  ping,
}) {
  const timerStat = timeLimit
    ? `<div class="stat accent" id="leftStat"><div class="val" id="leftVal">${timeLimit}</div><div class="lbl">left</div></div>`
    : `<div class="stat"><div class="val" id="timeVal">0.0</div><div class="lbl">sec</div></div>`;

  return `
  <div class="shell race">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="race-head">
      <div class="race-title">
        <span>${escapeHtml(modeLabel(mode, options))}</span>
        ${mode === "accuracy" ? `<span class="tag-danger">Sudden death</span>` : ""}
        ${!solo || hasBot ? `<span class="lead-badge" id="leadBadge">EVEN</span>` : ""}
      </div>
      <div class="race-actions">
        ${solo ? `<button class="nav-btn" id="restartBtn" type="button" title="Restart (Tab)">${icon.restart}<span>Restart</span></button>` : ""}
        <button class="nav-btn" id="raceLeaveBtn" type="button" title="Leave (Esc)">${icon.back}<span>Leave</span></button>
      </div>
    </div>

    ${renderRaceBars({ solo, hasBot, mode, youName: prefs.name, foeName, metricUnit: "wpm" })}

    <div class="type-stage" id="typeStage">
      <div class="hud">
        <div class="stat accent"><div class="val" id="wpmVal">0</div><div class="lbl">wpm</div></div>
        <div class="stat"><div class="val" id="accVal">100</div><div class="lbl">acc %</div></div>
        ${timerStat}
      </div>

      <div class="caps-banner" id="capsBanner" hidden>Caps Lock on</div>

      <div class="words-viewport" id="wordsViewport">
        <div class="words caret-${escapeHtml(prefs.caret)}" id="words">${renderText(text)}</div>
        <div class="smooth-caret caret-${escapeHtml(prefs.caret)}" id="smoothCaret"></div>
      </div>

      <input class="hidden-input" id="hiddenInput" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Typing input" />
      <div class="blur-overlay" id="blurOverlay" hidden>
        <div class="blur-msg">Click or press any key to resume</div>
      </div>
      <div class="countdown" id="countdown"><div class="num">3</div></div>
    </div>

    <div class="key-hints">
      <span><kbd>ctrl</kbd> + <kbd>backspace</kbd> word</span>
      ${solo ? `<span><kbd>tab</kbd> restart</span>` : ""}
      <span><kbd>esc</kbd> leave</span>
    </div>
  </div>`;
}

export function fallingScreen({ solo, mode = "falling", options, foeName = "Opponent", prefs, themeMenuOpen, ping }) {
  const hearts = (n) =>
    `<span class="hearts">${[0, 1, 2].map((i) => `<i class="heart ${i < n ? "on" : "off"}">${icon.heart}</i>`).join("")}</span>`;

  return `
  <div class="shell race">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="race-head">
      <div class="race-title">
        <span>${escapeHtml(modeLabel(mode, options))}</span>
        ${!solo ? `<span class="lead-badge" id="leadBadge">EVEN</span>` : ""}
      </div>
      <div class="race-actions">
        ${solo ? `<button class="nav-btn" id="restartBtn" type="button">${icon.restart}<span>Restart</span></button>` : ""}
        <button class="nav-btn" id="raceLeaveBtn" type="button">${icon.back}<span>Leave</span></button>
      </div>
    </div>

    ${renderRaceBars({ solo, hasBot: false, mode: "falling", youName: prefs.name, foeName, metricUnit: "cleared" })}

    <div class="type-stage falling-stage" id="typeStage">
      <div class="hud compact">
        <div class="stat accent"><div class="val" id="scoreVal">0</div><div class="lbl">cleared</div></div>
        <div class="stat"><div class="val" id="comboVal">x0</div><div class="lbl">combo</div></div>
        <div class="stat"><div class="val" id="livesHearts">${hearts(3)}</div><div class="lbl">lives (<span id="livesVal">3</span>)</div></div>
      </div>
      <div class="fall-field" id="fallField">
        <div class="danger-line" aria-hidden="true"></div>
      </div>
      <input class="hidden-input" id="hiddenInput" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Falling words input" />
      <div class="blur-overlay" id="blurOverlay" hidden>
        <div class="blur-msg">Click or press any key to resume</div>
      </div>
      <div class="countdown" id="countdown"><div class="num">3</div></div>
    </div>

    <div class="fall-typed-wrap">
      <div class="fall-typed" id="fallTyped" data-placeholder="type any falling word"></div>
    </div>

    <div class="key-hints">
      <span><kbd>space</kbd> / <kbd>esc</kbd> clear</span>
      ${solo ? `<span><kbd>tab</kbd> restart</span>` : ""}
    </div>
  </div>`;
}

function renderWpmChart({ youSamples = [], foeSamples = [], showFoe = false, mode = "classic", youName, foeName }) {
  const ptsY = youSamples.length ? youSamples : [];
  const ptsF = showFoe && foeSamples.length ? foeSamples : [];
  if (ptsY.length < 2 && ptsF.length < 2) return "";

  const W = 680;
  const H = 165;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const all = [...ptsY, ...ptsF];
  const maxT = Math.max(1, ...all.map((p) => p.t || 0));
  const rawMaxV = Math.max(
    10,
    ...all.map((p) => Math.max(p.wpm || 0, mode === "falling" ? 0 : p.raw || 0))
  );
  const maxV = Math.ceil(rawMaxV / 10) * 10;

  const sx = (t) => padL + (t / maxT) * plotW;
  const sy = (v) => padT + plotH - (v / maxV) * plotH;

  const linePath = (pts, key = "wpm") =>
    pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.t).toFixed(1)},${sy(p[key] ?? p.wpm ?? 0).toFixed(1)}`)
      .join(" ");

  const gridLines = [0, 0.5, 1]
    .map((f) => {
      const y = (padT + plotH - f * plotH).toFixed(1);
      const val = Math.round(maxV * f);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="cg-line"/>
              <text x="${padL - 8}" y="${Number(y) + 3.5}" class="cg-label" text-anchor="end">${val}</text>`;
    })
    .join("");

  const hasRaw = ptsY.some((p) => (p.raw || 0) > (p.wpm || 0)) && mode !== "falling";

  return `
  <div class="chart-panel">
    <div class="chart-head">
      <span class="panel-label">WPM pace</span>
      <div class="chart-legend">
        <span class="lg"><i class="sw you"></i>${escapeHtml(youName)}</span>
        ${hasRaw ? `<span class="lg"><i class="sw raw"></i>Raw</span>` : ""}
        ${ptsF.length >= 2 ? `<span class="lg"><i class="sw foe"></i>${escapeHtml(foeName)}</span>` : ""}
      </div>
    </div>
    <svg viewBox="0 0 ${W} ${H}" class="wpm-chart" role="img" aria-label="Words per minute over time chart">
      ${gridLines}
      ${hasRaw ? `<path d="${linePath(ptsY, "raw")}" class="cg-raw"/>` : ""}
      ${ptsF.length >= 2 ? `<path d="${linePath(ptsF, "wpm")}" class="cg-foe"/>` : ""}
      ${ptsY.length >= 2 ? `<path d="${linePath(ptsY, "wpm")}" class="cg-you"/>` : ""}
      <text x="${padL}" y="${H - 4}" class="cg-label">0s</text>
      <text x="${W - padR}" y="${H - 4}" class="cg-label" text-anchor="end">${maxT.toFixed(0)}s</text>
    </svg>
  </div>`;
}

function renderRecentHistory(history = []) {
  if (!history.length) return "";
  return `
  <div class="history-panel">
    <div class="panel-label" style="margin-bottom:8px">Recent runs</div>
    <table class="hist-table">
      <tbody>
        ${history
          .slice(0, 5)
          .map((h) => {
            const score = h.mode === "falling" ? `${h.cleared} clr` : `${h.wpm} wpm`;
            return `<tr>
              <td class="ht-out ${escapeHtml(h.outcome)}">${escapeHtml(h.outcome)}</td>
              <td class="ht-mode">${escapeHtml(MODES[h.mode]?.label || h.mode)} · ${escapeHtml(h.detail)}</td>
              <td class="ht-num">${escapeHtml(score)}</td>
              <td class="ht-acc">${h.acc}%</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>
  </div>`;
}

export function resultScreen({
  outcome,
  solo,
  hasBot = false,
  forfeited = false,
  you,
  foe,
  mode = "classic",
  options,
  isNewPB = false,
  prefs,
  foeName = "Opponent",
  themeMenuOpen,
  ping,
  history = [],
}) {
  const showFoe = !solo || hasBot;
  const headingMap = {
    solo: you.survived === false && mode === "accuracy" ? "Ended on typo" : "Run complete",
    win: forfeited ? "Opponent left" : "Match won",
    lose: "Match lost",
    draw: "Draw",
  };
  const primaryMetric = mode === "falling" ? `${you.cleared ?? 0}` : `${you.wpm ?? 0}`;
  const primaryUnit = mode === "falling" ? "cleared" : "wpm";
  const wpmDelta = showFoe && mode !== "falling" ? (you.wpm ?? 0) - (foe.wpm ?? 0) : null;
  const deltaText =
    wpmDelta == null
      ? ""
      : wpmDelta === 0
      ? "tied"
      : wpmDelta > 0
      ? `+${wpmDelta} wpm`
      : `${wpmDelta} wpm`;

  const statRow = (name, p, isYou, isWinner) => `
    <tr class="${isWinner ? "win-row" : ""}">
      <td><span class="roster-dot ${isYou ? "you" : "foe"}"></span>${escapeHtml(name)}</td>
      ${
        mode === "falling"
          ? `<td class="num strong">${p.cleared ?? 0}</td>
             <td class="num">${p.wpm ?? 0}</td>
             <td class="num">x${p.maxCombo ?? 0}</td>`
          : `<td class="num strong">${p.wpm ?? 0}</td>
             <td class="num">${p.acc ?? 100}%</td>
             <td class="num">${escapeHtml(p.time ?? "0.0")}s</td>`
      }
    </tr>`;

  return `
  <div class="shell medium">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="result-top">
      <div>
        <div class="result-meta">
          <span class="res-outcome ${escapeHtml(outcome)}">${headingMap[outcome]}</span>
          <span class="sep">·</span>
          <span>${escapeHtml(modeLabel(mode, options))}</span>
          ${isNewPB ? `<span class="pb-tag">New PB</span>` : ""}
        </div>
        <div class="result-big">
          <span class="big-num">${primaryMetric}</span>
          <span class="big-unit">${primaryUnit}</span>
          ${deltaText ? `<span class="big-delta ${wpmDelta > 0 ? "pos" : wpmDelta < 0 ? "neg" : ""}">${deltaText}</span>` : ""}
        </div>
      </div>
      <div class="result-top-stats">
        ${
          mode === "falling"
            ? `<div><div class="sv">${you.wpm ?? 0}</div><div class="sl">wpm</div></div>
               <div><div class="sv">x${you.maxCombo ?? 0}</div><div class="sl">combo</div></div>
               <div><div class="sv">${escapeHtml(you.time ?? "0.0")}s</div><div class="sl">time</div></div>`
            : `<div><div class="sv">${you.acc ?? 100}%</div><div class="sl">acc</div></div>
               <div><div class="sv">${you.rawWpm ?? you.wpm ?? 0}</div><div class="sl">raw</div></div>
               <div><div class="sv">${you.consistency ?? 100}%</div><div class="sl">consist.</div></div>
               <div><div class="sv">${you.correctChars ?? 0}/${you.mistakes ?? 0}</div><div class="sl">ok/err</div></div>`
        }
      </div>
    </div>

    ${
      showFoe
        ? `<div class="panel tight">
            <table class="res-table">
              <thead>
                <tr>
                  <th>Player</th>
                  ${
                    mode === "falling"
                      ? `<th class="num">Cleared</th><th class="num">WPM</th><th class="num">Combo</th>`
                      : `<th class="num">Net WPM</th><th class="num">Acc</th><th class="num">Time</th>`
                  }
                </tr>
              </thead>
              <tbody>
                ${statRow(prefs.name, you, true, outcome === "win")}
                ${statRow(foeName, foe, false, outcome === "lose")}
              </tbody>
            </table>
          </div>`
        : ""
    }

    ${renderWpmChart({
      youSamples: you.samples || [],
      foeSamples: foe.samples || [],
      showFoe,
      mode,
      youName: prefs.name,
      foeName,
    })}

    <div class="result-footer">
      <div class="panel-actions">
        <button class="btn btn-primary" id="rematchBtn" type="button">${icon.restart}<span>${solo ? "Run again" : "Rematch"}</span></button>
        <button class="btn btn-secondary" id="shareBtn" type="button">${icon.share}<span>Share</span></button>
        <button class="btn btn-ghost" id="homeBtn" type="button">Home</button>
      </div>
      ${
        !solo && !forfeited
          ? `<div class="react-row">
              ${REACTIONS.map((r) => `<button class="react-btn" data-react="${escapeHtml(r)}" type="button">${escapeHtml(r)}</button>`).join("")}
            </div>`
          : ""
      }
    </div>

    ${renderRecentHistory(history)}
  </div>`;
}

export function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.setAttribute("aria-live", "polite");
    document.body.appendChild(t);
  }
  t.textContent = msg;
  requestAnimationFrame(() => t.classList.add("show"));
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}
