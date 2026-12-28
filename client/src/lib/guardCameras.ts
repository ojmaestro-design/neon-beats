/**
 * The Prison Guard's spotlight cameras, and what happens when they shoot each
 * other: he falls over, and three dashes break the dome holding Neo's chip.
 */
import { GUARD_ROUTINES, guardDome, smooth, type GuardPhase } from "./guardBoss";
import { drawNeoChip } from "./neoChip";

const MAIN = { 1: "#FF2D95", 2: "#FF3344" } as const, PALE = "#FFD1E9", GOLD = "#FFE14D", GLASS = "#00FFE0", DARK = "#1A0614";
type Pt = [number, number];
/** Six cameras: 0 to 2 down the left wall, 3 to 5 down the right. */
export type Cameras = { x: number; y: number; dead: boolean[]; pairs: Pt[]; blasts: { cam: number; at: number }[] };
export const newCameras = (x: number, y: number): Cameras => ({ x, y, dead: Array(6).fill(false), pairs: [], blasts: [] });

/** Dashes needed to break the dome: the second one is reinforced. */
export const DOME_HITS = { 1: 3, 2: 5 };
/** Beats after the cameras blow up: he wobbles, falls, lies there, gets back up. */
export const FALL = { wobble: 1, fall: 3, open: 5, rise: 31, up: 34 };
/** Beats from the dome breaking to the level being won. */
export const CHIP_BEATS = 11;
/** End of phase 1, in beats after the dome breaks: he snatches the chip back, turns red, stands up. */
export const CHANGE = { snatch: 7, red: 10, rise: 11, done: 14 };

/** Three cameras down each side wall, starting under the hearts and the score. */
export function cameraSpots(W: number, H: number) {
  const r = Math.max(22, Math.min(42, Math.min(W, H) * 0.052)), top = Math.max(130, H * 0.23), gap = Math.max(66, H * 0.19);
  return { r, at: Array.from({ length: 6 }, (_, i): Pt => [i < 3 ? r * 1.5 : W - r * 1.5, top + (i % 3) * gap]) };
}

/** Which bit of the camera attack we are in, or null when they are away. */
export function cameraStage(beat: number, phase: GuardPhase) {
  const r = GUARD_ROUTINES[phase], c = r.cameras, b = beat % r.length;
  if (b < c.enter || b >= c.gone) return null;
  const out = b < c.ready ? smooth((b - c.enter) / (c.ready - c.enter)) : 1 - smooth((b - c.leave) / (c.gone - c.leave));
  const shot = c.shots.findIndex(s => b < s + c.beam);
  if (b < c.ready || shot < 0) return { out, mode: "idle" as const, shot, charge: 0 };
  const at = c.shots[shot], from = shot ? c.shots[shot - 1] + c.beam : c.ready;
  if (b >= at) return { out, mode: "fire" as const, shot, charge: 1 };
  return { out, mode: b >= at - c.lock ? "lock" as const : "track" as const, shot, charge: (b - from) / (at - from) };
}

/** Which cameras would hit each other if they all fired through this point? Each can only pair up once. */
export function cameraPairs(x: number, y: number, dead: boolean[], W: number, H: number): Pt[] {
  const { r, at } = cameraSpots(W, H), near = Math.max(48, r * 1.6), found: { l: number; r: number; miss: number }[] = [];
  /** How far a shot from one camera through the point misses the other. */
  const miss = ([ax, ay]: Pt, [bx, by]: Pt) => Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(x - ax, y - ay);
  if (x < at[0][0] + r || x > at[3][0] - r) return [];
  for (let l = 0; l < 3; l++) for (let q = 3; q < 6; q++) if (!dead[l] && !dead[q]) {
    const worst = Math.max(miss(at[l], at[q]), miss(at[q], at[l]));
    if (worst < near) found.push({ l, r: q, miss: worst });
  }
  const pairs: Pt[] = [];
  for (const f of found.sort((p, q) => p.miss - q.miss)) if (!pairs.some(([l, q]) => l === f.l || q === f.r)) pairs.push([f.l, f.r]);
  return pairs;
}
const partner = (c: Cameras, i: number) => { const p = c.pairs.find(q => q.includes(i)); return p ? (p[0] === i ? p[1] : p[0]) : null; };

const BEAM = 24;
/** Is a player standing in any laser? */
export function inCameraBeam(c: Cameras, px: number, py: number, size: number, W: number, H: number) {
  const { at } = cameraSpots(W, H);
  return at.some(([cx, cy], i) => {
    if (c.dead[i]) return false;
    const mate = partner(c, i), [ex, ey] = mate === null ? [c.x, c.y] : at[mate], a = Math.atan2(ey - cy, ex - cx);
    const dx = px - cx, dy = py - cy, along = dx * Math.cos(a) + dy * Math.sin(a);
    return along > 0 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < BEAM / 2 + size * 0.7;
  });
}

function say(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, W: number, col: string, grow = 1) {
  const size = Math.max(16, Math.min(34, W * 0.03)) * grow;
  ctx.save(); ctx.shadowBlur = 0; ctx.font = `900 ${size}px Orbitron, sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round";
  ctx.lineWidth = 8; ctx.strokeStyle = "#05060C"; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y); ctx.restore();
}

function drawCamera(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, side: 1 | -1, angle: number, col: string, blink: boolean, main: string) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = "round"; ctx.shadowBlur = 0;
  // Bracket on the wall
  ctx.fillStyle = DARK; ctx.strokeStyle = main; ctx.lineWidth = r * 0.09;
  ctx.beginPath(); ctx.roundRect(side > 0 ? -r * 1.6 : r * 1.3, -r * 0.75, r * 0.3, r * 1.5, r * 0.08); ctx.fill(); ctx.stroke();
  ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.moveTo(-side * r * 1.3, 0); ctx.lineTo(0, 0); ctx.stroke();
  ctx.rotate(angle); if (side < 0) ctx.scale(1, -1); // keep the light on top
  // Body, hood and lens
  ctx.lineWidth = r * 0.1;
  ctx.beginPath(); ctx.roundRect(-r * 0.95, -r * 0.5, r * 1.6, r, r * 0.16); ctx.fillStyle = "#3A0F2A"; ctx.fill(); ctx.strokeStyle = main; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.5); ctx.lineTo(r * 1.05, -r * 0.66); ctx.lineTo(r * 1.05, -r * 0.48); ctx.lineTo(-r * 0.8, -r * 0.34); ctx.closePath(); ctx.fillStyle = main; ctx.fill();
  ctx.beginPath(); ctx.roundRect(r * 0.6, -r * 0.4, r * 0.32, r * 0.8, r * 0.08); ctx.fillStyle = DARK; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.95, 0, r * 0.14, r * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(-r * 0.6, 0, r * 0.13, 0, Math.PI * 2); ctx.fillStyle = blink ? "#FFFFFF" : "#66103C"; ctx.fill();
  for (const d of [-0.2, 0, 0.2]) { ctx.beginPath(); ctx.moveTo(-r * 0.3, d * r); ctx.lineTo(r * 0.35, d * r); ctx.lineWidth = r * 0.05; ctx.strokeStyle = PALE; ctx.stroke(); }
  ctx.restore();
}

export function drawCameras(ctx: CanvasRenderingContext2D, beat: number, phase: GuardPhase, c: Cameras, W: number, H: number) {
  const st = cameraStage(beat, phase); if (!st) return;
  const { r, at } = cameraSpots(W, H), main = MAIN[phase], far = Math.hypot(W, H), alive = at.map((_, i) => i).filter(i => !c.dead[i]);
  const aiming = st.mode === "track" || st.mode === "lock", flash = Math.floor(beat * (st.mode === "lock" ? 6 : 1 + st.charge * 3)) % 2 === 0;
  ctx.save(); ctx.shadowBlur = 0; ctx.lineCap = "round";
  if (aiming) { // the lines to stand on
    const left = alive.filter(i => i < 3), right = alive.filter(i => i > 2);
    ctx.setLineDash([4, 16]); ctx.lineDashOffset = -beat * 8; ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.45; ctx.beginPath();
    left.forEach((l, n) => { ctx.moveTo(at[l][0] + r, at[l][1]); ctx.lineTo(at[right[n]][0] - r, at[right[n]][1]); });
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  const looks = alive.map(i => {
    const [cx, cy] = at[i], mate = partner(c, i), firing = st.mode === "fire" && mate !== null, [ex, ey] = firing ? at[mate!] : [c.x, c.y];
    const rest = i < 3 ? 0.4 : Math.PI - 0.4;
    return { i, cx, cy, col: mate === null ? main : GOLD, angle: st.mode === "idle" ? rest : Math.atan2(ey - cy, ex - cx), reach: firing ? Math.hypot(ex - cx, ey - cy) : far };
  });
  for (const { cx, cy, col, angle, reach } of looks) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    if (aiming) { // spotlight gets narrower as it gets ready to fire
      const wide = 0.012 + 0.07 * (1 - st.charge);
      ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(far, -far * wide); ctx.lineTo(far, far * wide); ctx.closePath(); ctx.fillStyle = col + "2A"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(far, 0); ctx.lineWidth = st.mode === "lock" ? 4 : 2; ctx.strokeStyle = st.mode === "lock" && flash ? "#FFFFFF" : col; ctx.stroke();
    } else if (st.mode === "fire") for (const [w, k] of [[BEAM * 2.2, col + "33"], [BEAM, col], [BEAM * 0.4, "#FFFFFF"]] as const) {
      ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(reach, 0); ctx.lineWidth = w; ctx.strokeStyle = k; ctx.stroke();
    }
    ctx.restore();
  }
  for (const { i, cx, cy, col, angle } of looks) drawCamera(ctx, cx + (i > 2 ? 1 : -1) * (1 - st.out) * r * 3.5, cy, r, i > 2 ? -1 : 1, angle, col, flash, main);
  ctx.restore();
  const n = c.pairs.length, ty = H * 0.8;
  if (!alive.length) return;
  if (st.mode === "lock") say(ctx, n ? "NOW DODGE!" : "DODGE!", W / 2, ty, W, n ? GOLD : "#FFFFFF", 1.2);
  else if (st.mode === "track") say(ctx, n > 1 ? `${n * 2} CAMERAS LINED UP! STAY THERE...` : n ? "LINED UP! STAY THERE..." : "GET BETWEEN THE CAMERAS!", W / 2, ty, W, n ? GOLD : "#FFFFFF");
}

/** Cameras blowing up. */
export function drawCameraBlasts(ctx: CanvasRenderingContext2D, c: Cameras, beat: number, phase: GuardPhase, W: number, H: number) {
  const { r, at } = cameraSpots(W, H);
  ctx.save(); ctx.shadowBlur = 0;
  for (const { cam, at: when } of c.blasts) {
    const t = beat - when, [cx, cy] = at[cam]; if (t < 0 || t > 3) continue;
    ctx.globalAlpha = 1 - t / 3;
    for (const [w, k] of [[26, GOLD + "33"], [11, GOLD], [4, "#FFFFFF"]] as const) { ctx.beginPath(); ctx.arc(cx, cy, r + smooth(t / 3) * W * 0.2, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = k; ctx.stroke(); }
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI / 4.5 + cam, d = r * (0.5 + t * (1.4 + (i * 7 % 5) * 0.35)), z = r * (0.2 + (i % 3) * 0.08);
      ctx.save(); ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d + t * t * 9); ctx.rotate(a + t * 3); ctx.fillStyle = i % 3 ? MAIN[phase] : GOLD;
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
export function guardLying(standX: number, standY: number, tilt: number, height: number, W: number, H: number, phase: GuardPhase) {
  const m = Math.max(0, tilt), x = standX + (W / 2 - standX) * m, y = standY + (H * 0.62 - standY) * m, turn = tilt * Math.PI / 2;
  const dome = guardDome(phase, 0, 0, height);
  return { x, y, turn, dome: { x: x - dome.y * Math.sin(turn), y: y + dome.y * Math.cos(turn), r: dome.r } };
}
export const domeReach = (r: number) => Math.max(42, r * 1.15);

const CRACKS: Pt[][][] = [
  [[[-0.95, -0.25], [-0.55, -0.32], [-0.4, -0.05], [-0.05, -0.12], [0.1, 0.15]], [[-0.4, -0.05], [-0.45, 0.35], [-0.2, 0.5]]],
  [[[0.7, -0.7], [0.45, -0.4], [0.5, -0.1], [0.1, 0.15], [0.2, 0.55], [-0.02, 0.95]], [[0.5, -0.1], [0.95, 0.1]], [[-0.05, -0.12], [-0.12, -0.6], [0.05, -0.95]]],
  [[[-0.7, 0.7], [-0.45, 0.35], [-0.6, 0.1]], [[0.2, 0.55], [0.6, 0.72]]],
  [[[-0.55, -0.32], [-0.35, -0.65], [-0.12, -0.6]], [[0.5, -0.1], [0.62, 0.35], [0.2, 0.55]], [[-0.2, 0.5], [-0.35, 0.92]]],
];
/** Cracks in the glass after one and two hits, or a smashed hole after three. */
export function drawDomeDamage(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, turn: number, hits: number, need: number) {
  if (!hits) return;
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(turn); ctx.shadowBlur = 0; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (hits < need) for (const [w, c] of [[d.r * 0.16, "#00101888"], [Math.max(2, d.r * 0.065), "#FFFFFF"]] as const) {
    ctx.beginPath(); CRACKS.slice(0, hits).flat().forEach(line => line.forEach(([a, b], i) => i ? ctx.lineTo(a * d.r, b * d.r) : ctx.moveTo(a * d.r, b * d.r))); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
  } else {
    ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, q = d.r * (i % 2 ? 0.8 : 1.06); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath();
    ctx.fillStyle = "#05060C"; ctx.fill(); ctx.lineWidth = Math.max(2, d.r * 0.06); ctx.strokeStyle = GLASS; ctx.stroke();
  }
  ctx.restore();
}

/** Shows the player where to dash and how many hits are left. */
export function drawDomeTarget(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, hits: number, need: number, beat: number, W: number, H: number) {
  const throb = 0.5 + 0.5 * Math.sin(beat * Math.PI), R = domeReach(d.r) * (1.35 + throb * 0.3), size = Math.min(W, H) * 0.022;
  ctx.save(); ctx.shadowBlur = 0;
  for (const [w, c] of [[16, GOLD + "33"], [5, GOLD]] as const) { ctx.beginPath(); ctx.arc(d.x, d.y, R, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
  for (let i = 0; i < 4; i++) { // arrows pointing in
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.PI / 4 + i * Math.PI / 2); ctx.beginPath(); ctx.moveTo(R + size * 0.6, 0); ctx.lineTo(R + size * 2, -size * 0.9); ctx.lineTo(R + size * 2, size * 0.9); ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill(); ctx.restore();
  }
  const ty = Math.max(150, H * 0.27);
  say(ctx, "DASH INTO THE DOME!", W / 2, ty, W, GOLD, 1.15);
  for (let i = 0; i < need; i++) {
    ctx.beginPath(); ctx.arc(W / 2 + (i - (need - 1) / 2) * size * 3, ty + size * 2.2, size, 0, Math.PI * 2);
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
export function drawChipPrize(ctx: CanvasRenderingContext2D, d: { x: number; y: number; r: number }, t: number, chip: HTMLCanvasElement, snatched: boolean, W: number, H: number) {
  if (snatched && t >= CHANGE.red) return;
  const back = snatched ? Math.max(0, (t - CHANGE.snatch) / (CHANGE.red - CHANGE.snatch)) : 0, up = smooth(t / 5) * (1 - back * back), x = d.x + (W / 2 - d.x) * up, y = d.y + (H * 0.45 - d.y) * up, h = d.r * 1.2 + (chip.height / 1.3 - d.r * 1.2) * up;
  ctx.save(); ctx.translate(x, y); ctx.shadowBlur = 0; ctx.rotate(t * 0.12); ctx.globalAlpha = 0.22 * up; ctx.fillStyle = GOLD;
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(h * 1.3, -h * 0.13); ctx.lineTo(h * 1.3, h * 0.13); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const k = h * 1.3 / chip.height; ctx.drawImage(chip, x - chip.width * k / 2, y - chip.height * k / 2, chip.width * k, chip.height * k);
  if (t > 3) say(ctx, back ? "HE SNATCHED IT BACK!" : "YOU GOT NEO'S CHIP!", W / 2, H * 0.86, W, back ? MAIN[2] : GOLD, 1.2);
}
export function makeChipSprite(W: number, H: number) {
  const h = Math.min(W, H) * 0.42, cv = document.createElement("canvas"); cv.width = cv.height = Math.ceil(h * 1.3);
  drawNeoChip(cv.getContext("2d")!, { x: cv.width / 2, y: cv.height / 2, height: h });
  return cv;
}

/** Red shockwaves and a title as he powers up. t is beats since the dome broke. */
export function drawPhaseChange(ctx: CanvasRenderingContext2D, d: { x: number; y: number }, t: number, W: number, H: number) {
  const b = t - CHANGE.red; if (b < 0) return;
  ctx.save(); ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(255,30,50,${0.45 * Math.max(0, 1 - b / 1.5)})`; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 3; i++) { const q = b - i * 0.6; if (q < 0 || q > 3) continue; ctx.globalAlpha = 1 - q / 3; ctx.beginPath(); ctx.arc(d.x, d.y, q * W * 0.25, 0, Math.PI * 2); ctx.lineWidth = 10; ctx.strokeStyle = MAIN[2]; ctx.stroke(); }
  ctx.restore();
  say(ctx, "PHASE 2", W / 2, H * 0.86, W, MAIN[2], 1.8);
}
