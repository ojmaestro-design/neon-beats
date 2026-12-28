/**
 * The Mechanized Prison Guard: first boss, level "Maximum Security".
 * Every line is traced from the designer's pencil drawing, one set per phase.
 * Coordinates are the drawing's own (about 1070 x 1500); drawGuard scales them.
 */
type Pt = [number, number];
export type GuardColours = { line: string; dark: string; panel: string; alarm: string; shock: string; chip: string; eye: string };

export const GUARD_COLOURS: Record<1 | 2, GuardColours> = {
  // Pink, then red with orange eyes: the designer's choice.
  1: { line: "#FF2D95", dark: "#16040E", panel: "#320A22", alarm: "#FFA3D3", shock: "#FFE14D", chip: "#00FFE0", eye: "#FFFFFF" },
  2: { line: "#FF1F2E", dark: "#140305", panel: "#33060B", alarm: "#FF7A6B", shock: "#FFE14D", chip: "#00FFE0", eye: "#FF8A00" },
};

/** Where the chest dome is in the drawing, for aiming dash hits later on. */
export const GUARD_DOME: Record<1 | 2, { x: number; y: number; r: number }> = {
  1: { x: 545, y: 578, r: 102 }, 2: { x: 619, y: 590, r: 120 },
};

export function drawGuard(
  ctx: CanvasRenderingContext2D, phase: 1 | 2,
  { x, y, height, frame = 0, colours = GUARD_COLOURS[phase] }:
  { x: number; y: number; height: number; frame?: number; colours?: GuardColours },
) {
  const c = colours, k = height / 1600, midX = phase === 1 ? 540 : 590;
  const flick = 0.8 + Math.sin(frame * 0.35) * 0.2;

  ctx.save();
  ctx.translate(x - midX * k, y - 790 * k); ctx.scale(k, k);
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  const glow = (col: string, b: number) => { ctx.shadowColor = col; ctx.shadowBlur = b; };
  const paint = (stroke: string | null, fill: string | null, lw = 6) => {
    if (fill) { ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { glow(stroke, 16); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };
  const poly = (pts: Pt[], stroke: string | null, fill: string | null = null, lw = 6, close = true) => {
    ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b));
    if (close) ctx.closePath(); paint(stroke, fill, lw);
  };
  const line = (pts: Pt[], stroke: string, lw = 5) => poly(pts, stroke, null, lw, false);
  const curve = (d: string, stroke: string | null, fill: string | null = null, lw = 6) => {
    const p = new Path2D(d);
    if (fill) { ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { glow(stroke, 16); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(p); }
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, stroke: string | null, fill: string | null = null, lw = 6, rot = 0) => {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); paint(stroke, fill, lw);
  };
  const burst = (cx: number, cy: number, r: number, col: string, n = 9) => {
    const pts: Pt[] = Array.from({ length: n * 2 }, (_, i) => {
      const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * 0.5 : r;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    });
    poly(pts, col, col + "44", 5);
  };
  const asterisk = (cx: number, cy: number, r: number, col: string) => {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4;
      line([[cx - Math.cos(a) * r, cy - Math.sin(a) * r], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], col, 5);
    }
  };
  /** The zigzag-topped shield that appears all over the drawing. flip = zigzag at the bottom. */
  const badge = (cx: number, top: number, w: number, h: number, flip = false, col = c.alarm) => {
    const y0 = flip ? top + h : top, dir = flip ? -1 : 1, z = Math.min(26, h * 0.2), half = w / 2;
    ctx.beginPath(); ctx.moveTo(cx - half, y0);
    for (let i = 1; i <= 6; i++) ctx.lineTo(cx - half + (w * i) / 6, y0 + (i % 2 ? z * dir : 0));
    ctx.bezierCurveTo(cx + half, y0 + h * 1.2 * dir, cx - half, y0 + h * 1.2 * dir, cx - half, y0);
    ctx.closePath(); paint(col, c.dark, 5);
  };
  const text = (s: string, tx: number, ty: number, size: number, rot = 0) => {
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(rot); ctx.font = `900 ${size}px Orbitron, sans-serif`;
    ctx.fillStyle = c.line; glow(c.line, 8); ctx.fillText(s, 0, 0); ctx.restore();
  };
  const sparks = (sets: Pt[][]) => { ctx.save(); ctx.globalAlpha = flick; sets.forEach(s => line(s, c.shock, 6)); ctx.restore(); };

  if (phase === 1) {
    // Shock baton: lightning starts on the shaft, with a big bolt out of the end
    const zap = (y0: number, len: number): Pt[][] => [
      [[250, y0], [215, y0 - 34], [192, y0 + 16], [160, y0 - 26], [250 - len, y0 + 34]],
      [[390, y0], [425, y0 - 34], [448, y0 + 16], [480, y0 - 26], [390 + len, y0 + 34]],
    ];
    sparks([...zap(1100, 128), ...zap(1195, 140), ...zap(1290, 128)]);
    ctx.save(); ctx.globalAlpha = flick;
    poly([[335, 1340], [262, 1442], [312, 1446], [270, 1548], [392, 1418], [338, 1414], [384, 1340]], c.shock, c.shock + "55", 7);
    ctx.restore();
    poly([[250, 925], [390, 905], [390, 1350], [250, 1350]], c.line, c.panel);
    for (const by of [1030, 1258]) { line([[250, by], [390, by]], c.line); line([[250, by + 34], [285, by + 14], [355, by + 14], [390, by + 34]], c.line); }
    badge(320, 1100, 96, 118); burst(320, 1164, 36, c.shock);
    oval(320, 1350, 70, 20, c.line, c.dark);

    // Legs, chains and boots
    for (const [lx, w] of [[432, 72], [558, 62]] as Pt[]) poly([[lx, 860], [lx + w, 860], [lx + w - 4, 985], [lx, 985]], c.line, c.dark);
    poly([[395, 980], [470, 965], [503, 970], [498, 1030], [390, 1025]], c.line, c.panel);
    poly([[557, 985], [612, 992], [655, 995], [632, 1033], [557, 1032]], c.line, c.panel);
    for (const cx of [470, 588]) {
      line([[cx, 850], [cx, 965]], c.line, 4);
      poly(Array.from({ length: 6 }, (_, i): Pt => [cx + Math.cos(i * Math.PI / 3) * 19, 925 + Math.sin(i * Math.PI / 3) * 21]), c.line, c.dark, 5);
    }
    badge(445, 980, 60, 40); badge(590, 982, 56, 46);

    // Shoulders
    poly([[138, 302], [432, 97], [404, 320], [142, 347]], c.line, c.panel);
    poly([[725, 300], [790, 30], [921, 152], [892, 308]], c.line, c.panel);

    // Arm panels
    poly([[142, 347], [430, 318], [428, 895], [160, 942]], c.line, c.panel);
    poly([[667, 305], [892, 308], [890, 858], [672, 875]], c.line, c.panel);
    ctx.save(); ctx.globalAlpha = 0.75 + flick * 0.25;
    poly([[380, 340], [186, 500], [337, 518], [155, 872], [405, 490], [312, 450]], c.shock, c.shock + "44", 7);
    ctx.restore();
    badge(212, 530, 92, 142); asterisk(210, 604, 32, c.alarm);
    badge(348, 660, 94, 226); asterisk(348, 778, 36, c.alarm);
    text("SHOCK", 158, 398, 42, -0.1); text("BATON", 172, 922, 40, -0.13);
    text("SHOCK", 688, 360, 44); text("WAVE", 706, 406, 44); text("FIST", 716, 690, 50);
    poly([[692, 447], [795, 455], [840, 418], [848, 450], [884, 453], [872, 488], [705, 492], [745, 478]], c.alarm, c.alarm + "44", 5);
    badge(803, 508, 150, 112);

    // Shockwave fist
    poly([[650, 935], [680, 912], [692, 930], [858, 928], [890, 882], [1026, 942], [1032, 1060], [1010, 1078], [990, 1055], [970, 1078], [945, 1048],
      [905, 1048], [895, 1075], [870, 1046], [830, 1046], [805, 1068], [780, 1044], [735, 1044], [710, 1062], [680, 1055], [665, 1020]], c.line, c.panel);
    for (const [cx, t, w, h] of [[712, 946, 66, 84], [806, 944, 78, 88], [890, 922, 58, 86], [958, 926, 62, 90]] as const) {
      badge(cx, t, w, h, true); asterisk(cx, t + h * 0.42, 19, c.alarm);
    }

    // Body, cracks and chest
    poly([[430, 320], [667, 305], [672, 875], [428, 895]], c.line, c.dark);
    line([[480, 370], [478, 400], [445, 420], [445, 460], [475, 480], [440, 510]], c.line, 4);
    line([[438, 640], [455, 660], [436, 740], [460, 760], [436, 810], [446, 835], [470, 850], [470, 880]], c.line, 4);
    line([[635, 340], [632, 400], [655, 410], [655, 470], [630, 490], [658, 520]], c.line, 4);
    line([[640, 650], [660, 700], [652, 740], [665, 780], [636, 790], [640, 835], [662, 868]], c.line, 4);
    badge(560, 384, 108, 80); burst(560, 430, 32, c.shock);
    badge(557, 680, 176, 172); burst(555, 765, 60, c.shock, 10);
    // Glass dome with the recharge chip inside
    oval(545, 578, 102, 94, c.chip, "#04202A", 7);
    ctx.save(); ctx.globalAlpha = 0.85 + flick * 0.15;
    poly([[505, 535], [520, 530], [542, 550], [575, 530], [581, 600], [565, 618], [550, 600], [512, 624]], c.chip, c.chip + "66", 6);
    line([[518, 560], [566, 556], [522, 592], [568, 588]], c.chip, 5); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.5; curve("M 470 545 C 480 515 505 498 530 494", "#FFFFFF", null, 6); ctx.restore();

    // Hood, cap and head
    curve("M 405 318 C 410 200 470 106 570 106 C 662 106 720 190 718 300 Z", c.line, c.panel);
    curve("M 470 155 C 480 60 530 33 572 33 C 630 35 668 72 664 124 C 600 100 530 110 470 155 Z", c.line, c.dark);
    curve("M 430 320 C 425 220 480 162 550 160 C 640 158 668 230 667 295 L 610 362 L 560 370 L 490 362 Z", c.line, c.dark);
    curve("M 505 166 C 510 130 540 116 560 116 C 590 116 610 138 612 160 C 580 156 540 156 505 166 Z", c.line, c.panel);
    curve("M 606 120 L 638 120 C 664 122 664 160 640 160 L 612 160 Z", c.line, c.panel);
    poly([[528, 62], [610, 48], [613, 68], [584, 74], [584, 108], [560, 110], [560, 78], [531, 82]], c.alarm, c.alarm + "66", 5);
    oval(556, 138, 17, 16, c.alarm, c.dark, 4); asterisk(556, 138, 8, c.shock);
    poly([[497, 186], [522, 184], [517, 211], [563, 216], [553, 250], [490, 246]], c.eye, c.eye, 4);
    poly([[636, 181], [610, 183], [611, 222], [575, 224], [577, 248], [632, 242]], c.eye, c.eye, 4);
    curve("M 480 335 C 500 290 540 260 590 260 C 615 260 622 275 620 300 L 612 335 Z", c.line, "#FFFFFF");
    for (const [tx, t0] of [[507, 302], [544, 276], [582, 264]] as Pt[]) line([[tx, t0], [tx + 2, 332]], c.line, 5);
  } else {
    // Overcharged baton, finished off where the drawing ran out of paper
    ctx.save(); ctx.globalAlpha = flick;
    const bolt: Pt[] = [[165, 1150], [70, 1080], [88, 1160], [0, 1150], [62, 1235], [-20, 1290], [78, 1305], [30, 1400], [150, 1370]];
    for (const p of [bolt, bolt.map(([a, b]): Pt => [636 - a, b])]) poly(p, c.shock, c.shock + "33");
    poly([[190, 1420], [130, 1520], [196, 1500], [212, 1575], [262, 1478]], c.shock, c.shock + "33");
    poly([[446, 1420], [506, 1520], [440, 1500], [424, 1575], [374, 1478]], c.shock, c.shock + "33");
    poly([[330, 1420], [270, 1520], [318, 1524], [284, 1620], [398, 1494], [346, 1490], [388, 1420]], c.shock, c.shock + "66", 7);
    ctx.restore();
    poly([[243, 940], [393, 940], [398, 1190], [238, 1190]], c.line, c.dark);
    for (const by of [1030, 1090]) line([[241, by], [395, by]], c.line);
    poly([[148, 1200], [222, 1160], [414, 1160], [488, 1200], [488, 1430], [148, 1430]], c.line, c.panel);
    oval(318, 1430, 170, 30, c.line, c.dark);
    ctx.save(); ctx.translate(23, 32);
    oval(295, 1257, 104, 90, c.alarm, c.dark);
    poly([[225, 1255], [226, 1192], [245, 1222], [262, 1190], [280, 1220], [300, 1188], [318, 1218], [342, 1192], [345, 1250]], c.alarm, c.alarm + "88", 5);
    oval(248, 1292, 36, 33, c.alarm, c.alarm + "88", 5); oval(342, 1292, 36, 33, c.alarm, c.alarm + "88", 5);
    oval(248, 1292, 13, 13, null, c.eye); oval(342, 1292, 13, 13, null, c.eye);
    ctx.restore();

    // Horned shoulders and torn cap
    poly([[200, 318], [140, 215], [77, 98], [240, 205], [300, 235], [370, 268], [428, 320]], c.line, c.panel);
    poly([[1040, 318], [1100, 215], [1163, 98], [1000, 205], [940, 235], [870, 268], [812, 320]], c.line, c.panel);
    poly([[375, 252], [410, 125], [458, 35], [540, 62], [615, 68], [620, 110], [510, 160]], c.line, c.panel);
    poly([[683, 66], [765, 45], [830, 15], [855, 45], [895, 170], [800, 125], [680, 110]], c.line, c.panel);

    // Clawed hand, sized to match the full-width arm
    const H = (pts: Pt[]) => pts.map(([a, b]): Pt => [812 + (a - 650) * 1.6, b]);
    poly(H([[650, 950], [590, 1085], [612, 1242], [668, 1120], [682, 1257], [718, 1125], [728, 1285], [762, 1148], [760, 1305], [790, 1148], [785, 1315], [810, 1200], [812, 1080], [790, 945]]), c.line, c.panel);
    poly(H([[690, 985], [735, 980], [785, 1030], [788, 1110], [680, 1110], [637, 1075], [645, 1020]]), c.line, c.dark);
    curve("M 880 1088 L 882 1016 C 900 994 956 994 976 1016 L 974 1088 C 948 1108 906 1108 880 1088 Z", c.alarm, c.dark, 5);
    line([[912, 1036], [906, 1080]], c.eye, 13); line([[950, 1036], [946, 1080]], c.eye, 13);

    // Arm panels
    poly([[200, 318], [432, 320], [430, 960], [168, 945]], c.line, c.panel);
    poly([[806, 320], [1040, 318], [1064, 945], [806, 960]], c.line, c.panel);
    poly([[270, 321], [292, 362], [340, 362], [362, 321]], c.line, c.dark, 5); poly([[240, 948], [265, 907], [310, 907], [328, 954]], c.line, c.dark, 5);
    ctx.save(); ctx.globalAlpha = 0.7 + flick * 0.3;
    ([
      [[218, 340], [262, 342], [260, 375], [372, 450], [378, 480], [395, 505], [360, 498], [355, 465], [250, 395], [235, 370]],
      [[410, 335], [408, 380], [375, 378], [240, 480], [240, 500], [225, 522], [228, 485], [355, 362], [365, 370]],
      [[208, 690], [242, 735], [232, 775], [290, 820], [345, 890], [392, 898], [388, 948], [355, 915], [325, 885], [205, 775], [215, 735]],
      [[405, 710], [385, 780], [355, 785], [240, 885], [212, 900], [210, 935], [190, 935], [200, 875], [230, 870], [345, 760], [358, 770]],
    ] as Pt[][]).forEach(p => poly(p, c.shock, c.shock + "44", 5)); ctx.restore();
    oval(320, 620, 98, 98, c.alarm, c.dark);
    poly([[240, 565], [275, 553], [298, 628], [235, 635]], c.eye, c.eye, 3); poly([[385, 550], [388, 590], [362, 638], [340, 622]], c.eye, c.eye, 3);
    poly([[232, 645], [260, 665], [285, 645], [310, 662], [345, 642], [370, 660], [404, 645], [400, 672], [380, 690], [345, 680], [310, 706], [280, 680], [255, 695], [240, 682]], c.alarm, c.alarm + "AA", 4);
    for (const p of [
      [[985, 345], [1012, 350], [1006, 460], [945, 720], [880, 935], [862, 935], [905, 720], [955, 470]],
      [[1016, 520], [1004, 640], [940, 890], [928, 890], [976, 660]], [[935, 420], [925, 520], [866, 740], [856, 740], [898, 540]],
    ] as Pt[][]) poly(p, c.alarm, c.alarm + "88", 4);

    // Body
    poly([[432, 320], [806, 320], [806, 960], [430, 960]], c.line, c.dark);
    [[[432, 480], [470, 500], [446, 540], [474, 560]], [[432, 700], [462, 735], [440, 800], [478, 830], [446, 890], [500, 925], [560, 958]],
      [[806, 470], [764, 490], [790, 535], [758, 560]], [[806, 690], [770, 720], [794, 780], [752, 830], [786, 880], [730, 958]]].forEach(p => line(p as Pt[], c.line, 4));
    curve("M 512 335 C 430 355 415 462 555 472 C 535 430 512 390 512 335 Z", c.line, c.panel);
    curve("M 735 338 C 800 360 770 462 678 475 C 715 430 725 390 735 338 Z", c.line, c.panel);
    badge(633, 337, 156, 126); oval(630, 412, 44, 42, c.eye, c.eye + "33", 5); oval(630, 412, 8, 30, null, c.eye);
    ctx.save(); ctx.translate(56, 0);
    curve("M 495 693 L 510 735 L 545 745 L 578 722 L 605 752 L 645 755 L 677 732 L 660 850 C 650 900 590 915 555 912 C 490 890 450 840 455 790 Z", c.alarm, c.panel);
    oval(560, 822, 64, 62, c.eye, c.eye + "33", 5); oval(560, 822, 12, 46, null, c.eye); ctx.restore();
    // Reinforced dome: crosshair, face, and the hidden button's chip
    ctx.save(); ctx.translate(29, 0);
    oval(590, 590, 128, 110, c.chip, "#04202A", 9);
    oval(598, 592, 84, 76, c.chip, null, 5);
    line([[590, 482], [590, 698]], c.chip, 4); line([[464, 592], [716, 592]], c.chip, 4);
    poly([[535, 550], [562, 545], [566, 602], [538, 606]], c.line, c.line, 3); poly([[660, 535], [664, 575], [642, 606], [632, 592]], c.line, c.line, 3);
    poly(Array.from({ length: 6 }, (_, i): Pt => [598 + Math.sin(i * Math.PI / 3) * 36, 596 + Math.cos(i * Math.PI / 3) * 36]), c.chip, "#04202A", 6);
    line([[584, 616], [586, 580], [598, 596], [610, 578], [613, 614]], c.chip, 6);
    poly([[560, 652], [622, 650], [622, 675], [560, 677]], c.line, c.dark, 4); line([[562, 664], [576, 672], [590, 658], [604, 672], [620, 660]], c.line, 4); ctx.restore();

    // Hood, badge and face
    curve("M 432 320 C 440 180 540 98 640 98 C 760 98 830 150 828 230 L 808 320 Z", c.line, c.panel);
    curve("M 470 320 C 465 210 530 142 640 140 C 740 140 790 180 788 250 L 785 320 Z", c.line, c.dark);
    curve("M 610 100 L 612 70 C 625 38 675 38 685 68 L 685 100 Z", c.line, c.dark);
    poly([[626, 62], [672, 58], [673, 71], [657, 73], [656, 94], [641, 95], [642, 75], [627, 76]], c.alarm, c.alarm + "66", 4);
    poly([[540, 195], [572, 163], [615, 230], [570, 232], [545, 220]], c.eye, c.eye, 4);
    poly([[672, 212], [700, 175], [732, 162], [738, 190], [715, 215]], c.eye, c.eye, 4);
    const mouth: Pt[] = [[515, 300], [535, 262], [558, 250], [597, 250], [608, 270], [645, 270], [680, 230], [700, 232], [712, 262], [735, 262], [762, 225], [772, 228],
      [768, 290], [750, 305], [728, 285], [690, 290], [670, 312], [640, 292], [610, 298], [598, 312], [530, 308]];
    poly(mouth, c.line, "#FFFFFF", 5);
    ctx.save(); ctx.beginPath(); mouth.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); ctx.clip();
    for (let tx = 530; tx < 772; tx += 17) line([[tx, 220], [tx, 315]], c.line, 4);
    ctx.restore();
  }
  ctx.restore();
}
