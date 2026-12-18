// Lightweight self-cleaning confetti burst for wins and new personal bests.
// Automatically skipped when the user prefers reduced motion.

const COLORS = ["#21d4fd", "#7c5cff", "#ff5c9d", "#4ade80", "#ffd166"];

export function launchConfetti({ count = 70, duration = 2100 } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }

  const pieces = Array.from({ length: count }, (_, i) => ({
    x: canvas.width * (0.25 + Math.random() * 0.5),
    y: canvas.height * 0.25,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 11 - 4,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    color: COLORS[i % COLORS.length],
    shape: i % 3 === 0 ? "circle" : "rect",
  }));

  const start = performance.now();
  let raf = null;

  function frame(now) {
    const elapsed = now - start;
    const alpha = Math.max(0, 1 - elapsed / duration);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.36;
      p.vx *= 0.99;
      p.rot += p.vrot;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      ctx.restore();
    }

    if (elapsed < duration) {
      raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
      canvas.remove();
    }
  }

  raf = requestAnimationFrame(frame);
}
