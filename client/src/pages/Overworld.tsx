import { useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import type { Level } from "@shared/schema";
import {
  getStoryProgress, isCreatorMode, getTokens,
  getCustomNPCs, type OverworldNPC,
  getCustomBuildings, type OverworldBuilding,
  getCustomCutscenes, type OverworldCutscene,
  markCutscenePlayed, getPlayedCutscenes,
  getQuestForNpc, activateQuest, claimQuestReward, type Quest,
} from "@/lib/storyProgress";

// ── World constants ─────────────────────────────────────────────────────────
const WORLD_W  = 2800;
const WORLD_H  = 580;
const FRICTION = 0.80;
const ACCEL    = 1.1;
const MAX_SPD  = 7;

// ── Winding JSAB-style portal layout ────────────────────────────────────────
const PORTAL_DEFS = [
  { x: 520,  y: 250, idx: 0 },
  { x: 870,  y: 410, idx: 1 },
  { x: 1230, y: 245, idx: 2 },
  { x: 1590, y: 405, idx: 3 },
  { x: 1960, y: 238, idx: 4 },
] as const;

// ── Path spine for energy beads ──────────────────────────────────────────────
const PATH_PTS = [
  { x: 140, y: 400 },
  ...PORTAL_DEFS.map(p => ({ x: p.x, y: p.y })),
  { x: 2500, y: 238 },
];

interface PathSeg { fx:number;fy:number;tx:number;ty:number;len:number;cum:number; }
const PATH_SEGS: PathSeg[] = [];
let PATH_TOTAL = 0;
for (let i = 0; i < PATH_PTS.length - 1; i++) {
  const dx = PATH_PTS[i+1].x - PATH_PTS[i].x;
  const dy = PATH_PTS[i+1].y - PATH_PTS[i].y;
  const len = Math.sqrt(dx*dx + dy*dy);
  PATH_SEGS.push({ fx:PATH_PTS[i].x, fy:PATH_PTS[i].y, tx:PATH_PTS[i+1].x, ty:PATH_PTS[i+1].y, len, cum:PATH_TOTAL });
  PATH_TOTAL += len;
}
function pathAt(dist: number) {
  const d = ((dist % PATH_TOTAL) + PATH_TOTAL) % PATH_TOTAL;
  for (const s of PATH_SEGS) {
    if (d <= s.cum + s.len) {
      const t = (d - s.cum) / s.len;
      return { x: s.fx + t*(s.tx-s.fx), y: s.fy + t*(s.ty-s.fy) };
    }
  }
  return { x: PATH_PTS[PATH_PTS.length-1].x, y: PATH_PTS[PATH_PTS.length-1].y };
}

// ── Built-in NPCs ───────────────────────────────────────────────────────────
type AnyNPC = { id:string; x:number; y:number; name:string; color:string; lines:string[]; isNeo?:boolean; };
const BUILTIN_NPCS: AnyNPC[] = [
  { id:"b1", x:325, y:345, name:"ELDER",    color:"#00FFFF",  lines:["The volcano erupted. Ancient machines pour from its core.","Seek out each portal ahead — they power the volcano's heart.","You are the only one who can stop it."] },
  { id:"b2", x:700, y:330, name:"SCOUT",    color:"#FFD700",  lines:["My friend got captured by the machines in Portal 2!","They took everything... the circuits, the memories.","If you clear that portal, maybe you can bring them back?"] },
  { id:"b3", x:1055,y:325, name:"MECHANIC", color:"#B400FF",  lines:["The machines stole our power core from Portal 3!","Without it, we can't maintain the energy field.","Please, recover it before it's too late!"] },
  { id:"neo", x:1415,y:350, name:"NEO",     color:"#00FFFF",  isNeo:true, lines:["Beep boop! I am NEO-7, your AI guide in this world.","My data chip got corrupted by portal energy nearby.","Could you clear Portal 1 to reset my systems? I'll make it worth your while!"] },
  { id:"b4", x:1775,y:325, name:"SURVIVOR", color:"#FF8800",  lines:["Someone is transmitting from beyond Portal 4...","A distress signal — barely readable through the interference.","I barely escaped that area. Please find them."] },
];

// ── Path constraint ───────────────────────────────────────────────────────────
const PATH_RADIUS = 28;
function closestOnPath(px: number, py: number): { x: number; y: number; dist: number } {
  let best = { x: px, y: py, dist: Infinity };
  for (const s of PATH_SEGS) {
    const dx = s.tx - s.fx, dy = s.ty - s.fy;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((px - s.fx) * dx + (py - s.fy) * dy) / len2));
    const cx = s.fx + t * dx, cy = s.fy + t * dy;
    const dist = Math.hypot(px - cx, py - cy);
    if (dist < best.dist) best = { x: cx, y: cy, dist };
  }
  return best;
}

// ── Building canvas renderer ──────────────────────────────────────────────────
function drawBuilding(
  ctx: CanvasRenderingContext2D,
  type: string,
  sx: number, sy: number,
  sc: number, color: string,
  name: string, f: number,
) {
  ctx.save();
  ctx.shadowColor = color;
  const s = sc;
  switch (type) {
    case "volcano": {
      ctx.beginPath();
      ctx.moveTo(sx - 50 * s, sy + 40 * s);
      ctx.lineTo(sx + 50 * s, sy + 40 * s);
      ctx.lineTo(sx + 20 * s, sy - 28 * s);
      ctx.lineTo(sx - 20 * s, sy - 28 * s);
      ctx.closePath();
      ctx.fillStyle = color + "28"; ctx.shadowBlur = 20; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(sx, sy - 28 * s, 14 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#FF3300"; ctx.shadowBlur = 30; ctx.shadowColor = "#FF4400"; ctx.fill();
      const lava = 0.5 + Math.sin(f * 0.1) * 0.4;
      ctx.globalAlpha = lava;
      ctx.beginPath();
      ctx.arc(sx - 4 * s, sy - 22 * s + Math.sin(f * 0.08) * 3, 4 * s, 0, Math.PI * 2);
      ctx.fillStyle = "#FF6600"; ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + 5 * s, sy - 20 * s + Math.sin(f * 0.12) * 3, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "castle": {
      ctx.fillStyle = color + "22"; ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.shadowBlur = 14;
      ctx.fillRect(sx - 32 * s, sy - 28 * s, 64 * s, 50 * s);
      ctx.strokeRect(sx - 32 * s, sy - 28 * s, 64 * s, 50 * s);
      for (let i = 0; i < 5; i++) {
        const bx = sx - 32 * s + i * 13 * s;
        if (i % 2 === 0) { ctx.fillRect(bx, sy - 40 * s, 10 * s, 13 * s); ctx.strokeRect(bx, sy - 40 * s, 10 * s, 13 * s); }
      }
      const tx = [-24, 20];
      tx.forEach(ox => {
        ctx.fillRect(sx + ox * s, sy - 50 * s, 12 * s, 26 * s);
        ctx.strokeRect(sx + ox * s, sy - 50 * s, 12 * s, 26 * s);
      });
      ctx.beginPath();
      ctx.arc(sx, sy + 10 * s, 13 * s, Math.PI, 0);
      ctx.lineTo(sx + 13 * s, sy + 22 * s);
      ctx.lineTo(sx - 13 * s, sy + 22 * s);
      ctx.closePath();
      ctx.fillStyle = "#000610"; ctx.fill();
      ctx.strokeStyle = color; ctx.stroke();
      break;
    }
    case "tower": {
      ctx.fillStyle = color + "22"; ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.shadowBlur = 16;
      ctx.fillRect(sx - 12 * s, sy - 48 * s, 24 * s, 60 * s);
      ctx.strokeRect(sx - 12 * s, sy - 48 * s, 24 * s, 60 * s);
      ctx.beginPath();
      ctx.moveTo(sx, sy - 66 * s);
      ctx.lineTo(sx + 12 * s, sy - 48 * s);
      ctx.lineTo(sx - 12 * s, sy - 48 * s);
      ctx.closePath();
      ctx.fillStyle = color; ctx.fill();
      ctx.fillStyle = color + "70";
      ctx.fillRect(sx - 5 * s, sy - 40 * s, 10 * s, 12 * s);
      ctx.fillRect(sx - 5 * s, sy - 18 * s, 10 * s, 12 * s);
      break;
    }
    case "ruins": {
      ctx.shadowBlur = 8;
      const blocks: [number, number, number, number][] = [[0, 0, 22, 28], [26, 8, 18, 20], [-24, 4, 16, 24], [8, -6, 16, 14], [18, -10, 12, 20]];
      blocks.forEach(([bx, by, bw, bh]) => {
        ctx.fillStyle = color + "1E"; ctx.strokeStyle = color; ctx.lineWidth = 1.2;
        ctx.fillRect(sx + bx * s, sy + by * s, bw * s, bh * s);
        ctx.strokeRect(sx + bx * s, sy + by * s, bw * s, bh * s);
      });
      break;
    }
    case "crystal": {
      ctx.shadowBlur = 26;
      const grd = ctx.createLinearGradient(sx, sy - 50 * s, sx, sy + 18 * s);
      grd.addColorStop(0, color);
      grd.addColorStop(1, color + "30");
      ctx.beginPath();
      ctx.moveTo(sx, sy - 52 * s);
      ctx.lineTo(sx + 18 * s, sy);
      ctx.lineTo(sx, sy + 18 * s);
      ctx.lineTo(sx - 18 * s, sy);
      ctx.closePath();
      ctx.fillStyle = grd; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 0.3 + Math.sin(f * 0.07) * 0.18;
      ctx.beginPath(); ctx.arc(sx, sy - 14 * s, 7 * s, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill();
      break;
    }
    case "gate": {
      ctx.fillStyle = color + "22"; ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.shadowBlur = 16;
      ctx.fillRect(sx - 42 * s, sy - 48 * s, 14 * s, 68 * s);
      ctx.strokeRect(sx - 42 * s, sy - 48 * s, 14 * s, 68 * s);
      ctx.fillRect(sx + 28 * s, sy - 48 * s, 14 * s, 68 * s);
      ctx.strokeRect(sx + 28 * s, sy - 48 * s, 14 * s, 68 * s);
      ctx.beginPath();
      ctx.arc(sx, sy - 48 * s, 42 * s, Math.PI, 0);
      ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 0.18 + Math.sin(f * 0.08) * 0.10;
      ctx.fillStyle = color;
      ctx.fillRect(sx - 28 * s, sy - 48 * s, 56 * s, 68 * s);
      break;
    }
    case "shrine": {
      ctx.shadowBlur = 22;
      const burst = 0.55 + Math.sin(f * 0.06) * 0.3;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + f * 0.008;
        const len = (22 + Math.sin(f * 0.1 + i) * 5) * s;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 10 * s, sy + Math.sin(a) * 10 * s);
        ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
        ctx.strokeStyle = color; ctx.lineWidth = 1.5;
        ctx.globalAlpha = burst * 0.7; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(sx, sy, 14 * s, 0, Math.PI * 2);
      ctx.fillStyle = color + "40"; ctx.shadowBlur = 30; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, 6 * s, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill();
      break;
    }
  }
  ctx.globalAlpha = 1;
  if (name) {
    ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
    ctx.shadowBlur = 6; ctx.shadowColor = color;
    ctx.fillStyle = color; ctx.globalAlpha = 0.65;
    ctx.fillText(name.toUpperCase().slice(0, 16), sx, sy + 54 * s);
  }
  ctx.restore();
}

// ── Joystick radius ──────────────────────────────────────────────────────────
const JOY_RADIUS = 55;

// ── Component ────────────────────────────────────────────────────────────────
export default function Overworld() {
  const [, setLocation] = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Player physics (all in refs for canvas loop)
  const pl  = useRef({ x:160, y:400, vx:0, vy:0, angle:0, shape:"square", color:"#00FFFF" });
  const cam = useRef({ x:0, y:0 });
  const keys = useRef<Set<string>>(new Set());
  const animRef = useRef<number | null>(null);
  const fc  = useRef(0);

  // Joystick (touch)
  const joy = useRef({ active:false, cx:0, cy:0, dx:0, dy:0, kx:0, ky:0 });
  const joyTouchId = useRef<number | null>(null);

  // Interaction refs
  const nearPortalRef   = useRef<number | null>(null);
  const nearNpcRef      = useRef<string | null>(null);
  const dialogOpenRef   = useRef(false);
  const dialogNpcRef    = useRef<AnyNPC | null>(null);
  const dialogLineRef   = useRef(0);
  const storyLevelsRef  = useRef<Level[]>([]);
  const progressRef     = useRef({ beaten:0, total:5 });
  const creatorRef      = useRef(false);
  const customNpcsRef       = useRef<AnyNPC[]>([]);
  const customBuildingsRef  = useRef<OverworldBuilding[]>([]);
  const customCutscenesRef  = useRef<OverworldCutscene[]>([]);
  const playedCutscenesRef  = useRef<Set<string>>(new Set());
  const activeCutsceneRef   = useRef<OverworldCutscene | null>(null);
  const cutsceneLineRef     = useRef(0);
  const portalApproachedRef = useRef<Set<number>>(new Set());

  // Quest state
  const [dialogQuest, setDialogQuest]   = useState<Quest | null>(null);
  const [questToast,  setQuestToast]    = useState<string | null>(null);

  // React state (UI overlays only)
  const [nearPortal, setNearPortal]     = useState<number | null>(null);
  const [nearNpc,    setNearNpc]        = useState<string | null>(null);
  const [dialogNpc,  setDialogNpc]      = useState<AnyNPC | null>(null);
  const [dialogLine, setDialogLine]     = useState(0);
  const [tokens,     setTokens]         = useState(0);
  const [progress,   setProgress]       = useState({ beaten:0, total:5 });
  const [showIntro,  setShowIntro]      = useState(true);
  const [introAlpha, setIntroAlpha]     = useState(1);
  const [joyUI,      setJoyUI]          = useState<{ cx:number;cy:number;kx:number;ky:number } | null>(null);
  const [activeCutscene, setActiveCutscene] = useState<OverworldCutscene | null>(null);
  const [cutsceneLine,   setCutsceneLine]   = useState(0);

  const { data: levels } = useQuery<Level[]>({ queryKey: ["/api/levels"] });
  const storyLevels = (levels ?? []).filter(l => !l.isDlc).slice(0, 5);

  // Init
  useEffect(() => {
    const prog    = getStoryProgress();
    const creator = isCreatorMode();
    setProgress(prog);
    setTokens(getTokens());
    progressRef.current = prog;
    creatorRef.current  = creator;
    const shape = localStorage.getItem("neonbeats_last_shape") ?? "square";
    const col   = shape==="triangle"?"#FF0055":shape==="pentagon"?"#B400FF":shape==="circle"?"#00FF88":"#00FFFF";
    pl.current.shape = shape;
    pl.current.color = col;
    customNpcsRef.current      = getCustomNPCs() as AnyNPC[];
    customBuildingsRef.current = getCustomBuildings();
    customCutscenesRef.current = getCustomCutscenes();
    playedCutscenesRef.current = new Set(getPlayedCutscenes());
    // Intro cutscene (fires after the "volcano erupted" text fades ~2.6 s)
    const introCs = customCutscenesRef.current.find(c => c.trigger === "intro");
    if (introCs && !playedCutscenesRef.current.has(introCs.id)) {
      setTimeout(() => {
        activeCutsceneRef.current = introCs;
        cutsceneLineRef.current   = 0;
        setActiveCutscene(introCs);
        setCutsceneLine(0);
      }, 2650);
    }
  }, []);

  useEffect(() => { storyLevelsRef.current = storyLevels; }, [storyLevels]);
  useEffect(() => { progressRef.current = progress; }, [progress]);

  // Intro fade
  useEffect(() => {
    if (!showIntro) return;
    const t = setTimeout(() => {
      let a = 1;
      const id = setInterval(() => { a -= 0.022; setIntroAlpha(Math.max(0, a)); if (a <= 0) { clearInterval(id); setShowIntro(false); } }, 25);
    }, 2200);
    return () => clearTimeout(t);
  }, [showIntro]);

  const isUnlocked = useCallback((idx: number) =>
    creatorRef.current || idx === 0 || idx < progressRef.current.beaten + 1, []);

  // ── Interact debounce (prevents double-fire from touch+click on iPad) ──────
  const lastInteractTime = useRef(0);

  // ── Interact logic ──────────────────────────────────────────────────────────
  const interactRef = useRef<() => void>(() => {});
  useEffect(() => {
    interactRef.current = () => {
      // Debounce: ignore calls within 350ms of last interact (prevents touch+click double-fire)
      const now = Date.now();
      if (now - lastInteractTime.current < 350) return;
      lastInteractTime.current = now;
      // Advance active cutscene first
      if (activeCutsceneRef.current) {
        const cs   = activeCutsceneRef.current;
        const line = cutsceneLineRef.current;
        if (line < cs.lines.length - 1) {
          cutsceneLineRef.current = line + 1;
          setCutsceneLine(line + 1);
        } else {
          markCutscenePlayed(cs.id);
          playedCutscenesRef.current.add(cs.id);
          activeCutsceneRef.current = null;
          cutsceneLineRef.current   = 0;
          setActiveCutscene(null);
          setCutsceneLine(0);
        }
        return;
      }
      if (dialogOpenRef.current) {
        const line = dialogLineRef.current;
        const npc  = dialogNpcRef.current;
        if (!npc) return;
        if (line < npc.lines.length - 1) {
          dialogLineRef.current = line + 1;
          setDialogLine(line + 1);
        } else {
          dialogOpenRef.current = false;
          dialogNpcRef.current  = null;
          setDialogNpc(null);
          setDialogLine(0);
          setDialogQuest(null);
        }
        return;
      }
      if (nearNpcRef.current !== null) {
        const allNpcs = [...BUILTIN_NPCS, ...customNpcsRef.current];
        const npc = allNpcs.find(n => n.id === nearNpcRef.current);
        if (npc) {
          dialogNpcRef.current  = npc;
          dialogLineRef.current = 0;
          dialogOpenRef.current = true;
          setDialogNpc(npc);
          setDialogLine(0);
          // Load quest for this NPC
          const q = getQuestForNpc(npc.id);
          setDialogQuest(q);
        }
        return;
      }
      if (nearPortalRef.current !== null) {
        const pd  = PORTAL_DEFS[nearPortalRef.current];
        const lev = storyLevelsRef.current[pd?.idx ?? -1];
        if (lev && isUnlocked(pd.idx)) {
          setLocation(`/play/${lev.id}?mode=story`);
        }
      }
    };
  }, [isUnlocked, setLocation]);

  // Keyboard
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault();
      if (e.code === "Space") interactRef.current();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup",   up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  // Canvas resize
  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      c.width  = window.innerWidth;
      c.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // ── Canvas loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Touch handlers (attached to canvas)
    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < canvas.width * 0.65 && joyTouchId.current === null) {
          joyTouchId.current = t.identifier;
          joy.current = { active:true, cx:t.clientX, cy:t.clientY, dx:0, dy:0, kx:t.clientX, ky:t.clientY };
          setJoyUI({ cx:t.clientX, cy:t.clientY, kx:t.clientX, ky:t.clientY });
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== joyTouchId.current) continue;
        const j = joy.current;
        const rdx = t.clientX - j.cx, rdy = t.clientY - j.cy;
        const dist = Math.sqrt(rdx*rdx + rdy*rdy);
        const clamp = Math.min(dist, JOY_RADIUS);
        const ang = Math.atan2(rdy, rdx);
        j.dx = Math.cos(ang) * (clamp / JOY_RADIUS);
        j.dy = Math.sin(ang) * (clamp / JOY_RADIUS);
        j.kx = j.cx + Math.cos(ang) * clamp;
        j.ky = j.cy + Math.sin(ang) * clamp;
        setJoyUI({ cx:j.cx, cy:j.cy, kx:j.kx, ky:j.ky });
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyTouchId.current) {
          joyTouchId.current = null;
          joy.current.active = false;
          joy.current.dx = 0; joy.current.dy = 0;
          setJoyUI(null);
        }
      }
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive:false });
    canvas.addEventListener("touchmove",  onTouchMove,  { passive:false });
    canvas.addEventListener("touchend",   onTouchEnd,   { passive:false });

    const loop = () => {
      fc.current++;
      const f = fc.current;
      const p = pl.current;
      const c = cam.current;
      const W = canvas.width;
      const H = canvas.height;

      // ── Movement ──
      if (!dialogOpenRef.current) {
        let dx = 0, dy = 0;
        if (joy.current.active) {
          dx = joy.current.dx;
          dy = joy.current.dy;
        } else {
          if (keys.current.has("KeyW")||keys.current.has("ArrowUp"))    dy -= 1;
          if (keys.current.has("KeyS")||keys.current.has("ArrowDown"))  dy += 1;
          if (keys.current.has("KeyA")||keys.current.has("ArrowLeft"))  dx -= 1;
          if (keys.current.has("KeyD")||keys.current.has("ArrowRight")) dx += 1;
          const len = Math.sqrt(dx*dx+dy*dy);
          if (len > 0) { dx /= len; dy /= len; }
        }
        p.vx += dx * ACCEL; p.vy += dy * ACCEL;
        if (Math.abs(dx) < 0.05) p.vx *= FRICTION;
        if (Math.abs(dy) < 0.05) p.vy *= FRICTION;
        const spd = Math.sqrt(p.vx*p.vx+p.vy*p.vy);
        if (spd > MAX_SPD) { p.vx = p.vx/spd*MAX_SPD; p.vy = p.vy/spd*MAX_SPD; }
        p.x = Math.max(20, Math.min(WORLD_W-20, p.x+p.vx));
        p.y = Math.max(100, Math.min(WORLD_H-40, p.y+p.vy));
        // Path constraint — nudge back toward path if wandering too far
        const snap = closestOnPath(p.x, p.y);
        if (snap.dist > PATH_RADIUS) {
          const ratio = (snap.dist - PATH_RADIUS) / snap.dist;
          p.x += (snap.x - p.x) * ratio;
          p.y += (snap.y - p.y) * ratio;
          p.vx *= 0.4; p.vy *= 0.4;
        }
        if (dx !== 0 || dy !== 0) p.angle = Math.atan2(dy, dx) + Math.PI/2;
      } else {
        p.vx *= FRICTION; p.vy *= FRICTION;
        p.x += p.vx; p.y += p.vy;
      }

      // ── Camera lerp ──
      const tCX = p.x - W/2, tCY = p.y - H/2;
      c.x += (tCX - c.x) * 0.09;
      c.y += (tCY - c.y) * 0.09;
      c.x = Math.max(0, Math.min(WORLD_W - W, c.x));
      c.y = Math.max(0, Math.min(WORLD_H - H, c.y));

      const sx = (wx: number) => wx - c.x;
      const sy = (wy: number) => wy - c.y;

      // ── Proximity checks ──
      let newPortal: number | null = null;
      let newNpc: string | null = null;
      PORTAL_DEFS.forEach((pd, i) => {
        if (Math.hypot(p.x-pd.x, p.y-pd.y) < 72) newPortal = i;
        // First approach → fire portal cutscene (120 px trigger radius)
        if (Math.hypot(p.x-pd.x, p.y-pd.y) < 120 && !portalApproachedRef.current.has(i) && !activeCutsceneRef.current) {
          portalApproachedRef.current.add(i);
          const trigger = `portal_${i}` as const;
          const cs = customCutscenesRef.current.find(c => c.trigger === trigger);
          if (cs && !playedCutscenesRef.current.has(cs.id)) {
            activeCutsceneRef.current = cs;
            cutsceneLineRef.current   = 0;
            setActiveCutscene(cs);
            setCutsceneLine(0);
          }
        }
      });
      const allNpcs = [...BUILTIN_NPCS, ...customNpcsRef.current];
      allNpcs.forEach(n => { if (Math.hypot(p.x-n.x, p.y-n.y) < 65) newNpc = n.id; });
      if (newPortal !== nearPortalRef.current) { nearPortalRef.current = newPortal; setNearPortal(newPortal); }
      if (newNpc    !== nearNpcRef.current)    { nearNpcRef.current    = newNpc;    setNearNpc(newNpc); }

      // ══════════════════════════════ RENDER ══════════════════════════════════
      ctx.clearRect(0, 0, W, H);

      // ── Background ──
      ctx.fillStyle = "#000510";
      ctx.fillRect(0, 0, W, H);

      // Grid (very faint)
      ctx.strokeStyle = "rgba(0,200,255,0.016)";
      ctx.lineWidth = 1;
      const gS = 70;
      for (let gx = -(c.x%gS); gx < W; gx+=gS) { ctx.beginPath(); ctx.moveTo(gx,0); ctx.lineTo(gx,H); ctx.stroke(); }
      for (let gy = -(c.y%gS); gy < H; gy+=gS) { ctx.beginPath(); ctx.moveTo(0,gy); ctx.lineTo(W,gy); ctx.stroke(); }

      // Floating ambient particles (parallax, 3 layers)
      for (let i = 0; i < 45; i++) {
        const layer = (i % 3) + 1;
        const px2 = ((i * 197.3 + 300) % WORLD_W - c.x * (0.04 * layer)) % W;
        const py2 = ((i * 83.1 + 50)   % WORLD_H - c.y * (0.02 * layer)) % H;
        const blink = 0.15 + Math.sin(f * 0.03 + i * 0.7) * 0.12;
        ctx.globalAlpha = blink;
        ctx.fillStyle = i%3===0?"#00FFCC":i%3===1?"#B400FF":"#FF0055";
        ctx.fillRect(px2 < 0 ? px2+W : px2, py2 < 0 ? py2+H : py2, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;

      // Distant end-source glow (far right)
      const endSx = sx(2500), endSy = sy(238);
      {
        const eg = ctx.createRadialGradient(endSx, endSy, 0, endSx, endSy, 320);
        const lv = 0.35 + Math.sin(f * 0.055) * 0.12;
        eg.addColorStop(0, `rgba(255,0,85,${lv*0.5})`);
        eg.addColorStop(0.4, `rgba(255,0,50,${lv*0.12})`);
        eg.addColorStop(1, "transparent");
        ctx.fillStyle = eg;
        ctx.fillRect(endSx-340, endSy-340, 680, 680);
      }

      // ── JSAB-style Path (multi-layer glow) ──
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(sx(PATH_PTS[0].x), sy(PATH_PTS[0].y));
      for (let i = 1; i < PATH_PTS.length; i++) ctx.lineTo(sx(PATH_PTS[i].x), sy(PATH_PTS[i].y));
      // Outer glow
      ctx.strokeStyle = "rgba(0,255,200,0.07)"; ctx.lineWidth = 38; ctx.stroke();
      // Mid glow
      ctx.strokeStyle = "rgba(0,255,200,0.18)"; ctx.lineWidth = 14; ctx.stroke();
      // Core
      ctx.strokeStyle = "rgba(120,255,230,0.75)"; ctx.lineWidth = 3;
      ctx.shadowBlur = 12; ctx.shadowColor = "#00FFCC"; ctx.stroke();
      ctx.restore();

      // ── Energy beads on path ──
      const BEAD_N = 10;
      for (let i = 0; i < BEAD_N; i++) {
        const dist = ((f * 2.2 + i * PATH_TOTAL/BEAD_N) % PATH_TOTAL + PATH_TOTAL) % PATH_TOTAL;
        const pos  = pathAt(dist);
        const bsx  = sx(pos.x), bsy = sy(pos.y);
        if (bsx < -8 || bsx > W+8) continue;
        const beadAlpha = 0.6 + Math.sin(f*0.15 + i*0.8) * 0.3;
        ctx.save();
        ctx.beginPath(); ctx.arc(bsx, bsy, 3.5, 0, Math.PI*2);
        ctx.fillStyle = `rgba(0,255,200,${beadAlpha})`;
        ctx.shadowBlur = 14; ctx.shadowColor = "#00FFCC";
        ctx.globalAlpha = beadAlpha; ctx.fill();
        ctx.restore();
      }

      // ── START marker ──
      const startSx = sx(140), startSy = sy(400);
      if (startSx > -60 && startSx < W+60) {
        ctx.save();
        ctx.fillStyle = "#00FFCC"; ctx.font = "bold 9px monospace";
        ctx.textAlign = "center"; ctx.globalAlpha = 0.4;
        ctx.shadowBlur = 8; ctx.shadowColor = "#00FFCC";
        ctx.fillText("START", startSx, startSy - 22);
        ctx.beginPath(); ctx.arc(startSx, startSy, 5, 0, Math.PI*2);
        ctx.globalAlpha = 0.5; ctx.fillStyle = "#00FFCC"; ctx.fill();
        ctx.textAlign = "left"; ctx.globalAlpha = 1;
        ctx.restore();
      }

      // ── END / Source marker ──
      if (endSx > -80 && endSx < W+80) {
        ctx.save();
        const burst = 0.7 + Math.sin(f*0.08)*0.25;
        // Burst lines
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI/4 + f*0.01;
          const len2 = 18 + Math.sin(f*0.12+i)*6;
          ctx.beginPath();
          ctx.moveTo(endSx + Math.cos(a)*10, endSy + Math.sin(a)*10);
          ctx.lineTo(endSx + Math.cos(a)*len2, endSy + Math.sin(a)*len2);
          ctx.strokeStyle = `rgba(255,0,85,${burst*0.7})`; ctx.lineWidth = 1.5;
          ctx.shadowBlur = 10; ctx.shadowColor = "#FF0055"; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(endSx, endSy, 8, 0, Math.PI*2);
        ctx.fillStyle = `rgba(255,0,85,${burst})`; ctx.shadowBlur = 20; ctx.shadowColor = "#FF0055"; ctx.fill();
        ctx.fillStyle = "#FF0055"; ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
        ctx.globalAlpha = 0.55; ctx.shadowBlur = 6;
        ctx.fillText("THE SOURCE", endSx, endSy + 22);
        ctx.textAlign = "left"; ctx.globalAlpha = 1;
        ctx.restore();
      }

      // ── Custom Buildings ──
      customBuildingsRef.current.forEach(bld => {
        const bsx = sx(bld.x), bsy = sy(bld.y);
        if (bsx < -200 || bsx > W + 200) return;
        drawBuilding(ctx, bld.type, bsx, bsy, bld.scale, bld.color, bld.name, f);
      });

      // ── NPCs ──
      allNpcs.forEach(npc => {
        const nx = sx(npc.x), ny = sy(npc.y);
        if (nx < -60 || nx > W+60) return;
        const near = nearNpcRef.current === npc.id;
        ctx.save();
        ctx.shadowColor = npc.color;
        if ((npc as AnyNPC).isNeo) {
          // ── Neo: mini TV robot ──
          const sc = 0.72;
          const bw = 22*sc, bh = 18*sc;
          const bx = nx - bw/2, by = ny - bh/2 - 4;
          ctx.shadowBlur = near?20:10;
          // TV body
          ctx.fillStyle = npc.color + "22"; ctx.fillRect(bx,by,bw,bh);
          ctx.strokeStyle = npc.color; ctx.lineWidth = near?2:1.5; ctx.globalAlpha = near?1:0.8; ctx.strokeRect(bx,by,bw,bh);
          // TV screen
          ctx.fillStyle = "#001520"; ctx.fillRect(bx+3*sc, by+3*sc, bw-6*sc, bh-7*sc);
          // Eyes on screen
          const blinkOpen = Math.sin(f*0.12) > -0.92;
          ctx.fillStyle = npc.color; ctx.shadowBlur = 8;
          if (blinkOpen) {
            ctx.beginPath(); ctx.arc(nx-4*sc, by+bh*0.38, 2.5*sc, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(nx+4*sc, by+bh*0.38, 2.5*sc, 0, Math.PI*2); ctx.fill();
          } else {
            ctx.fillRect(nx-6*sc, by+bh*0.36, 4*sc, 1.5*sc);
            ctx.fillRect(nx+2*sc, by+bh*0.36, 4*sc, 1.5*sc);
          }
          // Mouth smile
          ctx.beginPath(); ctx.arc(nx, by+bh*0.68, 3.5*sc, 0, Math.PI); ctx.strokeStyle=npc.color; ctx.lineWidth=1.2*sc; ctx.stroke();
          // Antenna
          ctx.lineWidth=1.5*sc; ctx.beginPath(); ctx.moveTo(nx,by); ctx.lineTo(nx+2*sc,by-6*sc); ctx.stroke();
          ctx.beginPath(); ctx.arc(nx+2*sc,by-7*sc,2*sc,0,Math.PI*2); ctx.fillStyle=npc.color; ctx.fill();
          // Neo has no arms. Add the signature blue thruster beneath the TV.
          const thrusterY = by + bh;
          ctx.save();
          ctx.fillStyle = "#071a3d"; ctx.strokeStyle = "#008CFF"; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(nx-7*sc,thrusterY); ctx.lineTo(nx+7*sc,thrusterY);
          ctx.lineTo(nx+3*sc,thrusterY+10*sc); ctx.lineTo(nx,thrusterY+14*sc);
          ctx.lineTo(nx-3*sc,thrusterY+10*sc); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#FFD700"; ctx.beginPath(); ctx.arc(nx-3*sc,thrusterY+4*sc,1.7*sc,0,Math.PI*2); ctx.fill();
          ctx.fillStyle = "#B400FF"; ctx.beginPath(); ctx.arc(nx+3*sc,thrusterY+4*sc,1.7*sc,0,Math.PI*2); ctx.fill();
          ctx.fillStyle = "#008CFF"; ctx.shadowColor = "#008CFF"; ctx.shadowBlur = 9;
          ctx.beginPath(); ctx.moveTo(nx-3*sc,thrusterY+11*sc); ctx.quadraticCurveTo(nx,thrusterY+21*sc,nx+3*sc,thrusterY+11*sc); ctx.fill();
          ctx.restore();
          // Legs
          ctx.lineWidth=1.5; ctx.strokeStyle=npc.color+"88";
          ctx.beginPath(); ctx.moveTo(nx-5*sc,by+bh); ctx.lineTo(nx-7*sc,by+bh+9*sc); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(nx+5*sc,by+bh); ctx.lineTo(nx+7*sc,by+bh+9*sc); ctx.stroke();
          // Pulse ring when near
          if (near) {
            ctx.globalAlpha=0.25; ctx.beginPath(); ctx.arc(nx,ny,18+Math.sin(f*0.2)*4,0,Math.PI*2);
            ctx.strokeStyle=npc.color; ctx.lineWidth=1; ctx.stroke();
          }
        } else {
          // ── Default: diamond shape ──
          ctx.beginPath();
          ctx.moveTo(nx,     ny-12);
          ctx.lineTo(nx+9,  ny);
          ctx.lineTo(nx,     ny+12);
          ctx.lineTo(nx-9,  ny);
          ctx.closePath();
          ctx.fillStyle = npc.color + "22"; ctx.shadowBlur = near?18:8; ctx.fill();
          ctx.strokeStyle = npc.color; ctx.lineWidth = near?2.5:1.5;
          ctx.globalAlpha = near ? 1 : 0.75; ctx.stroke();
          if (near) {
            const pr = 16 + Math.sin(f*0.2)*4;
            ctx.beginPath(); ctx.arc(nx, ny, pr, 0, Math.PI*2);
            ctx.strokeStyle = npc.color; ctx.lineWidth = 1; ctx.globalAlpha = 0.3; ctx.stroke();
          }
        }
        ctx.fillStyle = npc.color; ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
        ctx.globalAlpha = near ? 0.95 : 0.65; ctx.shadowBlur = 5; ctx.shadowColor = npc.color;
        ctx.fillText(npc.name, nx, ny - 22);
        ctx.textAlign = "left"; ctx.globalAlpha = 1;
        ctx.restore();
      });

      // ── Level Portals ──
      PORTAL_DEFS.forEach((pd, i) => {
        const px2 = sx(pd.x), py2 = sy(pd.y);
        if (px2 < -90 || px2 > W+90) return;
        const lev   = storyLevelsRef.current[pd.idx];
        const prog  = progressRef.current;
        const unlock= creatorRef.current || pd.idx===0 || pd.idx < prog.beaten+1;
        const beaten= pd.idx < prog.beaten;
        const isBoss= lev?.isBoss || lev?.isMiniBoss;
        const col   = !unlock ? "#2a2a44" : beaten ? "#00FFCC" : isBoss ? "#FF0055" : "#B400FF";
        const near  = nearPortalRef.current === i;
        const pulse = 0.65 + Math.sin(f*0.09 + i*0.85) * 0.22;

        ctx.save();
        // Outer glow ring
        ctx.beginPath(); ctx.arc(px2, py2, 36, 0, Math.PI*2);
        ctx.strokeStyle = col; ctx.lineWidth = near?4:2.5;
        ctx.globalAlpha = pulse * (near?1:0.8);
        ctx.shadowBlur = near?40:18; ctx.shadowColor = col; ctx.stroke();
        // Inner fill
        ctx.beginPath(); ctx.arc(px2, py2, 24, 0, Math.PI*2);
        ctx.fillStyle = col+"18"; ctx.globalAlpha = 0.4; ctx.fill();
        // Rotating orbit dots
        const rot = f * 0.035 + i;
        for (let d = 0; d < 4; d++) {
          const a = rot + d * Math.PI/2;
          ctx.beginPath(); ctx.arc(px2+Math.cos(a)*30, py2+Math.sin(a)*30, 2.5, 0, Math.PI*2);
          ctx.fillStyle = col; ctx.globalAlpha = 0.55; ctx.shadowBlur = 7; ctx.shadowColor = col; ctx.fill();
        }
        // Icon
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = unlock ? col : "#445";
        ctx.font = isBoss ? "18px monospace" : "bold 13px monospace";
        ctx.textAlign = "center"; ctx.shadowBlur = 0;
        if (!unlock)    ctx.fillText("🔒", px2-8, py2+6);
        else if (isBoss) ctx.fillText("☠", px2-7, py2+6);
        else if (beaten) { ctx.font = "bold 15px monospace"; ctx.fillText("✓", px2-4, py2+6); }
        else { ctx.fillText(`${pd.idx+1}`, px2, py2+5); }
        // Level name (always show below portal)
        if (lev) {
          ctx.globalAlpha = near ? 0.9 : 0.35;
          ctx.fillStyle = col; ctx.font = "bold 8px monospace"; ctx.shadowBlur = near?6:0; ctx.shadowColor = col;
          ctx.fillText(lev.name.toUpperCase().slice(0,20), px2, py2 + 52);
          if (near && unlock) {
            ctx.globalAlpha = 0.5; ctx.fillStyle = "#fff"; ctx.font = "7px monospace"; ctx.shadowBlur = 0;
            ctx.fillText("TAP  ·  to  enter", px2, py2+64);
          }
        }
        ctx.textAlign = "left"; ctx.globalAlpha = 1;
        ctx.restore();
      });

      // ── Player ──
      const psX = sx(p.x), psY = sy(p.y);
      ctx.save();
      ctx.translate(psX, psY);
      ctx.rotate(p.angle);
      const PS = 14;
      ctx.beginPath();
      if (p.shape==="square") {
        ctx.rect(-PS,-PS,PS*2,PS*2);
      } else if (p.shape==="triangle") {
        for (let i=0;i<3;i++){const a=(i*Math.PI*2/3-Math.PI/2);i===0?ctx.moveTo(Math.cos(a)*PS*1.2,Math.sin(a)*PS*1.2):ctx.lineTo(Math.cos(a)*PS*1.2,Math.sin(a)*PS*1.2);}
        ctx.closePath();
      } else if (p.shape==="pentagon") {
        for (let i=0;i<5;i++){const a=(i*Math.PI*2/5-Math.PI/2);i===0?ctx.moveTo(Math.cos(a)*PS*1.2,Math.sin(a)*PS*1.2):ctx.lineTo(Math.cos(a)*PS*1.2,Math.sin(a)*PS*1.2);}
        ctx.closePath();
      } else {
        ctx.arc(0,0,PS,0,Math.PI*2);
      }
      ctx.fillStyle = p.color+"30";
      ctx.shadowBlur = 22; ctx.shadowColor = p.color;
      ctx.fill();
      ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.stroke();
      // Glow halo
      ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(0,0,PS*2,0,Math.PI*2);
      ctx.fillStyle = p.color; ctx.fill();
      ctx.restore();
      // YOU label
      ctx.save();
      ctx.fillStyle = p.color; ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
      ctx.globalAlpha = 0.4; ctx.shadowBlur = 4; ctx.shadowColor = p.color;
      ctx.fillText("YOU", psX, psY - PS - 10);
      ctx.textAlign = "left"; ctx.globalAlpha = 1;
      ctx.restore();

      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove",  onTouchMove);
      canvas.removeEventListener("touchend",   onTouchEnd);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived UI ────────────────────────────────────────────────────────────
  const nearPortalDef = nearPortal !== null ? PORTAL_DEFS[nearPortal] : null;
  const nearLevel     = nearPortalDef ? storyLevels[nearPortalDef.idx] : null;
  const portalUnlocked= nearPortalDef ? (isCreatorMode() || nearPortalDef.idx===0 || nearPortalDef.idx < progress.beaten+1) : false;

  return (
    <div className="fixed inset-0 bg-black overflow-hidden touch-none">
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* Virtual joystick overlay */}
      {joyUI && (
        <div className="absolute inset-0 pointer-events-none z-20">
          <div style={{
            position:"absolute", left:joyUI.cx-JOY_RADIUS-8, top:joyUI.cy-JOY_RADIUS-8,
            width:(JOY_RADIUS+8)*2, height:(JOY_RADIUS+8)*2, borderRadius:"50%",
            border:"2px solid rgba(0,255,200,0.28)", background:"rgba(0,255,200,0.04)",
          }} />
          <div style={{
            position:"absolute", left:joyUI.kx-22, top:joyUI.ky-22,
            width:44, height:44, borderRadius:"50%",
            background:"rgba(0,255,200,0.35)", border:"2px solid rgba(0,255,200,0.85)",
            boxShadow:"0 0 18px rgba(0,255,200,0.4)",
          }} />
        </div>
      )}

      {/* HUD */}
      <div className="absolute top-4 left-4 flex items-center gap-3 z-10">
        <button
          data-testid="overworld-back"
          onClick={() => setLocation("/")}
          className="text-white/45 hover:text-white/90 transition-colors text-xs font-display tracking-widest uppercase px-3 py-1.5 rounded-lg bg-black/75 border border-white/10"
        >
          ← BACK
        </button>
        <div className="text-xs font-display text-white/35 bg-black/70 border border-white/8 rounded-lg px-3 py-1.5">
          ◈ {tokens}
        </div>
        <div className="text-xs font-display text-white/35 bg-black/70 border border-white/8 rounded-lg px-3 py-1.5">
          {progress.beaten}/{progress.total}
        </div>
      </div>

      {/* Interact button (always visible for touch) */}
      <button
        data-testid="btn-overworld-interact"
        onTouchStart={e => { e.preventDefault(); interactRef.current(); }}
        onClick={() => interactRef.current()}
        className="absolute bottom-24 right-5 z-20 w-16 h-16 rounded-full bg-black/60 border-2 border-white/20 text-white/40 text-[10px] font-bold uppercase leading-tight flex items-center justify-center active:scale-90 active:bg-white/10 transition-all touch-manipulation select-none"
        style={{ touchAction:"none" }}
      >
        <span className="text-center leading-tight">TALK<br/>ENTER</span>
      </button>

      {/* Controls hint */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[9px] font-display text-white/16 tracking-[0.22em] uppercase z-10 pointer-events-none">
        WASD · move &nbsp;&nbsp; SPACE / button · interact
      </div>

      {/* Portal prompt */}
      <AnimatePresence>
        {nearPortal !== null && nearLevel && !dialogNpc && (
          <motion.div key="portal-prompt"
            initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:10 }}
            transition={{ duration:0.14 }}
            className="absolute bottom-44 left-1/2 -translate-x-1/2 z-20"
          >
            <div className="bg-black/92 border border-white/18 rounded-xl px-5 py-3 text-center min-w-[200px]">
              <div className="text-xs font-black uppercase tracking-widest text-white mb-1">{nearLevel.name}</div>
              <div className="text-[10px] text-white/30 mb-2">{nearLevel.difficulty} · {nearLevel.bpm} BPM</div>
              {portalUnlocked
                ? <div className="text-[10px] text-cyan-400 uppercase tracking-widest">Tap button or SPACE to enter</div>
                : <div className="text-[10px] text-red-400/65 uppercase tracking-widest">🔒 Clear previous portals first</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NPC hint */}
      <AnimatePresence>
        {nearNpc !== null && !dialogNpc && (
          <motion.div key="npc-hint"
            initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:8 }}
            className="absolute bottom-44 left-1/2 -translate-x-1/2 z-20"
          >
            <div className="bg-black/78 border border-white/10 rounded-lg px-4 py-2 text-[10px] text-white/45 font-display uppercase tracking-widest">
              Tap button or SPACE to talk
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quest Toast */}
      <AnimatePresence>
        {questToast && (
          <motion.div key="quest-toast"
            initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}
            transition={{ duration:0.2 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-xl bg-yellow-500/15 border border-yellow-500/50 text-yellow-400 text-sm font-black uppercase tracking-widest text-center whitespace-nowrap"
          >
            {questToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialogue */}
      <AnimatePresence>
        {dialogNpc && (
          <motion.div key="dialog"
            initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:16 }}
            transition={{ duration:0.16 }}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 w-full max-w-lg z-30 px-4"
          >
            <div className="bg-black/97 rounded-xl p-4 border" style={{ borderColor:dialogNpc.color+"50" }}>
              <div className="text-[10px] font-black uppercase tracking-[0.22em] mb-2" style={{ color:dialogNpc.color }}>
                {dialogNpc.name}
                {dialogQuest && (
                  <span className="ml-2 text-yellow-400/70">
                    {dialogQuest.status === "complete" ? "◈ REWARD READY" :
                     dialogQuest.status === "claimed"  ? "✓ DONE" :
                     dialogQuest.status === "active"   ? "⚡ QUEST ACTIVE" : "! QUEST"}
                  </span>
                )}
              </div>
              <p className="text-sm text-white/80 font-display leading-relaxed mb-3"
                style={{ textShadow:`0 0 10px ${dialogNpc.color}28` }}>
                {dialogNpc.lines[dialogLine]}
              </p>
              {/* Quest actions — shown on last dialog line */}
              {dialogQuest && dialogLine === dialogNpc.lines.length - 1 && (
                <div className="mb-3 flex flex-col gap-2">
                  {dialogQuest.status === "available" && (
                    <button
                      onClick={() => {
                        activateQuest(dialogQuest.id);
                        setDialogQuest({ ...dialogQuest, status: "active" });
                        setQuestToast("⚡ Quest Accepted!");
                        setTimeout(() => setQuestToast(null), 2500);
                      }}
                      className="w-full py-2 rounded-lg text-xs font-black uppercase tracking-widest border transition-all"
                      style={{ borderColor:dialogNpc.color, color:dialogNpc.color, background:`${dialogNpc.color}15` }}>
                      Accept Quest: {dialogQuest.title}
                    </button>
                  )}
                  {dialogQuest.status === "active" && (
                    <div className="text-center text-xs text-yellow-400/70 font-bold uppercase tracking-widest py-2 border border-yellow-400/20 rounded-lg">
                      ⚡ Quest Active — Complete Portal {dialogQuest.levelId}!
                    </div>
                  )}
                  {dialogQuest.status === "complete" && (
                    <button
                      onClick={() => {
                        const claimed = claimQuestReward(dialogQuest.id);
                        if (claimed) {
                          setDialogQuest({ ...dialogQuest, status: "claimed" });
                          setTokens(t => t + dialogQuest.reward.tokens);
                          const itemMsg = dialogQuest.reward.item ? ` + ${dialogQuest.reward.item}!` : "!";
                          setQuestToast(`◈ +${dialogQuest.reward.tokens} tokens${itemMsg}`);
                          setTimeout(() => setQuestToast(null), 3000);
                        }
                        // Close dialog
                        dialogOpenRef.current = false; dialogNpcRef.current = null;
                        setDialogNpc(null); setDialogLine(0); setDialogQuest(null);
                      }}
                      className="w-full py-2 rounded-lg text-xs font-black uppercase tracking-widest border transition-all border-yellow-400/60 text-yellow-400 bg-yellow-400/10">
                      ◈ Claim Reward: {dialogQuest.reward.tokens} tokens{dialogQuest.reward.item ? ` + ${dialogQuest.reward.item}` : ""}
                    </button>
                  )}
                  {dialogQuest.status === "claimed" && (
                    <div className="text-center text-xs text-green-400/60 font-bold uppercase tracking-widest py-1">
                      ✓ Quest Complete
                    </div>
                  )}
                </div>
              )}
              <div className="text-[9px] text-white/22 font-display uppercase tracking-widest">
                Tap button or SPACE to {dialogLine < dialogNpc.lines.length-1 ? "continue" : "close"}
                &nbsp;·&nbsp; {dialogLine+1}/{dialogNpc.lines.length}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Intro */}
      {/* ── Cutscene overlay ── */}
      <AnimatePresence>
        {activeCutscene && (
          <motion.div key="cutscene"
            initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            transition={{ duration:0.35 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center p-8"
            style={{ background:`linear-gradient(135deg, #000510 55%, ${activeCutscene.bgColor}18 100%)` }}>
            <div className="max-w-lg w-full text-center">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] mb-6 opacity-40"
                style={{ color:activeCutscene.bgColor }}>
                ✦ cinematic ✦
              </div>
              <h1 className="text-2xl font-black uppercase tracking-[0.2em] mb-8 leading-tight"
                style={{ color:activeCutscene.bgColor, textShadow:`0 0 60px ${activeCutscene.bgColor}` }}>
                {activeCutscene.title}
              </h1>
              <p className="text-base text-white/75 font-display leading-relaxed mb-10 min-h-[3em]">
                {activeCutscene.lines[cutsceneLine]}
              </p>
              <div className="flex flex-col items-center gap-3">
                <div className="flex gap-2">
                  {activeCutscene.lines.map((_, i) => (
                    <div key={i} className={cn("w-1.5 h-1.5 rounded-full transition-all",
                      i===cutsceneLine ? "bg-white scale-125" : "bg-white/25")} />
                  ))}
                </div>
                <button
                  data-testid="btn-cutscene-advance"
                  onTouchStart={e => { e.preventDefault(); interactRef.current(); }}
                  onClick={() => interactRef.current()}
                  className="mt-2 px-8 py-3 rounded-xl border-2 text-sm font-black uppercase tracking-widest transition-all active:scale-95"
                  style={{ borderColor:`${activeCutscene.bgColor}80`, color:activeCutscene.bgColor, background:`${activeCutscene.bgColor}15` }}>
                  {cutsceneLine < activeCutscene.lines.length - 1 ? "Continue →" : "Close ✕"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showIntro && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center pointer-events-none"
          style={{ opacity:introAlpha }}>
          <div className="text-center">
            <div className="text-3xl font-black uppercase tracking-[0.22em] text-red-500 mb-3"
              style={{ textShadow:"0 0 40px #FF0055,0 0 80px #FF0055" }}>
              THE VOLCANO HAS ERUPTED
            </div>
            <div className="text-sm font-display text-white/50 uppercase tracking-[0.15em]">
              Navigate the world · Enter a portal to begin
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
