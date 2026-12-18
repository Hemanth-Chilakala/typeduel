# TypeDuel

Real-time 1v1 typing speed duel in your browser. Share a code or invite link, race a friend over peer-to-peer WebRTC, or battle ghost bots offline — zero backend server required.

![Vite](https://img.shields.io/badge/build-Vite-646CFF)
![JavaScript](https://img.shields.io/badge/language-JavaScript-F7DF1E)
![WebRTC](https://img.shields.io/badge/multiplayer-WebRTC%20P2P-4ABC9E)
![License](https://img.shields.io/badge/license-MIT-green)

## Features

- **Real-time 1v1 Multiplayer**: Share a 6-character code or a one-click `?room=CODE` invite link, with live opponent progress bars, avatar pips, lead/gap badge, display names, ping (RTT) indicator, and post-race quick reactions.
- **4 Game Modes + Options** (synced identically from host to guest):
  - **Classic**: First to finish (`25`, `40`, or `60` words) ranked by net WPM.
  - **Sprint**: Highest net WPM before time runs out (`15s`, `30s`, or `60s`).
  - **Accuracy**: Sudden death — survival and furthest clean distance win.
  - **Falling Words**: Balanced lane spawning, character prefix highlighting, combo multipliers, danger-zone urgency, hearts, and burst particles.
- **3 Word Packs**: `Common`, `Coding`, and `Hard` — deterministically seeded (`mulberry32`) with no consecutive duplicate words.
- **Solo Arena & Ghost Bots**: Practice offline with any mode or race against `Chill 45`, `Steady 75`, `Fast 105`, or `Pro 135` WPM ghost bots.
- **5 Switchable Themes**: `Graphite`, `Slate`, `Terminal`, `Ink`, and `Paper` (light mode).
- **Tactile Typing Engine**: Smooth gliding caret (`bar`, `block`, `underline`), `Ctrl+Backspace` word delete, Caps Lock warning, click-to-resume blur overlay, focus dimming, mobile soft-keyboard fallback, and optional synthesized Web Audio SFX.
- **Rich Results & Persistence**: SVG WPM-over-time comparison chart (Net, Raw, Opponent/Bot), consistency score, character breakdown, celebratory confetti, one-click Share Result, and `localStorage` Personal Bests + recent match history.

## Controls

| Shortcut | Action |
| --- | --- |
| `Ctrl` + `Backspace` | Delete previous word |
| `Tab` | Instant restart (Solo) |
| `Esc` | Leave race / clear Falling Words buffer |

## Quickstart

```bash
git clone https://github.com/Hemanth-Chilakala/typeduel.git
cd typeduel
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start Vite dev server
- `npm test` — Run unit tests (`node --test tests/*.test.mjs`)
- `npm run build` — Build production bundle to `dist/`
- `npm run preview` — Preview production bundle locally

## Project structure

```text
typeduel/
├── index.html                  App shell, favicon, metadata, ambient backdrop
├── src/
│   ├── main.js                 Flow orchestration, ghost bots, networking glue
│   ├── net.js                  Hardened WebRTC/PeerJS wrapper (timeouts, busy guard, RTT)
│   ├── race.js                 Typing engine (caret, word delete, samples, mobile fallback)
│   ├── falling.js              Falling-words engine (lanes, prefix match, combos, bursts)
│   ├── rules.js                Pure symmetric scoring, sanitization, configs, share summary
│   ├── words.js                Seeded generator + Common/Coding/Hard word packs
│   ├── storage.js              Safe localStorage prefs, themes, PBs, match history
│   ├── sound.js                Synthesized Web Audio SFX (zero external assets)
│   ├── confetti.js             Reduced-motion-aware confetti burst
│   ├── ui.js                   Accessible screen templates & SVG WPM chart
│   └── style.css               5-theme glassmorphic design system
├── tests/
│   ├── rules.test.mjs          Scoring, sanitization, word pack tests
│   ├── storage.test.mjs        Preferences, PBs, history, room code tests
│   └── typeduel.test.mjs       Typing & falling-words engine tests
└── .github/workflows/deploy.yml  Test + build + GitHub Pages deploy
```

## Network requirements

Multiplayer uses a direct browser-to-browser (WebRTC) connection with public STUN signaling and no TURN relay. It works reliably on normal home Wi-Fi and mobile data, and may fail on restrictive corporate/campus firewalls. Connection timeouts report clearly if a peer handshake cannot complete.

## Privacy

No accounts, no tracking, and no server storage. Preferences, Personal Bests, and recent match history live solely in your browser's `localStorage`.

## License

Released under the [MIT License](LICENSE).
