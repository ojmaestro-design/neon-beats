/**
 * The Mechanized Prison Guard: first boss, level "Maximum Security".
 * Every line is traced from the designer's pencil drawing, one set per phase.
 * Coordinates are the drawing's own (about 1070 x 1500); drawGuard scales them.
 */
type Pt = [number, number];
export type GuardColours = { line: string; dark: string; panel: string; alarm: string; shock: string; chip: string; eye: string };

export const GUARD_COLOURS: Record<1 | 2, GuardColours> = {
  1: { line: "#3FA9FF", dark: "#070B1C", panel: "#0D1838", alarm: "#FF2D95", shock: "#FFE14D", chip: "#00FFE0", eye: "#FFFFFF" },
  2: { line: "#FF2B45", dark: "#14040A", panel: "#2A0713", alarm: "#FF2D95", shock: "#FFE14D", chip: "#00FFE0", eye: "#FFE14D" },
};

/** Where the chest dome is in the drawing, for aiming dash hits later on. */
export const GUARD_DOME: Record<1 | 2, { x: number; y: number; r: number }> = {
  1: { x: 545, y: 578, r: 102 }, 2: { x: 590, y: 590, r: 120 },
};

export function drawGuard(
  ctx: CanvasRenderingContext2D, phase: 1 | 2,
  { x, y, height, frame = 0, colours = GUARD_COLOURS[phase] }:
  { x: number; y: number; height: number; frame?: number; colours?: GuardColours },
) {
  const c = colours, k = height / 1500;
  const flick = 0.8 + Math.sin(frame * 0.35) * 0.2;

  ctx.save();
  ctx.translate(x - 540 * k, y - 750 * k); ctx.scale(k, k);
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
    // Shock baton
    sparks([
      [[142, 1130], [205, 1055], [228, 1118], [252, 1095]], [[138, 1257], [190, 1175], [212, 1228], [250, 1200]],
      [[135, 1323], [190, 1262], [212, 1300], [250, 1285]], [[385, 1088], [410, 1085], [455, 1045], [495, 1118]],
      [[395, 1200], [425, 1160], [465, 1150], [492, 1218]], [[398, 1290], [415, 1318], [445, 1252], [480, 1300]],
      [[250, 1340], [222, 1395], [180, 1345], [140, 1455]], [[400, 1355], [400, 1420], [443, 1388], [452, 1470], [475, 1345]],
    ]);
    poly([[252, 940], [370, 925], [380, 1020], [400, 1350], [258, 1340], [255, 1025]], c.line, c.dark);
    line([[252, 1026], [378, 1026]], c.line);
    line([[250, 1088], [290, 1062], [345, 1062], [385, 1088]], c.line);
    line([[256, 1120], [386, 1126]], c.line); line([[256, 1250], [392, 1243]], c.line);
    line([[256, 1280], [290, 1303], [365, 1303], [398, 1288]], c.line);
    badge(325, 1138, 88, 96); burst(325, 1190, 34, c.shock);
    oval(329, 1348, 72, 20, c.line, c.dark);
    ctx.save(); ctx.globalAlpha = flick;
    poly([[258, 1345], [322, 1372], [275, 1412], [318, 1432], [280, 1488], [358, 1425], [315, 1405], [352, 1375]], c.shock, c.shock + "55");
    ctx.restore();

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
    // Overcharged baton
    ctx.save(); ctx.globalAlpha = flick;
    const arcs: Pt[][] = [
      [[120, 960], [208, 1020], [195, 1080], [222, 1150], [185, 1155], [182, 1187], [150, 1185], [105, 1110], [145, 1060]],
      [[565, 1060], [510, 1130], [543, 1180], [485, 1258], [445, 1250], [440, 1207], [402, 1205], [400, 1190], [465, 1135], [447, 1100]],
      [[550, 1245], [570, 1357], [680, 1283], [548, 1418], [530, 1368], [478, 1412], [488, 1262]],
      [[15, 1155], [42, 1215], [68, 1135], [150, 1185], [125, 1360], [82, 1262], [45, 1305]],
      [[125, 1360], [90, 1405], [152, 1448], [130, 1490], [300, 1400]], [[475, 1415], [503, 1455], [485, 1490], [380, 1410]],
    ];
    arcs.forEach(p => poly(p, c.shock, c.shock + "33")); ctx.restore();
    poly([[243, 940], [393, 940], [400, 1190], [220, 1170]], c.line, c.dark);
    poly([[150, 1185], [215, 1165], [375, 1165], [400, 1200], [490, 1245], [475, 1415], [125, 1360]], c.line, c.panel);
    oval(300, 1388, 178, 24, c.line, c.dark, 6, 0.15);
    oval(295, 1257, 104, 90, c.alarm, c.dark);
    poly([[225, 1255], [226, 1192], [245, 1222], [262, 1190], [280, 1220], [300, 1188], [318, 1218], [342, 1192], [345, 1250]], c.alarm, c.alarm + "88", 5);
    oval(258, 1295, 38, 34, c.alarm, c.alarm + "88", 5); oval(348, 1287, 34, 32, c.alarm, c.alarm + "88", 5);
    oval(258, 1295, 11, 11, null, c.eye); oval(348, 1287, 11, 11, null, c.eye);

    // Horned shoulders and torn cap
    poly([[200, 318], [140, 215], [77, 98], [240, 205], [300, 235], [370, 268], [428, 320]], c.line, c.panel);
    poly([[808, 318], [900, 255], [987, 108], [910, 270], [850, 318]], c.line, c.panel);
    poly([[375, 252], [410, 125], [458, 35], [540, 62], [615, 68], [620, 110], [510, 160]], c.line, c.panel);
    poly([[683, 66], [765, 45], [830, 15], [855, 45], [895, 170], [800, 125], [680, 110]], c.line, c.panel);

    // Clawed hand
    poly([[650, 960], [590, 1085], [612, 1242], [668, 1120], [682, 1257], [718, 1125], [728, 1285], [762, 1148], [760, 1305], [790, 1148], [785, 1315], [810, 1200], [812, 1080], [785, 960]], c.line, c.panel);
    poly([[690, 985], [735, 980], [785, 1030], [788, 1120], [680, 1118], [637, 1075], [645, 1020]], c.line, c.dark);
    curve("M 695 1088 L 697 1010 C 710 992 740 992 756 1012 L 754 1088 C 735 1106 712 1106 695 1088 Z", c.alarm, c.dark, 5);
    line([[715, 1040], [711, 1082]], c.eye, 9); line([[738, 1040], [736, 1084]], c.eye, 9);

    // Arm panels
    poly([[200, 318], [432, 320], [430, 960], [168, 945]], c.line, c.panel);
    poly([[770, 320], [848, 318], [820, 600], [815, 830], [785, 980], [640, 970]], c.line, c.panel);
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
    poly([[806, 340], [815, 420], [775, 700], [740, 945], [724, 945], [738, 800], [702, 948], [728, 770]], c.alarm, c.alarm + "88", 4);

    // Body
    poly([[432, 320], [806, 320], [650, 968], [430, 960]], c.line, c.dark);
    [[[455, 480], [410, 495], [404, 540], [450, 530]], [[440, 700], [455, 735], [430, 800], [470, 830], [436, 925], [500, 918], [625, 958]],
      [[745, 465], [760, 500], [728, 520]], [[700, 670], [716, 700], [680, 760], [690, 820], [640, 870], [645, 930]]].forEach(p => line(p as Pt[], c.line, 4));
    curve("M 512 335 C 430 355 415 462 555 472 C 535 430 512 390 512 335 Z", c.line, c.panel);
    curve("M 735 338 C 800 360 770 462 678 475 C 715 430 725 390 735 338 Z", c.line, c.panel);
    badge(633, 337, 156, 126); oval(630, 412, 44, 42, c.eye, c.eye + "33", 5); oval(630, 412, 8, 30, null, c.eye);
    curve("M 495 693 L 510 735 L 545 745 L 578 722 L 605 752 L 645 755 L 677 732 L 660 850 C 650 900 590 915 555 912 C 490 890 450 840 455 790 Z", c.alarm, c.panel);
    oval(560, 822, 64, 62, c.eye, c.eye + "33", 5); oval(560, 822, 12, 46, null, c.eye);
    // Reinforced dome: crosshair, face, and the hidden button's chip
    oval(590, 590, 128, 110, c.chip, "#04202A", 9);
    oval(598, 592, 84, 76, c.chip, null, 5);
    line([[590, 482], [590, 698]], c.chip, 4); line([[464, 592], [716, 592]], c.chip, 4);
    poly([[535, 550], [562, 545], [566, 602], [538, 606]], c.line, c.line, 3); poly([[660, 535], [664, 575], [642, 606], [632, 592]], c.line, c.line, 3);
    poly(Array.from({ length: 6 }, (_, i): Pt => [598 + Math.sin(i * Math.PI / 3) * 36, 596 + Math.cos(i * Math.PI / 3) * 36]), c.chip, "#04202A", 6);
    line([[584, 616], [586, 580], [598, 596], [610, 578], [613, 614]], c.chip, 6);
    poly([[560, 652], [622, 650], [622, 675], [560, 677]], c.line, c.dark, 4); line([[562, 664], [576, 672], [590, 658], [604, 672], [620, 660]], c.line, 4);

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
