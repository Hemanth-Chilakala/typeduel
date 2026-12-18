// Pure rendering helpers for TypeDuel.
// Every user- or peer-supplied string is passed through escapeHtml().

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

export const REACTIONS = ["GG", "Nice!", "Close one!", "Rematch?"];

// ---- crisp inline SVG icons ----
const icon = {
  logo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>`,
  create: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
  join: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>`,
  solo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
  you: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  foe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 14h.01M15 14h.01"/></svg>`,
  ghost: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V10a7 7 0 0 1 14 0v11l-3-2-2 2-2-2-2 2-2-2z"/><path d="M9 11h.01M15 11h.01"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v4a6 6 0 0 1-12 0z"/><path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3M9 18h6M10 15h4v3h-4zM8 21h8"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V4M4 4h13l-2 4 2 4H4"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4z"/><path d="m9 12 2 2 4-4"/></svg>`,
  drop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v14M7 12l5 5 5-5M5 21h14"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m23 9-6 6M17 9l6 6"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2a10 10 0 0 0-1 19.95 2 2 0 0 0 2-2v-1a2 2 0 0 1 2-2h1.5a5.5 5.5 0 0 0 5.5-5.5C22 6 17.5 2 12 2z"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  leave: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 21s-7-4.5-9.5-8.5C.5 8.5 2.5 4.5 6.5 4.5c2.2 0 3.8 1.2 5.5 3 1.7-1.8 3.3-3 5.5-3 4 0 6 4 4 8C19 16.5 12 21 12 21z"/></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  caret: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v16M9 4h6M9 20h6"/></svg>`,
};

const MODE_ICON = {
  classic: icon.target,
  sprint: icon.clock,
  accuracy: icon.shield,
  falling: icon.drop,
};

function modeLabel(mode, options) {
  const opts = normalizeOptions(options);
  if (mode === "sprint") return `Sprint ${opts.duration}s`;
  if (mode === "classic") return `Classic · ${opts.wordCount}w`;
  return MODES[mode]?.label || "Classic";
}

function renderTopBar({ prefs, themeMenuOpen = false, ping = null, showHome = true } = {}) {
  const caretLabel = prefs.caret === "bar" ? "|" : prefs.caret === "block" ? "█" : "_";
  const pingClass = ping == null ? "" : ping < 70 ? "good" : ping < 150 ? "warn" : "bad";
  const pingBadge =
    ping != null
      ? `<span class="ping-pill ${pingClass}" id="pingBadge" title="Peer-to-peer latency">${ping} ms</span>`
      : `<span class="ping-pill" id="pingBadge" hidden></span>`;

  return `
  <header class="topbar">
    <button class="brand-mini" id="brandHomeBtn" ${showHome ? "" : "disabled"} aria-label="TypeDuel home">
      <span class="logo">${icon.logo}</span>
      <span class="brand-word">Type<span>Duel</span></span>
    </button>
    <div class="topbar-right">
      ${pingBadge}
      <button class="icon-btn name-pill" id="nameEditBtn" title="Edit display name" aria-label="Edit display name">
        <span class="dot-you"></span>
        <span>${escapeHtml(prefs.name)}</span>
      </button>
      <button class="icon-btn" id="caretToggleBtn" title="Caret style: ${prefs.caret}" aria-label="Cycle caret style">
        <span class="caret-glyph">${caretLabel}</span>
      </button>
      <button class="icon-btn" id="soundToggleBtn" title="${prefs.sound ? "Mute sound" : "Enable sound"}" aria-label="${prefs.sound ? "Mute sound" : "Enable sound"}">
        ${prefs.sound ? icon.soundOn : icon.soundOff}
      </button>
      <div class="theme-wrap">
        <button class="icon-btn" id="themeBtn" title="Theme" aria-label="Switch theme" aria-expanded="${themeMenuOpen}">
          ${icon.palette}
        </button>
        ${
          themeMenuOpen
            ? `<div class="theme-pop glass" role="menu">
                ${THEMES.map(
                  (t) => `
                  <button class="theme-opt ${t.id === prefs.theme ? "active" : ""}" data-theme="${t.id}" role="menuitem">
                    <span class="swatches">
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
    </div>
  </header>`;
}

export function homeScreen({ prefs, stats, themeMenuOpen, pendingRoom }) {
  const statsRow =
    stats && stats.games > 0
      ? `<div class="home-stats">
          <span><strong>${stats.topWpm}</strong> top wpm</span>
          <i class="sep"></i>
          <span><strong>${stats.games}</strong> recent races</span>
          ${stats.wins > 0 ? `<i class="sep"></i><span><strong>${stats.wins}</strong> wins</span>` : ""}
        </div>`
      : "";

  const inviteBanner = pendingRoom
    ? `<button class="invite-banner glass" id="acceptInviteBtn">
        <span>Invited to room <strong>${escapeHtml(pendingRoom)}</strong></span>
        <span class="invite-cta">Join now →</span>
      </button>`
    : "";

  return `
  <div class="screen home-screen">
    ${renderTopBar({ prefs, themeMenuOpen, showHome: false })}

    <div class="hero">
      <div class="hero-badge">Peer-to-peer · Zero latency · 4 modes</div>
      <h1 class="hero-title">Race a friend at the<br/><span>speed of thought.</span></h1>
      <p class="tagline">Share a room code or battle a ghost bot. Identical seeded passages, live telemetry, instant rematches.</p>
      <div class="hero-preview glass" aria-hidden="true">
        <span class="hp-ok">swift</span> <span class="hp-ok">fingers</span> <span class="hp-ok">win</span> <span class="hp-cur">every</span> <span class="hp-dim">duel</span>
        <span class="hp-wpm">112 wpm</span>
      </div>
      ${inviteBanner}
      ${statsRow}
    </div>

    <div class="home-cards">
      <button class="card glass primary-card" id="createCard" type="button">
        <div class="ci">${icon.create}</div>
        <h3>Create Duel</h3>
        <p>Spin up a private room, pick the mode and word pack, and invite a friend.</p>
        <span class="card-cta">Host a room →</span>
      </button>
      <button class="card glass" id="joinCard" type="button">
        <div class="ci">${icon.join}</div>
        <h3>Join Duel</h3>
        <p>Have a 6-character code or invite link? Jump right into the arena.</p>
        <span class="card-cta">Enter code →</span>
      </button>
    </div>

    <div class="center-actions">
      <button class="btn btn-ghost btn-lg" id="soloBtn" type="button">${icon.solo}<span>Solo Arena &amp; Ghost Bots</span></button>
    </div>

    <div class="net-note">
      <span>Direct WebRTC connection — works best on standard Wi-Fi or mobile data.</span>
      <button class="net-info" id="netInfoBtn" title="Network details" aria-label="Network info">?</button>
    </div>
  </div>`;
}

export function joinScreen({ prefs, themeMenuOpen, initialCode = "" }) {
  return `
  <div class="screen narrow-screen">
    ${renderTopBar({ prefs, themeMenuOpen })}
    <div class="glass pad">
      <div class="section-title">Join a room</div>
      <h2 class="panel-heading">Enter room code</h2>
      <p class="panel-sub">Ask the host for their 6-character code, or open their invite link.</p>
      <div class="field">
        <input
          class="input code-input"
          id="codeInput"
          maxlength="6"
          value="${escapeHtml(initialCode)}"
          placeholder="ABC234"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
        />
      </div>
      <div class="actions">
        <button class="btn btn-ghost" id="backBtn" type="button">${icon.leave}<span>Back</span></button>
        <button class="btn btn-primary" id="connectBtn" type="button">Connect</button>
      </div>
    </div>
  </div>`;
}

function renderModePicker({ mode, options, disabled = false }) {
  const opts = normalizeOptions(options);

  const subPicker =
    mode === "classic"
      ? `<div class="sub-group">
          <span class="sub-label">Words</span>
          <div class="seg">
            ${CLASSIC_COUNTS.map(
              (c) =>
                `<button class="seg-btn ${opts.wordCount === c ? "active" : ""}" data-opt="wordCount" data-val="${c}" ${disabled ? "disabled" : ""} type="button">${c}</button>`
            ).join("")}
          </div>
        </div>`
      : mode === "sprint"
      ? `<div class="sub-group">
          <span class="sub-label">Duration</span>
          <div class="seg">
            ${SPRINT_DURATIONS.map(
              (d) =>
                `<button class="seg-btn ${opts.duration === d ? "active" : ""}" data-opt="duration" data-val="${d}" ${disabled ? "disabled" : ""} type="button">${d}s</button>`
            ).join("")}
          </div>
        </div>`
      : "";

  const packPicker = `<div class="sub-group">
      <span class="sub-label">Word pack</span>
      <div class="seg">
        ${Object.entries(WORD_PACKS)
          .map(
            ([id, label]) =>
              `<button class="seg-btn ${opts.pack === id ? "active" : ""}" data-opt="pack" data-val="${id}" ${disabled ? "disabled" : ""} type="button">${label}</button>`
          )
          .join("")}
      </div>
    </div>`;

  return `
    <div class="section-title">Game mode</div>
    <div class="mode-grid">
      ${MODE_ORDER.map(
        (k) => `
        <button class="mode-chip ${k === mode ? "active" : ""}" data-mode="${k}" ${disabled ? "disabled" : ""} type="button">
          <span class="mode-ic">${MODE_ICON[k]}</span>
          <span class="mode-copy">
            <span class="mode-name">${MODES[k].label}</span>
            <span class="mode-desc">${MODES[k].desc}</span>
          </span>
        </button>`
      ).join("")}
    </div>
    <div class="sub-bar">
      ${subPicker}
      ${packPicker}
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
  <div class="screen">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}
    <div class="glass pad">
      <div class="section-title">Room code — share with your opponent</div>
      <div class="code-box">
        <span class="code">${escapeHtml(code || "······")}</span>
        <div class="code-actions">
          <button class="btn btn-sm" id="copyBtn" type="button" ${code ? "" : "disabled"}>${icon.copy}<span>Copy</span></button>
          <button class="btn btn-sm" id="copyLinkBtn" type="button" ${code ? "" : "disabled"}>${icon.link}<span>Invite link</span></button>
        </div>
      </div>

      ${renderModePicker({ mode, options, disabled: !isHost })}
      ${isHost ? "" : `<div class="hint compact">Host controls mode and word pack.</div>`}

      <div class="players">
        <div class="player-chip you">
          <div class="avatar">${icon.you}</div>
          <div class="name">${escapeHtml(prefs.name)}</div>
          <div class="status">${isHost ? "Host · Ready" : "Guest · Ready"}</div>
        </div>
        <div class="vs">VS</div>
        <div class="player-chip foe ${foeConnected ? "connected" : ""}">
          <div class="avatar">${foeConnected ? icon.foe : icon.ghost}</div>
          <div class="name">${foeConnected ? escapeHtml(foeName) : "Opponent"}</div>
          <div class="status">${foeConnected ? "Connected" : `<span class="dots-wait">Waiting</span>`}</div>
        </div>
      </div>

      <div class="actions">
        <button class="btn btn-ghost" id="leaveBtn" type="button">${icon.leave}<span>Leave</span></button>
        ${
          isHost
            ? `<button class="btn btn-primary btn-lg" id="startBtn" type="button" ${foeConnected ? "" : "disabled"}>Start Duel</button>`
            : `<span class="hint inline-hint">Waiting for host to start<span class="dots-wait"></span></span>`
        }
      </div>
    </div>
  </div>`;
}

export function soloScreen({ mode = "classic", options, botLevel = "steady", prefs, themeMenuOpen }) {
  return `
  <div class="screen">
    ${renderTopBar({ prefs, themeMenuOpen })}
    <div class="glass pad">
      <div class="section-title">Solo arena</div>
      <h2 class="panel-heading">Pick your challenge</h2>
      ${renderModePicker({ mode, options, disabled: false })}

      ${
        mode === "falling"
          ? ""
          : `<div class="sub-group bot-row">
              <span class="sub-label">Ghost bot</span>
              <div class="seg wrap">
                ${BOT_LEVELS.map(
                  (b) =>
                    `<button class="seg-btn ${botLevel === b.id ? "active" : ""}" data-bot="${b.id}" type="button">${b.label}</button>`
                ).join("")}
              </div>
            </div>`
      }

      <div class="actions" style="margin-top:26px">
        <button class="btn btn-ghost" id="soloBackBtn" type="button">${icon.leave}<span>Back</span></button>
        <button class="btn btn-primary btn-lg" id="soloStartBtn" type="button">${icon.solo}<span>Start Run</span></button>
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

function renderRaceBar({ solo, hasBot, mode, youName, foeName, metricUnit }) {
  const showFoe = !solo || hasBot;
  return `
  <div class="race-top">
    <div class="progress-track you glass">
      <div class="ph">
        <span class="who">${escapeHtml(youName)}</span>
        <span class="metric" id="youMetric">0 ${metricUnit}</span>
      </div>
      <div class="bar">
        <div class="fill" id="youFill"></div>
        <div class="pip" id="youPip"></div>
      </div>
    </div>
    ${
      showFoe
        ? `<div class="lead-badge" id="leadBadge">EVEN</div>
           <div class="progress-track foe glass">
             <div class="ph">
               <span class="who">${escapeHtml(foeName)}</span>
               <span class="metric" id="foeMetric">${mode === "falling" ? "0 cleared" : "0 wpm"}</span>
             </div>
             <div class="bar">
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
  const badge =
    mode === "accuracy"
      ? `<span class="mode-pill danger">Sudden Death · No Mistakes</span>`
      : `<span class="mode-pill">${escapeHtml(modeLabel(mode, options))}</span>`;

  const timerStat = timeLimit
    ? `<div class="stat highlight" id="leftStat"><div class="val" id="leftVal">${timeLimit}</div><div class="lbl">left</div></div>`
    : `<div class="stat"><div class="val" id="timeVal">0.0</div><div class="lbl">seconds</div></div>`;

  return `
  <div class="screen race-screen">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="race-toolbar">
      ${badge}
      <div class="race-controls">
        ${solo ? `<button class="mini-btn" id="restartBtn" type="button" title="Restart (Tab)">${icon.restart}<span>Restart</span></button>` : ""}
        <button class="mini-btn" id="raceLeaveBtn" type="button" title="Leave (Esc)">${icon.leave}<span>Leave</span></button>
      </div>
    </div>

    ${renderRaceBar({
      solo,
      hasBot,
      mode,
      youName: prefs.name,
      foeName,
      metricUnit: "wpm",
    })}

    <div class="type-stage glass" id="typeStage">
      <div class="hud">
        <div class="stat"><div class="val" id="wpmVal">0</div><div class="lbl">wpm</div></div>
        <div class="stat"><div class="val" id="accVal">100</div><div class="lbl">accuracy %</div></div>
        ${timerStat}
      </div>

      <div class="caps-banner" id="capsBanner" hidden>Caps Lock is on</div>

      <div class="words-viewport" id="wordsViewport">
        <div class="words caret-${escapeHtml(prefs.caret)}" id="words">${renderText(text)}</div>
        <div class="smooth-caret caret-${escapeHtml(prefs.caret)}" id="smoothCaret"></div>
      </div>

      <input class="hidden-input" id="hiddenInput" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Typing input" />
      <div class="blur-overlay" id="blurOverlay" hidden>
        <div class="blur-pill">Click or press any key to focus</div>
      </div>
      <div class="countdown" id="countdown"><div class="num">3</div></div>
    </div>

    <div class="hint key-hints">
      <span><kbd>Ctrl</kbd>+<kbd>Backspace</kbd> delete word</span>
      ${solo ? `<span><kbd>Tab</kbd> restart</span>` : ""}
      <span><kbd>Esc</kbd> leave</span>
    </div>
  </div>`;
}

export function fallingScreen({ solo, mode = "falling", options, foeName = "Opponent", prefs, themeMenuOpen, ping }) {
  const hearts = (n) =>
    `<span class="hearts">${[0, 1, 2].map((i) => `<i class="heart ${i < n ? "on" : "off"}">${icon.heart}</i>`).join("")}</span>`;

  return `
  <div class="screen race-screen">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="race-toolbar">
      <span class="mode-pill">${escapeHtml(modeLabel(mode, options))} · Survival</span>
      <div class="race-controls">
        ${solo ? `<button class="mini-btn" id="restartBtn" type="button" title="Restart (Tab)">${icon.restart}<span>Restart</span></button>` : ""}
        <button class="mini-btn" id="raceLeaveBtn" type="button" title="Leave (Esc)">${icon.leave}<span>Leave</span></button>
      </div>
    </div>

    ${renderRaceBar({
      solo,
      hasBot: false,
      mode: "falling",
      youName: prefs.name,
      foeName,
      metricUnit: "cleared",
    })}

    <div class="type-stage falling-stage glass" id="typeStage">
      <div class="hud">
        <div class="stat"><div class="val" id="scoreVal">0</div><div class="lbl">cleared</div></div>
        <div class="stat"><div class="val combo-val" id="comboVal">x0</div><div class="lbl">combo</div></div>
        <div class="stat"><div class="val" id="livesHearts">${hearts(3)}</div><div class="lbl">lives (<span id="livesVal">3</span>)</div></div>
      </div>
      <div class="fall-field" id="fallField">
        <div class="danger-line" aria-hidden="true"></div>
      </div>
      <input class="hidden-input" id="hiddenInput" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Falling words input" />
      <div class="blur-overlay" id="blurOverlay" hidden>
        <div class="blur-pill">Click or press any key to focus</div>
      </div>
      <div class="countdown" id="countdown"><div class="num">3</div></div>
    </div>

    <div class="fall-typed-wrap">
      <div class="fall-typed" id="fallTyped" data-placeholder="type any falling word…"></div>
    </div>

    <div class="hint key-hints">
      <span><kbd>Space</kbd> / <kbd>Esc</kbd> clear buffer</span>
      ${solo ? `<span><kbd>Tab</kbd> restart</span>` : ""}
      <span>Click Leave to exit</span>
    </div>
  </div>`;
}

// Render a crisp SVG WPM-over-time comparison chart.
function renderWpmChart({ youSamples = [], foeSamples = [], showFoe = false, mode = "classic", youName, foeName }) {
  const ptsY = youSamples.length ? youSamples : [];
  const ptsF = showFoe && foeSamples.length ? foeSamples : [];
  if (ptsY.length < 2 && ptsF.length < 2) return "";

  const W = 640;
  const H = 160;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 26;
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

  const areaPath = (pts) => {
    if (!pts.length) return "";
    const top = linePath(pts, "wpm");
    const lastX = sx(pts[pts.length - 1].t).toFixed(1);
    const firstX = sx(pts[0].t).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${top} L${lastX},${baseY} L${firstX},${baseY} Z`;
  };

  const gridLines = [0, 0.5, 1]
    .map((f) => {
      const y = (padT + plotH - f * plotH).toFixed(1);
      const val = Math.round(maxV * f);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="cg-line"/>
              <text x="${padL - 8}" y="${Number(y) + 4}" class="cg-label" text-anchor="end">${val}</text>`;
    })
    .join("");

  const hasRaw = ptsY.some((p) => (p.raw || 0) > (p.wpm || 0)) && mode !== "falling";

  return `
  <div class="chart-card glass">
    <div class="chart-head">
      <span class="chart-title">WPM over time</span>
      <div class="chart-legend">
        <span class="lg you"><i></i>${escapeHtml(youName)}</span>
        ${hasRaw ? `<span class="lg raw"><i></i>Raw</span>` : ""}
        ${ptsF.length >= 2 ? `<span class="lg foe"><i></i>${escapeHtml(foeName)}</span>` : ""}
      </div>
    </div>
    <svg viewBox="0 0 ${W} ${H}" class="wpm-chart" role="img" aria-label="Words per minute over time chart">
      <defs>
        <linearGradient id="youAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--you)" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="var(--you)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${gridLines}
      ${ptsY.length >= 2 ? `<path d="${areaPath(ptsY)}" fill="url(#youAreaGrad)"/>` : ""}
      ${hasRaw ? `<path d="${linePath(ptsY, "raw")}" class="cg-raw"/>` : ""}
      ${ptsF.length >= 2 ? `<path d="${linePath(ptsF, "wpm")}" class="cg-foe"/>` : ""}
      ${ptsY.length >= 2 ? `<path d="${linePath(ptsY, "wpm")}" class="cg-you"/>` : ""}
      <text x="${padL}" y="${H - 6}" class="cg-label">0s</text>
      <text x="${W - padR}" y="${H - 6}" class="cg-label" text-anchor="end">${maxT.toFixed(0)}s</text>
    </svg>
  </div>`;
}

function renderRecentHistory(history = []) {
  if (!history.length) return "";
  return `
  <div class="history-strip glass">
    <div class="hist-title">Recent races</div>
    <div class="hist-list">
      ${history
        .slice(0, 5)
        .map((h) => {
          const score = h.mode === "falling" ? `${h.cleared} clr` : `${h.wpm} wpm`;
          return `<div class="hist-item">
            <span class="hist-pill ${escapeHtml(h.outcome)}">${escapeHtml(h.outcome === "solo" ? "solo" : h.outcome)}</span>
            <span class="hist-mode">${escapeHtml(MODES[h.mode]?.label || h.mode)} ${escapeHtml(h.detail)}</span>
            <span class="hist-score">${escapeHtml(score)} · ${h.acc}%</span>
          </div>`;
        })
        .join("")}
    </div>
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
  const titleMap = {
    solo: you.survived === false && mode === "accuracy" ? "Run ended on a typo" : "Run complete",
    win: forfeited ? "Opponent Left" : "Victory",
    lose: "Defeat",
    draw: "Dead Heat",
  };
  const classMap = { solo: "draw", win: "win", lose: "lose", draw: "draw" };
  const iconMap = {
    solo: icon.target,
    win: icon.trophy,
    lose: icon.flag,
    draw: icon.target,
  };

  const statCells = (p) =>
    mode === "falling"
      ? `<div><div class="val">${p.cleared ?? 0}</div><div class="lbl">cleared</div></div>
         <div><div class="val">${p.wpm ?? 0}</div><div class="lbl">wpm</div></div>
         <div><div class="val">x${p.maxCombo ?? 0}</div><div class="lbl">best combo</div></div>`
      : `<div><div class="val">${p.wpm ?? 0}</div><div class="lbl">net wpm</div></div>
         <div><div class="val">${p.acc ?? 100}%</div><div class="lbl">accuracy</div></div>
         <div><div class="val">${escapeHtml(p.time ?? "0.0")}s</div><div class="lbl">time</div></div>`;

  const extraMeta =
    mode === "falling"
      ? `<div class="extra-stats">
          <span>Consistency <strong>${you.consistency ?? 100}%</strong></span>
          <span>Survived <strong>${escapeHtml(you.time ?? "0.0")}s</strong></span>
        </div>`
      : `<div class="extra-stats">
          <span>Raw <strong>${you.rawWpm ?? you.wpm ?? 0} wpm</strong></span>
          <span>Consistency <strong>${you.consistency ?? 100}%</strong></span>
          <span>Chars <strong>${you.correctChars ?? 0}</strong> / <strong class="bad-txt">${you.mistakes ?? 0} err</strong></span>
          ${mode === "accuracy" ? `<span>Progress <strong>${Math.round((you.progress ?? 0) * 100)}%</strong></span>` : ""}
        </div>`;

  const reactionsBar =
    !solo && !forfeited
      ? `<div class="react-bar" aria-label="Quick reactions">
          ${REACTIONS.map((r) => `<button class="react-btn" data-react="${escapeHtml(r)}" type="button">${escapeHtml(r)}</button>`).join("")}
        </div>`
      : "";

  return `
  <div class="screen result-screen">
    ${renderTopBar({ prefs, themeMenuOpen, ping })}

    <div class="glass result-hero">
      <div class="crown ${classMap[outcome]}">${iconMap[outcome]}</div>
      <div class="hero-tags">
        <span class="mode-pill">${escapeHtml(modeLabel(mode, options))}</span>
        ${isNewPB ? `<span class="pb-badge">New Personal Best</span>` : ""}
      </div>
      <h2 class="${classMap[outcome]}">${titleMap[outcome]}</h2>
      ${extraMeta}
    </div>

    <div class="result-grid ${showFoe ? "" : "single"}">
      <div class="result-card you glass ${outcome === "win" ? "winner-ring" : ""}">
        <div class="rc-head">${icon.you}<span>${escapeHtml(prefs.name)}</span></div>
        <div class="rc-stats">${statCells(you)}</div>
      </div>
      ${
        showFoe
          ? `<div class="result-card foe glass ${outcome === "lose" ? "winner-ring" : ""}">
              <div class="rc-head">${icon.foe}<span>${escapeHtml(foeName)}</span></div>
              <div class="rc-stats">${statCells(foe)}</div>
            </div>`
          : ""
      }
    </div>

    ${renderWpmChart({
      youSamples: you.samples || [],
      foeSamples: foe.samples || [],
      showFoe,
      mode,
      youName: prefs.name,
      foeName,
    })}

    ${reactionsBar}

    <div class="actions result-actions">
      <button class="btn btn-ghost" id="homeBtn" type="button">${icon.leave}<span>Home</span></button>
      <button class="btn" id="shareBtn" type="button">${icon.share}<span>Share</span></button>
      <button class="btn btn-primary btn-lg" id="rematchBtn" type="button">${icon.restart}<span>${solo ? "Go Again" : "Rematch"}</span></button>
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
  t._timer = setTimeout(() => t.classList.remove("show"), 2400);
}
