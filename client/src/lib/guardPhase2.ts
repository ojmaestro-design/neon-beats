/** Prison Guard, phase 2: the double baton slam and its ground waves. */
import { drawSprite, GUARD_ROUTINES, makeBatonSprites, smooth } from "./guardBoss";

const RED = "#FF3344", GOLD = "#FFE14D";
const SLAM_WARN = 4;   // beats the danger strip shows before a slam lands
const WAVE_BEATS = 6;  // beats a ground wave needs to cross the whole screen
const WAVE_HALF = 16;
export type Slam = { at: number; x: number };

const armScale = (H: number) => (H * 0.95) / 1230;
const stripHalf = (H: number) => 145 * armScale(H);

/** The slams that are warning, landing or sending waves at this beat. */
export function currentSlams(beat: number, W: number): Slam[] {
  const r = GUARD_ROUTINES[2], loop = Math.floor(beat / r.length), out: Slam[] = [];
  r.slams.forEach((s, i) => {
    const at = loop * r.length + s, left = (i + loop) % 2 === 0; // swaps sides each time round
    if (beat > at - SLAM_WARN && beat < at + WAVE_BEATS) out.push({ at, x: W * (left ? 0.25 : 0.75) });
  });
  return out;
}
const waves = (s: Slam, beat: number, W: number, H: number) => {
  const go = stripHalf(H) + (beat - s.at) * W / WAVE_BEATS;
  return beat < s.at ? [] : [s.x - go, s.x + go].filter(x => x > -40 && x < W + 40);
};
export function slamHits(s: Slam, beat: number, px: number, size: number, W: number, H: number) {
  const b = beat - s.at;
  return (b >= 0 && b < 0.6 && Math.abs(px - s.x) < stripHalf(H) + size * 0.6) || waves(s, beat, W, H).some(x => Math.abs(px - x) < WAVE_HALF + size * 0.6);
}

export const makeSlamSprites = (H: number) => ({ scale: armScale(H), ...makeBatonSprites({ scale: armScale(H) }, 2) });

export function drawSlam(ctx: CanvasRenderingContext2D, s: Slam, sprites: ReturnType<typeof makeSlamSprites>, beat: number, tick: number, W: number, H: number) {
  const b = beat - s.at, half = stripHalf(H);
  ctx.save(); ctx.shadowBlur = 0; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (b < 0) { // the strip fills up from the bottom: when it is full, the baton lands
    const t = 1 + b / SLAM_WARN;
    ctx.fillStyle = "rgba(255,51,68,0.12)"; ctx.fillRect(s.x - half, 0, half * 2, H);
    ctx.fillStyle = "rgba(255,225,77,0.2)"; ctx.fillRect(s.x - half, H * (1 - t), half * 2, H * t);
    ctx.setLineDash([18, 12]); ctx.lineDashOffset = -beat * 14; ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.strokeRect(s.x - half, -10, half * 2, H + 20); ctx.setLineDash([]);
    const z = Math.min(half * 0.6, H * 0.07) * (1 + 0.12 * Math.sin(beat * Math.PI * 2)), cy = H * 0.5;
    ctx.beginPath(); ctx.moveTo(s.x, cy - z); ctx.lineTo(s.x + z * 1.1, cy + z * 0.85); ctx.lineTo(s.x - z * 1.1, cy + z * 0.85); ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#1A0A12"; ctx.fillRect(s.x - z * 0.11, cy - z * 0.35, z * 0.22, z * 0.62); ctx.beginPath(); ctx.arc(s.x, cy + z * 0.55, z * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  for (const x of waves(s, beat, W, H)) for (const [w, col] of [[44, "rgba(255,51,68,0.16)"], [22, RED], [7, "#FFFFFF"]] as const) {
    ctx.beginPath(); for (let i = 0; i <= 16; i++) { const zig = (i % 2 ? 9 : -9) * Math.sin(tick * 0.3 + i); i ? ctx.lineTo(x + zig, H * i / 16) : ctx.moveTo(x + zig, 0); }
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  }
  if (b > -0.35 && b < 1.8) { // drops fast, rests, pulls back up
    const up = b < 0 ? (b / 0.35) ** 2 : smooth((b - 0.8) / 1), k = sprites.scale, top = H * 0.92 - 1560 * k - up * H * 1.4;
    drawSprite(ctx, sprites.baton[Math.floor(tick / 7) % sprites.baton.length], "limbL", s.x, top, k);
    drawSprite(ctx, sprites.arm, "armL", s.x, top, k);
    if (b >= 0) for (const [w, a] of [[26, 0.2], [8, 1]]) { ctx.globalAlpha = a * Math.max(0, 1 - b / 1.8); ctx.beginPath(); ctx.ellipse(s.x, H * 0.92, half * (1 + b * 1.6), half * 0.3 * (1 + b), 0, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = GOLD; ctx.stroke(); }
  }
  ctx.restore();
}
