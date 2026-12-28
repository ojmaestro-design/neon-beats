/**
 * Prison Guard, phase 2: during the camera attack the view becomes seven
 * security monitors, all showing the same arena, that glitch now and then.
 * Glitches slide and tint the picture slowly. They never flash.
 */
import { GUARD_ROUTINES, smooth } from "./guardBoss";

const RED = "#FF3344", BIG = 0.66, SMALL = 0.145;
type Rect = { x: number; y: number; w: number; h: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Should the monitors be up at this point in his phase 2 routine? */
export function monitorsOn(beat: number) {
  const { cameras: c, length } = GUARD_ROUTINES[2], b = beat % length;
  return b >= c.enter && b < c.leave;
}

/** The big screen glitches once per shot, early on, so the picture is always clear when it is time to dodge. */
function bigGlitch(beat: number) {
  const { cameras: c, length } = GUARD_ROUTINES[2], b = beat % length;
  return c.shots.some((s, i) => { const from = (i ? c.shots[i - 1] + c.beam : c.ready) + 2.5; return b >= from && b < from + 1.5 && b < s - c.lock - 2; });
}

/** One big screen in the middle, three small ones down each side. open: 0 = normal view, 1 = all seven up. */
export function monitorLayout(open: number, W: number, H: number): Rect[] {
  const t = smooth(open), w = mix(W, W * BIG, t), h = mix(H, H * BIG, t), sw = W * SMALL, sh = H * SMALL * 1.5;
  const big = { x: (W - w) / 2, y: mix(0, H * 0.19, t), w, h };
  const gap = (W * (1 - BIG) / 2 - sw) / 2, step = H * BIG / 3;
  return [big, ...Array.from({ length: 6 }, (_, i): Rect => {
    const left = i < 3, home = left ? gap : W - gap - sw;
    return { x: mix(left ? -sw * 1.3 : W + sw * 0.3, home, t), y: H * 0.19 + (i % 3) * step + (step - sh) / 2, w: sw, h: sh };
  })];
}

export function drawMonitors(ctx: CanvasRenderingContext2D, feed: HTMLCanvasElement, open: number, beat: number, frame: number, W: number, H: number) {
  const big = bigGlitch(beat);
  // Take a copy of the finished picture, then show it seven times
  const copy = feed.getContext("2d")!;
  copy.globalCompositeOperation = "copy"; copy.drawImage(ctx.canvas, 0, 0); copy.globalCompositeOperation = "source-over";
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.setLineDash([]);
  ctx.fillStyle = "#05060C"; ctx.fillRect(0, 0, W, H);
  monitorLayout(open, W, H).forEach((r, i) => {
    const glitch = i === 0 ? big : !big && (beat * 0.5 + i * 1.7) % 6 < 0.9; // never the big one and a small one together
    // Small screens are a bit taller than the arena, so fit the whole picture inside
    const k = Math.min(r.w / W, r.h / H), pw = W * k, ph = H * k, px = r.x + (r.w - pw) / 2, py = r.y + (r.h - ph) / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = "#0A0508"; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (!glitch) ctx.drawImage(feed, px, py, pw, ph);
    else {
      const n = 9, tick = Math.floor(frame / 14); // strips slide sideways about four times a second
      for (let s = 0; s < n; s++) {
        const push = Math.sin(tick * 2.3 + s * 4.1 + i) * pw * 0.13;
        ctx.drawImage(feed, 0, H * s / n, W, H / n, px + push, py + ph * s / n, pw, ph / n + 1);
      }
      ctx.fillStyle = "rgba(90,20,35,0.38)"; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = "rgba(255,200,205,0.16)";
      for (let s = 0; s < 4; s++) ctx.fillRect(r.x, r.y + ((s * 0.27 + frame * 0.004) % 1) * r.h, r.w, r.h * 0.035);
    }
    ctx.restore();
    if (open < 0.05) return;
    // Screen frame, number and recording light
    const edge = i ? 3 : 5, size = Math.max(9, Math.min(16, W * 0.012));
    ctx.globalAlpha = open; ctx.lineJoin = "round";
    ctx.lineWidth = edge * 3; ctx.strokeStyle = "#2A070C"; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = edge; ctx.strokeStyle = RED; ctx.strokeRect(r.x - edge, r.y - edge, r.w + edge * 2, r.h + edge * 2);
    ctx.fillStyle = "#FF8A7B"; ctx.font = `900 ${size}px Orbitron, sans-serif`; ctx.textAlign = "left"; ctx.fillText(`CAM ${i + 1}`, r.x + size * 1.7, r.y + size * 1.5);
    ctx.beginPath(); ctx.arc(r.x + size, r.y + size * 1.15, size * 0.35, 0, Math.PI * 2); ctx.fillStyle = RED; ctx.fill();
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}
