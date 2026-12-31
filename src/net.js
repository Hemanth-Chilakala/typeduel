// WebRTC peer-to-peer networking via PeerJS.
// Uses the free public PeerJS broker only for the initial handshake;
// all race traffic flows directly browser-to-browser. No backend, no cost.

import { Peer } from "peerjs";
import { randomCode } from "./rules.js";

const PREFIX = "typeduel-"; // namespaces our peer ids on the shared public broker
const MAX_HOST_RETRIES = 3;
const DEFAULT_TIMEOUT_MS = 15000;
const PING_INTERVAL_MS = 3000;

export function createNet({ timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  let peer = null;
  let conn = null;
  let pendingJoinReject = null;
  let pendingTimer = null;
  let pingTimer = null;
  let destroyed = false;
  let rtt = null;
  const handlers = {
    message: null,
    connect: null,
    close: null,
    error: null,
    ping: null,
  };

  function clearPendingTimer() {
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  }

  function stopPing() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  }

  function startPing() {
    stopPing();
    const sendPing = () => {
      if (conn && conn.open) {
        try {
          conn.send(JSON.stringify({ type: "__ping", ts: Date.now() }));
        } catch {}
      }
    };
    sendPing();
    pingTimer = setInterval(sendPing, PING_INTERVAL_MS);
  }

  function wireConnection(c, { isHost } = {}) {
    // Reject extra peers while a guest is already connected so they cannot overwrite conn.
    if (isHost && conn && conn.open && conn !== c) {
      try {
        c.on("open", () => {
          try {
            c.send(JSON.stringify({ type: "__busy" }));
            c.close();
          } catch {}
        });
      } catch {}
      return;
    }

    conn = c;
    c.on("open", () => {
      if (destroyed) return;
      startPing();
      handlers.connect && handlers.connect();
    });
    c.on("data", (d) => {
      let msg = d;
      if (typeof d === "string") {
        try {
          msg = JSON.parse(d);
        } catch {
          return;
        }
      }
      if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;

      // Internal latency & room-busy control frames.
      if (msg.type === "__ping") {
        if (conn && conn.open) {
          try {
            conn.send(JSON.stringify({ type: "__pong", ts: msg.ts }));
          } catch {}
        }
        return;
      }
      if (msg.type === "__pong" && typeof msg.ts === "number") {
        rtt = Math.max(0, Math.round(Date.now() - msg.ts));
        handlers.ping && handlers.ping(rtt);
        return;
      }
      if (msg.type === "__busy") {
        const busyErr = new Error("This room is already full.");
        handlers.error && handlers.error(busyErr.message);
        if (pendingJoinReject) {
          const rj = pendingJoinReject;
          pendingJoinReject = null;
          clearPendingTimer();
          rj(busyErr);
        }
        return;
      }

      handlers.message && handlers.message(msg);
    });
    c.on("close", () => {
      if (conn === c) {
        stopPing();
        rtt = null;
        conn = null;
        handlers.close && handlers.close();
      }
    });
    c.on("error", () => {
      if (conn === c) {
        stopPing();
        rtt = null;
        conn = null;
        handlers.close && handlers.close();
      }
    });
  }

  return {
    host() {
      return new Promise((resolve, reject) => {
        if (destroyed) return reject(new Error("Connection cancelled"));
        let settled = false;
        let attempts = 0;

        const fail = (err) => {
          if (settled) return;
          settled = true;
          clearPendingTimer();
          reject(err);
        };

        const tryCreate = () => {
          if (destroyed || settled) return;
          attempts++;
          const code = randomCode();
          const p = new Peer(PREFIX + code);
          peer = p;

          p.on("open", (id) => {
            if (destroyed || settled) {
              try { p.destroy(); } catch {}
              return;
            }
            settled = true;
            clearPendingTimer();
            resolve(String(id).replace(PREFIX, ""));
          });

          p.on("connection", (c) => wireConnection(c, { isHost: true }));

          p.on("error", (err) => {
            if (destroyed) return;
            if (err.type === "unavailable-id" && attempts < MAX_HOST_RETRIES) {
              try { p.destroy(); } catch {}
              tryCreate();
            } else {
              handleError(err, fail);
            }
          });
        };

        pendingTimer = setTimeout(() => {
          if (!settled) {
            try { peer?.destroy(); } catch {}
            fail(new Error("Timed out reaching signaling server. Try again."));
          }
        }, timeoutMs);

        tryCreate();
      });
    },

    join(code) {
      return new Promise((resolve, reject) => {
        if (destroyed) return reject(new Error("Connection cancelled"));
        const cleanCode = String(code ?? "").trim().toUpperCase();
        if (cleanCode.length < 4) return reject(new Error("Enter a valid room code."));

        pendingJoinReject = reject;
        const rejectJoin = (err) => {
          if (!pendingJoinReject) return;
          clearPendingTimer();
          const rj = pendingJoinReject;
          pendingJoinReject = null;
          rj(err);
        };

        pendingTimer = setTimeout(() => {
          rejectJoin(
            new Error("Connection timed out — strict Wi-Fi or firewall may block P2P.")
          );
        }, timeoutMs);

        peer = new Peer();
        peer.on("open", () => {
          if (destroyed) return;
          const c = peer.connect(PREFIX + cleanCode, { reliable: true });
          if (!c) return rejectJoin(new Error("Could not connect to room."));
          wireConnection(c, { isHost: false });
          c.on("open", () => {
            if (!pendingJoinReject) return;
            clearPendingTimer();
            pendingJoinReject = null;
            resolve();
          });
          c.on("error", (err) => {
            if (pendingJoinReject) handleError(err, rejectJoin);
          });
          c.on("close", () => rejectJoin(new Error("Connection closed before opening.")));
        });
        peer.on("error", (err) => handleError(err, rejectJoin));
      });
    },

    send(obj) {
      if (conn && conn.open) {
        try {
          conn.send(JSON.stringify(obj));
        } catch {}
      }
    },

    getPing() {
      return rtt;
    },

    onMessage(cb) { handlers.message = cb; },
    onConnect(cb) { handlers.connect = cb; },
    onClose(cb) { handlers.close = cb; },
    onError(cb) { handlers.error = cb; },
    onPing(cb) { handlers.ping = cb; },

    destroy() {
      handlers.message = handlers.connect = handlers.close = handlers.error = handlers.ping = null;
      destroyed = true;
      clearPendingTimer();
      stopPing();
      if (pendingJoinReject) {
        pendingJoinReject(new Error("Connection cancelled"));
        pendingJoinReject = null;
      }
      try { if (conn) conn.close(); } catch {}
      try { if (peer) peer.destroy(); } catch {}
      conn = null;
      peer = null;
      rtt = null;
    },
  };

  function handleError(err, reject) {
    const map = {
      "peer-unavailable": "No room found with that code.",
      network: "Network error — check your connection.",
      "server-error": "Signaling server unavailable, try again.",
      "browser-incompatible": "This browser doesn't support WebRTC.",
    };
    const message = map[err?.type] || "Connection failed. Try again.";
    if (handlers.error) handlers.error(message);
    if (reject) reject(new Error(message));
  }
}
