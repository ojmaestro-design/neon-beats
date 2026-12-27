/**
 * How bosses look. Used by BOTH the game and the boss maker's preview, so what
 * is designed in Creator Studio is exactly what turns up in the level.
 */
export type EyeType       = "single" | "double" | "slit" | "compound" | "hollow";
export type ArmorStyle    = "none" | "plates" | "spikes" | "shell";
export type BossBodyShape = "circle" | "hexagon" | "diamond" | "star";
export type MouthType     = "teeth" | "none" | "smile" | "zigzag" | "fangs";
export type HeadGear      = "none" | "horns" | "crown";
export type AngryEffect   = "colour" | "bigger" | "spikes" | "shake";

export type BossVisual = {
  eyeType: EyeType;
  bodyColor: string;
  eyeColor: string;
  armorStyle: ArmorStyle;
  bodyShape: BossBodyShape;
  bossScale: number; // 0.7 - 1.4
  mouth: MouthType;
  headGear: HeadGear;
  angry: AngryEffect[];
  angryColor: string;
};

export const DEFAULT_BOSS_VISUAL: BossVisual = {
  eyeType: "double", bodyColor: "#FF0055", eyeColor: "#FFFF00",
  armorStyle: "plates", bodyShape: "circle", bossScale: 1.0,
  mouth: "teeth", headGear: "none", angry: [], angryColor: "#FF2200",
};

export const BOSS_VISUALS_KEY = "neonbeats_boss_visuals";

export function loadBossVisual(levelId: number): BossVisual {
  try {
    const saved = JSON.parse(localStorage.getItem(BOSS_VISUALS_KEY) || "{}")[levelId];
    if (!saved) return { ...DEFAULT_BOSS_VISUAL };
    // Bosses saved before the "angry" choices existed grew spikes when bare.
    const angry = saved.angry ?? (saved.armorStyle === "none" ? ["spikes"] : []);
    return { ...DEFAULT_BOSS_VISUAL, ...saved, angry };
  } catch { return { ...DEFAULT_BOSS_VISUAL }; }
}

/** Throws if the device can't save, so the maker can say so. */
export function storeBossVisual(levelId: number, v: BossVisual) {
  const map = JSON.parse(localStorage.getItem(BOSS_VISUALS_KEY) || "{}");
  map[levelId] = v;
  localStorage.setItem(BOSS_VISUALS_KEY, JSON.stringify(map));
}

export type BossPose = {
  x: number; y: number;
  phase: number;      // 0 calm ... 3 furious
  flash: boolean;     // just been hit
  eyeOpen: number;    // 0-1
  mouthOpen: number;  // 0-1
  bodyScale: number;
  angle: number;      // turns the armour plates
  frame: number;
  lookX: number; lookY: number;
};

const isAngry = (phase: number) => phase >= 2; // below half health
// A half-typed colour would crash the canvas, so fall back until it is complete.
const colour = (c: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : fallback);

export function bossRadius(v: BossVisual, bodyScale: number, phase: number) {
  const grow = v.angry.includes("bigger") ? 1 + phase * 0.12 : 1;
  return 62 * bodyScale * (v.bossScale ?? 1) * grow;
}

export function bossColour(v: BossVisual, phase: number) {
  return v.angry.includes("colour") && isAngry(phase)
    ? colour(v.angryColor, DEFAULT_BOSS_VISUAL.angryColor)
    : colour(v.bodyColor, DEFAULT_BOSS_VISUAL.bodyColor);
}

function corners(shape: BossBodyShape): [number, number][] {
  const at = (a: number, r = 1): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  if (shape === "hexagon") return Array.from({ length: 6 }, (_, i) => at(i * Math.PI / 3 - Math.PI / 6));
  if (shape === "diamond") return [[0, -1], [0.75, 0], [0, 1], [-0.75, 0]];
  if (shape === "star")    return Array.from({ length: 10 }, (_, i) => at(i * Math.PI / 5 - Math.PI / 2, i % 2 ? 0.45 : 1));
  return [];
}

function traceBody(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, shape: BossBodyShape) {
  ctx.beginPath();
  const pts = corners(shape);
  if (!pts.length) { ctx.arc(x, y, r, 0, Math.PI * 2); return; }
  pts.forEach(([px, py], i) => i ? ctx.lineTo(x + px * r, y + py * r) : ctx.moveTo(x + px * r, y + py * r));
  ctx.closePath();
}

/** Distance from the centre to the body's outline in one direction (1 = full radius). */
function edgeAt(shape: BossBodyShape, a: number): number {
  const pts = corners(shape), dx = Math.cos(a), dy = Math.sin(a);
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    const ex = bx - ax, ey = by - ay, det = ex * dy - ey * dx;
    if (Math.abs(det) < 1e-9) continue;
    const t = (ex * ay - ey * ax) / det, s = (dx * ay - dy * ax) / det;
    if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) return t;
  }
  return 1;
}

export function drawBoss(ctx: CanvasRenderingContext2D, v: BossVisual, pose: BossPose) {
  const { phase, flash, eyeOpen, mouthOpen, frame } = pose;
  const angry = isAngry(phase);
  const r = bossRadius(v, pose.bodyScale, phase);
  const base = bossColour(v, phase);
  const col = flash ? "#FFFFFF" : base;
  const eyeCol = colour(v.eyeColor, DEFAULT_BOSS_VISUAL.eyeColor);
  const shaking = angry && v.angry.includes("shake");
  const x = pose.x + (shaking ? Math.sin(frame * 1.7) * 4 : 0);
  const y = pose.y + (shaking ? Math.cos(frame * 2.3) * 3 : 0);
  const pulse = 0.88 + Math.sin(frame * 0.06) * 0.08;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.shadowColor = col;

  // Glow ring
  ctx.beginPath(); ctx.arc(x, y, r + 14, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.globalAlpha = 0.22 * pulse; ctx.shadowBlur = 28; ctx.stroke();

  // Spikes grow out from behind the body
  if (v.armorStyle === "spikes" || (angry && v.angry.includes("spikes"))) {
    const n = v.armorStyle === "spikes" && !(angry && v.angry.includes("spikes")) ? 8 : 8 + phase * 2;
    ctx.globalAlpha = 0.85; ctx.shadowBlur = 12;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2;
      const edge = r * edgeAt(v.bodyShape, a);
      const tip = edge + r * (0.34 + Math.sin(frame * 0.1 + i) * 0.04), half = r * 0.11;
      const nx = -Math.sin(a) * half, ny = Math.cos(a) * half, inner = edge * 0.9;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * inner + nx, y + Math.sin(a) * inner + ny);
      ctx.lineTo(x + Math.cos(a) * tip, y + Math.sin(a) * tip);
      ctx.lineTo(x + Math.cos(a) * inner - nx, y + Math.sin(a) * inner - ny);
      ctx.closePath(); ctx.fill();
    }
  }

  // Horns sit behind the body too
  if (v.headGear === "horns") {
    ctx.globalAlpha = 0.95; ctx.shadowBlur = 14;
    for (const side of [-1, 1]) {
      const a = -Math.PI / 2 + side * 0.6, edge = r * edgeAt(v.bodyShape, a) * 0.88;
      const hx = x + Math.cos(a) * edge, hy = y + Math.sin(a) * edge;
      ctx.beginPath();
      ctx.moveTo(hx - side * r * 0.16, hy);
      ctx.quadraticCurveTo(hx + side * r * 0.2, hy - r * 0.2, hx + side * r * 0.24, hy - r * 0.62);
      ctx.quadraticCurveTo(hx + side * r * 0.5, hy - r * 0.1, hx + side * r * 0.14, hy + r * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }

  // Body
  traceBody(ctx, x, y, r, v.bodyShape);
  const grad = ctx.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
  grad.addColorStop(0, flash ? "#ffffff" : `${base}66`);
  grad.addColorStop(1, flash ? "#ffffff" : "#080814");
  ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.fillStyle = "#080814"; ctx.fill(); // hides what is behind
  ctx.fillStyle = grad; ctx.globalAlpha = 0.95; ctx.shadowBlur = 40; ctx.fill();
  ctx.lineWidth = 3.5; ctx.globalAlpha = pulse; ctx.shadowBlur = 30; ctx.stroke();

  // Plates and shell
  ctx.fillStyle = col;
  if (v.armorStyle === "plates") {
    ctx.globalAlpha = 0.6; ctx.shadowBlur = 10;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + pose.angle, d = r * 0.82 * edgeAt(v.bodyShape, a);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.12, 0, Math.PI * 2); ctx.fill();
    }
  } else if (v.armorStyle === "shell") {
    ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.globalAlpha = 0.55; ctx.lineWidth = 5; ctx.setLineDash([14, 8]); ctx.stroke(); ctx.setLineDash([]);
  }

  // Crown
  if (v.headGear === "crown") {
    const w = r * 0.42, h = r * 0.42, cy = y - r * edgeAt(v.bodyShape, -Math.PI / 2) + r * (v.bodyShape === "circle" || v.bodyShape === "hexagon" ? 0.1 : 0.3);
    ctx.fillStyle = flash ? "#FFFFFF" : "#FFD700"; ctx.shadowColor = "#FFD700"; ctx.shadowBlur = 14; ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(x - w, cy); ctx.lineTo(x - w * 1.1, cy - h); ctx.lineTo(x - w * 0.5, cy - h * 0.5);
    ctx.lineTo(x, cy - h * 1.2); ctx.lineTo(x + w * 0.5, cy - h * 0.5); ctx.lineTo(x + w * 1.1, cy - h);
    ctx.lineTo(x + w, cy); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Eyes
  const ox = r * 0.32, oy = r * 0.1;
  const eyeScale = v.eyeType === "compound" ? 0.55 : v.eyeType === "single" ? 1.1 : 1;
  const eyeW = r * 0.28 * eyeScale, eyeH = eyeW * eyeOpen;
  const eyes: [number, number][] =
    v.eyeType === "single" ? [[x, y - oy * 0.5]]
    : v.eyeType === "compound" ? [
        [x - ox * 1.1, y - oy * 1.4], [x, y - oy * 2.6], [x + ox * 1.1, y - oy * 1.4],
        [x - ox * 0.55, y + oy * 0.8], [x + ox * 0.55, y + oy * 0.8]]
    : [[x - ox, y - oy], [x + ox, y - oy]];

  for (const [ex, ey] of eyes) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(ex, ey, eyeW, Math.max(2, eyeH), 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.95; ctx.shadowBlur = 10; ctx.shadowColor = "#FFFFFF";
    if (v.eyeType === "hollow") { ctx.strokeStyle = eyeCol; ctx.lineWidth = Math.max(2, eyeW * 0.18); ctx.stroke(); }
    else { ctx.fillStyle = flash ? "#FF0055" : "#FFFFFF"; ctx.fill(); }
    const look = Math.atan2(pose.lookY - ey, pose.lookX - ex);
    const ix = ex + Math.cos(look) * eyeW * 0.22, iy = ey + Math.sin(look) * Math.min(eyeW * 0.22, eyeH * 0.5);
    const ir = Math.max(1, eyeW * 0.6 * eyeOpen), slit = v.eyeType === "slit";
    ctx.beginPath(); ctx.ellipse(ix, iy, ir, ir, 0, 0, Math.PI * 2);
    ctx.fillStyle = eyeCol; ctx.globalAlpha = 0.95; ctx.shadowBlur = 15; ctx.shadowColor = eyeCol; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ix, iy, ir * (slit ? 0.16 : 0.5), ir * (slit ? 0.9 : 0.5), 0, 0, Math.PI * 2);
    ctx.fillStyle = "#000011"; ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.fill();
    ctx.beginPath(); ctx.arc(ix - ir * 0.3, iy - ir * 0.3, ir * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = 0.8; ctx.fill();
    ctx.restore();
  }

  // Angry eyebrows (drawn on whichever eyes exist)
  if (phase >= 1) {
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.8; ctx.shadowBlur = 8; ctx.shadowColor = col;
    const slant = phase * 4;
    const brow = (ex: number, ey: number, dir: number) => {
      ctx.beginPath();
      ctx.moveTo(ex - eyeW * 0.8, ey - eyeH - 4 - dir * slant);
      ctx.lineTo(ex + eyeW * 0.8, ey - eyeH - 4 + dir * slant);
      ctx.stroke();
    };
    if (eyes.length === 1) brow(eyes[0][0], eyes[0][1] - 2, 0);
    else { const right = eyes.length === 5 ? 2 : 1; brow(...eyes[0], 1); brow(...eyes[right], -1); }
    ctx.restore();
  }

  drawMouth(ctx, v.mouth, x, y + r * 0.38, r, mouthOpen, flash ? "#FF0055" : col);
}

function drawMouth(ctx: CanvasRenderingContext2D, mouth: MouthType, x: number, y: number, r: number, open: number, col: string) {
  if (mouth === "none") return;
  const w = r * 0.55, half = w / 2;
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.shadowBlur = 12; ctx.shadowColor = col; ctx.globalAlpha = 0.9;

  if (mouth === "smile") {
    // Opens into a wide grin, never any teeth
    const drop = r * (0.14 + open * 0.2);
    ctx.beginPath(); ctx.moveTo(x - half, y - 3); ctx.quadraticCurveTo(x, y + drop * 2, x + half, y - 3);
    if (open > 0.3) { ctx.closePath(); ctx.fillStyle = "#000011"; ctx.fill(); }
    ctx.stroke();
  } else if (mouth === "zigzag") {
    const amp = r * (0.05 + open * 0.1), steps = 6;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const px = x - half + (i / steps) * w, py = y + (i % 2 ? amp : -amp);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  } else if (mouth === "fangs") {
    const h = r * (0.05 + open * 0.16);
    ctx.beginPath(); ctx.ellipse(x, y, half, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#000011"; ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFFFFF"; ctx.shadowBlur = 4;
    for (const side of [-1, 1]) {
      const fx = x + side * half * 0.55, top = y - h * 0.7;
      ctx.beginPath(); ctx.moveTo(fx - r * 0.06, top); ctx.lineTo(fx + r * 0.06, top); ctx.lineTo(fx, top + r * 0.2); ctx.closePath(); ctx.fill();
    }
  } else if (open < 0.12) {
    ctx.beginPath(); ctx.moveTo(x - half, y + 2); ctx.quadraticCurveTo(x, y - 8 + open * 20, x + half, y + 2); ctx.stroke();
  } else if (open < 0.4) {
    ctx.beginPath(); ctx.moveTo(x - half, y - 4); ctx.quadraticCurveTo(x, y + 10 + open * 18, x + half, y - 4); ctx.stroke();
  } else {
    const h = r * 0.22 * open, tw = w * 0.14;
    ctx.beginPath(); ctx.ellipse(x, y, half, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#000011"; ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = 0.75;
    for (let t = -2; t <= 2; t++) ctx.fillRect(x + t * tw * 1.1 - tw / 2, y - h + 1, tw * 0.85, h * 0.45);
  }
  ctx.restore();
}
