/**
 * The Mechanized Prison Guard: first boss, level "Maximum Security".
 * Redrawn from the designer's pencil sketch: same parts in the same places, made
 * even and symmetrical (about x = 540) in the game's own style, at his request.
 * Drawn in a 1080 x 1600 space; drawGuard scales it.
 */
import { drawNeoChip } from "@/lib/neoChip";

type Pt = [number, number];
export type GuardColours = { line: string; dark: string; panel: string; alarm: string; shock: string; chip: string; eye: string };

export const GUARD_COLOURS: Record<1 | 2, GuardColours> = {
  // Pink, then red with orange eyes: the designer's choice.
  1: { line: "#FF2D95", dark: "#16040E", panel: "#320A22", alarm: "#FFA3D3", shock: "#FFE14D", chip: "#00FFE0", eye: "#FFFFFF" },
  2: { line: "#FF1F2E", dark: "#140305", panel: "#33060B", alarm: "#FF7A6B", shock: "#FFE14D", chip: "#00FFE0", eye: "#FF8A00" },
};

/** Where the chest dome is in the artwork, for aiming dash hits later on. */
export const GUARD_DOME: Record<1 | 2, { x: number; y: number; r: number }> = {
  1: { x: 540, y: 590, r: 104 }, 2: { x: 540, y: 590, r: 112 },
};

const mirror = (pts: Pt[]) => pts.map(([a, b]): Pt => [1080 - a, b]);

/** Pieces that move on their own. Leave `part` out to draw all of him. */
type Part = "legL" | "legR" | "limbL" | "limbR" | "armL" | "armR" | "body";

export function drawGuard(
  ctx: CanvasRenderingContext2D, phase: 1 | 2,
  { x, y, height, frame = 0, colours = GUARD_COLOURS[phase], part }:
  { x: number; y: number; height: number; frame?: number; colours?: GuardColours; part?: Part },
) {
  const c = colours, k = height / 1600;
  const GLOW = k / 0.64; // canvas glow ignores scaling, so shrink it with the boss
  const flick = 0.8 + Math.sin(frame * 0.35) * 0.2;

  ctx.save();
  ctx.translate(x - 540 * k, y - 800 * k); ctx.scale(k, k);
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  const on = (...p: Part[]) => !part || p.includes(part);
  /** Arms are drawn as a matching pair, so show just one half when only one is wanted. */
  const oneArm = () => { if (part) { ctx.beginPath(); ctx.rect(part === "armL" ? -200 : 662, -100, 618, 1800); ctx.clip(); } };

  // ── Drawing tools ──
  const inkPath = (p: Path2D, stroke: string | null, fill: string | CanvasGradient | null, lw: number) => {
    if (fill) { ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { ctx.shadowColor = stroke; ctx.shadowBlur = 16 * GLOW; ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(p); }
  };
  const path = (pts: Pt[], close = true) => {
    const p = new Path2D(); pts.forEach(([a, b], i) => i ? p.lineTo(a, b) : p.moveTo(a, b)); if (close) p.closePath(); return p;
  };
  const poly = (pts: Pt[], stroke: string | null, fill: string | CanvasGradient | null = null, lw = 6) => inkPath(path(pts), stroke, fill, lw);
  const line = (pts: Pt[], stroke: string, lw = 5) => inkPath(path(pts, false), stroke, null, lw);
  const curve = (d: string, stroke: string | null, fill: string | CanvasGradient | null = null, lw = 6) => inkPath(new Path2D(d), stroke, fill, lw);
  const oval = (cx: number, cy: number, rx: number, ry: number, stroke: string | null, fill: string | null = null, lw = 6) => {
    const p = new Path2D(); p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); inkPath(p, stroke, fill, lw);
  };
  const box = (bx: number, by: number, w: number, h: number, r: number, stroke: string | null, fill: string | CanvasGradient | null = null, lw = 6) => {
    const p = new Path2D(); p.roundRect(bx, by, w, h, r); inkPath(p, stroke, fill, lw);
  };
  const both = (pts: Pt[], stroke: string | null, fill: string | CanvasGradient | null = null, lw = 6) => { poly(pts, stroke, fill, lw); poly(mirror(pts), stroke, fill, lw); };
  const bothLines = (pts: Pt[], stroke: string, lw = 4) => { line(pts, stroke, lw); line(mirror(pts), stroke, lw); };
  const metal = (y0: number, y1: number) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c.panel); g.addColorStop(1, c.dark); return g; };
  const lively = (draw: () => void) => { ctx.save(); ctx.globalAlpha = flick; draw(); ctx.restore(); };
  const burst = (cx: number, cy: number, r: number, col: string, n = 10) =>
    poly(Array.from({ length: n * 2 }, (_, i): Pt => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * 0.52 : r; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; }), col, col + "44", 5);
  /** The zigzag-topped shield from the sketch. */
  const badge = (cx: number, top: number, w: number, h: number, col = c.alarm, fill = c.dark) => {
    const z = Math.min(24, h * 0.2), half = w / 2, p = new Path2D(); p.moveTo(cx - half, top);
    for (let i = 1; i <= 6; i++) p.lineTo(cx - half + (w * i) / 6, top + (i % 2 ? z : 0));
    p.bezierCurveTo(cx + half, top + h * 1.2, cx - half, top + h * 1.2, cx - half, top); p.closePath(); inkPath(p, col, fill, 5);
  };
  const bolt = (cx: number, top: number, w: number, h: number) =>
    poly(([[0.62, 0], [0.05, 0.56], [0.44, 0.56], [0.3, 1], [0.95, 0.38], [0.56, 0.38], [0.86, 0]] as Pt[]).map(([a, b]): Pt => [cx + (a - 0.5) * w, top + b * h]), c.shock, c.shock + "66", 6);

  /** A jagged fork of electricity that tapers to a point and keeps changing shape. */
  const fork = (x0: number, y0: number, angle: number, len: number, seed: number) => {
    const tick = Math.floor(frame / 7), rnd = (n: number) => { const v = Math.sin((seed + tick * 3.7) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    const ux = Math.cos(angle), uy = Math.sin(angle), steps = 5, a: Pt[] = [], b: Pt[] = [];
    for (let i = 0; i < steps; i++) {
      const t = i / steps, side = i === 0 ? 0 : (i % 2 ? 1 : -1) * (14 + rnd(i) * 12), w = 12 * (1 - t) + 2;
      const px = x0 + ux * len * t - uy * side, py = y0 + uy * len * t + ux * side;
      a.push([px - uy * w, py + ux * w]); b.unshift([px + uy * w, py - ux * w]);
    }
    poly([...a, [x0 + ux * len, y0 + uy * len], ...b], c.shock, c.shock + "77", 4);
    // one thinner branch splitting off
    const from = a[2], ba = angle + (rnd(9) > 0.5 ? 0.75 : -0.75), bl = len * 0.42;
    line([from, [from[0] + Math.cos(ba + 0.4) * bl * 0.5, from[1] + Math.sin(ba + 0.4) * bl * 0.5], [from[0] + Math.cos(ba) * bl, from[1] + Math.sin(ba) * bl]], c.shock, 4);
  };
  /** Glass dome over the head: see-through, with shine down one side. */
  const glass = () => {
    curve("M 392 330 C 386 166 452 92 540 92 C 628 92 694 166 688 330 Z", c.line, c.line + "1F", 7);
  };
  const shine = () => {
    ctx.save(); ctx.globalAlpha = 0.55; ctx.lineCap = "round";
    curve("M 412 262 C 418 206 440 160 474 132", "#FFFFFF", null, 8); curve("M 410 300 L 411 288", "#FFFFFF", null, 8);
    ctx.globalAlpha = 0.25; curve("M 670 280 C 668 230 652 184 628 154", "#FFFFFF", null, 5); ctx.restore();
  };
  /** The siren on top of the dome. It sits low and dark until phase 2. */
  const siren = (on: boolean) => {
    const col = on ? c.eye : c.line, top = on ? 14 : 26;
    curve(`M 494 96 L 494 ${top + 46} C 498 ${top} 582 ${top} 586 ${top + 46} L 586 96 Z`, col, on ? "#5A2A00" : c.dark, on ? 7 : 6);
    const y0 = on ? 40 : 54, h = on ? 44 : 32;
    poly([[518, y0], [562, y0], [562, y0 + 12], [547, y0 + 12], [547, y0 + h], [533, y0 + h], [533, y0 + 12], [518, y0 + 12]], on ? "#FFFFFF" : c.alarm, on ? "#FFE0B0" : c.alarm + "88", 3);
    box(478, 90, 124, 20, 8, c.line, c.panel);
  };

  const L = 301, R = 779; // middle of each arm

  if (phase === 1) {
    if (on("limbL")) {
    // Shock baton
    lively(() => {
      ([[1090, -0.5, 150], [1160, -0.12, 185], [1235, 0.18, 165], [1310, 0.55, 150]] as [number, number, number][]).forEach(([y0, a, len], i) => {
        fork(L + 52, y0, a, len, i + 1); fork(L - 52, y0, Math.PI - a, len, i + 11);
      });
      bolt(L, 1368, 120, 190);
    });
    box(L - 58, 900, 116, 460, 18, c.line, metal(900, 1360));
    for (const by of [1000, 1040]) line([[L - 58, by], [L + 58, by]], c.line, 5);
    line([[L - 58, 1290], [L + 58, 1290]], c.line, 5); line([[L - 58, 1322], [L + 58, 1322]], c.line, 5);
    badge(L, 1090, 88, 150); burst(L, 1170, 34, c.shock);
    }

    if (on("limbR")) {
    // Shockwave fist: rings, wrist, back of the hand, four curled fingers and a thumb
    lively(() => { for (const [r, a] of [[120, 1], [170, 0.65], [220, 0.35]] as Pt[]) {
      ctx.globalAlpha = flick * a; const p = new Path2D(); p.ellipse(R, 1345, r, r * 0.42, 0, 0.12 * Math.PI, 0.88 * Math.PI); inkPath(p, c.shock, null, 8);
    } });
    box(R - 60, 890, 120, 70, 10, c.line, metal(880, 960)); line([[R - 60, 925], [R + 60, 925]], c.line, 5);
    poly([[R - 74, 960], [R + 74, 960], [R + 126, 1020], [R + 126, 1150], [R - 110, 1150], [R - 110, 1020]], c.line, metal(960, 1150));
    poly([[R - 50, 985], [R + 50, 985], [R + 80, 1025], [R + 62, 1110], [R - 62, 1110], [R - 80, 1025]], c.line, c.dark, 5);
    burst(R, 1048, 40, c.shock);
    for (let i = 0; i < 4; i++) {
      const fx = R - 112 + i * 60, drop = i === 1 || i === 2 ? 12 : 0;
      box(fx, 1138, 57, 108 + drop, 18, c.line, metal(1130, 1260));            // finger
      box(fx + 2, 1228 + drop, 53, 74, 20, c.line, c.panel);                   // knuckle that hits the ground
      box(fx + 14, 1158, 32, 40, 8, c.alarm, c.alarm + "33", 4);               // armour stud
      line([[fx + 16, 1262 + drop], [fx + 44, 1262 + drop]], c.alarm, 5);
    }
    poly([[R - 110, 1044], [R - 146, 1072], [R - 160, 1140], [R - 154, 1206], [R - 134, 1234], [R - 116, 1222], [R - 116, 1150]], c.line, metal(1030, 1222));
    line([[R - 157, 1144], [R - 118, 1140]], c.line, 5);
    }

    // Legs, chains and boots
    for (const m of [0, 1]) {
      if (!on(m ? "legR" : "legL")) continue;
      const f = (p: Pt[]) => m ? mirror(p) : p;
      poly(f([[446, 890], [512, 890], [512, 1000], [446, 1000]]), c.line, c.dark);
      poly(f([[446, 990], [516, 990], [516, 1040], [428, 1040], [428, 1016]]), c.line, c.panel);
      const cx = m ? 601 : 479; line([[cx, 895], [cx, 985]], c.line, 4);
      poly(Array.from({ length: 6 }, (_, i): Pt => [cx + Math.cos(i * Math.PI / 3) * 18, 942 + Math.sin(i * Math.PI / 3) * 20]), c.line, c.dark, 5);
    }

    if (on("armL", "armR")) {
    ctx.save(); oneArm();
    // Shoulders and arms
    both([[190, 318], [190, 250], [392, 96], [412, 318]], c.line, metal(90, 320));
    both([[222, 292], [222, 264], [366, 154], [378, 292]], c.line + "88", null, 3);
    both([[190, 330], [412, 330], [412, 900], [214, 900], [190, 868]], c.line, metal(330, 900));
    both([[210, 350], [392, 350], [392, 880], [224, 880], [210, 860]], c.line + "66", null, 3);
    lively(() => bolt(L, 480, 170, 270));
    lively(() => { // shockwave emblem: something hits the ground and rings spread out
      burst(R, 610, 46, c.shock); line([[R - 78, 690], [R + 78, 690]], c.shock, 7);
      for (const r of [74, 104]) { const p = new Path2D(); p.arc(R, 640, r, 1.18 * Math.PI, 1.82 * Math.PI); inkPath(p, c.shock, null, 7); }
    });
    for (const cx of [L, R]) { badge(cx, 374, 84, 84); burst(cx, 420, 22, c.alarm, 8); badge(cx, 772, 84, 84); burst(cx, 818, 22, c.alarm, 8); }
    ctx.restore();
    }

    if (on("body")) {
    // Body
    poly([[420, 330], [660, 330], [660, 900], [420, 900]], c.line, metal(330, 900));
    bothLines([[438, 400], [462, 424], [444, 456], [464, 484]], c.line); bothLines([[438, 690], [456, 716], [440, 760], [462, 800], [444, 850]], c.line);
    badge(540, 388, 104, 86); burst(540, 436, 28, c.shock);
    badge(540, 706, 158, 164); burst(540, 788, 54, c.shock);
    oval(540, 590, 104, 96, c.chip, "#04202A", 8); // glass dome with the recharge chip inside
    drawNeoChip(ctx, { x: 540, y: 590, height: 158, glow: GLOW });
    ctx.save(); ctx.globalAlpha = 0.5; curve("M 464 556 C 474 528 496 512 520 508", "#FFFFFF"); ctx.restore();

    // Glass dome with the guard inside, wearing his hat
    glass();
    curve("M 446 330 L 448 236 C 456 190 624 190 632 236 L 634 330 L 598 372 L 482 372 Z", c.line, c.dark);
    both([[470, 236], [492, 243], [492, 260], [526, 270], [520, 292], [470, 284]], c.eye, c.eye, 4);
    curve("M 474 354 C 480 314 510 304 540 304 C 570 304 600 314 606 354 Z", c.line, "#FFFFFF", 5);
    for (const tx of [507, 540, 573]) line([[tx, tx === 540 ? 306 : 311], [tx, 352]], c.line, 5);
    curve("M 460 206 L 444 164 C 462 130 504 130 540 120 C 576 130 618 130 636 164 L 620 206 Z", c.line, c.panel); // hat
    curve("M 456 192 C 500 180 580 180 624 192 L 626 214 C 580 202 500 202 454 214 Z", c.line, c.line + "88", 4);     // band
    curve("M 450 212 C 490 200 590 200 630 212 C 606 240 474 240 450 212 Z", c.line, c.dark);                         // peak
    burst(540, 164, 24, c.shock, 5);
    shine();
    siren(false);
    }
  } else {
    if (on("limbL")) {
    // Overcharged baton
    lively(() => {
      for (const d of [-1, 1]) {
        poly(([[140, 1180], [215, 1090], [208, 1172], [256, 1166], [228, 1240], [268, 1300], [222, 1310], [250, 1392], [140, 1372]] as Pt[]).map(([a, b]): Pt => [L + a * d, b]), c.shock, c.shock + "33");
        poly(([[84, 1450], [150, 1540], [96, 1524], [76, 1586], [36, 1470]] as Pt[]).map(([a, b]): Pt => [L + a * d, b]), c.shock, c.shock + "33");
      }
      bolt(L, 1440, 110, 150);
    });
    poly([[L - 70, 900], [L + 70, 900], [L + 76, 1180], [L - 76, 1180]], c.line, metal(900, 1180));
    for (const by of [1010, 1070, 1130]) line([[L - 73, by], [L + 73, by]], c.line, 5);
    poly([[L - 148, 1206], [L - 92, 1160], [L + 92, 1160], [L + 148, 1206], [L + 148, 1430], [L - 148, 1430]], c.line, metal(1160, 1430));
    oval(L, 1430, 148, 28, c.line, c.dark);
    oval(L, 1294, 94, 88, c.alarm, c.dark);
    poly([[L - 54, 1268], [L - 54, 1222], [L - 36, 1244], [L - 18, 1216], [L, 1240], [L + 18, 1216], [L + 36, 1244], [L + 54, 1222], [L + 54, 1268]], c.alarm, c.alarm + "88", 5);
    for (const d of [-1, 1]) { oval(L + 40 * d, 1316, 31, 30, c.alarm, c.alarm + "66", 5); oval(L + 40 * d, 1316, 12, 12, null, c.eye); }
    }

    if (on("limbR")) {
    // Clawed hand
    box(R - 62, 890, 124, 60, 10, c.line, metal(890, 950));
    for (const [cx, len, lean] of [[-104, 250, -34], [-36, 300, -10], [36, 300, 10], [104, 250, 34]]) {
      const a = R + cx;
      poly([[a - 32, 1110], [a + 32, 1110], [a + 30 + lean * 0.4, 1190], [a + lean, 1110 + len], [a - 30 + lean * 0.4, 1190]], c.line, metal(1110, 1110 + len));
      line([[a - 28 + lean * 0.3, 1176], [a + 28 + lean * 0.3, 1176]], c.line, 5);
      line([[a + lean * 0.5, 1200], [a + lean * 0.85, 1070 + len]], c.alarm, 5);
    }
    poly([[R - 80, 950], [R + 80, 950], [R + 142, 1026], [R + 142, 1124], [R - 142, 1124], [R - 142, 1026]], c.line, metal(950, 1124));
    poly([[R - 142, 1030], [R - 178, 1066], [R - 192, 1200], [R - 150, 1130]], c.line, c.panel);
    box(R - 56, 972, 112, 118, 34, c.alarm, c.dark, 5);
    for (const d of [-1, 1]) line([[R + 20 * d, 1004], [R + 20 * d, 1058]], c.eye, 15);
    }

    if (on("armL", "armR")) {
    ctx.save(); oneArm();
    // Horned shoulders, arms and their matching decoration
    both([[190, 318], [142, 220], [70, 84], [232, 196], [318, 250], [412, 318]], c.line, metal(80, 320));
    both([[190, 330], [412, 330], [412, 900], [168, 900]], c.line, metal(330, 900));
    both([[210, 350], [392, 350], [392, 880], [190, 880]], c.line + "66", null, 3);
    lively(() => {
      for (const cx of [L, R]) for (const cy of [425, 805]) for (const d of [-1, 1])
        poly(([[-72, -56], [-34, -50], [-30, -24], [30, 14], [36, 40], [72, 58], [32, 52], [24, 28], [-38, -10], [-46, -36]] as Pt[]).map(([a, b]): Pt => [cx + a * d, cy + b]), c.shock, c.shock + "55", 5);
    });
    for (const cx of [L, R]) oval(cx, 615, 92, 92, c.alarm, c.dark);
    for (const d of [-1, 1]) poly(([[-66, -52], [-14, -8], [-26, 14], [-62, 4]] as Pt[]).map(([a, b]): Pt => [L + a * d, 615 + b]), c.eye, c.eye, 3);
    poly([[L - 72, 640], [L - 48, 654], [L - 24, 636], [L, 654], [L + 24, 636], [L + 48, 654], [L + 72, 640], [L + 58, 668], [L + 36, 662], [L + 18, 684], [L, 666], [L - 18, 684], [L - 36, 662], [L - 58, 668]], c.alarm, c.alarm + "AA", 4);
    for (const [dx, len] of [[-38, 46], [0, 62], [38, 46]]) // three claw slashes
      poly([[R + dx + 24, 615 - len], [R + dx + 8, 625], [R + dx - 24, 615 + len], [R + dx - 8, 605]], c.eye, c.eye + "BB", 3);
    ctx.restore();
    }

    if (on("body")) {
    // Body
    poly([[420, 330], [660, 330], [660, 900], [420, 900]], c.line, metal(330, 900));
    bothLines([[420, 470], [452, 488], [434, 520], [456, 540]], c.line); bothLines([[420, 690], [446, 718], [430, 770], [458, 820], [438, 870], [480, 900]], c.line);
    curve("M 470 346 C 420 366 418 450 500 474 C 480 430 470 396 470 346 Z", c.line, c.panel, 5);
    curve("M 610 346 C 660 366 662 450 580 474 C 600 430 610 396 610 346 Z", c.line, c.panel, 5);
    badge(540, 348, 124, 122); oval(540, 420, 36, 35, c.eye, c.eye + "33", 5); oval(540, 420, 8, 25, null, c.eye);
    curve("M 450 706 L 478 748 L 510 738 L 540 760 L 570 738 L 602 748 L 630 706 C 650 830 610 884 540 884 C 470 884 430 830 450 706 Z", c.alarm, c.panel);
    oval(540, 812, 54, 53, c.eye, c.eye + "33", 5); oval(540, 812, 11, 40, null, c.eye);
    oval(540, 590, 112, 102, c.chip, "#04202A", 10); oval(540, 590, 78, 72, c.chip, null, 5); // reinforced dome
    line([[540, 490], [540, 690]], c.chip, 4); line([[430, 590], [650, 590]], c.chip, 4);
    both([[478, 556], [502, 566], [500, 596], [482, 592]], c.eye, c.eye, 3);
    ctx.save(); { const p = new Path2D(); p.ellipse(540, 588, 42, 42, 0, 0, Math.PI * 2); ctx.clip(p); }
    drawNeoChip(ctx, { x: 540, y: 588, height: 96, coreOnly: true, glow: GLOW }); ctx.restore();
    oval(540, 588, 42, 42, c.chip, null, 6);
    line([[508, 646], [524, 638], [540, 648], [556, 638], [572, 646]], c.eye, 5);
    // The chip dome cracked when he fell over
    for (const crack of [
      [[598, 506], [586, 532], [600, 550], [578, 568], [584, 590], [562, 604]], [[600, 550], [626, 560], [634, 582]],
      [[578, 568], [556, 562], [548, 546]], [[586, 532], [566, 522]], [[584, 590], [606, 606], [604, 630]],
    ] as Pt[][]) line(crack, "#FFFFFF", 5);

    // Siren: pops up in phase 2 and throws light out to both sides (decoration only)
    for (const d of [0, 1]) {
      const beam: Pt[] = [[500, 92], [408, 34], [352, 150], [326, 268], [430, 172]];
      const g = ctx.createLinearGradient(540, 0, d ? 760 : 320, 0);
      g.addColorStop(0, c.eye + "DD"); g.addColorStop(1, c.eye + "18");
      ctx.save(); ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, Math.sin(frame * 0.18 + d * Math.PI + 0.8)); // left, right, left...
      ctx.shadowColor = c.eye; ctx.shadowBlur = 30 * GLOW; ctx.fillStyle = g; ctx.fill(path(d ? mirror(beam) : beam)); ctx.shadowBlur = 0;
      ctx.restore();
    }
    // The same glass dome, and the furious face
    glass();
    curve("M 428 330 C 424 220 470 154 540 154 C 610 154 656 220 652 330 Z", c.line, c.dark);
    both([[456, 200], [522, 240], [508, 256], [464, 246]], c.eye, c.eye, 4);
    const mouth: Pt[] = [[448, 306], [462, 270], [488, 268], [504, 284], [522, 270], [558, 270], [576, 284], [592, 268], [618, 270], [632, 306], [606, 318], [578, 306], [558, 322], [522, 322], [502, 306], [474, 318]];
    poly(mouth, c.line, "#FFFFFF", 5);
    ctx.save(); ctx.clip(path(mouth)); for (let tx = 460; tx <= 620; tx += 16) line([[tx, 262], [tx, 326]], c.line, 4); ctx.restore();
    shine();
    siren(true);
    }
  }
  ctx.restore();
}

/** The guard lives in this level (Maximum Security). */
export const GUARD_LEVEL_ID = 5;

/** How he moves. Set in Creator Studio under Boss Design. */
export type GuardMoves = { size: number; rings: number; arms: number; legs: number; walk: number };
// The designer's own slider choices, 28 Dec 2026
export const DEFAULT_GUARD_MOVES: GuardMoves = { size: 70, rings: 5, arms: 5, legs: 8, walk: 5 };
/** Lowest and highest each setting can go, so the level always stays playable. */
export const GUARD_MOVE_LIMITS: Record<keyof GuardMoves, [number, number]> = {
  size: [45, 80], rings: [2, 6], arms: [0, 10], legs: [0, 10], walk: [0, 10],
};
const MOVES_KEY = "neonbeats_guard_moves";

export function loadGuardMoves(): GuardMoves {
  const moves = { ...DEFAULT_GUARD_MOVES };
  try {
    const saved = JSON.parse(localStorage.getItem(MOVES_KEY) || "{}");
    for (const key of Object.keys(moves) as (keyof GuardMoves)[]) {
      const [lo, hi] = GUARD_MOVE_LIMITS[key];
      if (Number.isFinite(saved[key])) moves[key] = Math.max(lo, Math.min(hi, saved[key]));
    }
  } catch { /* use the normal moves */ }
  return moves;
}
export const storeGuardMoves = (m: GuardMoves) => localStorage.setItem(MOVES_KEY, JSON.stringify(m));

const SPRITE_FRAMES = 10, TICKS = 7; // 70 ticks: the siren and lightning loop cleanly
const PARTS: Part[] = ["legL", "legR", "limbL", "limbR", "armL", "armR", "body"];
/** The part of the drawing each piece fills (left, top, right, bottom), so no empty space is drawn. */
const PART_BOX: Record<Part, [number, number, number, number]> = {
  legL: [400, 870, 540, 1070], legR: [540, 870, 680, 1070], limbL: [20, 870, 590, 1610], limbR: [540, 870, 1030, 1480],
  armL: [40, 60, 440, 930], armR: [640, 60, 1040, 930], body: [290, 0, 790, 930],
};
export type GuardSprites = Record<Part, HTMLCanvasElement[]>;

/**
 * The guard has far too many glowing lines to redraw 60 times a second on an
 * iPad, so each moving part is drawn once up front and then played back.
 */
export function makeGuardSprites(phase: 1 | 2, height: number): GuardSprites {
  const animated: Part[] = phase === 1 ? ["limbL", "limbR"] : ["limbL", "body"];
  return Object.fromEntries(PARTS.map(part => [part, Array.from({ length: animated.includes(part) ? SPRITE_FRAMES : 1 }, (_, i) => {
    const cv = document.createElement("canvas");
    const [x0, y0, x1, y1] = PART_BOX[part], k = height / 1600;
    cv.width = Math.ceil((x1 - x0) * k); cv.height = Math.ceil((y1 - y0) * k);
    drawGuard(cv.getContext("2d")!, phase, { x: (540 - x0) * k, y: (800 - y0) * k, height, frame: i * TICKS, part });
    return cv;
  })])) as GuardSprites;
}

/** Draw him mid-move. Arms and legs swing in time with the beat. */
export function drawGuardMoving(
  ctx: CanvasRenderingContext2D, sprites: GuardSprites,
  { x, y, height, tick, beat, moves }: { x: number; y: number; height: number; tick: number; beat: number; moves: GuardMoves },
) {
  const k = height / 1600, deg = Math.PI / 180;
  type Joint = { at: Pt; turn: number; lift?: number };
  const place = (part: Part, joints: Joint[]) => {
    const frames = sprites[part], img = frames[Math.floor(tick / TICKS) % frames.length];
    ctx.save(); ctx.translate(x, y);
    for (const { at: [ax, ay], turn, lift = 0 } of joints) {
      const px = (ax - 540) * k, py = (ay - 800) * k;
      ctx.translate(px, py - lift * k); ctx.rotate(turn); ctx.translate(-px, -py);
    }
    ctx.drawImage(img, (PART_BOX[part][0] - 540) * k, (PART_BOX[part][1] - 800) * k); ctx.restore();
  };
  const step = beat * Math.PI / 2, swing = beat * Math.PI / 4; // a stomp every 2 beats, a full arm swing every 8
  for (const side of [-1, 1] as const) {
    const s = Math.sin(step + (side > 0 ? Math.PI : 0));
    place(side < 0 ? "legL" : "legR", [{ at: [540 + side * 60, 895], turn: -side * s * moves.legs * 1.3 * deg, lift: Math.max(0, s) * moves.legs * 9 }]);
  }
  for (const side of [-1, 1] as const) {
    const lag = side > 0 ? Math.PI : 0; // one arm goes up as the other comes down
    const shoulder: Joint = { at: [540 + side * 128, 335], turn: -side * (0.5 + 0.5 * Math.sin(swing + lag)) * moves.arms * 1.7 * deg };
    const elbow: Joint = { at: [540 + side * 239, 905], turn: -side * Math.sin(swing + lag - 0.9) * moves.arms * 2.8 * deg };
    place(side < 0 ? "limbL" : "limbR", [shoulder, elbow]);
    place(side < 0 ? "armL" : "armR", [shoulder]);
  }
  place("body", []);
}

/** Centre of the chest dome on screen, for a guard drawn at x, y. */
export function guardDome(phase: 1 | 2, x: number, y: number, height: number) {
  const d = GUARD_DOME[phase], k = height / 1600;
  return { x: x + (d.x - 540) * k, y: y + (d.y - 800) * k, r: d.r * k };
}

// ── Riot baton sweep ────────────────────────────────────────────────────────
/** His routine, counted in beats of the music. It repeats for the whole fight. */
export const GUARD_ROUTINE = {
  length: 126,
  rings: [8, 16, 48],     // siren rings go off here
  // Times he jumps up off the screen, and when he has landed again
  trips: [{ leave: 20, gone: 24, land: 36, back: 40 }, { leave: 52, gone: 56, land: 67, back: 71 }],
  warn: 24,               // baton: triangles light up here, then every 2 beats
  swing: 30, swung: 36,   // baton: crosses the screen
  punches: [60, 62.5, 65],  // fist: hits the ground here
  // Cameras: slide out, follow you, lock on just before each shot, then slide away
  cameras: { enter: 71, ready: 74, lock: 2, shots: [86, 97, 108, 119], beam: 1.5, leave: 121, gone: 124 },
};
/** Phase 2: faster rings, a double baton slam, and the cameras again. */
const PHASE_2 = {
  length: 116,
  rings: [6, 11, 16, 46, 50],
  trips: [{ leave: 20, gone: 23, land: 40, back: 43 }],
  slams: [30, 34],
  cameras: { enter: 62, ready: 65, lock: 2, shots: [76, 86, 96, 106], beam: 1.5, leave: 108, gone: 111 },
};
export const GUARD_ROUTINES = { 1: GUARD_ROUTINE, 2: PHASE_2 };
export type GuardPhase = 1 | 2;

export const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** How far off the top of the screen he is: 0 = standing there, 1 = gone. */
export function guardAway(beat: number, phase: GuardPhase) {
  const r = GUARD_ROUTINES[phase], b = beat % r.length;
  const t = r.trips.find(trip => b >= trip.leave && b < trip.back);
  return !t ? 0 : b < t.land ? smooth((b - t.leave) / (t.gone - t.leave)) : 1 - smooth((b - t.land) / (t.back - t.land));
}

const SHOULDER_Y = 330, ELBOW_Y = 900, ARM_X = 301, ARM_REACH = 1560 - SHOULDER_Y;
export type BatonSweep = { px: number; py: number; reach: number; scale: number; wide: number };

/** The giant arm hangs from a point above the screen and reaches every corner of the floor. */
export function makeBatonSweep(W: number, H: number): BatonSweep {
  const py = -H * 0.6, reach = Math.hypot(W / 2, H - py), scale = reach / ARM_REACH;
  return { px: W / 2, py, reach, scale, wide: Math.atan2(W / 2 + 190 * scale, -py) };
}
/** Swing angle at this beat, or null when he isn't swinging. Negative = left side. */
export function batonAngle(s: BatonSweep, beat: number): number | null {
  const t = (beat % GUARD_ROUTINE.length - GUARD_ROUTINE.swing) / (GUARD_ROUTINE.swung - GUARD_ROUTINE.swing);
  return t < 0 || t >= 1 ? null : s.wide * (2 * (t * 0.6 + smooth(t) * 0.4) - 1);
}
/** Gap between a player and the swinging arm: negative once it is touching them. */
export function batonGap(s: BatonSweep, angle: number, x: number, y: number, size: number) {
  const dx = x - s.px, dy = y - s.py, along = dx * Math.sin(angle) + dy * Math.cos(angle);
  if (along > s.reach + size) return Infinity;
  const half = along < (ELBOW_Y - SHOULDER_Y) * s.scale ? 108 : 62; // arm, then the thinner baton
  return Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) - half * s.scale - size;
}

export function makeBatonSprites(s: { scale: number }, phase: GuardPhase = 1) {
  const height = s.scale * 1600;
  const piece = (part: Part, frame: number) => {
    const [x0, y0, x1, y1] = PART_BOX[part], cv = document.createElement("canvas");
    cv.width = Math.ceil((x1 - x0) * s.scale); cv.height = Math.ceil((y1 - y0) * s.scale);
    drawGuard(cv.getContext("2d")!, phase, { x: (540 - x0) * s.scale, y: (800 - y0) * s.scale, height, frame, part });
    return cv;
  };
  return { arm: piece("armL", 0), baton: [0, 1, 2, 3, 4].map(i => piece("limbL", i * TICKS)) };
}

/** Put one piece of a giant arm on screen, with its shoulder line at x and the top of the drawing at y. */
export const drawSprite = (ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, part: "limbL" | "armL", x: number, y: number, k: number) =>
  ctx.drawImage(img, x + (PART_BOX[part][0] - ARM_X) * k, y + PART_BOX[part][1] * k);

export function drawBaton(ctx: CanvasRenderingContext2D, s: BatonSweep, sprites: ReturnType<typeof makeBatonSprites>, angle: number, tick: number) {
  ctx.save(); ctx.translate(s.px, s.py);
  // Swoosh trailing behind it
  for (const [back, alpha] of [[0.2, 0.07], [0.12, 0.1], [0.06, 0.14]]) {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s.reach, Math.PI / 2 - angle, Math.PI / 2 - angle + back); ctx.closePath();
    ctx.fillStyle = `rgba(255,225,77,${alpha})`; ctx.fill();
  }
  ctx.rotate(-angle);
  const put = (img: HTMLCanvasElement, part: Part) => ctx.drawImage(img, (PART_BOX[part][0] - ARM_X) * s.scale, (PART_BOX[part][1] - SHOULDER_Y) * s.scale);
  put(sprites.baton[Math.floor(tick / TICKS) % sprites.baton.length], "limbL");
  put(sprites.arm, "armL");
  ctx.restore();
}

/** The designer's warning: three triangles, and three curved arrows showing the way it will swing. */
export function drawBatonWarning(ctx: CanvasRenderingContext2D, beat: number, W: number, H: number) {
  const b = beat % GUARD_ROUTINE.length - GUARD_ROUTINE.warn, lead = GUARD_ROUTINE.swing - GUARD_ROUTINE.warn;
  if (b < 0 || b > lead + 1) return;
  const fade = b > lead ? 1 - (b - lead) : Math.min(1, b * 2), size = Math.min(W * 0.17, H * 0.2);
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.shadowBlur = 0;

  // Arrows sweep in from left to right while the triangles count down
  const grow = smooth(b / (lead * 0.7));
  [0.46, 0.64, 0.82].forEach((h, row) => {
    const x0 = W * (0.12 - row * 0.03), x1 = W * (0.88 + row * 0.03), y0 = H * h, dip = H * 0.13;
    const at = (t: number): Pt => [x0 + (x1 - x0) * t, y0 + dip * 4 * t * (1 - t) * 0.9];
    for (const [w, a] of [[18, 0.12], [7, 0.75]]) {
      ctx.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = at(grow * i / 24); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      const [ex, ey] = at(grow), [bx, by] = at(Math.max(0, grow - 0.03)), dir = Math.atan2(ey - by, ex - bx), head = size * 0.28;
      if (grow > 0.05) for (const d of [2.5, -2.5]) { ctx.moveTo(ex + Math.cos(dir + d) * head, ey + Math.sin(dir + d) * head); ctx.lineTo(ex, ey); }
      ctx.globalAlpha = a * fade; ctx.lineWidth = w; ctx.strokeStyle = "#FF2D95"; ctx.stroke();
    }
  });

  for (let i = 0; i < 3; i++) {
    const lit = b >= i * 2, pop = lit ? 1 + 0.25 * Math.max(0, 1 - (b - i * 2)) : 1; // jumps as it lights
    const cx = W * (0.28 + i * 0.22), cy = H * 0.27, s = size * 0.5 * pop;
    ctx.globalAlpha = fade * (lit ? 1 : 0.3);
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 1.1, cy + s * 0.85); ctx.lineTo(cx - s * 1.1, cy + s * 0.85); ctx.closePath();
    ctx.fillStyle = lit ? "#FFE14D" : "#1A1606"; ctx.fill();
    ctx.lineWidth = 16; ctx.strokeStyle = lit ? "rgba(255,225,77,0.25)" : "transparent"; ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = "#FFE14D"; ctx.stroke();
    ctx.fillStyle = lit ? "#1A0A12" : "#FFE14D";
    ctx.beginPath(); ctx.roundRect(cx - s * 0.11, cy - s * 0.35, s * 0.22, s * 0.62, s * 0.06); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.52, s * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ── Shockwave fist ──────────────────────────────────────────────────────────
/** Three punches in three spots. Catch Cyan and a siren ring closes in; anyone else is simply hit. */
export const PUNCH_WARN = 3;  // beats the target shows before the fist lands
const PUNCH_WAVE = 0.7;       // beats the shockwave takes to spread
export const TRAP_BEATS = 6;  // beats to use your ability before the ring closes
export type Punch = { x: number; y: number; at: number };
export type Trap<P> = { player: P; start: number; freed: number | null };

export const punchRadius = (W: number, H: number) => Math.min(W * 0.26, H * 0.25);

/** Aim at the player, but always somewhere new. */
export function pickPunch(px: number, py: number, earlier: Punch[], W: number, H: number, at: number): Punch {
  const R = punchRadius(W, H), inX = (x: number) => Math.max(R * 0.7, Math.min(W - R * 0.7, x)), inY = (y: number) => Math.max(H * 0.3, Math.min(H - R * 0.6, y));
  const isNew = (x: number, y: number) => earlier.every(e => Math.hypot(e.x - x, e.y - y) > R * 1.1);
  let best = { x: inX(px), y: inY(py) };
  // Taken already? Step outwards until there is a fresh spot as near the player as possible.
  for (let step = 1; step <= 12 && !isNew(best.x, best.y); step++) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = inX(px + Math.cos(a) * step * R * 0.3), y = inY(py + Math.sin(a) * step * R * 0.3);
    if (isNew(x, y)) { best = { x, y }; break; }
  }
  return { ...best, at };
}

/** Size of the shockwave at this beat: 0 when there isn't one. */
export function punchWave(p: Punch, beat: number, W: number, H: number) {
  const t = (beat - p.at) / PUNCH_WAVE;
  return t < 0 || t > 1 ? 0 : punchRadius(W, H) * (0.5 + 0.5 * smooth(t));
}

export function makeFistSprites(W: number, H: number) {
  const scale = punchRadius(W, H) / 190, height = scale * 1600;
  const piece = (part: Part, frame: number) => {
    const [x0, y0, x1, y1] = PART_BOX[part], cv = document.createElement("canvas");
    cv.width = Math.ceil((x1 - x0) * scale); cv.height = Math.ceil((y1 - y0) * scale);
    drawGuard(cv.getContext("2d")!, 1, { x: (540 - x0) * scale, y: (800 - y0) * scale, height, frame, part });
    return cv;
  };
  return { scale, arm: piece("armR", 0), fist: piece("limbR", 0) };
}

export function drawPunchTarget(ctx: CanvasRenderingContext2D, p: Punch, beat: number, W: number, H: number) {
  const t = 1 - (p.at - beat) / PUNCH_WARN, R = punchRadius(W, H);
  if (t < 0 || t > 1) return;
  ctx.save(); ctx.translate(p.x, p.y); ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,45,149,${0.08 + t * 0.14})`; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = "#FFE14D"; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -beat * 14; ctx.stroke(); ctx.setLineDash([]);
  // The filled circle grows: when it reaches the edge, the fist lands
  ctx.beginPath(); ctx.arc(0, 0, R * t, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,225,77,0.16)"; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  const s = R * 0.3; // the same warning triangle as the baton
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 1.1, s * 0.85); ctx.lineTo(-s * 1.1, s * 0.85); ctx.closePath(); ctx.lineJoin = "round"; ctx.fillStyle = "#FFE14D"; ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#1A0A12"; ctx.fillRect(-s * 0.11, -s * 0.35, s * 0.22, s * 0.62);
  ctx.beginPath(); ctx.arc(0, s * 0.55, s * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawPunch(ctx: CanvasRenderingContext2D, p: Punch, sprites: ReturnType<typeof makeFistSprites>, beat: number, W: number, H: number) {
  const b = beat - p.at, k = sprites.scale, R = punchRadius(W, H);
  if (b < -0.35 || b > 1.6) return;
  ctx.save(); ctx.lineCap = "round"; ctx.shadowBlur = 0;
  if (b >= 0) { // cracks in the ground, then the shockwave
    const fade = Math.max(0, 1 - b / 1.6), wave = punchWave(p, beat, W, H);
    ctx.globalAlpha = fade; ctx.strokeStyle = "#FFE14D"; ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9 + p.at, bend = i % 2 ? 0.16 : -0.16;
      ctx.moveTo(p.x + Math.cos(a) * R * 0.3, p.y + Math.sin(a) * R * 0.3);
      ctx.lineTo(p.x + Math.cos(a + bend) * R * 0.6, p.y + Math.sin(a + bend) * R * 0.6); ctx.lineTo(p.x + Math.cos(a) * R * 0.88, p.y + Math.sin(a) * R * 0.88);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
    if (wave) for (const [w, col] of [[40, "rgba(255,225,77,0.18)"], [16, "#FFE14D"], [5, "#FFFFFF"]] as const) {
      ctx.beginPath(); ctx.arc(p.x, p.y, wave, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
    }
  }
  // Falls fast, rests for a moment, then pulls back up
  const up = b < 0 ? (b / 0.35) ** 2 : smooth((b - 0.8) / 0.8), lift = up * (p.y + 1320 * k);
  const put = (img: HTMLCanvasElement, part: Part) => ctx.drawImage(img, p.x + (PART_BOX[part][0] - 779) * k, p.y - lift + (PART_BOX[part][1] - 1270) * k);
  put(sprites.fist, "limbR"); put(sprites.arm, "armR");
  ctx.restore();
}

/** The siren ring closing in on someone who was caught, or bursting when they break free. */
export function drawTrap(ctx: CanvasRenderingContext2D, x: number, y: number, start: number, freed: number | null, beat: number, message: string, W: number, H: number) {
  const t = Math.min(1, ((freed ?? beat) - start) / TRAP_BEATS), near = 30, far = Math.min(W, H) * 0.42;
  let radius = near + (far - near) * (1 - t), col = "#FF2D95", pale = "#FFD1E9", alpha = 1;
  if (freed !== null) { const out = beat - freed; radius += out * far * 0.6; alpha = Math.max(0, 1 - out / 1.5); col = "#FFD700"; pale = "#FFFFFF"; }
  ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = alpha; ctx.strokeStyle = col;
  for (const [w, a] of [[30, 0.12], [18, 0.25], [9, 1]]) { ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.globalAlpha = alpha * a; ctx.lineWidth = w; ctx.stroke(); }
  ctx.globalAlpha = alpha; ctx.lineWidth = 2.5; ctx.strokeStyle = pale; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  const label = freed === null ? message : "FREE!", size = Math.max(16, Math.min(30, W * 0.026));
  ctx.font = `900 ${size}px Orbitron, sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round";
  const half = ctx.measureText(label).width / 2 + 12, tx = Math.max(half, Math.min(W - half, x)), ty = y > H * 0.3 ? y - 48 : y + 66;
  ctx.lineWidth = 7; ctx.strokeStyle = "#05060C"; ctx.strokeText(label, tx, ty); ctx.fillStyle = freed === null ? "#FFFFFF" : "#FFD700"; ctx.fillText(label, tx, ty);
  ctx.restore();
}
