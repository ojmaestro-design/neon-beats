/**
 * Neo's recharge power chip, from the designer's sketch: two matching metal
 * sides, a smiley on one corner and a pixel frown on the other, and a lightning
 * bolt in the middle surrounded by viruses. Coordinates are the sketch's own,
 * mirrored about x = 1215.
 */
type Pt = [number, number];
const CX = 1215;
const mir = (p: Pt[]) => p.map(([a, b]): Pt => [CX * 2 - a, b]);

const CORE: Pt[] = [[1128, 383], [1022, 515], [1005, 640], [1003, 918], [1122, 1010]];
const SIDE: Pt[] = [[1128, 383], [1072, 304], [945, 312], [878, 385], [868, 1118], [912, 1187], [1032, 1202], [1085, 1105], [1122, 1010]];
const TRACK: Pt[] = [[1092, 338], [948, 475], [948, 565], [982, 592], [980, 645], [920, 693], [918, 778], [957, 802], [952, 900], [922, 930], [928, 980], [1085, 1105]];
const BOLT: Pt[] = [[1360, 437], [1232, 490], [1152, 598], [1295, 627], [1060, 885], [1390, 632], [1275, 545]];
/** Where the sketch says the viruses go: x, y, size. */
const VIRUSES: [number, number, number][] = [
  [1152, 485, 40], [1060, 592, 38], [1092, 660, 20], [1173, 665, 40], [1060, 748, 44], [1068, 925, 32], [1187, 920, 58],
  [1280, 965, 26], [1342, 872, 38], [1255, 803, 40], [1355, 760, 46], [1392, 678, 18], [1398, 607, 25], [1368, 522, 40],
];

export function drawNeoChip(
  ctx: CanvasRenderingContext2D,
  { x, y, height, coreOnly = false, glow = 1 }: { x: number; y: number; height: number; coreOnly?: boolean; glow?: number },
) {
  const k = height / (coreOnly ? 640 : 900), cy = coreOnly ? 708 : 753;
  const shell = "#00FFE0", dark = "#03181F", metal = "#0B3A44", shock = "#FFE14D", virus = "#FF2D95";
  const min = 1.2 / k; // keep lines visible when the chip is tiny
  const ink = (pts: Pt[], stroke: string | null, fill: string | null, lw: number, close = true) => {
    ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); if (close) ctx.closePath();
    if (fill) { ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.shadowColor = stroke; ctx.shadowBlur = 10 * glow; ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(min, lw); ctx.stroke(); }
  };
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-CX, -cy);
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  if (!coreOnly) {
    for (const f of [(p: Pt[]) => p, mir]) {
      ink(f([...SIDE, ...[...CORE].reverse()]), shell, metal, 9);
      ink(f(TRACK), shell, null, 7, false);
      ink(f([[898, 1158], [925, 1122], [925, 1085], [950, 1068], [988, 1085], [975, 1192]]), shell, null, 6, false);
    }
    // Happy corner, and a pixel frown on the other one
    ink([[955, 340], [957, 362]], "#FFFFFF", null, 7, false); ink([[980, 338], [982, 360]], "#FFFFFF", null, 7, false);
    ink([[940, 376], [952, 400], [980, 402], [996, 376]], "#FFFFFF", null, 7, false);
    for (const ex of [1436, 1474]) ink([[ex, 336], [ex + 20, 336], [ex + 20, 356], [ex, 356]], null, "#FFFFFF", 1);
    ink([[1438, 404], [1438, 384], [1492, 384], [1492, 404]], "#FFFFFF", null, 7, false);
  }
  ink([...CORE, [CX, 1035], ...mir(CORE).reverse(), [CX, 397]], coreOnly ? null : shell, dark, 9);

  ctx.save(); ctx.clip(); // viruses stay inside the glass
  for (const [vx, vy, r] of VIRUSES) {
    const d = r * 0.62;
    ctx.save(); ctx.translate(vx, vy); ctx.rotate(0.38);
    ctx.beginPath();
    for (let side = 0; side < 4; side++) { // three legs on each side, like the sketch
      for (const o of [-0.55, 0, 0.55]) { ctx.moveTo(d * o, d * 0.8); ctx.lineTo(d * o, r * 1.12); }
      ctx.rotate(Math.PI / 2);
    }
    ctx.shadowColor = virus; ctx.shadowBlur = 6 * glow; ctx.strokeStyle = virus; ctx.lineWidth = Math.max(min * 0.7, r * 0.11); ctx.stroke();
    ctx.rotate(-0.38); // faces nearly upright, on a slightly turned body
    ctx.beginPath(); ctx.roundRect(-d, -d * 0.92, d * 2, d * 1.84, d * 0.4);
    ctx.shadowBlur = 0; ctx.fillStyle = "#3A0420"; ctx.fill(); ctx.stroke();
    // Evil but not angry: sly, gleeful eyes and a huge pointy grin
    ctx.fillStyle = "#FFE3F1";
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * d * 0.16, -d * 0.1); ctx.quadraticCurveTo(s * d * 0.34, -d * 0.72, s * d * 0.78, -d * 0.52);
      ctx.quadraticCurveTo(s * d * 0.6, -d * 0.18, s * d * 0.16, -d * 0.1); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(-d * 0.78, d * 0.04);
    for (let i = 1; i < 8; i++) { const t = i / 8, dip = Math.sin(t * Math.PI) * 0.26; ctx.lineTo(d * (-0.78 + t * 1.56), d * (0.04 + dip + (i % 2 ? 0.2 : 0))); }
    ctx.lineTo(d * 0.78, d * 0.04); ctx.quadraticCurveTo(d * 0.5, d * 0.82, 0, d * 0.82); ctx.quadraticCurveTo(-d * 0.5, d * 0.82, -d * 0.78, d * 0.04); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ink(BOLT, shock, "#8A6B00", 10);
  ctx.restore();
}
