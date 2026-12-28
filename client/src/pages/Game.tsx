import { useEffect, useState, useRef, useCallback, type ReactNode } from "react";
import { useParams, useLocation } from "wouter";
import { useLevel, useCharacters } from "@/hooks/use-game-data";
import { GameCanvas, type ShapeType, type AbilityInfo } from "@/components/GameCanvas";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import { AudioEngine, levelToStyle } from "@/lib/audioEngine";
import { NeonButton } from "@/components/NeonButton";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Loader2, ArrowLeft, Volume2, VolumeX, Skull, Swords, Lock, Users, Wifi, WifiOff, Copy, LogIn } from "lucide-react";
import confetti from "canvas-confetti";
import { cn } from "@/lib/utils";
import { markLevelBeaten, isCharUnlocked, tryUnlockChar, getTokens, CHAR_COSTS, isStoryComplete, getProfile } from "@/lib/storyProgress";
import type { Character } from "@shared/schema";
import { useOnlineRoom } from "@/hooks/use-online-room";
import { HAS_SERVER } from "@/lib/localApi";
import { GUARD_LEVEL_ID } from "@/lib/guardBoss";

// ── Character → shape mapping ──────────────────────────────────────────────
const SHAPE_MAP: Record<string, ShapeType> = {
  square:"square", triangle:"triangle", pentagon:"pentagon", circle:"circle",
  hexagon:"pentagon", star:"triangle", cross:"square", diamond:"square",
  octagon:"pentagon", crescent:"circle",
};

const SHAPE_COLOR: Record<ShapeType, string> = {
  square:"#00FFFF", triangle:"#FF0055", pentagon:"#B400FF", circle:"#00FF88",
};

const DLC_ACCENT: Record<string, string> = {
  Hex:"#00FFAA", Nova:"#FFD700", Vex:"#FF8800", Gem:"#FF44FF", Octo:"#44AAFF", Luna:"#AAAAFF",
};

const ABILITY_INFO: Record<ShapeType, { name: string; desc: string }> = {
  square:   { name:"INVINCIBLE",  desc:"5 s invincibility · 10 s cooldown" },
  triangle: { name:"TRI-SHOT",   desc:"3-bullet spread that destroys obstacles" },
  pentagon: { name:"SHOCKWAVE",  desc:"Expanding wave that pushes obstacles away" },
  circle:   { name:"NOVA BURST", desc:"Spin shield + 8 bullets in all directions" },
};

function charColor(c: Character): string {
  return DLC_ACCENT[c.name] ?? SHAPE_COLOR[SHAPE_MAP[c.shape] ?? "square"];
}
function charShape(c: Character): ShapeType {
  return SHAPE_MAP[c.shape] ?? "square";
}

// ── Mini shape canvas ──────────────────────────────────────────────────────
function ShapeCanvas({ shape, size=40, color }: { shape: string; size?:number; color?:string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0,0,size,size);
    const col = color ?? SHAPE_COLOR[shape as ShapeType] ?? "#00FFFF";
    ctx.shadowBlur=14; ctx.shadowColor=col; ctx.fillStyle=col;
    const cx=size/2, cy=size/2, r=size*0.36;
    ctx.beginPath();
    const sides = (n:number) => {
      for(let i=0;i<n;i++){const a=(i*Math.PI*2)/n-Math.PI/2; i===0?ctx.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}
      ctx.closePath();
    };
    if      (shape==="square")   ctx.rect(cx-r,cy-r,r*2,r*2);
    else if (shape==="triangle") sides(3);
    else if (shape==="pentagon"||shape==="hexagon"||shape==="octagon") sides(shape==="hexagon"?6:shape==="octagon"?8:5);
    else if (shape==="circle"||shape==="crescent") ctx.arc(cx,cy,r,0,Math.PI*2);
    else if (shape==="star") { const ir=r*0.45; for(let i=0;i<10;i++){const a=(i*Math.PI)/5-Math.PI/2;const rr=i%2===0?r:ir;i===0?ctx.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}ctx.closePath(); }
    else if (shape==="cross") { const t=r*0.38;ctx.rect(cx-t,cy-r,t*2,r*2);ctx.rect(cx-r,cy-t,r*2,t*2); }
    else if (shape==="diamond") { ctx.moveTo(cx,cy-r);ctx.lineTo(cx+r*0.6,cy);ctx.lineTo(cx,cy+r);ctx.lineTo(cx-r*0.6,cy);ctx.closePath(); }
    else ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.fill();
  }, [shape,size,color]);
  return <canvas ref={ref} width={size} height={size} />;
}

function StatBar({label,value,color}:{label:string;value:number;color:string}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-white/40 text-[10px] w-9 uppercase tracking-widest">{label}</span>
      <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{width:`${Math.min(100,Math.round((value/2)*100))}%`,background:color,boxShadow:`0 0 4px ${color}`}} />
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────
type Phase = "boss-intro"|"select"|"ready"|"playing"|"gameover"|"victory";

function P2Control({ code, children, className = "" }: { code: string; children: ReactNode; className?: string }) {
  const press = (down: boolean) => {
    window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, bubbles: true }));
  };
  return <button
    aria-label={`Player 2 ${code}`}
    onPointerDown={e => { e.preventDefault(); press(true); }}
    onPointerUp={e => { e.preventDefault(); press(false); }}
    onPointerCancel={() => press(false)}
    onPointerLeave={() => press(false)}
    className={`select-none touch-none rounded-xl border border-orange-400/50 bg-orange-400/15 text-orange-200 font-black shadow-[0_0_14px_rgba(255,136,0,.12)] active:bg-orange-400/40 active:scale-95 ${className}`}
  >{children}</button>;
}

export default function Game() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode") || "story";
  const isTraining = mode === "training";

  const { data: level,      isLoading: lvlLoad  } = useLevel(Number(id));
  const { data: characters, isLoading: charsLoad } = useCharacters();
  const bossEncounter = Boolean(level?.isBoss || level?.isMiniBoss);

  const [phase,        setPhase]        = useState<Phase>("select");
  const [selectedChar, setSelectedChar] = useState<Character|null>(null);
  const [p2Char,       setP2Char]       = useState<Character|null>(null);
  const [health,       setHealth]       = useState(3);
  const [p2Health,     setP2Health]     = useState(3);
  const [bossHp,       setBossHp]       = useState(300);
  const [bossMaxHp,    setBossMaxHp]    = useState(300);
  const [score,        setScore]        = useState(0);
  const [progress,     setProgress]     = useState(0);
  const [abilityInfo,  setAbilityInfo]  = useState<AbilityInfo|null>(null);
  const [analyser,     setAnalyser]     = useState<AnalyserNode|null>(null);
  const [muted,        setMuted]        = useState(false);
  const [localCoop,    setLocalCoop]    = useState(false);
  const [unlockMsg,    setUnlockMsg]    = useState<string|null>(null);
  const [tokens,       setTokens]       = useState(getTokens);
  const [onlineMode,   setOnlineMode]   = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState("");

  const progressRef    = useRef(0);
  const scoreRef       = useRef(0);
  const healthRef      = useRef(3);
  const p2HealthRef    = useRef(3);
  const abilityUseRef  = useRef(0);
  const audioEngine    = useRef<AudioEngine|null>(null);

  // Online co-op refs passed directly into GameCanvas
  const localStateRef  = useRef<{ x:number; y:number; angle:number; health:number } | null>(null);
  const remotePlayerRef = useRef<{ x:number; y:number; angle:number; shape:string; color:string; health:number } | null>(null);

  const { status: onlineStatus, roomCode, error: onlineError, remoteInfo,
          remoteStateRef, createRoom, joinRoom, sendState, disconnect } = useOnlineRoom();

  // Sync remote state ref into the remotePlayerRef that GameCanvas reads
  useEffect(() => {
    if (!onlineMode) { remotePlayerRef.current = null; return; }
    const iv = setInterval(() => {
      const rs = remoteStateRef.current;
      if (rs) {
        remotePlayerRef.current = {
          x: rs.x, y: rs.y, angle: rs.angle, health: rs.health,
          shape: remoteInfo?.shape ?? "square",
          color: remoteInfo?.color ?? "#FF8800",
        };
      }
    }, 32);
    return () => clearInterval(iv);
  }, [onlineMode, remoteInfo, remoteStateRef]);

  // Send local state to server while playing online
  useEffect(() => {
    if (!onlineMode || onlineStatus !== "connected" || phase !== "playing") return;
    const iv = setInterval(() => {
      const ls = localStateRef.current;
      if (ls) sendState({ x: ls.x, y: ls.y, angle: ls.angle, health: ls.health });
    }, 50);
    return () => clearInterval(iv);
  }, [onlineMode, onlineStatus, phase, sendState]);

  // Initial phase based on boss/miniboss
  useEffect(() => {
    if (!level) return;
    setPhase(level.isBoss || level.isMiniBoss ? "boss-intro" : "select");
  }, [level?.id]);

  // Default P1 character to first free char
  useEffect(() => {
    if (characters && !selectedChar) {
      setSelectedChar(characters.find(c=>!c.isDlc) ?? characters[0] ?? null);
    }
  }, [characters]);

  // Default P2 character (second shape)
  useEffect(() => {
    if (characters && !p2Char) {
      const alts = characters.filter(c=>c.shape!==selectedChar?.shape);
      setP2Char(alts[0] ?? characters[0] ?? null);
    }
  }, [characters, selectedChar]);

  // keep health refs in sync
  useEffect(() => { healthRef.current = health; }, [health]);
  useEffect(() => { p2HealthRef.current = p2Health; }, [p2Health]);

  // Audio setup
  useEffect(() => {
    if (!level) return;
    const engine = new AudioEngine();
    engine.prepare({ bpm:level.bpm, style:levelToStyle(level.bpm, level.difficulty, level.id), seed:level.id });
    audioEngine.current = engine;
    return () => { engine.destroy(); audioEngine.current=null; };
  }, [level?.id]);

  // Stop audio when not playing
  useEffect(() => { if (phase!=="playing") audioEngine.current?.stop(); }, [phase]);

  // Progress ticker
  useEffect(() => {
    if (phase!=="playing"||!level) return;
    const iv = setInterval(() => {
      // The Prison Guard is beaten by breaking his dome, not by lasting long enough
      if (level.id !== GUARD_LEVEL_ID) progressRef.current += 100/(level.duration*10);
      if (!isTraining) scoreRef.current += 10;
      setProgress(progressRef.current);
      setScore(scoreRef.current);
      if (progressRef.current >= 100) { clearInterval(iv); handleVictory(); }
    }, 100);
    return () => clearInterval(iv);
  }, [phase, level, isTraining]);

  const selectedShape: ShapeType = selectedChar ? charShape(selectedChar) : "square";
  const p2Shape:       ShapeType = p2Char       ? charShape(p2Char)       : "triangle";
  const color  = selectedChar ? charColor(selectedChar) : "#00FFFF";
  const ability = ABILITY_INFO[selectedShape];

  const handleAbilityChange = useCallback((info: AbilityInfo) => setAbilityInfo(info), []);
  const handleAbilityUsed   = useCallback(() => { abilityUseRef.current++; }, []);

  const handleStart = useCallback(() => {
    setHealth(3); setP2Health(3);
    setScore(0); setProgress(0);
    progressRef.current=0; scoreRef.current=0; healthRef.current=3; abilityUseRef.current=0;
    setPhase("playing");
    if (audioEngine.current && !muted) {
      audioEngine.current.start();
      const node = audioEngine.current.getAnalyser();
      if (node) setAnalyser(node);
    }
  }, [muted]);

  const handleHit = useCallback(() => {
    if (isTraining) return;
    setHealth(prev => {
      const n = Math.max(0, prev - 1);
      if (n <= 0) {
        if (!localCoop) {
          setPhase("gameover"); // single player: game over immediately
        } else if (p2HealthRef.current <= 0) {
          setPhase("gameover"); // 2P: both dead = game over
        }
        // otherwise P1 becomes orb, P2 can revive
      }
      return n;
    });
  }, [isTraining, localCoop]);

  const handleP2Hit = useCallback(() => {
    if (!localCoop || isTraining) return;
    setP2Health(prev => {
      const n = Math.max(0, prev - 1);
      if (n <= 0 && healthRef.current <= 0) {
        setPhase("gameover"); // both dead = game over
      }
      return n;
    });
  }, [localCoop, isTraining]);

  const handleBossHpChange = useCallback((hp: number, max: number) => {
    if (level?.id === GUARD_LEVEL_ID) { progressRef.current = Math.min(99, 100 * (1 - hp / max)); setProgress(progressRef.current); }
    setBossHp(hp);
    setBossMaxHp(max);
  }, [level?.id]);

  const handleP1Revived = useCallback(() => {
    setHealth(1); // revive P1 with 1 heart
  }, []);

  // All hearts back when the Prison Guard starts phase 2
  const handleHeal = useCallback(() => { setHealth(3); setP2Health(3); }, []);

  const handleP2Revived = useCallback(() => {
    setP2Health(1); // revive P2 with 1 heart
  }, []);

  const victoryFiredRef = useRef(false);
  const handleVictory = useCallback(() => {
    if (victoryFiredRef.current) return;
    victoryFiredRef.current = true;
    setPhase("victory");
    audioEngine.current?.stop();
    let storyJustCompleted = false;
    if (mode==="story" && id) {
      markLevelBeaten(Number(id));
      storyJustCompleted = isStoryComplete();
    }
    confetti({ particleCount:140, spread:80, origin:{y:0.6}, colors:["#ff0055","#00ffff","#b400ff","#FFD700"] });
    const finalHealth = healthRef.current;
    const abilityUses  = abilityUseRef.current;
    const diff         = encodeURIComponent(level?.difficulty ?? "Normal");
    const isBoss       = level?.isBoss ? "true" : "false";
    if (storyJustCompleted) {
      setTimeout(() => setLocation("/credits"), 2600);
    } else {
      setTimeout(() => setLocation(`/results/${id}?score=${scoreRef.current}&mode=${mode}&win=true&health=${finalHealth}&abilityUses=${abilityUses}&difficulty=${diff}&isBoss=${isBoss}`), 2500);
    }
  }, [mode, id, level]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    if (next) { audioEngine.current?.stop(); }
    else if (phase==="playing") {
      audioEngine.current?.start();
      const node = audioEngine.current?.getAnalyser();
      if (node) setAnalyser(node);
    }
  }, [muted, phase]);

  // Try to unlock a character with tokens
  const tryUnlock = (char: Character) => {
    const result = tryUnlockChar(char.name);
    if (result==="bought") {
      setUnlockMsg(`${char.name} unlocked!`);
      setTokens(getTokens());
      setTimeout(() => setUnlockMsg(null), 2500);
    } else if (result==="broke") {
      setUnlockMsg(`Need ${CHAR_COSTS[char.name]??200} ◈ tokens`);
      setTimeout(() => setUnlockMsg(null), 2000);
    }
  };

  if (lvlLoad || charsLoad) {
    return <div className="fixed inset-0 flex items-center justify-center bg-black"><Loader2 className="w-12 h-12 text-cyan-400 animate-spin" /></div>;
  }
  if (!level) return null;

  const freeChars = (characters??[]).filter(c=>!c.isDlc);
  const dlcChars  = (characters??[]).filter(c=>c.isDlc);
  const cooldownPct = abilityInfo ? abilityInfo.cooldown/abilityInfo.cooldownMax : 0;

  return (
    <div className="fixed inset-0 bg-black overflow-hidden flex flex-col">

      {/* ── HUD ── */}
      <div className="absolute inset-x-0 top-0 z-50 pointer-events-none">
        <div className="flex items-start justify-between px-4 py-3 sm:px-6 sm:py-4">
          {/* Left: health bars */}
          <div className="flex flex-col gap-1">
            <div className="text-xs font-bold uppercase tracking-widest text-white/40 font-display truncate max-w-[180px]">
              {level.isBoss && <Skull className="inline w-3 h-3 mr-1 text-red-400" />}
              {level.isMiniBoss && <Swords className="inline w-3 h-3 mr-1 text-orange-400" />}
              {level.name}
            </div>
            <div className="flex gap-1.5">
              {[1,2,3].map(i=>(
                <Heart key={i} className={cn("w-6 h-6 transition-all duration-300",
                  i<=health?"fill-pink-500 text-pink-500 drop-shadow-[0_0_6px_#FF0055]":"text-white/10")} />
              ))}
            </div>
            {localCoop && (
              <div className="flex gap-1 mt-0.5">
                {[1,2,3].map(i=>(
                  <Heart key={i} className={cn("w-4 h-4 transition-all",
                    i<=p2Health?"fill-orange-400 text-orange-400":"text-white/10")} />
                ))}
                <span className="text-orange-400 text-[10px] font-bold ml-1 self-center">P2</span>
              </div>
            )}
            {isTraining && <div className="text-yellow-400 text-xs font-bold uppercase tracking-widest">● TRAINING</div>}
          </div>
          {/* Right: score + char + mute */}
          <div className="text-right flex flex-col items-end gap-1 pointer-events-auto">
            <div className="text-2xl sm:text-3xl font-black font-display text-white">{score.toLocaleString()}</div>
            <div className="flex items-center gap-2">
              <button data-testid="btn-toggle-mute" onClick={toggleMute} className="text-white/40 hover:text-white p-1">
                {muted?<VolumeX className="w-4 h-4"/>:<Volume2 className="w-4 h-4"/>}
              </button>
              <ShapeCanvas shape={selectedChar?.shape??"square"} size={22} color={color} />
              <span className="text-xs uppercase tracking-widest font-bold" style={{color}}>{selectedChar?.name}</span>
            </div>
          </div>
        </div>
        {/* Ability bar */}
        {phase==="playing" && abilityInfo && (
          <div className="px-4 sm:px-6">
            <div className="flex items-center gap-2 max-w-xs">
              <span className="text-xs font-bold uppercase tracking-widest w-24 truncate" style={{color}}>{abilityInfo.name}</span>
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-100"
                  style={{width:`${(1-cooldownPct)*100}%`,background:color,boxShadow:`0 0 8px ${color}`}} />
              </div>
              <span className="text-xs font-bold w-14 text-right" style={{color}}>
                {abilityInfo.isActive?"ACTIVE":cooldownPct<=0?"READY":""}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Audio visualizer */}
      <div className="absolute bottom-1.5 left-0 right-0 h-16 z-10 opacity-60 pointer-events-none px-4">
        <AudioVisualizer analyser={analyser} isPlaying={phase==="playing"} color={color} />
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/5 z-20">
        <motion.div className="h-full" style={{width:`${progress}%`,background:`linear-gradient(90deg,${color},#B400FF)`,boxShadow:`0 0 12px ${color}`}} />
      </div>

      {/* Game Canvas */}
      <div className="absolute inset-0">
        <GameCanvas
          onHit={handleHit}
          isPlaying={phase==="playing"}
          difficulty={level.difficulty}
          shape={selectedShape}
          isTraining={isTraining}
          onAbilityChange={handleAbilityChange}
          onAbilityUsed={handleAbilityUsed}
          playerCount={localCoop ? 2 : 1}
          p2Shape={p2Shape}
          onP2Hit={handleP2Hit}
          p1Health={health}
          p2Health={p2Health}
          onP1Revived={handleP1Revived}
          onP2Revived={handleP2Revived}
          onHeal={handleHeal}
          beatmap={level.beatmap as any}
          bpm={level.bpm}
          isBoss={!!(level.isBoss || level.isMiniBoss)}
          bossMaxHp={level.isBoss ? 300 : 150}
          onBossHpChange={handleBossHpChange}
          onBossDefeated={handleVictory}
          levelId={level.id}
          localStateRef={onlineMode ? localStateRef : undefined}
          remotePlayerRef={onlineMode ? remotePlayerRef : undefined}
        />
      </div>

      {localCoop && phase === "playing" && (
        <div className="absolute bottom-5 right-4 z-40 flex items-end gap-4 pointer-events-auto sm:bottom-7 sm:right-8">
          <div className="grid grid-cols-3 gap-1.5 w-32 h-32">
            <span /><P2Control code="ArrowUp" className="text-xl">▲</P2Control><span />
            <P2Control code="ArrowLeft" className="text-xl">◀</P2Control>
            <P2Control code="ArrowDown" className="text-xl">▼</P2Control>
            <P2Control code="ArrowRight" className="text-xl">▶</P2Control>
          </div>
          <div className="flex flex-col gap-2 items-center">
            <P2Control code="Enter" className="w-16 h-16 text-[10px]">DASH</P2Control>
            <P2Control code="Period" className="w-16 h-16 text-[10px]">⚡</P2Control>
            <span className="text-[9px] text-orange-400/70 font-black uppercase tracking-widest">P2</span>
          </div>
        </div>
      )}

      {/* ── Overlays ── */}
      <AnimatePresence>

        {/* Boss Intro */}
        {phase==="boss-intro" && (
          <motion.div key="boss-intro" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            className="absolute inset-0 z-50 flex items-center justify-center p-4"
            style={{background:"radial-gradient(ellipse at center,#1a000a 0%,#000 70%)"}}>
            <motion.div animate={{scale:[1,1.08,1],opacity:[0.3,0.6,0.3]}} transition={{repeat:Infinity,duration:1.6}}
              className="absolute w-80 h-80 rounded-full border-2 border-red-500/40" />
            <div className="relative text-center z-10 max-w-sm w-full">
              <motion.div animate={{rotate:[0,-4,4,-4,0]}} transition={{repeat:Infinity,duration:2}} className="flex justify-center mb-4">
                {level.isBoss?<Skull className="w-20 h-20 text-red-500 drop-shadow-[0_0_24px_#FF0000]"/>
                             :<Swords className="w-20 h-20 text-orange-400 drop-shadow-[0_0_20px_#FF8800]"/>}
              </motion.div>
              <motion.div animate={{opacity:[1,0.3,1]}} transition={{repeat:Infinity,duration:0.8}}
                className={cn("text-xs font-black uppercase tracking-[0.35em] mb-2",level.isBoss?"text-red-500":"text-orange-400")}>
                {level.isBoss?"⚠ BOSS ENCOUNTER ⚠":"⚠ MINI-BOSS ⚠"}
              </motion.div>
              <h1 className="text-4xl sm:text-5xl font-black uppercase text-white mb-1"
                style={{textShadow:level.isBoss?"0 0 30px #FF0055":"0 0 20px #FF8800"}}>{level.name}</h1>
              <p className="text-white/40 text-sm tracking-widest mb-1">by {level.artist}</p>
              <p className={cn("text-xs font-bold uppercase tracking-widest mb-5",level.isBoss?"text-red-400":"text-orange-400")}>
                {level.difficulty} · {level.bpm} BPM</p>
              <p className="text-white/25 text-sm italic mb-7 leading-relaxed">
                {level.id===GUARD_LEVEL_ID?"A mechanized prison guard is blocking the way out. Trick his cameras into shooting each other, then dash into his chip dome!":level.isBoss?"The final challenge awaits. Survive or face elimination."
                             :"A powerful opponent stands in your way. Stay sharp."}
              </p>
              <div className="flex gap-3">
                <NeonButton data-testid="btn-back-from-boss" variant="secondary"
                  onClick={()=>setLocation(`/levels?mode=${mode}${level.isDlc?"&dlc=true":""}`)}>
                  <ArrowLeft className="w-4 h-4"/> Back
                </NeonButton>
                <NeonButton data-testid="btn-accept-boss" variant="primary" className="flex-1"
                  onClick={()=>setPhase("select")}>Accept Challenge →</NeonButton>
              </div>
            </div>
          </motion.div>
        )}

        {/* Character Select */}
        {phase==="select" && (
          <motion.div key="select" initial={{opacity:0,scale:0.97}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.97}}
            className="fixed inset-0 z-50 flex items-start justify-center p-3 overflow-y-auto" style={{WebkitOverflowScrolling:"touch"}}>
            <div className="bg-black/95 border border-white/10 backdrop-blur-xl rounded-2xl p-4 sm:p-6 w-full max-w-lg my-3 flex-shrink-0">
              <div className="flex items-center gap-3 mb-1">
                <button data-testid="btn-back-from-select"
                  onClick={()=>level.isBoss||level.isMiniBoss?setPhase("boss-intro"):setLocation(`/levels?mode=${mode}${level.isDlc?"&dlc=true":""}`)}
                  className="text-white/40 hover:text-white transition-colors"><ArrowLeft className="w-5 h-5"/></button>
                <h1 className="text-xl font-black uppercase tracking-wider text-white">Choose Character</h1>
                <div className="ml-auto flex items-center gap-1 text-yellow-400 text-sm font-black">
                  <span>◈</span><span>{tokens.toLocaleString()}</span>
                </div>
              </div>
              <p className="text-white/30 text-xs mb-4 font-display tracking-wider pl-8">
                SHIFT=Dash (no cooldown) · SPACE=Ability (has cooldown)
              </p>

              {/* Unlock toast */}
              {unlockMsg && (
                <div className="mb-3 px-4 py-2 rounded-lg bg-yellow-500/15 border border-yellow-500/40 text-yellow-400 text-xs font-bold text-center">
                  {unlockMsg}
                </div>
              )}

              {/* Free characters */}
              <div className="mb-3">
                <div className="text-xs font-bold uppercase tracking-widest text-white/25 mb-2 pl-1">Free</div>
                <div className="grid grid-cols-2 gap-2">
                  {freeChars.map(c=>(
                    <CharCard key={c.id} char={c} selected={selectedChar?.id===c.id}
                      unlocked={isCharUnlocked(c.name)} tokens={tokens}
                      onSelect={()=>isCharUnlocked(c.name)?setSelectedChar(c):tryUnlock(c)} />
                  ))}
                </div>
              </div>

              {/* DLC characters */}
              {dlcChars.length>0 && (
                <div className="mb-4">
                  <div className="text-xs font-bold uppercase tracking-widest text-purple-400/60 mb-2 pl-1 flex items-center gap-1.5">
                    Bonus <span className="text-[9px] bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded px-1">DLC</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {dlcChars.map(c=>(
                      <CharCard key={c.id} char={c} selected={selectedChar?.id===c.id} compact
                        unlocked={isCharUnlocked(c.name)} tokens={tokens}
                        onSelect={()=>isCharUnlocked(c.name)?setSelectedChar(c):tryUnlock(c)} />
                    ))}
                  </div>
                </div>
              )}

              {/* Local Coop toggle */}
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2 text-sm text-white/50">
                  <Users className="w-4 h-4"/> Local Co-op
                </div>
                <button onClick={()=>{ setLocalCoop(v=>!v); if(onlineMode){setOnlineMode(false);disconnect();} }}
                  className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border transition-all",
                    localCoop?"border-cyan-400 text-cyan-400 bg-cyan-400/10":"border-white/15 text-white/30")}>
                  {localCoop?"ON":"OFF"}
                </button>
              </div>

              {/* Online Co-op */}
              <div className="mb-3 px-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-sm text-white/50">
                    <Wifi className="w-4 h-4"/> Online Co-op
                  </div>
                  <button disabled={!HAS_SERVER} onClick={()=>{ setOnlineMode(v=>!v); if(!onlineMode){setLocalCoop(false);} else {disconnect();} }}
                    className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border transition-all",
                      onlineMode?"border-green-400 text-green-400 bg-green-400/10":"border-white/15 text-white/30")}>
                    {!HAS_SERVER?"LATER":onlineMode?"ON":"OFF"}
                  </button>
                </div>

                {onlineMode && (
                  <div className="rounded-xl bg-green-500/5 border border-green-500/20 p-3 space-y-2">
                    {onlineStatus === "idle" && (
                      <div className="flex gap-2">
                        <NeonButton size="sm" variant="primary" className="flex-1 text-xs"
                          onClick={()=>createRoom(selectedShape, color, getProfile())}>
                          <Wifi className="w-3 h-3 mr-1"/> Create Room
                        </NeonButton>
                        <div className="flex gap-1 flex-1">
                          <input value={joinCodeInput} onChange={e=>setJoinCodeInput(e.target.value)}
                            maxLength={4} placeholder="Code"
                            className="flex-1 bg-white/5 border border-white/15 rounded-lg px-2 py-1 text-xs text-white font-black text-center tracking-widest focus:outline-none focus:border-green-400/50" />
                          <NeonButton size="sm" variant="secondary" className="text-xs"
                          onClick={()=>joinCodeInput.length===4&&joinRoom(joinCodeInput,selectedShape,color, getProfile())}>
                            <LogIn className="w-3 h-3"/>
                          </NeonButton>
                        </div>
                      </div>
                    )}

                    {onlineStatus === "creating" && (
                      <div className="text-green-400/60 text-xs text-center animate-pulse">Connecting...</div>
                    )}

                    {onlineStatus === "waiting" && roomCode && (
                      <div className="text-center">
                        <div className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Share this code</div>
                        <div className="text-3xl font-black text-green-400 tracking-[0.3em] font-mono mb-2">{roomCode}</div>
                        <button onClick={()=>navigator.clipboard?.writeText(roomCode)}
                          className="flex items-center gap-1 text-[10px] text-white/30 hover:text-white/60 mx-auto">
                          <Copy className="w-3 h-3"/> Copy
                        </button>
                        <div className="text-white/25 text-[10px] mt-1 animate-pulse">Waiting for opponent...</div>
                      </div>
                    )}

                    {onlineStatus === "joining" && (
                      <div className="text-green-400/60 text-xs text-center animate-pulse">Joining room...</div>
                    )}

                    {onlineStatus === "connected" && (
                      <div className="flex items-center gap-2 text-green-400 text-xs font-bold">
                        <Wifi className="w-3 h-3"/> Opponent connected!
                        {remoteInfo && <span className="text-white/40 font-normal">({remoteInfo.shape})</span>}
                      </div>
                    )}

                    {onlineStatus === "error" && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-red-400 text-xs">
                          <WifiOff className="w-3 h-3"/> {onlineError}
                        </div>
                        <button onClick={()=>{ disconnect(); }}
                          className="text-[10px] text-white/30 hover:text-white/60 underline">Reset</button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* P2 Character Selector (when coop is enabled) */}
              {localCoop && (
                <div className="mb-4 p-3 rounded-xl bg-orange-500/5 border border-orange-500/20">
                  <div className="text-xs font-bold uppercase tracking-widest text-orange-400/80 mb-2 flex items-center gap-2">
                    <Users className="w-3 h-3"/> P2 Character
                    <span className="text-white/25 font-normal normal-case tracking-normal">Arrows · Enter=Dash · .=Ability</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(characters??[]).map(c => {
                      const ccolor = charColor(c);
                      const isSelected = p2Char?.id === c.id;
                      return (
                        <button key={c.id} data-testid={`btn-p2-char-${c.id}`}
                          onClick={() => setP2Char(c)}
                          className={cn(
                            "relative p-2 rounded-xl border-2 text-center transition-all duration-150",
                            isSelected ? "border-orange-400 bg-orange-400/12" : "border-white/8 bg-white/2 hover:border-white/20"
                          )}>
                          <div className="flex justify-center mb-1">
                            <ShapeCanvas shape={c.shape} size={26} color={isSelected ? "#FF8800" : undefined} />
                          </div>
                          <div className="text-[9px] font-black uppercase tracking-wide truncate" style={{color: isSelected ? "#FF8800" : "rgba(255,255,255,0.35)"}}>
                            {c.name}
                          </div>
                          {isSelected && <span className="absolute top-1 right-1 text-[8px] text-orange-400">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-white/20 mt-2 text-center">
                    Touch each other in-game to revive when in orb form
                  </p>
                </div>
              )}

              <NeonButton data-testid="btn-continue-to-ready" onClick={()=>setPhase("ready")} size="lg" variant="primary" fullWidth className="text-lg">
                Continue →
              </NeonButton>
            </div>
          </motion.div>
        )}

        {/* Ready */}
        {phase==="ready" && (
          <motion.div key="ready" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            className="absolute inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-black/88 border border-white/10 backdrop-blur-xl rounded-2xl p-6 sm:p-10 w-full max-w-md text-center">
              <div className="flex justify-center mb-3">
                <ShapeCanvas shape={selectedChar?.shape??"square"} size={72} color={color} />
              </div>
              <div className="text-xs font-bold uppercase tracking-widest mb-1" style={{color}}>{selectedChar?.name}</div>
              <h1 className="text-4xl sm:text-5xl font-black italic text-white mb-1" style={{textShadow:`0 0 20px ${color}`}}>READY?</h1>
              <p className="text-white/40 text-sm tracking-wider mb-5">{level.name} · {level.difficulty} · {level.bpm} BPM</p>

              <div className="bg-white/5 rounded-xl p-4 mb-5 text-left space-y-2">
                <div className="text-xs text-white/30 uppercase tracking-widest mb-1">Controls — P1</div>
                {navigator.maxTouchPoints>0?(
                  <>
                    <div className="flex justify-between text-sm"><span className="text-white/50">Move</span><span className="text-white font-bold">Joystick</span></div>
                    <div className="flex justify-between text-sm"><span className="text-white/50">Dash</span><span className="text-white font-bold">DASH button</span></div>
                    <div className="flex justify-between text-sm"><span className="text-white/50">{ability.name}</span><span className="font-bold" style={{color}}>⚡ button</span></div>
                  </>
                ):(
                  <>
                    <div className="flex justify-between text-sm"><span className="text-white/50">Move</span><span className="text-white font-bold">WASD</span></div>
                    <div className="flex justify-between text-sm"><span className="text-white/50">Dash (no CD)</span><span className="text-white font-bold">SHIFT</span></div>
                    <div className="flex justify-between text-sm"><span className="text-white/50">{ability.name}</span><span className="font-bold" style={{color}}>SPACE</span></div>
                  </>
                )}
                {localCoop && <>
                  <div className="border-t border-white/10 pt-2 mt-2 text-xs text-white/30 uppercase tracking-widest">P2</div>
                  <div className="flex justify-between text-sm"><span className="text-white/50">Move</span><span className="text-white font-bold">Arrows</span></div>
                  <div className="flex justify-between text-sm"><span className="text-white/50">Dash</span><span className="text-white font-bold">Enter</span></div>
                  <div className="flex justify-between text-sm"><span className="text-white/50">Ability</span><span className="text-white font-bold">. (period)</span></div>
                </>}
                <div className="text-xs text-white/20 italic pt-1">{ability.desc}</div>
              </div>

              <div className="flex gap-3">
                <NeonButton data-testid="btn-change-shape" onClick={()=>setPhase("select")} variant="secondary" size="sm">← Char</NeonButton>
                <NeonButton data-testid="btn-start-playing" onClick={handleStart} variant="primary" className="flex-1 animate-pulse" tabIndex={-1}>GO!</NeonButton>
              </div>
            </div>
          </motion.div>
        )}

        {/* Game Over */}
        {phase==="gameover" && (
          <motion.div key="gameover" initial={{opacity:0,y:30}} animate={{opacity:1,y:0}}
            className="absolute inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-black/92 border border-red-500/40 backdrop-blur-xl rounded-2xl p-6 sm:p-10 w-full max-w-sm text-center">
              <h1 className="text-5xl sm:text-6xl font-black text-red-500 tracking-widest mb-2">GAME<br/>OVER</h1>
              <p className="text-white/40 tracking-wider mb-8">Score: {score.toLocaleString()}</p>
              <div className="flex gap-3">
                <NeonButton data-testid="btn-quit" variant="secondary"
                  onClick={()=>setLocation(`/levels?mode=${mode}${level.isDlc?"&dlc=true":""}`)} className="flex-1">Quit</NeonButton>
                <NeonButton data-testid="btn-retry" variant="primary" onClick={()=>setPhase(bossEncounter ? "boss-intro" : "select")} className="flex-1">Retry</NeonButton>
              </div>
            </div>
          </motion.div>
        )}

        {/* Victory */}
        {phase==="victory" && (
          <motion.div key="victory" initial={{opacity:0,scale:1.1}} animate={{opacity:1,scale:1}}
            className="absolute inset-0 z-50 flex items-center justify-center p-4">
            <div className="text-center">
              <h1 className="text-5xl sm:text-7xl font-black italic text-white mb-4"
                style={{textShadow:"0 0 30px #00FFFF, 0 0 60px #FF005580"}}>CLEAR!</h1>
              <p className="text-2xl font-display tracking-widest" style={{color}}>{score.toLocaleString()} pts</p>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

// ── Character card ─────────────────────────────────────────────────────────
function CharCard({ char, selected, onSelect, compact=false, unlocked, tokens }:
  { char:Character; selected:boolean; onSelect:()=>void; compact?:boolean; unlocked:boolean; tokens:number }) {
  const shape  = charShape(char);
  const color  = charColor(char);
  const cost   = CHAR_COSTS[char.name]??200;
  const canAfford = tokens >= cost;
  let stats:{speed?:number;dash?:number}={};
  try { stats=JSON.parse(char.stats); } catch {}

  if (compact) {
    return (
      <button data-testid={`btn-char-${char.id}`} onClick={onSelect}
        className="relative p-3 rounded-xl border-2 text-center transition-all duration-200"
        style={selected?{borderColor:color,background:`${color}14`,boxShadow:`0 0 16px ${color}28`}:{borderColor:"rgba(255,255,255,0.08)",background:"rgba(255,255,255,0.02)"}}>
        {!unlocked && <div className="absolute inset-0 rounded-xl bg-black/60 flex flex-col items-center justify-center gap-0.5 z-10">
          <Lock className="w-4 h-4 text-white/40"/>
          <span className={cn("text-[9px] font-black",canAfford?"text-yellow-400":"text-white/30")}>◈{cost}</span>
        </div>}
        {char.isDlc && <div className="absolute top-1 right-1 text-[8px] font-black text-purple-400 bg-purple-500/20 rounded px-1 z-20">DLC</div>}
        <div className="flex justify-center mb-1"><ShapeCanvas shape={char.shape} size={28} color={color}/></div>
        <div className="text-[10px] font-black uppercase tracking-wider truncate" style={{color}}>{char.name}</div>
      </button>
    );
  }

  return (
    <button data-testid={`btn-char-${char.id}`} onClick={onSelect}
      className="relative p-4 rounded-xl border-2 text-left transition-all duration-200"
      style={selected?{borderColor:color,background:`${color}12`,boxShadow:`0 0 20px ${color}28`}:{borderColor:"rgba(255,255,255,0.1)",background:"rgba(255,255,255,0.03)"}}>
      {!unlocked && <div className="absolute inset-0 rounded-xl bg-black/70 flex items-center justify-center gap-2 z-10 rounded-xl">
        <Lock className="w-5 h-5 text-white/50"/>
        <span className={cn("text-sm font-black",canAfford?"text-yellow-400":"text-white/40")}>
          {canAfford?"Tap to buy":"◈"+cost}
        </span>
      </div>}
      {selected && <span className="absolute top-2 right-2 text-xs font-black z-20" style={{color}}>✓</span>}
      <div className="flex items-center gap-2.5 mb-3">
        <ShapeCanvas shape={char.shape} size={36} color={color}/>
        <div>
          <div className="font-black text-sm uppercase tracking-wider" style={{color}}>{char.name}</div>
          <div className="text-[10px] text-white/40 uppercase tracking-widest">{ABILITY_INFO[shape]?.name}</div>
        </div>
        {!unlocked && <span className={cn("ml-auto text-xs font-black",canAfford?"text-yellow-400":"text-white/30")}>◈{cost}</span>}
      </div>
      <div className="space-y-1.5">
        {stats.speed!=null&&<StatBar label="Speed" value={stats.speed} color={color}/>}
        {stats.dash!=null&&<StatBar label="Power" value={stats.dash} color={color}/>}
      </div>
    </button>
  );
}
