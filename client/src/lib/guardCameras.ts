/**
 * The Prison Guard's spotlight cameras, and what happens when they shoot each
 * other: he falls over, and three dashes break the dome holding Neo's chip.
 */
import { GUARD_ROUTINE, guardDome, smooth } from "./guardBoss";
import { drawNeoChip } from "./neoChip";

const PINK = "#FF2D95", PALE = "#FFD1E9", GOLD = "#FFE14D", GLASS = "#00FFE0", DARK = "#1A0614";
type Pt = [number, number];
export type CamAim = { x: number; y: number; locked: boolean; lined: boolean };

export const DOME_HITS = 3;
/** Beats after the cameras blow up: he wobbles, falls, lies there, gets back up. */
export const FALL = { wobble: 1, fall: 3, open: 5, rise: 31, up: 34 };
/** Beats from the dome breaking to the level being won. */
export const CHIP_BEATS = 11;

/** One camera on each side wall, just under the hearts and the score. */
export function cameraSpots(W: number, H: number) {
  const r = Math.max(24, Math.min(46, Math.min(W, H) * 0.056)), y = Math.max(130, H * 0.23);
  return { r, y, xs: [r * 1.5, W - r * 1.5] as Pt };
}

/** Which bit of the camera attack we are in, or null when they are away. */
export function cameraStage(beat: number) {
  const c = GUARD_ROUTINE.cameras, b = beat % GUARD_ROUTINE.length;
  if (b < c.enter || b >= c.gone) return null;
  const out = b < c.ready ? smooth((b - c.enter) / (c.ready - c.enter)) : 1 - smooth((b - c.leave) / (c.gone - c.leave));
  const shot = c.shots.findIndex(s => b < s + c.beam);
  if (b < c.ready || shot < 0) return { out, mode: "idle" as const, shot, charge: 0 };
  const at = c.shots[shot], from = shot ? c.shots[shot - 1] + c.beam : c.ready;
  if (b >= at) return { out, mode: "fire" as const, shot, charge: 1 };
  return { out, mode: b >= at - c.lock ? "lock" as const : "track" as const, shot, charge: (b - from) / (at - from) };
}

/** Would both cameras hit each other if they fired through this point? */
export function camerasLinedUp(x: number, y: number, W: number, H: number) {
  const s = cameraSpots(W, H), near = Math.max(50, s.r * 1.6);
  if (x < s.xs[0] + s.r || x > s.xs[1] - s.r) return false;
  return [0, 1].every(i => Math.abs((y - s.y) / (x - s.xs[i])) * (s.xs[1] - s.xs[0]) < near);
}

const BEAM = 26;
/** Is a player standing in either laser? */
export function inCameraBeam(aim: CamAim, px: number, py: number, size: number, W: number, H: number) {
  const s = cameraSpots(W, H);
  return s.xs.some((cx, i) => {
    const [ex, ey] = aim.lined ? [s.xs[1 - i], s.y] : [aim.x, aim.y], a = Math.atan2(ey - s.y, ex - cx);
    const dx = px - cx, dy = py - s.y, along = dx * Math.cos(a) + dy * Math.sin(a);
    return along > 0 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < BEAM / 2 + size * 0.7;
  });
}

function say(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, W: number, col: string, grow = 1) {
  const size = Math.max(16, Math.min(34, W * 0.03)) * grow;
  ctx.save(); ctx.shadowBlur = 0; ctx.font = `900 ${size}px Orbitron, sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round";
  ctx.lineWidth = 8; ctx.strokeStyle = "#05060C"; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y); ctx.restore();
}

function drawCamera(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, side: 1 | -1, angle: number, col: string, blink: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = "round"; ctx.shadowBlur = 0;
  // Bracket on the wall
  ctx.fillStyle = DARK; ctx.strokeStyle = PINK; ctx.lineWidth = r * 0.09;
  ctx.beginPath(); ctx.roundRect(side > 0 ? -r * 1.6 : r * 1.3, -r * 0.75, r * 0.3, r * 1.5, r * 0.08); ctx.fill(); ctx.stroke();
  ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.moveTo(-side * r * 1.3, 0); ctx.lineTo(0, 0); ctx.stroke();
  ctx.rotate(angle); if (side < 0) ctx.scale(1, -1); // keep the light on top
  // Body, hood and lens
  ctx.lineWidth = r * 0.1;
  ctx.beginPath(); ctx.roundRect(-r * 0.95, -r * 0.5, r * 1.6, r, r * 0.16); ctx.fillStyle = "#3A0F2A"; ctx.fill(); ctx.strokeStyle = PINK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.5); ctx.lineTo(r * 1.05, -r * 0.66); ctx.lineTo(r * 1.05, -r * 0.48); ctx.lineTo(-r * 0.8, -r * 0.34); ctx.closePath(); ctx.fillStyle = PINK; ctx.fill();
  ctx.beginPath(); ctx.roundRect(r * 0.6, -r * 0.4, r * 0.32, r * 0.8, r * 0.08); ctx.fillStyle = DARK; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.95, 0, r * 0.14, r * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(-r * 0.6, 0, r * 0.13, 0, Math.PI * 2); ctx.fillStyle = blink ? "#FFFFFF" : "#66103C"; ctx.fill();
  for (const d of [-0.2, 0, 0.2]) { ctx.beginPath(); ctx.moveTo(-r * 0.3, d * r); ctx.lineTo(r * 0.35, d * r); ctx.lineWidth = r * 0.05; ctx.strokeStyle = PALE; ctx.stroke(); }
  ctx.restore();
}

export function drawCameras(ctx: CanvasRenderingContext2D, beat: number, aim: CamAim, W: number, H: number) {
  const st = cameraStage(beat); if (!st) return;
  const s = cameraSpots(W, H), col = aim.lined ? GOLD : PINK, far = Math.hypot(W, H);
  const aiming = st.mode === "track" || st.mode === "lock", flash = st.mode === "lock" ? Math.floor(beat * 6) % 2 === 0 : Math.floor(beat * (1 + st.charge * 3)) % 2 === 0;
  ctx.save(); ctx.shadowBlur = 0; ctx.lineCap = "round";
  if (aiming) { // the line to stand on
    ctx.setLineDash([4, 16]); ctx.lineDashOffset = -beat * 8; ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.moveTo(s.xs[0] + s.r, s.y); ctx.lineTo(s.xs[1] - s.r, s.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  const angles = s.xs.map((cx, i) => st.mode === "fire" && aim.lined ? (i ? Math.PI : 0) : Math.atan2(aim.y - s.y, aim.x - cx));
  s.xs.forEach((cx, i) => {
    const a = angles[i], reach = st.mode === "fire" && aim.lined ? s.xs[1] - s.xs[0] : far;
    ctx.save(); ctx.translate(cx, s.y); ctx.rotate(a);
    if (aiming) { // spotlight gets narrower as it gets ready to fire
      const wide = 0.02 + 0.13 * (1 - st.charge), g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, col + "88"); g.addColorStop(1, col + "14");
      ctx.beginPath(); ctx.moveTo(s.r, 0); ctx.lineTo(far, -far * wide); ctx.lineTo(far, far * wide); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); ctx.moveTo(s.r, 0); ctx.lineTo(far, 0); ctx.lineWidth = st.mode === "lock" ? 4 : 2; ctx.strokeStyle = st.mode === "lock" && flash ? "#FFFFFF" : col; ctx.stroke();
    } else if (st.mode === "fire") for (const [w, c] of [[BEAM * 2.2, col + "33"], [BEAM, col], [BEAM * 0.4, "#FFFFFF"]] as const) {
      ctx.beginPath(); ctx.moveTo(s.r, 0); ctx.lineTo(reach, 0); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
    }
    ctx.restore();
  });
  s.xs.forEach((cx, i) => drawCamera(ctx, cx + (i ? 1 : -1) * (1 - st.out) * s.r * 3.5, s.y, s.r, i ? -1 : 1, st.mode === "idle" ? (i ? Math.PI - 0.6 : 0.6) : angles[i], st.mode === "idle" ? PINK : col, flash));
  ctx.restore();
  if (st.mode === "lock") say(ctx, aim.lined ? "NOW DODGE!" : "DODGE!", W / 2, H * 0.6, W, aim.lined ? GOLD : "#FFFFFF", 1.2);
  else if (st.mode === "track") say(ctx, aim.lined ? "LINED UP! STAY THERE..." : "GET BETWEEN THE CAMERAS!", W / 2, H * 0.6, W, aim.lined ? GOLD : "#FFFFFF");
}

/** Both cameras blowing up. t is beats since they hit each other. */
export function drawCameraBlast(ctx: CanvasRenderingContext2D, t: number, W: number, H: number) {
  if (t < 0 || t > 3.5) return;
  const s = cameraSpots(W, H), fade = 1 - t / 3.5;
  ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = fade;
  for (const cx of s.xs) {
    for (const [w, c] of [[34, GOLD + "33"], [14, GOLD], [5, "#FFFFFF"]] as const) { ctx.beginPath(); ctx.arc(cx, s.y, s.r + smooth(t / 3.5) * W * 0.45, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + cx, d = s.r * (0.5 + t * (1.4 + (i * 7 % 5) * 0.35)), z = s.r * (0.18 + (i % 3) * 0.08);
      ctx.save(); ctx.translate(cx + Math.cos(a) * d, s.y + Math.sin(a) * d + t * t * 9); ctx.rotate(a + t * 3); ctx.fillStyle = i % 3 ? PINK : GOLD;
      ctx.beginPath(); ctx.moveTo(-z, z * 0.7); ctx.lineTo(z, z * 0.4); ctx.lineTo(0, -z); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

/** How far over he is: 0 = standing, 1 = flat on the floor. t is beats since the cameras blew up. */
export function guardTilt(t: number, broken: boolean) {
  if (t < FALL.fall) return t < FALL.wobble ? 0 : Math.sin((t - FALL.wobble) * 5) * 0.09;
  const down = Math.min(1, (t - FALL.fall) / (FALL.open - FALL.fall));
  return t < FALL.open ? down * down : broken || t < FALL.rise ? 1 : 1 - smooth((t - FALL.rise) / (FALL.up - FALL.rise));
}
/** Where his middle is while falling, and where that puts the chip dome. */
export function guardLying(standX: number, standY: number, tilt: number, height: number, W: number, H: number) {
  const m = Math.max(0, tilt), x = standX + (W / 2 - standX) * m, y = standY + (H * 0.62 - standY) * m, turn = tilt * Math.PI / 2;
  const dome = guardDome(1, 0, 0, height);
  return { x, y, turn, dome: { x: x - dome.y * Math.sin(turn), y: y + dome.y * Math.cos(turn), r: dome.r } };
}
export const domeReach = (r: number) => Math.max(42, r * 1.15);

const CRACKS: Pt[][][] = [
  [[[-0.95, -0.25], [-0.55, -0.32], [-0.4, -0.05], [-0.05, -0.12], [0.1, 0.15]], [[-0.4, -0.05], [-0.45, 0.35], [-0.2, 0.5]]],
  [[[0.7, -0.7], [0.45, -0.4], [0.5, -0.1], [0.1, 0.15], [0.2, 0.55], [-0.02, 0.95]], [[0.5, -0.1], [0.95, 0.1]], [[-0.05, -0.12], [-0.12, -0.6], [0.05, -0.95]]],
];
/** Cracks in the glass after one and two hits, or a smashed hole after three. */
export function drawDomeDamage(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, turn: number, hits: number) {
  if (!hits) return;
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(turn); ctx.shadowBlur = 0; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (hits < DOME_HITS) for (const [w, c] of [[d.r * 0.16, "#00101888"], [Math.max(2, d.r * 0.065), "#FFFFFF"]] as const) {
    ctx.beginPath(); CRACKS.slice(0, hits).flat().forEach(line => line.forEach(([a, b], i) => i ? ctx.lineTo(a * d.r, b * d.r) : ctx.moveTo(a * d.r, b * d.r))); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
  } else {
    ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, q = d.r * (i % 2 ? 0.8 : 1.06); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath();
    ctx.fillStyle = "#05060C"; ctx.fill(); ctx.lineWidth = Math.max(2, d.r * 0.06); ctx.strokeStyle = GLASS; ctx.stroke();
  }
  ctx.restore();
}

/** Shows the player where to dash and how many hits are left. */
export function drawDomeTarget(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, hits: number, beat: number, W: number, H: number) {
  const throb = 0.5 + 0.5 * Math.sin(beat * Math.PI), R = domeReach(d.r) * (1.35 + throb * 0.3), size = Math.min(W, H) * 0.022;
  ctx.save(); ctx.shadowBlur = 0;
  for (const [w, c] of [[16, GOLD + "33"], [5, GOLD]] as const) { ctx.beginPath(); ctx.arc(d.x, d.y, R, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
  for (let i = 0; i < 4; i++) { // arrows pointing in
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.PI / 4 + i * Math.PI / 2); ctx.beginPath(); ctx.moveTo(R + size * 0.6, 0); ctx.lineTo(R + size * 2, -size * 0.9); ctx.lineTo(R + size * 2, size * 0.9); ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill(); ctx.restore();
  }
  const ty = Math.max(150, H * 0.27);
  say(ctx, "DASH INTO THE DOME!", W / 2, ty, W, GOLD, 1.15);
  for (let i = 0; i < DOME_HITS; i++) {
    ctx.beginPath(); ctx.arc(W / 2 + (i - (DOME_HITS - 1) / 2) * size * 3, ty + size * 2.2, size, 0, Math.PI * 2);
    ctx.fillStyle = i < hits ? GOLD : "#05060C"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  }
  ctx.restore();
}

/** Glass flying off the dome after a hit. t is beats since the hit. */
export function drawGlass(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, t: number, big: boolean) {
  const life = big ? 4 : 2; if (t < 0 || t > life) return;
  const out = domeReach(d.r) * (big ? 4 : 2.2) * smooth(t / life);
  ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = 1 - t / life;
  ctx.beginPath(); ctx.arc(d.x, d.y, d.r + out, 0, Math.PI * 2); ctx.lineWidth = big ? 12 : 6; ctx.strokeStyle = "#FFFFFF"; ctx.stroke();
  for (let i = 0, n = big ? 20 : 9; i < n; i++) {
    const a = i * Math.PI * 2 / n + 0.3, q = d.r * 0.6 + out * (0.5 + (i * 5 % 7) / 10), z = d.r * (0.16 + (i % 3) * 0.08);
    ctx.save(); ctx.translate(d.x + Math.cos(a) * q, d.y + Math.sin(a) * q); ctx.rotate(a * 3 + t * 2);
    ctx.beginPath(); ctx.moveTo(0, -z * 1.4); ctx.lineTo(z, z); ctx.lineTo(-z * 0.7, z * 0.5); ctx.closePath(); ctx.fillStyle = i % 2 ? GLASS : "#FFFFFF"; ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

/** Neo's chip floats up out of the broken dome. t is beats since it broke. */
export function drawChipPrize(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, t: number, chip: HTMLCanvasElement, W: number, H: number) {
  const up = smooth(t / 5), x = d.x + (W / 2 - d.x) * up, y = d.y + (H * 0.45 - d.y) * up, h = d.r * 1.2 + (chip.height / 1.3 - d.r * 1.2) * up;
  ctx.save(); ctx.translate(x, y); ctx.shadowBlur = 0; ctx.rotate(t * 0.12); ctx.globalAlpha = 0.22 * up; ctx.fillStyle = GOLD;
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(h * 1.3, -h * 0.13); ctx.lineTo(h * 1.3, h * 0.13); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const k = h * 1.3 / chip.height; ctx.drawImage(chip, x - chip.width * k / 2, y - chip.height * k / 2, chip.width * k, chip.height * k);
  if (t > 3) say(ctx, "YOU GOT NEO'S CHIP!", W / 2, Math.min(H * 0.86, y + h * 0.85), W, GOLD, 1.2);
}
export function makeChipSprite(W: number, H: number) {
  const h = Math.min(W, H) * 0.42, cv = document.createElement("canvas"); cv.width = cv.height = Math.ceil(h * 1.3);
  drawNeoChip(cv.getContext("2d")!, { x: cv.width / 2, y: cv.height / 2, height: h });
  return cv;
}
