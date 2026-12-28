import { useEffect, useRef, useState, useCallback } from "react";
import type { BeatObstacle } from "@shared/schema";
import { DEFAULT_BOSS_VISUAL, bossColour, bossRadius, drawBoss, loadBossVisual, type BossVisual } from "@/lib/bossArt";
import {
  batonAngle, batonGap, drawBaton, drawBatonWarning, drawGuardMoving, GUARD_LEVEL_ID, GUARD_ROUTINE, GUARD_ROUTINES,
  drawPunch, drawPunchTarget, drawTrap, guardAway, guardDome, loadGuardMoves, makeBatonSprites, makeBatonSweep,
  makeFistSprites, makeGuardSprites, pickPunch, PUNCH_WARN, punchWave, smooth, TRAP_BEATS, type GuardPhase, type Punch, type Trap,
} from "@/lib/guardBoss";
import {
  cameraPairs, cameraStage, CHANGE, CHIP_BEATS, domeReach, DOME_HITS, drawCameraBlasts, drawCameras, drawChipPrize, drawDomeDamage,
  drawDomeTarget, drawGlass, drawPhaseChange, FALL, guardLying, guardTilt, inCameraBeam, makeChipSprite, newCameras,
} from "@/lib/guardCameras";
import { drawMonitors, monitorsOn } from "@/lib/guardMonitors";
import { currentSlams, drawSlam, makeSlamSprites, slamHits
} from "@/lib/guardPhase2";
import { Wind, Crosshair, Shield, Atom, Zap } from "lucide-react";

export type ShapeType = "square" | "triangle" | "pentagon" | "circle";

export interface AbilityInfo {
  name: string; key: string; description: string;
  cooldownMax: number; cooldown: number; isActive: boolean; color: string;
}

interface GameCanvasProps {
  onHit: () => void;
  isPlaying: boolean;
  difficulty: string;
  shape: ShapeType;
  isTraining: boolean;
  onAbilityChange?: (info: AbilityInfo) => void;
  onAbilityUsed?: () => void;
  beatmap?: BeatObstacle[] | null;
  bpm?: number;
  // Local 2-player
  playerCount?: 1 | 2;
  p2Shape?: ShapeType;
  onP2Hit?: () => void;
  // Orb revival system
  p1Health?: number;
  p2Health?: number;
  onP1Revived?: () => void;
  onHeal?: () => void;
  onP2Revived?: () => void;
  // Boss
  isBoss?: boolean;
  bossMaxHp?: number;
  onBossHpChange?: (hp: number, max: number) => void;
  onBossDefeated?: () => void;
  levelId?: number;
  // Online co-op: external refs managed by parent
  localStateRef?: React.RefObject<{ x: number; y: number; angle: number; health: number } | null>;
  remotePlayerRef?: React.RefObject<RemotePlayerState | null>;
}

interface BossEntity {
  x: number; y: number;
  vx: number; vy: number;
  angle: number;
  orbitAngle: number;
  hp: number; maxHp: number;
  phase: number;
  flashTimer: number;
  // Attack choreography
  attackTimer: number;
  chargeTimer: number;
  chargeMax: number;
  chargeType: number;        // 0=pulses, 1=beams, 2=sweep laser, 3=all
  laserAngle: number;
  laserActive: boolean;
  laserTimer: number;
  // Face / expression
  eyeOpen: number;           // 0-1
  mouthOpen: number;         // 0-1
  bodyScale: number;
  expression: number;        // 0=smug 1=angry 2=desperate 3=rage
  // Death
  defeated: boolean;
  deathTimer: number;
  deathParts: Array<{x:number;y:number;vx:number;vy:number;a:number;col:string;r:number}>;
}

// ── Shape config ───────────────────────────────────────────────────────────
const SHAPE_CONFIG: Record<ShapeType, {
  color: string; glowColor: string;
  abilityName: string; abilityKey: string; abilityDesc: string; abilityColor: string;
  cooldownMax: number;
}> = {
  square:   { color: "#00FFFF", glowColor: "#00FFFF", abilityName: "INVINCIBLE",    abilityKey: "SPACE", abilityDesc: "5 s invincibility · golden glow",             abilityColor: "#FFD700", cooldownMax: 10.0 },
  triangle: { color: "#FF0055", glowColor: "#FF0055", abilityName: "TRI-SHOT",      abilityKey: "SPACE", abilityDesc: "3-bullet spread that destroys obstacles",      abilityColor: "#FF6688", cooldownMax: 2.0  },
  pentagon: { color: "#B400FF", glowColor: "#B400FF", abilityName: "SHOCKWAVE",     abilityKey: "SPACE", abilityDesc: "Expanding wave that pushes obstacles away",    abilityColor: "#DD44FF", cooldownMax: 4.0  },
  circle:   { color: "#00FF88", glowColor: "#00FF88", abilityName: "NOVA BURST",    abilityKey: "SPACE", abilityDesc: "Spin shield + 8 bullets in all directions",    abilityColor: "#00FF88", cooldownMax: 3.5  },
};

const ABILITY_ICON: Record<ShapeType, React.ElementType> = {
  square: Shield, triangle: Crosshair, pentagon: Atom, circle: Zap,
};

// ── Boss visual (from Creator Studio localStorage) ──────────────────────────
const BOSS_CONFIGS_KEY = "neonbeats_boss_configs";
type BossConfig = { phaseCycles: number; beamDensity: number; pulseDensity: number; laserDensity: number; attackSpeed: number };
const DEFAULT_BOSS_CONFIG: BossConfig = { phaseCycles: 2, beamDensity: 5, pulseDensity: 5, laserDensity: 5, attackSpeed: 1.5 };
function loadBossConfigById(id: number): BossConfig {
  try {
    const m = JSON.parse(localStorage.getItem(BOSS_CONFIGS_KEY) || "{}");
    return { ...DEFAULT_BOSS_CONFIG, ...(m[id] || {}) };
  } catch { return { ...DEFAULT_BOSS_CONFIG }; }
}

export type RemotePlayerState = {
  x: number; y: number; angle: number;
  shape: string; color: string; health: number;
};

// ── Draw helpers ───────────────────────────────────────────────────────────
function drawShapeBase(
  ctx: CanvasRenderingContext2D,
  visualShape: string,
  x: number, y: number, size: number, angle: number = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();

  const r = size * 1.2;
  const sides = (s: number) => {
    for (let i = 0; i < s; i++) {
      const a = (i * Math.PI * 2) / s - Math.PI / 2;
      i === 0 ? ctx.moveTo(Math.cos(a)*r, Math.sin(a)*r)
              : ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
    }
    ctx.closePath();
  };

  switch (visualShape) {
    case "square":   ctx.rect(-size,-size,size*2,size*2); break;
    case "triangle": sides(3); break;
    case "pentagon": sides(5); break;
    case "hexagon":  sides(6); break;
    case "octagon":  sides(8); break;
    case "circle":   ctx.arc(0, 0, size, 0, Math.PI*2); break;
    case "diamond":
      ctx.moveTo(0, -r); ctx.lineTo(r*0.6, 0);
      ctx.lineTo(0, r);  ctx.lineTo(-r*0.6, 0);
      ctx.closePath(); break;
    case "star": {
      const ir = r * 0.42;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rr = i % 2 === 0 ? r : ir;
        i === 0 ? ctx.moveTo(Math.cos(a)*rr, Math.sin(a)*rr)
                : ctx.lineTo(Math.cos(a)*rr, Math.sin(a)*rr);
      }
      ctx.closePath(); break;
    }
    case "cross": {
      const t = size * 0.42, l = r;
      ctx.moveTo(-t,-l); ctx.lineTo(t,-l); ctx.lineTo(t,-t);
      ctx.lineTo(l,-t);  ctx.lineTo(l,t);  ctx.lineTo(t,t);
      ctx.lineTo(t,l);   ctx.lineTo(-t,l); ctx.lineTo(-t,t);
      ctx.lineTo(-l,t);  ctx.lineTo(-l,-t); ctx.lineTo(-t,-t);
      ctx.closePath(); break;
    }
    case "crescent": {
      ctx.arc(0, 0, r, 0.4, Math.PI*2 - 0.4);
      ctx.arc(r*0.2, 0, r*0.75, Math.PI*2 - 0.4, 0.4, true);
      ctx.closePath(); break;
    }
    default: ctx.arc(0, 0, size, 0, Math.PI*2);
  }
  ctx.restore();
}

// ── Component ──────────────────────────────────────────────────────────────
export function GameCanvas({
  onHit, isPlaying, difficulty, shape, isTraining,
  onAbilityChange, onAbilityUsed, beatmap, bpm = 140,
  playerCount = 1, p2Shape = "triangle", onP2Hit,
  p1Health = 3, p2Health = 3, onP1Revived, onP2Revived, onHeal,
  isBoss = false, bossMaxHp = 300, onBossHpChange, onBossDefeated,
  levelId, localStateRef, remotePlayerRef,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const animRef      = useRef<number>();

  const cfg  = SHAPE_CONFIG[shape];
  const cfg2 = SHAPE_CONFIG[p2Shape];

  // ── playerCount ref — avoids stale closure in animate loop ───────────
  const playerCountRef = useRef(playerCount);
  useEffect(() => { playerCountRef.current = playerCount; }, [playerCount]);

  // ── Player 1 state ────────────────────────────────────────────────────
  const p1 = useRef({ x:400, y:300, vx:0, vy:0, angle:0, invulnerable:0, hitFlash:0 });
  const ab1 = useRef({
    cooldown: 0, isActive: false, activeTimer: 0,
    bolts:  [] as { x:number; y:number; vx:number; vy:number; life:number }[],
    waves:  [] as { x:number; y:number; radius:number; maxRadius:number; pushed: Set<number> }[],
    spinAngle: 0,
    trail:  [] as { x:number; y:number; alpha:number }[],
    // dash (shared)
    isDashing: false, dashTimer: 0, dashVx: 0, dashVy: 0,
  });

  // ── Player 2 state ────────────────────────────────────────────────────
  const p2 = useRef({ x:500, y:300, vx:0, vy:0, angle:0, invulnerable:0, hitFlash:0 });
  const ab2 = useRef({
    cooldown: 0, isActive: false, activeTimer: 0,
    bolts:  [] as { x:number; y:number; vx:number; vy:number; life:number }[],
    waves:  [] as { x:number; y:number; radius:number; maxRadius:number; pushed: Set<number> }[],
    spinAngle: 0,
    trail:  [] as { x:number; y:number; alpha:number }[],
    isDashing: false, dashTimer: 0, dashVx: 0, dashVy: 0,
  });

  // ── Obstacles ────────────────────────────────────────────────────────
  const obstacles = useRef<{
    id: number;
    type: "beam"|"pulse"|"laser";
    x:number; y:number;
    width?:number; radius?:number; maxRadius?:number; growth?:number; siren?:boolean; red?:boolean;
    warning:number; duration?:number; active?:boolean;
    angle?:number; speed?:number;
  }[]>([]);
  const obsIdCounter = useRef(0);

  // ── Input ─────────────────────────────────────────────────────────────
  const keysP1 = useRef<Set<string>>(new Set());
  const keysP2 = useRef<Set<string>>(new Set());
  const touchMove    = useRef({ x:0, y:0 });
  const touchAbility = useRef(false);
  const touchDash    = useRef(false);

  const [joystick, setJoystick] = useState({ active:false, baseX:0, baseY:0, stickX:0, stickY:0 });
  const joystickRef = useRef({ active:false, id:-1, baseX:0, baseY:0 });

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  useEffect(() => {
    setIsTouchDevice(navigator.maxTouchPoints > 0 || "ontouchstart" in window);
  }, []);

  // Health refs (for orb mechanic — updated each render)
  const p1HealthRef = useRef(p1Health);
  const p2HealthRef = useRef(p2Health);
  useEffect(() => { p1HealthRef.current = p1Health; }, [p1Health]);
  useEffect(() => { p2HealthRef.current = p2Health; }, [p2Health]);

  const [abilityUI, setAbilityUI] = useState({ cooldown:0, cooldownMax:cfg.cooldownMax, isActive:false });

  const lastAbilityInfo = useRef<AbilityInfo | null>(null);
  const frameCount  = useRef(0);
  const beatPosRef  = useRef(0);
  const spawnedBeats = useRef<Set<number>>(new Set());
  const bossRef     = useRef<BossEntity | null>(null);

  // ── Stable callback refs (prevents game loop restart on every prop change) ──
  const onHitRef         = useRef(onHit);
  const onP2HitRef       = useRef(onP2Hit);
  const onBossHpRef      = useRef(onBossHpChange);
  const onBossWinRef     = useRef(onBossDefeated);
  const onP1RevRef       = useRef(onP1Revived);
  const onHealRef        = useRef(onHeal);
  const onP2RevRef       = useRef(onP2Revived);
  const beatmapRef2      = useRef(beatmap);
  useEffect(() => { onHitRef.current     = onHit;          }, [onHit]);
  useEffect(() => { onP2HitRef.current   = onP2Hit;        }, [onP2Hit]);
  useEffect(() => { onBossHpRef.current  = onBossHpChange; }, [onBossHpChange]);
  useEffect(() => { onBossWinRef.current = onBossDefeated; }, [onBossDefeated]);
  useEffect(() => { onP1RevRef.current   = onP1Revived;    }, [onP1Revived]);
  useEffect(() => { onHealRef.current    = onHeal;         }, [onHeal]);
  useEffect(() => { onP2RevRef.current   = onP2Revived;    }, [onP2Revived]);
  useEffect(() => { beatmapRef2.current  = beatmap;        }, [beatmap]);

  // Lock page scroll — only while actually playing so character-select can scroll
  useEffect(() => {
    if (!isPlaying) return;
    const prev = document.body.style.overflow;
    const prevTA = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    const block = (e: TouchEvent) => e.preventDefault();
    document.addEventListener("touchmove", block, { passive: false });
    return () => {
      document.body.style.overflow = prev;
      document.body.style.touchAction = prevTA;
      document.removeEventListener("touchmove", block);
    };
  }, [isPlaying]);

  // Keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // P1 keys
      keysP1.current.add(e.code);
      // P2 keys (separate set for arrow keys etc.)
      keysP2.current.add(e.code);
      if (["Space","ShiftLeft","ShiftRight","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter","NumpadEnter","Period","NumpadDecimal"].includes(e.code)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      keysP1.current.delete(e.code);
      keysP2.current.delete(e.code);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup",   up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // ── Touch handlers ────────────────────────────────────────────────────
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) continue;
      const tx = t.clientX - rect.left;
      const ty = t.clientY - rect.top;
      if (tx < rect.width * 0.55) {
        joystickRef.current = { active:true, id:t.identifier, baseX:tx, baseY:ty };
        setJoystick({ active:true, baseX:tx, baseY:ty, stickX:tx, stickY:ty });
      }
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joystickRef.current.id) continue;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) continue;
      const tx = t.clientX - rect.left;
      const ty = t.clientY - rect.top;
      const dx = tx - joystickRef.current.baseX;
      const dy = ty - joystickRef.current.baseY;
      const maxR = 60;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const nx = dist > 0 ? dx/dist : 0;
      const ny = dist > 0 ? dy/dist : 0;
      const clamp = Math.min(dist, maxR);
      touchMove.current = { x:nx, y:ny };
      setJoystick(j => ({ ...j, stickX: j.baseX+nx*clamp, stickY: j.baseY+ny*clamp }));
    }
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joystickRef.current.id) {
        joystickRef.current.active = false;
        touchMove.current = { x:0, y:0 };
        setJoystick({ active:false, baseX:0, baseY:0, stickX:0, stickY:0 });
      }
    }
  }, []);

  // Button callbacks
  const fireAbility = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    touchAbility.current = true;
    setTimeout(() => { touchAbility.current = false; }, 150);
  }, []);

  const fireDash = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    touchDash.current = true;
    setTimeout(() => { touchDash.current = false; }, 150);
  }, []);

  // Emit ability info to HUD
  const emitAbility = useCallback((cooldown: number, isActive: boolean) => {
    const info: AbilityInfo = {
      name: cfg.abilityName, key: cfg.abilityKey,
      description: cfg.abilityDesc, cooldownMax: cfg.cooldownMax,
      cooldown, isActive, color: cfg.abilityColor,
    };
    const last = lastAbilityInfo.current;
    if (!last || last.cooldown !== cooldown || last.isActive !== isActive) {
      lastAbilityInfo.current = info;
      onAbilityChange?.(info);
      setAbilityUI({ cooldown, cooldownMax: cfg.cooldownMax, isActive });
    }
  }, [cfg, onAbilityChange]);

  // ── Resize ────────────────────────────────────────────────────────────
  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current; const con = containerRef.current;
      if (!c || !con) return;
      c.width = con.clientWidth; c.height = con.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // ── Game loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    const BASE_SPEED = 5;
    const PLAYER_SIZE = 18;
    // Dash length: 10 frames at 4x speed = 200px. Protection lasts longer than
    // the dash itself, so there is a moment to react after landing.
    const DASH_FRAMES = 10;
    const DASH_SAFE_FRAMES = 24;
    const hardMode = difficulty === "Hardcore" || difficulty === "Insane";

    const spawnRate = hardMode ? 22 : 48;
    const speedMult = hardMode ? 1.5 : 1.0;

    // Reset
    p1.current = { x:W/2-40, y:H/2, vx:0, vy:0, angle:0, invulnerable:0, hitFlash:0 };
    p2.current = { x:W/2+40, y:H/2, vx:0, vy:0, angle:0, invulnerable:0, hitFlash:0 };
    ab1.current = { cooldown:0, isActive:false, activeTimer:0, bolts:[], waves:[], spinAngle:0, trail:[], isDashing:false, dashTimer:0, dashVx:0, dashVy:0 };
    ab2.current = { cooldown:0, isActive:false, activeTimer:0, bolts:[], waves:[], spinAngle:0, trail:[], isDashing:false, dashTimer:0, dashVx:0, dashVy:0 };
    obstacles.current = [];
    frameCount.current = 0;
    beatPosRef.current = 0;
    spawnedBeats.current = new Set();

    // ── Prison Guard (Maximum Security) ──
    const isGuard = isBoss && levelId === GUARD_LEVEL_ID;
    const guardMoves = loadGuardMoves();
    const guardH = Math.min(H * guardMoves.size / 100, W * 0.95);
    const guardSprites = isGuard ? { 1: makeGuardSprites(1, guardH), 2: makeGuardSprites(2, guardH) } : null;
    let guardPhase: GuardPhase = 1;
    const sweep = makeBatonSweep(W, H);
    const batonSprites = isGuard ? makeBatonSprites(sweep) : null;
    const RING_WARN_BEATS = 2; // his chest lights up this long before each one
    let ringsFired = 0;
    const fistSprites = isGuard ? makeFistSprites(W, H) : null;
    let punches: Punch[] = [];
    let traps: Trap<{ x: number; y: number; invulnerable: number; hitFlash: number }>[] = [];
    let guardBeat = 0;                 // his own clock: it stops while he is on the floor
    let cams = newCameras(W / 2, H * 0.84);
    const slamSprites = isGuard ? makeSlamSprites(H) : null;
    const monitorFeed = isGuard ? Object.assign(document.createElement("canvas"), { width: W, height: H }) : null;
    let monitorsOpen = 0; // 0 = normal view, 1 = all seven security monitors up
    let changeAt: number | null = null; // beat the first dome broke, while he changes to phase 2
    const chipSprite = isGuard ? makeChipSprite(W, H) : null;
    let fallenAt: number | null = null; // beat the last cameras shot each other
    let domeHits = 0, domeHitAt = -99;
    let chipWon = false;
    const dashSpent = new Set<object>(); // each dash can only hit the dome once
    if (isGuard) { p1.current.y = H * 0.84; p2.current.y = H * 0.84; }

    // ── Boss init ──
    if (isBoss) {
      bossRef.current = {
        x: W / 2, y: H * 0.3,
        vx: 0, vy: 0, angle: 0, orbitAngle: 0,
        hp: bossMaxHp, maxHp: bossMaxHp,
        phase: 0, flashTimer: 0,
        attackTimer: 120, chargeTimer: 0, chargeMax: 40, chargeType: 0,
        laserAngle: 0, laserActive: false, laserTimer: 0,
        eyeOpen: 0.5, mouthOpen: 0.1, bodyScale: 1, expression: 0,
        defeated: false, deathTimer: 0, deathParts: [],
      };
    } else {
      bossRef.current = null;
    }

    const fireProjectile = (ab: typeof ab1.current, px: number, py: number, pvx: number, pvy: number, shp: ShapeType) => {
      if (shp === "triangle") {
        // 3-bullet spread
        const baseAngle = (pvx !== 0 || pvy !== 0) ? Math.atan2(pvy, pvx) : -Math.PI/2;
        [-0.28, 0, 0.28].forEach(off => {
          const a = baseAngle + off;
          ab.bolts.push({ x:px, y:py, vx:Math.cos(a)*14, vy:Math.sin(a)*14, life:100 });
        });
      } else if (shp === "circle") {
        // 8-direction nova
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          ab.bolts.push({ x:px, y:py, vx:Math.cos(a)*13, vy:Math.sin(a)*13, life:90 });
        }
      }
    };

    const activateAbility = (ab: typeof ab1.current, p: typeof p1.current, shp: ShapeType) => {
      const c = SHAPE_CONFIG[shp];
      if (ab.cooldown > 0 || ab.isActive) return;
      onAbilityUsed?.();
      // Invincible breaks the Prison Guard's closing ring
      traps.forEach(t => { if (t.player === p && t.freed === null) { t.freed = guardBeat; p.invulnerable = Math.max(p.invulnerable, 45); } });
      if (shp === "square") {
        // 5s invincibility
        ab.isActive = true; ab.activeTimer = 5*60; ab.cooldown = c.cooldownMax;
        p.invulnerable = 5*60;
      } else if (shp === "triangle") {
        fireProjectile(ab, p.x, p.y, p.vx, p.vy, shp);
        ab.cooldown = c.cooldownMax;
      } else if (shp === "pentagon") {
        // Shockwave push
        ab.waves.push({ x:p.x, y:p.y, radius:0, maxRadius:Math.max(W,H)*0.8, pushed: new Set() });
        ab.cooldown = c.cooldownMax;
      } else if (shp === "circle") {
        // Spin shield + nova burst
        ab.isActive = true; ab.activeTimer = 1.5*60; ab.cooldown = c.cooldownMax;
        p.invulnerable = Math.ceil(1.5*60);
        fireProjectile(ab, p.x, p.y, p.vx, p.vy, shp);
      }
    };

    // Dash the way you are pushing; if standing still, the way you last moved.
    const dashDirection = (mx: number, my: number, pl: { vx: number; vy: number }): [number, number] => {
      const [dx, dy] = mx || my ? [mx, my] : pl.vx || pl.vy ? [pl.vx, pl.vy] : [1, 0];
      const len = Math.hypot(dx, dy);
      return [dx / len, dy / len];
    };

    const animate = () => {
      frameCount.current++;
      const dt = 1/60;
      // Always read latest playerCount from ref (avoids stale closure)
      const playerCount = playerCountRef.current;
      // Re-read boss visual every frame so Creator Studio edits appear immediately
      const bossVisual: BossVisual = (isBoss && levelId)
        ? loadBossVisual(levelId)
        : { ...DEFAULT_BOSS_VISUAL };
      const bossConfig = (isBoss && levelId) ? loadBossConfigById(levelId) : DEFAULT_BOSS_CONFIG;
      const hasCustomBossBeatmap = isBoss && (beatmapRef2.current?.length ?? 0) > 0;

      // ── P1 Input ──
      let mx1=0, my1=0;
      if (keysP1.current.has("KeyW") || (keysP1.current.has("ArrowUp")    && playerCount===1)) my1 -= 1;
      if (keysP1.current.has("KeyS") || (keysP1.current.has("ArrowDown")  && playerCount===1)) my1 += 1;
      if (keysP1.current.has("KeyA") || (keysP1.current.has("ArrowLeft")  && playerCount===1)) mx1 -= 1;
      if (keysP1.current.has("KeyD") || (keysP1.current.has("ArrowRight") && playerCount===1)) mx1 += 1;
      if (joystickRef.current.active) { mx1 += touchMove.current.x; my1 += touchMove.current.y; }
      const m1len = Math.sqrt(mx1*mx1+my1*my1);
      if (m1len > 1) { mx1/=m1len; my1/=m1len; }

      // ── P2 Input (only if 2P mode) ──
      let mx2=0, my2=0;
      if (playerCount === 2) {
        if (keysP2.current.has("ArrowUp"))    my2 -= 1;
        if (keysP2.current.has("ArrowDown"))  my2 += 1;
        if (keysP2.current.has("ArrowLeft"))  mx2 -= 1;
        if (keysP2.current.has("ArrowRight")) mx2 += 1;
        const m2len = Math.sqrt(mx2*mx2+my2*my2);
        if (m2len > 1) { mx2/=m2len; my2/=m2len; }
      }

      // ── Timers ──
      const ab = ab1.current; const p = p1.current;
      if (ab.cooldown > 0) ab.cooldown -= dt;
      if (p.invulnerable > 0) p.invulnerable--;
      if (p.hitFlash > 0) p.hitFlash--;
      if (ab.isActive) { ab.activeTimer--; if (ab.activeTimer<=0) ab.isActive=false; }
      ab.spinAngle += 0.06;

      const ab2r = ab2.current; const p2r = p2.current;
      if (ab2r.cooldown > 0) ab2r.cooldown -= dt;
      if (p2r.invulnerable > 0) p2r.invulnerable--;
      if (p2r.hitFlash > 0) p2r.hitFlash--;

      // ── Dash (P1) ──
      const dashP1 = keysP1.current.has("ShiftLeft") || keysP1.current.has("ShiftRight") || touchDash.current;
      if (dashP1 && !ab.isDashing) {
        ab.isDashing = true; ab.dashTimer = DASH_FRAMES;
        [ab.dashVx, ab.dashVy] = dashDirection(mx1, my1, p);
        p.invulnerable = Math.max(p.invulnerable, DASH_SAFE_FRAMES);
        keysP1.current.delete("ShiftLeft"); keysP1.current.delete("ShiftRight");
        if (touchDash.current) { touchDash.current = false; }
      }
      if (ab.isDashing) { ab.dashTimer--; if (ab.dashTimer<=0) ab.isDashing=false; }

      // ── Dash (P2) ──
      if (playerCount === 2) {
        const dashP2 = keysP2.current.has("Enter") || keysP2.current.has("NumpadEnter");
        if (dashP2 && !ab2r.isDashing) {
          ab2r.isDashing = true; ab2r.dashTimer = DASH_FRAMES;
          [ab2r.dashVx, ab2r.dashVy] = dashDirection(mx2, my2, p2r);
          p2r.invulnerable = Math.max(p2r.invulnerable, DASH_SAFE_FRAMES);
          keysP2.current.delete("Enter"); keysP2.current.delete("NumpadEnter");
        }
        if (ab2r.isDashing) { ab2r.dashTimer--; if (ab2r.dashTimer<=0) ab2r.isDashing=false; }
      }

      // ── Ability (P1) ──
      const abilityP1 = keysP1.current.has("Space") || touchAbility.current;
      if (abilityP1) {
        activateAbility(ab, p, shape);
        keysP1.current.delete("Space");
        touchAbility.current = false;
      }

      // ── Ability (P2) ──
      if (playerCount === 2) {
        const abilityP2 = keysP2.current.has("Period") || keysP2.current.has("NumpadDecimal");
        if (abilityP2) {
          activateAbility(ab2r, p2r, p2Shape);
          keysP2.current.delete("Period");
          keysP2.current.delete("NumpadDecimal");
        }
      }

      // ── Move P1 ──
      if (mx1 !== 0 || my1 !== 0) { p.vx=mx1; p.vy=my1; p.angle=Math.atan2(my1,mx1)+Math.PI/2; }
      let sp1 = BASE_SPEED;
      if (ab.isDashing) sp1 = BASE_SPEED * 4;
      else if (shape === "square" && ab.isActive) sp1 = BASE_SPEED;
      p.x += (ab.isDashing ? ab.dashVx : mx1) * sp1;
      p.y += (ab.isDashing ? ab.dashVy : my1) * sp1;
      if (shape === "circle" && ab.isActive) {
        if (p.x < 0) p.x=W; if (p.x>W) p.x=0; if (p.y<0) p.y=H; if (p.y>H) p.y=0;
      } else {
        p.x = Math.max(PLAYER_SIZE, Math.min(W-PLAYER_SIZE, p.x));
        p.y = Math.max(PLAYER_SIZE, Math.min(H-PLAYER_SIZE, p.y));
      }

      // ── Move P2 ──
      if (playerCount === 2) {
        if (p2HealthRef.current > 0) {
          // Only move P2 if alive
          if (mx2 !== 0 || my2 !== 0) { p2r.vx=mx2; p2r.vy=my2; p2r.angle=Math.atan2(my2,mx2)+Math.PI/2; }
          let sp2 = BASE_SPEED;
          if (ab2r.isDashing) sp2 = BASE_SPEED * 4;
          p2r.x += (ab2r.isDashing ? ab2r.dashVx : mx2) * sp2;
          p2r.y += (ab2r.isDashing ? ab2r.dashVy : my2) * sp2;
          p2r.x = Math.max(PLAYER_SIZE, Math.min(W-PLAYER_SIZE, p2r.x));
          p2r.y = Math.max(PLAYER_SIZE, Math.min(H-PLAYER_SIZE, p2r.y));
        }
      }

      // ── Orb state: orb players are permanently invulnerable ──
      if (playerCount === 2) {
        if (p1HealthRef.current <= 0) { p.invulnerable = 9999; p.hitFlash = 0; }
        if (p2HealthRef.current <= 0) { p2r.invulnerable = 9999; p2r.hitFlash = 0; }
      }

      // ── Square trail ──
      if (shape === "square") {
        ab.trail.push({ x:p.x, y:p.y, alpha: ab.isDashing ? 0.8 : ab.isActive ? 0.6 : 0.2 });
        ab.trail = ab.trail.filter(t => { t.alpha -= 0.05; return t.alpha > 0; });
      }

      // ── Update bolts (P1) ──
      ab.bolts = ab.bolts.filter(b => {
        b.x+=b.vx; b.y+=b.vy; b.life--;
        return b.life>0 && b.x>0 && b.x<W && b.y>0 && b.y<H;
      });

      // ── Boss update ──
      const boss = bossRef.current;
      if (boss && isGuard) {
        const routine = GUARD_ROUTINES[guardPhase], now = beatPosRef.current;
        boss.x = W / 2 + Math.sin(frameCount.current * 0.008) * Math.min(W * 0.028 * guardMoves.walk, Math.max(0, W / 2 - guardH * 0.22));
        boss.y = guardH * 0.5 + 12 + Math.sin(frameCount.current * 0.035) * 7;
        boss.y -= guardAway(guardBeat, guardPhase) * guardH * 1.15;
        if (changeAt !== null) { // dome smashed: he takes the chip back and turns red
          const t = now - changeAt;
          if (guardPhase === 1 && t >= CHANGE.red) { guardPhase = 2; domeHits = 0; onHealRef.current?.(); }
          if (t >= CHANGE.done) { if (p.invulnerable > 600) p.invulnerable = 60; if (p2r.invulnerable > 600) p2r.invulnerable = 60; changeAt = null; fallenAt = null; guardBeat = 0; ringsFired = 0; cams = newCameras(W / 2, H * 0.84); }
        } else if (fallenAt !== null && domeHits < DOME_HITS[guardPhase] && now - fallenAt >= FALL.up) {
          // Too slow: he is back up and starts his routine again. Cracks in the dome stay.
          fallenAt = null; guardBeat = (Math.floor(guardBeat / routine.length) + 1) * routine.length; cams = newCameras(W / 2, H * 0.84);
        }
        const loops = Math.floor(guardBeat / routine.length), inLoop = guardBeat % routine.length;
        const ringsDue = loops * routine.rings.length + routine.rings.filter(b => inLoop >= b).length;
        if (fallenAt === null && ringsDue > ringsFired) {
          ringsFired = ringsDue;
          const dome = guardDome(guardPhase, boss.x, boss.y, guardH);
          obstacles.current.push({ id: ++obsIdCounter.current, type:"pulse", x:dome.x, y:dome.y, radius:dome.r, maxRadius:Math.hypot(W, H), growth:guardMoves.rings * (guardPhase === 2 ? 1.3 : 1), warning:0, siren:true, red:guardPhase === 2 });
        }
      } else if (boss && !boss.defeated) {
        const hpPct = boss.hp / boss.maxHp;
        const newPhase = hpPct > 0.75 ? 0 : hpPct > 0.5 ? 1 : hpPct > 0.25 ? 2 : 3;
        if (newPhase !== boss.phase) { boss.phase = newPhase; boss.expression = newPhase; }

        // ── Movement ──
        boss.orbitAngle += 0.007 + boss.phase * 0.005;
        boss.angle += 0.012 + boss.phase * 0.006;
        const mvSpeed = 0.014 + boss.phase * 0.007;
        const orbitX = W * 0.25, orbitY = H * 0.18;
        const jitter = boss.phase === 3 ? (Math.random()-0.5)*3 : 0;
        const targetX = W/2 + Math.cos(boss.orbitAngle)*orbitX + jitter;
        const targetY = H*0.3 + Math.sin(boss.orbitAngle*1.7)*orbitY + jitter;
        boss.vx += (targetX - boss.x) * mvSpeed;
        boss.vy += (targetY - boss.y) * mvSpeed;
        boss.vx *= 0.85; boss.vy *= 0.85;
        boss.x += boss.vx; boss.y += boss.vy;

        // ── Face expression easing ──
        if (boss.flashTimer > 0) boss.flashTimer--;
        const isCharging = boss.chargeTimer > 0;
        const chargePct = isCharging ? (boss.chargeMax - boss.chargeTimer) / boss.chargeMax : 0;
        const targetEye   = isCharging ? 1.0 : 0.35 + boss.phase * 0.15;
        const targetMouth = isCharging ? 0.9 : boss.expression === 0 ? 0.05 : boss.expression === 1 ? 0.2 : boss.expression === 2 ? 0.45 : 0.85;
        boss.eyeOpen   += (targetEye   - boss.eyeOpen)   * 0.12;
        boss.mouthOpen += (targetMouth - boss.mouthOpen) * 0.12;
        boss.bodyScale += ((1 + chargePct * 0.18) - boss.bodyScale) * 0.15;

        // ── Charge & fire ──
        // A saved Creator Studio beatmap is the source of truth. Do not also
        // run the procedural attack scheduler or both patterns stack and lag.
        if (!hasCustomBossBeatmap && boss.chargeTimer > 0) {
          boss.chargeTimer--;
          if (boss.chargeTimer === 0) {
            // FIRE!
            const fireType = boss.chargeType;
            if (fireType === 0 || fireType === 3) {
              // Pulse burst: 3 rings expanding from boss
              const pulseCount = Math.max(1, Math.round(3 * bossConfig.pulseDensity / 5));
              for (let i = 0; i < pulseCount; i++) {
                const id = ++obsIdCounter.current;
                obstacles.current.push({ id, type:"pulse", x:boss.x, y:boss.y, radius:0, maxRadius:Math.max(W,H)*0.75, growth:(1.8+boss.phase*0.4)*speedMult, warning:0 });
              }
            }
            if (fireType === 1 || fireType === 3) {
              // Beam volley: 2–4 beams aimed at player's current x
              const count = Math.max(1, Math.round((2 + boss.phase) * bossConfig.beamDensity / 5));
              for (let i = 0; i < count; i++) {
                const id = ++obsIdCounter.current;
                const spread = (i - (count-1)/2) * 55;
                obstacles.current.push({ id, type:"beam", x:p1.current.x + spread, y:0, width:28+boss.phase*6, warning:65, duration:32, active:false });
              }
            }
            if (fireType === 2 || fireType === 3) {
              // Sweep laser: rotating laser from boss, runs for 90 frames
              boss.laserActive = true;
              boss.laserTimer = Math.round((90 + boss.phase * 20) * (bossConfig.laserDensity / 5));
              boss.laserAngle = Math.atan2(p1.current.y - boss.y, p1.current.x - boss.x);
            }
          }
        } else if (!hasCustomBossBeatmap && boss.attackTimer > 0) {
          boss.attackTimer--;
        } else if (!hasCustomBossBeatmap) {
          // Pick next attack
          const speed = Math.max(1, bossConfig.attackSpeed);
          const cooldowns = [120, 95, 75, 55].map(v => Math.round(v / speed));
          const chargeDurs = [45, 35, 28, 22].map(v => Math.max(8, Math.round(v / speed)));
          boss.attackTimer = cooldowns[boss.phase];
          boss.chargeTimer = chargeDurs[boss.phase];
          boss.chargeMax   = chargeDurs[boss.phase];
          if (boss.phase === 3) {
            boss.chargeType = 3;
          } else {
            boss.chargeType = boss.phase;
          }
        }

        // ── Sweep laser active ──
        if (boss.laserActive) {
          boss.laserAngle += (0.022 + boss.phase * 0.01);
          boss.laserTimer--;
          if (boss.laserTimer <= 0) boss.laserActive = false;
          // Laser collision with players
          const lx = boss.x, ly = boss.y;
          const lLen = Math.max(W, H) * 1.4;
          for (const pr of [p1.current, ...(playerCount===2?[p2.current]:[])]) {
            if (pr.invulnerable > 0) continue;
            const dx = pr.x - lx, dy = pr.y - ly;
            const dot = dx*Math.cos(boss.laserAngle) + dy*Math.sin(boss.laserAngle);
            if (dot > 0 && dot < lLen) {
              const perp = Math.abs(-dx*Math.sin(boss.laserAngle) + dy*Math.cos(boss.laserAngle));
              if (perp < 18) {
                if (!isTraining) {
                  if (pr === p1.current) { onHitRef.current(); pr.hitFlash=40; } else { onP2HitRef.current?.(); pr.hitFlash=40; }
                }
                pr.invulnerable = 60;
              }
            }
          }
        }

        // ── Bolt → boss collision ──
        [...ab.bolts, ...(playerCount===2 ? ab2.current.bolts : [])].forEach(b => {
          if (b.life <= 0) return;
          if (Math.hypot(b.x - boss.x, b.y - boss.y) < bossRadius(bossVisual, 1, boss.phase) * 0.9) {
            boss.hp = Math.max(0, boss.hp - 12);
            boss.flashTimer = 20;
            b.life = 0;
            onBossHpRef.current?.(boss.hp, boss.maxHp);
            if (boss.hp <= 0) {
              boss.defeated = true;
              boss.deathTimer = 120;
              // Spawn death particles
              for (let i = 0; i < 28; i++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 2 + Math.random() * 5;
                boss.deathParts.push({ x:boss.x, y:boss.y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd, a:1, col:["#FF0055","#FF00CC","#FFD700","#FF4400"][i%4], r:4+Math.random()*6 });
              }
              setTimeout(() => onBossWinRef.current?.(), 1200);
            }
          }
        });
        ab.bolts = ab.bolts.filter(b => b.life > 0);
        if (playerCount === 2) ab2.current.bolts = ab2.current.bolts.filter(b => b.life > 0);
      }
      if (boss?.defeated && boss.deathTimer > 0) {
        boss.deathTimer--;
        boss.deathParts.forEach(dp => { dp.x+=dp.vx; dp.y+=dp.vy; dp.vy+=0.12; dp.a-=0.012; dp.vx*=0.97; });
        boss.deathParts = boss.deathParts.filter(dp => dp.a > 0);
      }

      // ── Update shockwaves ──
      ab.waves = ab.waves.filter(wave => {
        wave.radius += 9;
        obstacles.current.forEach((obs, idx) => {
          if (wave.pushed.has(obs.id)) return;
          const cx = obs.x, cy = (obs.type === "beam") ? H/2 : obs.y ?? H/2;
          const d = Math.hypot(cx - wave.x, cy - wave.y);
          if (Math.abs(d - wave.radius) < 25) {
            wave.pushed.add(obs.id);
            const ang = Math.atan2(cy-wave.y, cx-wave.x);
            const push = 90;
            if (obs.type === "beam") obs.x += Math.cos(ang)*push;
            else if (obs.type === "pulse") { obs.x += Math.cos(ang)*push; obs.y += Math.sin(ang)*push; }
            else if (obs.type === "laser") { obs.x += Math.cos(ang)*push; obs.y += Math.sin(ang)*push; }
          }
        });
        return wave.radius < wave.maxRadius;
      });

      // ── Spawn obstacles ──
      const beatsPerFrame = (bpm/60)*dt;
      beatPosRef.current += beatsPerFrame;
      if (fallenAt === null) guardBeat += beatsPerFrame;
      const currentBeat = Math.floor(beatPosRef.current);

      const bm = isGuard ? null : beatmapRef2.current; // the guard has his own attacks
      if (bm && bm.length > 0) {
        bm.forEach(obs => {
          if (obs.beat === currentBeat && !spawnedBeats.current.has(obs.beat)) {
            spawnedBeats.current.add(obs.beat);
            const ox = obs.x*W, oy = obs.y*H;
            const id = ++obsIdCounter.current;
            if (obs.type==="beam") obstacles.current.push({ id, type:"beam",x:ox,y:0,width:35,warning:70,duration:30,active:false });
            else if (obs.type==="pulse") obstacles.current.push({ id, type:"pulse",x:ox,y:oy,radius:0,maxRadius:220,growth:2*speedMult,warning:0 });
            else obstacles.current.push({ id, type:"laser",x:ox,y:oy,angle:((obs.angle??45)*Math.PI)/180,speed:2.5*speedMult,width:22,warning:55,duration:35,active:false });
          }
        });
      } else if (!isBoss && frameCount.current % spawnRate === 0) {
        const r = Math.random();
        const id = ++obsIdCounter.current;
        if (r < 0.5) {
          obstacles.current.push({ id, type:"beam",x:Math.random()*(W-60)+30,y:0,width:28+Math.random()*28,warning:80,duration:35,active:false });
        } else if (r < 0.8) {
          obstacles.current.push({ id, type:"pulse",x:Math.random()*W,y:Math.random()*H,radius:0,maxRadius:180+Math.random()*80,growth:(1.4+Math.random())*speedMult,warning:0 });
        } else {
          obstacles.current.push({ id, type:"laser",x:Math.random()>0.5?0:W,y:Math.random()*H,angle:Math.random()*Math.PI*2,speed:(2+Math.random()*2)*speedMult,width:20,warning:60,duration:40,active:false });
        }
      }

      // Keep malformed or stacked custom patterns from taking over the frame.
      // This is a safety valve; normal boss beatmaps stay far below this cap.
      if (obstacles.current.length > 180) {
        obstacles.current.splice(0, obstacles.current.length - 180);
      }

      // ══ RENDER ════════════════════════════════════════════════════════
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(10,10,20,0.87)"; ctx.fillRect(0,0,W,H);

      // Grid
      ctx.strokeStyle = "rgba(0,240,255,0.04)"; ctx.lineWidth = 1;
      const gS = 60, gOff = (frameCount.current*0.5)%gS;
      for (let gx=0; gx<W; gx+=gS) { ctx.beginPath(); ctx.moveTo(gx,0); ctx.lineTo(gx,H); ctx.stroke(); }
      for (let gy=-gS+gOff; gy<H; gy+=gS) { ctx.beginPath(); ctx.moveTo(0,gy); ctx.lineTo(W,gy); ctx.stroke(); }

      // ── Draw the Prison Guard (behind his own rings) ──
      if (boss && guardSprites) {
        const now = beatPosRef.current, tilt = changeAt !== null ? 1 - smooth((now - changeAt - CHANGE.rise) / (CHANGE.done - CHANGE.rise))
          : fallenAt !== null ? guardTilt(now - fallenAt, domeHits >= DOME_HITS[guardPhase]) : 0;
        const pose = guardLying(boss.x, boss.y, tilt, guardH, W, H, guardPhase);
        ctx.save(); ctx.translate(pose.x, pose.y); ctx.rotate(pose.turn);
        drawGuardMoving(ctx, guardSprites[guardPhase], { x: 0, y: 0, height: guardH, tick: frameCount.current, beat: now, moves: guardMoves });
        ctx.restore();
        drawDomeDamage(ctx, pose.dome, pose.turn, domeHits, DOME_HITS[guardPhase]);
        const routine = GUARD_ROUTINES[guardPhase], inLoop = guardBeat % routine.length;
        const nextRing = routine.rings.find(b => b > inLoop) ?? Infinity;
        const warn = fallenAt !== null ? 0 : RING_WARN_BEATS - (nextRing - inLoop);
        if (warn > 0) {
          const t = warn / RING_WARN_BEATS, dome = guardDome(guardPhase, boss.x, boss.y, guardH);
          ctx.save(); ctx.strokeStyle = guardPhase === 2 ? "#FF8A4D" : "#FF7AC4"; ctx.shadowColor = guardPhase === 2 ? "#FF3344" : "#FF2D95"; ctx.shadowBlur = 24; ctx.globalAlpha = 0.25 + t * 0.75;
          ctx.lineWidth = 3 + t * 5; ctx.beginPath(); ctx.arc(dome.x, dome.y, dome.r * (2.4 - t * 1.3), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      }

      // ── Baton sweep: warning, then a giant swing to dash through ──
      if (batonSprites && guardPhase === 1) {
        drawBatonWarning(ctx, guardBeat, W, H);
        const angle = batonAngle(sweep, guardBeat);
        if (angle !== null) {
          drawBaton(ctx, sweep, batonSprites, angle, frameCount.current);
          for (const pl of playerCount === 2 ? [p, p2r] : [p]) {
            if (pl.invulnerable > 0 || batonGap(sweep, angle, pl.x, pl.y, PLAYER_SIZE) > 0) continue;
            if (!isTraining) { (pl === p ? onHitRef.current : onP2HitRef.current)?.(); pl.hitFlash = 40; }
            pl.invulnerable = 60;
          }
        }
      }

      // ── Shockwave fist: three punches, and a closing ring if you are caught ──
      if (fistSprites && guardPhase === 1) {
        const beat = guardBeat, loopStart = Math.floor(beat / GUARD_ROUTINE.length) * GUARD_ROUTINE.length;
        for (const b of GUARD_ROUTINE.punches) {
          const at = loopStart + b;
          if (beat >= at - PUNCH_WARN && beat < at && !punches.some(q => q.at === at)) {
            // With two players he takes turns
            const aim = playerCount === 2 && p2HealthRef.current > 0 && (p1HealthRef.current <= 0 || punches.length % 2) ? p2r : p;
            punches.push(pickPunch(aim.x, aim.y, punches, W, H, at));
          }
        }
        if (punches.length && beat > punches[punches.length - 1].at + PUNCH_WARN + 1) punches = [];
        punches.forEach(q => drawPunchTarget(ctx, q, beat, W, H));
        punches.forEach(q => drawPunch(ctx, q, fistSprites, beat, W, H));

        for (const pl of playerCount === 2 ? [p, p2r] : [p]) {
          const caught = punches.some(q => { const wave = punchWave(q, beat, W, H); return wave > 0 && Math.hypot(pl.x - q.x, pl.y - q.y) < wave + PLAYER_SIZE * 0.5; });
          if (!caught || pl.invulnerable > 0 || traps.some(t => t.player === pl)) continue;
          // The closing ring is made for Cyan's Invincible. Other shapes can't break it, so they just take the hit.
          if ((pl === p ? shape : p2Shape) === "square") traps.push({ player: pl, start: beat, freed: null });
          else { if (!isTraining) { (pl === p ? onHitRef.current : onP2HitRef.current)?.(); pl.hitFlash = 40; } pl.invulnerable = 60; }
        }
        traps = traps.filter(t => {
          const pl = t.player, first = pl === p;
          drawTrap(ctx, pl.x, pl.y, t.start, t.freed, beat, `USE ${(first ? cfg : cfg2).abilityName}!`, W, H);
          if (t.freed !== null) return beat - t.freed < 1.5;
          if (beat - t.start < TRAP_BEATS) return true;
          if (!isTraining) { (first ? onHitRef.current : onP2HitRef.current)?.(); pl.hitFlash = 40; }
          pl.invulnerable = 60;
          return false;
        });
      }

      // ── Phase 2: double baton slam, with ground waves to dash through ──
      if (slamSprites && guardPhase === 2 && fallenAt === null) for (const slam of currentSlams(guardBeat, W)) {
        drawSlam(ctx, slam, slamSprites, guardBeat, frameCount.current, W, H);
        for (const pl of playerCount === 2 ? [p, p2r] : [p]) {
          if (pl.invulnerable > 0 || !slamHits(slam, guardBeat, pl.x, PLAYER_SIZE, W, H)) continue;
          if (!isTraining) { (pl === p ? onHitRef.current : onP2HitRef.current)?.(); pl.hitFlash = 40; }
          pl.invulnerable = 60;
        }
      }

      // ── Spotlight cameras, then the chip dome ──
      if (boss && chipSprite) {
        const players = playerCount === 2 ? [p, p2r] : [p], now = beatPosRef.current, routine = GUARD_ROUTINES[guardPhase];
        const stage = fallenAt === null ? cameraStage(guardBeat, guardPhase) : null;
        if (stage) {
          const aimAt = playerCount === 2 && p1HealthRef.current <= 0 ? p2r : p;
          if (stage.mode === "idle" || stage.mode === "track") {
            // They follow a little behind you, so quick moves matter
            cams.x += (aimAt.x - cams.x) * 0.16; cams.y += (aimAt.y - cams.y) * 0.16;
            cams.pairs = cameraPairs(cams.x, cams.y, cams.dead, W, H);
          }
          drawCameras(ctx, guardBeat, guardPhase, cams, W, H);
          if (stage.mode === "fire") {
            for (const pl of players) {
              if (pl.invulnerable > 0 || !inCameraBeam(cams, pl.x, pl.y, PLAYER_SIZE, W, H)) continue;
              if (!isTraining) { (pl === p ? onHitRef.current : onP2HitRef.current)?.(); pl.hitFlash = 40; }
              pl.invulnerable = 60;
            }
            if (cams.pairs.length && guardBeat % routine.length > routine.cameras.shots[stage.shot] + 1.2) {
              cams.pairs.flat().forEach(cam => { cams.dead[cam] = true; cams.blasts.push({ cam, at: now }); });
              cams.pairs = [];
              if (cams.dead.every(Boolean)) { fallenAt = now; obstacles.current = []; }
            }
          }
        }
        drawCameraBlasts(ctx, cams, now, guardPhase, W, H);
        if (fallenAt !== null) {
          const t = now - fallenAt, need = DOME_HITS[guardPhase], broken = domeHits >= need;
          const dome = guardLying(boss.x, boss.y, changeAt !== null ? 1 : guardTilt(t, broken), guardH, W, H, guardPhase).dome;
          if (changeAt === null && !broken && t >= FALL.open && t < FALL.rise) {
            drawDomeTarget(ctx, dome, domeHits, need, now, W, H);
            for (const pl of players) {
              const a = pl === p ? ab : ab2r;
              if (!a.isDashing) { dashSpent.delete(pl); continue; }
              if (dashSpent.has(pl) || domeHits >= need || Math.hypot(pl.x - dome.x, pl.y - dome.y) > domeReach(dome.r) + PLAYER_SIZE) continue;
              // Clang! Bounce off, ready for the next dash
              dashSpent.add(pl); domeHits++; domeHitAt = now;
              a.dashVx *= -1; a.dashVy *= -1; a.dashTimer = 6;
              const all = DOME_HITS[1] + DOME_HITS[2];
              onBossHpRef.current?.(all - domeHits - (guardPhase === 2 ? DOME_HITS[1] : 0), all);
              if (guardPhase === 1 && domeHits >= need) changeAt = now;
            }
          }
          if (domeHits) drawGlass(ctx, dome, now - domeHitAt, domeHits >= need);
          if (domeHits >= need) drawChipPrize(ctx, dome, now - domeHitAt, chipSprite, guardPhase === 1, W, H);
          if (changeAt !== null) drawPhaseChange(ctx, dome, now - changeAt, W, H);
          if (guardPhase === 2 && domeHits >= need && !chipWon && now - domeHitAt > CHIP_BEATS) { chipWon = true; onBossWinRef.current?.(); }
        }
      }

      // ── Draw & update obstacles ──
      obstacles.current = obstacles.current.filter(obs => {
        ctx.shadowBlur = 18; ctx.shadowColor = "#FF0055";

        // Helper: check & bolt collision
        const checkBoltHit = (test: (b: typeof ab.bolts[0]) => boolean) => {
          [ab.bolts, ...(playerCount===2 ? [ab2r.bolts] : [])].forEach(bolts => {
            const hit = bolts.findIndex(test);
            if (hit >= 0) { bolts.splice(hit, 1); }
          });
        };

        if (obs.type === "beam") {
          const left = obs.x - obs.width!/2, right = obs.x + obs.width!/2;
          if (obs.warning! > 0) {
            const pulse = 0.14+Math.sin(frameCount.current*0.25)*0.08;
            ctx.fillStyle = `rgba(255,0,85,${pulse})`;
            ctx.fillRect(left, 0, obs.width!, H); obs.warning!--; return true;
          } else if (obs.duration! > 0) {
            obs.active=true;
            ctx.fillStyle="#FF0055"; ctx.fillRect(left,0,obs.width!,H); obs.duration!--;
            // Bolt collision
            ab.bolts = ab.bolts.filter(b => { const h=b.x>left&&b.x<right; if(h)obs.duration=0; return !h; });
            if (playerCount===2) ab2r.bolts = ab2r.bolts.filter(b => { const h=b.x>left&&b.x<right; if(h)obs.duration=0; return !h; });
            // P1 beam hit
            if (p.invulnerable===0 && p.x+PLAYER_SIZE>left && p.x-PLAYER_SIZE<right) {
              if (!isTraining) { onHitRef.current(); p.hitFlash=40; } p.invulnerable=60;
            }
            // P2 hit
            if (playerCount===2 && p2r.invulnerable===0 && p2r.x+PLAYER_SIZE>left && p2r.x-PLAYER_SIZE<right) {
              if (!isTraining) { onP2HitRef.current?.(); p2r.hitFlash=40; } p2r.invulnerable=60;
            }
            return true;
          }
          return false;
        }

        if (obs.type === "pulse") {
          obs.radius! += obs.growth!;
          const alpha = 1 - obs.radius!/obs.maxRadius!;
          ctx.beginPath(); ctx.arc(obs.x,obs.y,obs.radius!,0,Math.PI*2);
          if (obs.siren) { // alarm rings stay bright all the way out, because they can always hurt
            // Layered lines instead of a blur: blurring a screen-sized ring is very slow.
            ctx.shadowBlur=0;
            for (const [w, col] of obs.red ? [[30,"rgba(255,51,68,0.10)"],[19,"rgba(255,51,68,0.22)"],[9,"#FF3344"],[2.5,"#FFE0C0"]] as const : [[30,"rgba(255,45,149,0.10)"],[19,"rgba(255,45,149,0.22)"],[9,"#FF2D95"],[2.5,"#FFD1E9"]] as const) {
              ctx.lineWidth=w; ctx.strokeStyle=col; ctx.stroke();
            }
          } else { ctx.lineWidth=6; ctx.strokeStyle=`rgba(255,0,85,${alpha})`; ctx.stroke(); }
          // Bolt collision
          ab.bolts = ab.bolts.filter(b => { const d=Math.hypot(b.x-obs.x,b.y-obs.y); const h=Math.abs(d-obs.radius!)<15; if(h)obs.radius=obs.maxRadius!; return !h; });
          if (playerCount===2) ab2r.bolts = ab2r.bolts.filter(b => { const d=Math.hypot(b.x-obs.x,b.y-obs.y); const h=Math.abs(d-obs.radius!)<15; if(h)obs.radius=obs.maxRadius!; return !h; });
          // P1 hit
          if (p.invulnerable===0) { const d=Math.hypot(p.x-obs.x,p.y-obs.y); if(Math.abs(d-obs.radius!)<PLAYER_SIZE+5){if(!isTraining){onHitRef.current();p.hitFlash=40;}p.invulnerable=60;} }
          // P2 hit
          if (playerCount===2&&p2r.invulnerable===0) { const d=Math.hypot(p2r.x-obs.x,p2r.y-obs.y); if(Math.abs(d-obs.radius!)<PLAYER_SIZE+5){if(!isTraining){onP2HitRef.current?.();p2r.hitFlash=40;}p2r.invulnerable=60;} }
          return obs.radius! < obs.maxRadius!;
        }

        if (obs.type === "laser") {
          if (obs.warning!>0) {
            const pulse=0.1+Math.sin(frameCount.current*0.3)*0.07;
            ctx.save(); ctx.translate(obs.x,obs.y); ctx.rotate(obs.angle!);
            ctx.fillStyle=`rgba(255,100,0,${pulse})`; ctx.fillRect(-obs.width!/2,-H,obs.width!,H*2);
            ctx.restore(); obs.warning!--; return true;
          } else if (obs.duration!>0) {
            obs.active=true;
            ctx.save(); ctx.translate(obs.x,obs.y); ctx.rotate(obs.angle!);
            ctx.fillStyle="#FF6600"; ctx.shadowColor="#FF6600"; ctx.fillRect(-obs.width!/2,-H,obs.width!,H*2);
            ctx.restore(); obs.duration!--;
            obs.x += Math.cos(obs.angle!)*obs.speed!; obs.y += Math.sin(obs.angle!)*obs.speed!;
            // P1 hit
            if (p.invulnerable===0) {
              const ldx=p.x-obs.x, ldy=p.y-obs.y;
              const loc=ldx*Math.cos(-obs.angle!)-ldy*Math.sin(-obs.angle!);
              if(Math.abs(loc)<obs.width!/2+PLAYER_SIZE){if(!isTraining){onHitRef.current();p.hitFlash=40;}p.invulnerable=60;}
            }
            // P2 hit
            if (playerCount===2&&p2r.invulnerable===0) {
              const ldx=p2r.x-obs.x, ldy=p2r.y-obs.y;
              const loc=ldx*Math.cos(-obs.angle!)-ldy*Math.sin(-obs.angle!);
              if(Math.abs(loc)<obs.width!/2+PLAYER_SIZE){if(!isTraining){onP2HitRef.current?.();p2r.hitFlash=40;}p2r.invulnerable=60;}
            }
            return true;
          }
          return false;
        }
        return false;
      });

      // ── Orb revival check ──
      if (playerCount === 2) {
        const ORB_REVIVE_R = PLAYER_SIZE * 3.5;
        if (p1HealthRef.current <= 0 && p2HealthRef.current > 0) {
          const d = Math.hypot(p2r.x - p.x, p2r.y - p.y);
          if (d < ORB_REVIVE_R) { onP1RevRef.current?.(); p.invulnerable = 120; }
        }
        if (p2HealthRef.current <= 0 && p1HealthRef.current > 0) {
          const d = Math.hypot(p.x - p2r.x, p.y - p2r.y);
          if (d < ORB_REVIVE_R) { onP2RevRef.current?.(); p2r.invulnerable = 120; }
        }
      }

      // ── Draw bolts ──
      const drawBolts = (bolts: typeof ab.bolts, col: string) => {
        bolts.forEach(b => {
          ctx.save(); ctx.shadowBlur=20; ctx.shadowColor=col;
          ctx.strokeStyle="#FFFFFF"; ctx.lineWidth=4;
          ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(b.x-b.vx*0.4,b.y-b.vy*0.4); ctx.stroke();
          ctx.restore();
        });
      };
      drawBolts(ab.bolts, cfg.abilityColor);
      if (playerCount===2) drawBolts(ab2r.bolts, cfg2.abilityColor);

      // ── Draw shockwaves ──
      ab.waves.forEach(wave => {
        const wAlpha = 1 - wave.radius/wave.maxRadius;
        ctx.save(); ctx.beginPath(); ctx.arc(wave.x,wave.y,wave.radius,0,Math.PI*2);
        ctx.strokeStyle=`rgba(221,68,255,${wAlpha*0.9})`; ctx.lineWidth=6;
        ctx.shadowBlur=25; ctx.shadowColor="#B400FF"; ctx.stroke(); ctx.restore();
        if (wave.radius > 20) {
          ctx.save(); ctx.beginPath(); ctx.arc(wave.x,wave.y,wave.radius-12,0,Math.PI*2);
          ctx.strokeStyle=`rgba(255,255,255,${wAlpha*0.3})`; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
        }
      });

      // ── Draw boss entity (JSAB-style character) ──
      const bossEnt = bossRef.current;
      if (bossEnt && !isGuard) {
        const bx = bossEnt.x, by = bossEnt.y;
        const hpPct = bossEnt.hp / bossEnt.maxHp;
        // The colour only changes when angry if the boss was designed that way.
        const bossCol = bossEnt.flashTimer > 0 ? "#FFFFFF" : bossColour(bossVisual, bossEnt.phase);
        const BOSS_R = bossRadius(bossVisual, bossEnt.bodyScale, bossEnt.phase);
        const fc = frameCount.current;

        // ── Death particles ──
        bossEnt.deathParts.forEach(dp => {
          ctx.save(); ctx.globalAlpha = dp.a;
          ctx.beginPath(); ctx.arc(dp.x, dp.y, dp.r, 0, Math.PI*2);
          ctx.fillStyle = dp.col; ctx.shadowBlur = 20; ctx.shadowColor = dp.col; ctx.fill(); ctx.restore();
        });

        if (!bossEnt.defeated) {
          // ── Charge telegraph: expanding warning aura ──
          if (bossEnt.chargeTimer > 0) {
            const cpct = (bossEnt.chargeMax - bossEnt.chargeTimer) / bossEnt.chargeMax;
            const warnR = BOSS_R * (1.3 + cpct * 0.9);
            ctx.save();
            ctx.beginPath(); ctx.arc(bx, by, warnR, 0, Math.PI*2);
            ctx.strokeStyle = bossCol; ctx.lineWidth = 3;
            ctx.globalAlpha = cpct * 0.55;
            ctx.shadowBlur = 30; ctx.shadowColor = bossCol; ctx.stroke();
            ctx.beginPath(); ctx.arc(bx, by, warnR * 0.7, 0, Math.PI*2);
            ctx.globalAlpha = cpct * 0.25; ctx.stroke(); ctx.restore();
          }

          // ── Sweep laser beam (from boss) ──
          if (bossEnt.laserActive) {
            const lx2 = bx + Math.cos(bossEnt.laserAngle) * Math.max(W, H) * 1.5;
            const ly2 = by + Math.sin(bossEnt.laserAngle) * Math.max(W, H) * 1.5;
            ctx.save();
            ctx.strokeStyle = "#FF6600"; ctx.lineWidth = 20;
            ctx.globalAlpha = 0.25; ctx.shadowBlur = 0;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx2, ly2); ctx.stroke();
            ctx.strokeStyle = "#FF8800"; ctx.lineWidth = 8; ctx.globalAlpha = 0.7;
            ctx.shadowBlur = 20; ctx.shadowColor = "#FF6600";
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx2, ly2); ctx.stroke();
            ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.9;
            ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx2, ly2); ctx.stroke();
            ctx.restore();
          }

          // ── Body, eyes, mouth and extras (shared with the boss maker) ──
          drawBoss(ctx, bossVisual, {
            x: bx, y: by, phase: bossEnt.phase, flash: bossEnt.flashTimer > 0,
            eyeOpen: bossEnt.eyeOpen, mouthOpen: bossEnt.mouthOpen, bodyScale: bossEnt.bodyScale,
            angle: bossEnt.angle, frame: fc, lookX: p1.current.x, lookY: p1.current.y,
          });

          // ── HP BAR ──
          const barW = Math.min(W * 0.65, 340), barH = 12;
          const barX = (W - barW) / 2, barY = 18;
          ctx.save();
          ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(barX - 3, barY - 3, barW + 6, barH + 6);
          ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.fillRect(barX, barY, barW, barH);
          const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          hpGrad.addColorStop(0, hpPct>0.5?"#00FFCC":hpPct>0.25?"#FFAA00":"#FF0055");
          hpGrad.addColorStop(1, hpPct>0.5?"#00AAFF":hpPct>0.25?"#FF6600":"#FF0000");
          ctx.fillStyle = hpGrad; ctx.shadowBlur = 12; ctx.shadowColor = bossCol;
          ctx.fillRect(barX, barY, barW * hpPct, barH);
          [0.75, 0.5, 0.25].forEach(pip => {
            ctx.fillStyle = "rgba(255,255,255,0.35)";
            ctx.fillRect(barX + barW * pip - 1, barY - 2, 2, barH + 4);
          });
          ctx.font = "bold 10px monospace"; ctx.fillStyle = bossCol; ctx.globalAlpha = 0.9;
          ctx.shadowBlur = 8; ctx.shadowColor = bossCol; ctx.textAlign = "center";
          const bossNames = ["BOSS","BOSS !!","BOSS !!!","BOSS !!!!"];
          ctx.fillText(`★ ${bossNames[bossEnt.phase]}`, W/2, barY - 5);
          ctx.textAlign = "left"; ctx.restore();
        }
      }

      // ── Square trail ──
      ab.trail.forEach(t => {
        ctx.save(); ctx.globalAlpha=t.alpha;
        ctx.fillStyle = ab.isDashing ? "#FFFFFF" : ab.isActive ? "#FFD700" : cfg.color;
        ctx.shadowBlur=10; ctx.shadowColor=cfg.glowColor;
        ctx.fillRect(t.x-PLAYER_SIZE*0.6,t.y-PLAYER_SIZE*0.6,PLAYER_SIZE*1.2,PLAYER_SIZE*1.2);
        ctx.restore();
      });

      // ── Pentagon shield visual (when NOT shockwaving) ──
      // (Pentagon now uses shockwave — no passive shield)

      // ── Circle spin shield ──
      if (shape==="circle" && ab.isActive) {
        const spinR = PLAYER_SIZE*2.8;
        const spinPulse = 0.6+Math.sin(frameCount.current*0.15)*0.2;
        ab.spinAngle += 0.05;
        ctx.save();
        // rotating ring
        for (let i=0; i<4; i++) {
          const a = ab.spinAngle + (i*Math.PI/2);
          ctx.beginPath(); ctx.arc(p.x+Math.cos(a)*spinR, p.y+Math.sin(a)*spinR, 5, 0, Math.PI*2);
          ctx.fillStyle=`rgba(0,255,136,${spinPulse})`; ctx.shadowBlur=18; ctx.shadowColor="#00FF88"; ctx.fill();
        }
        ctx.restore();
        // inner glow ring
        ctx.save(); ctx.beginPath(); ctx.arc(p.x,p.y,spinR,0,Math.PI*2);
        ctx.strokeStyle=`rgba(0,255,136,${spinPulse*0.5})`; ctx.lineWidth=3; ctx.stroke(); ctx.restore();
      }

      // ── Cyan invincibility aura ──
      if (shape==="square" && ab.isActive) {
        const auraAlpha = 0.4+Math.sin(frameCount.current*0.12)*0.25;
        ctx.save(); ctx.beginPath(); ctx.arc(p.x,p.y,PLAYER_SIZE*2,0,Math.PI*2);
        ctx.fillStyle=`rgba(255,215,0,${auraAlpha*0.2})`; ctx.fill();
        ctx.strokeStyle=`rgba(255,215,0,${auraAlpha})`; ctx.lineWidth=3; ctx.stroke(); ctx.restore();
      }

      // ── Draw players ──
      const drawPlayer = (pl: typeof p1.current, shp: ShapeType, visShape: string, color: string, glowColor: string, isAb: boolean, iDash: boolean) => {
        const blink = pl.hitFlash>0 && Math.floor(pl.hitFlash/5)%2===0;
        const phasing = shp==="circle" && isAb;
        const invincible = shp==="square" && isAb;
        ctx.save();
        ctx.globalAlpha = blink ? 0.2 : phasing ? 0.35 : 1.0;
        ctx.shadowBlur = iDash ? 50 : isAb ? 35 : 20;
        ctx.shadowColor = invincible ? "#FFD700" : iDash ? "#FFFFFF" : glowColor;
        ctx.fillStyle   = invincible ? "#FFD700" : iDash ? "#FFFFFF" : color;
        drawShapeBase(ctx, visShape, pl.x, pl.y, PLAYER_SIZE, pl.angle);
        ctx.fill();
        if (phasing) { ctx.strokeStyle=color; ctx.lineWidth=2; drawShapeBase(ctx,visShape,pl.x,pl.y,PLAYER_SIZE,pl.angle); ctx.stroke(); }
        ctx.restore();
      };

      // ── Draw orb helper ──
      const drawOrb = (px: number, py: number, col: string, label: string) => {
        const pulse = 0.5 + Math.sin(frameCount.current * 0.1) * 0.3;
        const outerR = PLAYER_SIZE * 1.8;
        // Outer glow ring
        ctx.save();
        ctx.beginPath(); ctx.arc(px, py, outerR + Math.sin(frameCount.current*0.08)*3, 0, Math.PI*2);
        ctx.strokeStyle = col; ctx.globalAlpha = pulse * 0.6; ctx.lineWidth = 3;
        ctx.shadowBlur = 20; ctx.shadowColor = col; ctx.stroke();
        // Inner orb
        ctx.beginPath(); ctx.arc(px, py, PLAYER_SIZE, 0, Math.PI*2);
        ctx.fillStyle = col; ctx.globalAlpha = 0.35 + pulse * 0.15; ctx.fill();
        // Core dot
        ctx.beginPath(); ctx.arc(px, py, PLAYER_SIZE * 0.4, 0, Math.PI*2);
        ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = pulse * 0.9; ctx.fill();
        ctx.restore();
        // "SAVE!" text
        ctx.save();
        ctx.font = "bold 9px monospace"; ctx.fillStyle = col;
        ctx.globalAlpha = 0.4 + pulse * 0.5;
        ctx.shadowBlur = 10; ctx.shadowColor = col;
        ctx.fillText("SAVE!", px - 16, py - outerR - 6);
        ctx.restore();
        // Label
        ctx.save();
        ctx.font = "bold 10px monospace"; ctx.fillStyle = col;
        ctx.shadowBlur = 8; ctx.shadowColor = col; ctx.globalAlpha = 0.8;
        ctx.fillText(label, px - 9, py - PLAYER_SIZE * 2.8 - 8);
        ctx.restore();
      };

      if (playerCount === 2 && p1HealthRef.current <= 0) {
        drawOrb(p.x, p.y, cfg.color, "P1");
      } else {
        drawPlayer(p, shape, shape, cfg.color, cfg.glowColor, ab.isActive, ab.isDashing);
      }

      if (playerCount===2) {
        if (p2HealthRef.current <= 0) {
          drawOrb(p2r.x, p2r.y, cfg2.color, "P2");
        } else {
          drawPlayer(p2r, p2Shape, p2Shape, cfg2.color, cfg2.glowColor, ab2r.isActive, ab2r.isDashing);
          // P2 label when alive
          ctx.save(); ctx.fillStyle=cfg2.color; ctx.font="bold 10px monospace";
          ctx.shadowBlur=8; ctx.shadowColor=cfg2.color;
          ctx.fillText("P2", p2r.x-9, p2r.y-PLAYER_SIZE-6); ctx.restore();
        }
      }

      // ── Remote player (online co-op) ──
      const remote = remotePlayerRef?.current;
      if (remote) {
        const rc = remote.color || "#FF8800";
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.shadowBlur = 22; ctx.shadowColor = rc;
        ctx.fillStyle = rc;
        drawShapeBase(ctx, remote.shape || "square", remote.x, remote.y, PLAYER_SIZE, remote.angle ?? 0);
        ctx.fill();
        ctx.globalAlpha = 1;
        // Show champion nametag if provided, else show lobby name or "ONLINE"
        const remoteChampion = (remote as any).champion;
        const remoteName: string = (remote as any).name || "ONLINE";
        const tagColor: string = remoteChampion?.earned ? (remoteChampion.tagColor || "#FFD700") : rc;
        const labelText = remoteChampion?.earned ? `★ ${remoteName}` : remoteName;
        ctx.font = "bold 9px monospace"; ctx.fillStyle = tagColor;
        ctx.shadowBlur = 10; ctx.shadowColor = tagColor;
        const lw = ctx.measureText(labelText).width;
        ctx.fillText(labelText, remote.x - lw / 2, remote.y - PLAYER_SIZE - 6);
        ctx.restore();
      }

      // ── Phase 2: the finished picture goes onto seven security monitors ──
      if (monitorFeed) {
        const up = guardPhase === 2 && fallenAt === null && monitorsOn(guardBeat);
        monitorsOpen = Math.max(0, Math.min(1, monitorsOpen + (up ? 0.022 : -0.035)));
        if (monitorsOpen > 0) drawMonitors(ctx, monitorFeed, monitorsOpen, guardBeat, frameCount.current, W, H);
      }

      // ── Write local state for online sync ──
      if (localStateRef) {
        (localStateRef as React.MutableRefObject<{ x:number; y:number; angle:number; health:number } | null>).current =
          { x: p.x, y: p.y, angle: p.angle, health: p1HealthRef.current };
      }

      emitAbility(Math.max(0, ab.cooldown), ab.isActive);
      animRef.current = requestAnimationFrame(animate);
    };

    animRef.current = requestAnimationFrame(animate);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [isPlaying, difficulty, shape, p2Shape, isTraining, playerCount, bpm, isBoss, bossMaxHp, levelId]);

  // ── Render ────────────────────────────────────────────────────────────
  const AbilityIcon = ABILITY_ICON[shape];
  const ready   = abilityUI.cooldown <= 0;
  const active  = abilityUI.isActive;
  const ringR   = 46;
  const ringC   = 2*Math.PI*ringR;
  const ringOff = ringC*(abilityUI.cooldown/(abilityUI.cooldownMax||1));
  const btnSize = isTouchDevice ? 96 : 72;
  const iconSz  = isTouchDevice ? 26 : 20;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ touchAction:"none" }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Touch Controls */}
      <div className={`absolute inset-0 pointer-events-none ${isTouchDevice ? "" : "hidden"}`}>
        {/* Joystick guide */}
        {!joystick.active && (
          <div className="absolute rounded-full border-2 border-white/10 flex items-center justify-center"
            style={{ width:130,height:130,left:24,bottom:100,background:"rgba(255,255,255,0.03)" }}>
            <div className="rounded-full bg-white/10" style={{ width:44,height:44 }} />
          </div>
        )}
        {joystick.active && (<>
          <div className="absolute rounded-full border-2 border-white/30"
            style={{ width:130,height:130,left:joystick.baseX-65,top:joystick.baseY-65,background:"rgba(255,255,255,0.05)" }} />
          <div className="absolute rounded-full"
            style={{ width:52,height:52,left:joystick.stickX-26,top:joystick.stickY-26,background:"rgba(255,255,255,0.45)",boxShadow:"0 0 16px rgba(255,255,255,0.3)" }} />
        </>)}
        <div className="absolute text-white/20 text-[10px] font-display tracking-widest uppercase" style={{ left:42,bottom:82 }}>Move</div>
      </div>

      {/* DASH + ABILITY — side-by-side on the right */}
      <div className="absolute pointer-events-auto flex items-end gap-2" style={{ right:20, bottom:90 }}>
        {/* DASH button — left of ABILITY */}
        <div className="flex flex-col items-center gap-1">
          <button
            data-testid="btn-dash"
            onTouchStart={fireDash}
            onMouseDown={fireDash}
            className="relative rounded-full flex flex-col items-center justify-center select-none active:scale-90 transition-all duration-100"
            style={{
              width: btnSize*0.82, height: btnSize*0.82,
              border: "2px solid rgba(255,255,255,0.38)",
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.7)",
              WebkitTapHighlightColor:"transparent",
            }}
          >
            <Wind style={{ width:iconSz*0.85, height:iconSz*0.85 }} />
            <span className="font-black uppercase tracking-wider" style={{ fontSize:isTouchDevice?8:7 }}>DASH</span>
          </button>
          {!isTouchDevice && (
            <span className="text-white/20 font-bold uppercase tracking-widest" style={{ fontSize:8 }}>SHIFT</span>
          )}
        </div>

        {/* ABILITY button — rightmost */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            data-testid="btn-ability"
            onTouchStart={fireAbility}
            onMouseDown={fireAbility}
            className="relative rounded-full flex flex-col items-center justify-center select-none active:scale-95 transition-all duration-150"
            style={{
              width:btnSize, height:btnSize,
              border:`3px solid ${active||ready ? cfg.abilityColor : "rgba(255,255,255,0.15)"}`,
              background: active ? `${cfg.abilityColor}35` : ready ? `${cfg.abilityColor}18` : "rgba(0,0,0,0.5)",
              color: active||ready ? cfg.abilityColor : "rgba(255,255,255,0.25)",
              boxShadow: active ? `0 0 32px ${cfg.abilityColor}, 0 0 60px ${cfg.abilityColor}55`
                        : ready  ? `0 0 18px ${cfg.abilityColor}55` : "none",
              WebkitTapHighlightColor:"transparent",
            }}
          >
            {!ready && !active && (
              <svg className="absolute inset-0" viewBox="0 0 100 100" style={{ width:btnSize, height:btnSize }}>
                <circle cx="50" cy="50" r={ringR} fill="none" stroke={cfg.abilityColor} strokeWidth="3"
                  strokeDasharray={ringC} strokeDashoffset={ringOff} strokeLinecap="round"
                  transform="rotate(-90 50 50)" opacity="0.7"
                  style={{ transition:"stroke-dashoffset 0.1s linear" }}
                />
              </svg>
            )}
            <AbilityIcon style={{ width:iconSz, height:iconSz }} />
            <span className="font-black uppercase tracking-wider text-center leading-tight px-1 mt-0.5" style={{ fontSize:isTouchDevice?9:8 }}>
              {active ? "ACTIVE" : ready ? cfg.abilityName : "WAIT"}
            </span>
          </button>
          {!isTouchDevice && (
            <span className="text-white/20 font-bold uppercase tracking-widest" style={{ fontSize:8 }}>SPACE</span>
          )}
        </div>
      </div>
    </div>
  );
}
