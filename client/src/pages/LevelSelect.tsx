import { Link } from "wouter";
import { useLevels } from "@/hooks/use-game-data";
import { motion } from "framer-motion";
import { ArrowLeft, Play, Lock, Crown, Clock, Gauge, ShieldCheck, Skull, Swords, Star, Trophy } from "lucide-react";
import { NeonButton } from "@/components/NeonButton";
import { cn } from "@/lib/utils";
import { isLevelBeaten, isCreatorMode, isAllChallengesBeaten } from "@/lib/storyProgress";
import { useState, useEffect } from "react";

const DIFFICULTY_COLOR: Record<string, string> = {
  Easy: "text-emerald-400",
  Normal: "text-yellow-400",
  Hard: "text-orange-400",
  Hardcore: "text-red-400",
  Insane: "text-pink-500",
};

export default function LevelSelect() {
  const params  = new URLSearchParams(window.location.search);
  const mode    = params.get("mode") || "story";
  const showDlc = params.get("dlc") === "true";

  const { data: levels, isLoading } = useLevels();
  const [creator,      setCreator]      = useState(false);
  const [bonusUnlocked, setBonusUnlocked] = useState(false);

  useEffect(() => {
    setCreator(isCreatorMode());
    setBonusUnlocked(isAllChallengesBeaten());
  }, []);

  // Bonus levels: storyOrder >= 200, not DLC
  const bonusLevels = (levels || [])
    .filter(l => !l.isDlc && (l.storyOrder ?? 0) >= 200)
    .sort((a, b) => (a.storyOrder ?? 999) - (b.storyOrder ?? 999));

  // Regular levels
  const filteredLevels = (levels || [])
    .filter(l => showDlc ? l.isDlc : (!l.isDlc && (l.storyOrder ?? 0) < 200))
    .sort((a, b) => (a.storyOrder ?? 999) - (b.storyOrder ?? 999));

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/90 backdrop-blur border-b border-white/5 px-4 sm:px-8 py-4">
        <div className="flex items-center gap-4 max-w-6xl mx-auto">
          <Link href="/">
            <button data-testid="btn-back-to-home"
              className="flex items-center gap-2 text-white/60 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/5">
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-bold uppercase tracking-wider">Home</span>
            </button>
          </Link>

          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-white">
              {showDlc ? (
                <span className="flex items-center gap-2 text-yellow-400">
                  <Crown className="w-6 h-6" /> DLC Expansion
                </span>
              ) : "Select Track"}
            </h1>
            <p className="text-xs text-white/30 font-display tracking-widest uppercase mt-0.5">
              {mode} mode · {filteredLevels.length} tracks
              {!showDlc && bonusUnlocked && bonusLevels.length > 0 && (
                <span className="ml-2 text-yellow-400/70">+ {bonusLevels.length} bonus</span>
              )}
              {creator && (
                <span className="ml-2 text-yellow-500/70 flex items-center gap-1 inline-flex">
                  <ShieldCheck className="w-3 h-3" /> Creator
                </span>
              )}
            </p>
          </div>

          {!showDlc && (
            <Link href={`/levels?mode=${mode}&dlc=true`}>
              <button data-testid="btn-view-dlc"
                className="flex items-center gap-1.5 text-yellow-500 text-xs font-bold uppercase tracking-widest border border-yellow-500/30 rounded-lg px-3 py-2 hover:bg-yellow-500/10 transition-colors">
                <Crown className="w-4 h-4" /> DLC
              </button>
            </Link>
          )}
        </div>
      </div>

      {/* DLC welcome banner */}
      {showDlc && (
        <div className="bg-yellow-500/8 border-b border-yellow-500/15 px-4 sm:px-8 py-3">
          <div className="max-w-6xl mx-auto flex items-center gap-3 text-yellow-400/70 text-sm">
            <Crown className="w-4 h-4 shrink-0" />
            <span>DLC Expansion — extra tracks with harder challenges. All free to play!</span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 p-4 sm:p-8">
        <div className="max-w-6xl mx-auto space-y-10">
          {isLoading ? (
            <div className="flex items-center justify-center py-32">
              <div className="text-2xl animate-pulse text-primary font-display tracking-widest">LOADING DATA...</div>
            </div>
          ) : filteredLevels.length === 0 ? (
            <div className="text-center py-32 text-white/30 font-display tracking-widest uppercase">
              No tracks found
            </div>
          ) : (
            <LevelGrid levels={filteredLevels} mode={mode} showDlc={showDlc} creator={creator} />
          )}

          {/* ── Bonus Chapter (story mode only, not DLC) ── */}
          {!showDlc && !isLoading && bonusLevels.length > 0 && (
            <BonusChapterSection
              levels={bonusLevels}
              mode={mode}
              unlocked={bonusUnlocked}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Level grid ─────────────────────────────────────────────────────────────
function LevelGrid({ levels: lvls, mode, showDlc, creator }: {
  levels: ReturnType<typeof useLevels>["data"] extends (infer T)[] | undefined ? T[] : never;
  mode: string; showDlc: boolean; creator: boolean;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
      {lvls.map((level, index) => {
        const beaten    = isLevelBeaten(level.id);
        const prevLevel = index > 0 ? lvls[index - 1] : null;
        const prevBeaten = prevLevel ? isLevelBeaten(prevLevel.id) : true;
        const storyLocked = !showDlc && mode === "story" && index > 0 && !prevBeaten;
        const isBoss = level.isBoss;
        const isMini = level.isMiniBoss;

        return (
          <motion.div key={level.id} data-testid={`card-level-${level.id}`}
            initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}
            transition={{ delay: index * 0.07 }}>
            <LevelCard level={level} storyLocked={storyLocked} beaten={beaten}
              isBoss={!!isBoss} isMini={!!isMini} mode={mode} creator={creator} showDlc={showDlc} />
          </motion.div>
        );
      })}
    </div>
  );
}

// ── Bonus Chapter section ──────────────────────────────────────────────────
function BonusChapterSection({ levels: bonusLvls, mode, unlocked }: {
  levels: ReturnType<typeof useLevels>["data"] extends (infer T)[] | undefined ? T[] : never;
  mode: string; unlocked: boolean;
}) {
  const [hue, setHue] = useState(0);
  useEffect(() => {
    if (!unlocked) return;
    const iv = setInterval(() => setHue(h => (h + 1) % 360), 50);
    return () => clearInterval(iv);
  }, [unlocked]);

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        <div className="flex items-center gap-2 px-4">
          {unlocked
            ? <Star className="w-5 h-5 text-yellow-400" style={{ filter:`drop-shadow(0 0 8px hsl(${hue},100%,60%))` }} />
            : <Lock className="w-5 h-5 text-white/20" />}
          <span className={cn("text-sm font-black uppercase tracking-[0.2em]",
            unlocked ? "text-yellow-400" : "text-white/20")}
            style={unlocked ? { textShadow:`0 0 16px hsl(${hue},100%,60%)` } : {}}>
            Bonus Chapter
          </span>
          {unlocked && <span className="text-[10px] font-bold uppercase tracking-widest text-yellow-400/60 bg-yellow-500/15 border border-yellow-500/20 rounded px-1.5">Ch.10</span>}
        </div>
        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-white/15 to-transparent" />
      </div>

      {/* Locked gate */}
      {!unlocked && (
        <motion.div
          initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
          className="rounded-2xl border-2 border-dashed border-white/10 p-10 text-center"
        >
          <Trophy className="w-12 h-12 text-white/15 mx-auto mb-4" />
          <h3 className="text-lg font-black uppercase tracking-widest text-white/30 mb-2">Challenge Locked</h3>
          <p className="text-white/20 text-sm max-w-xs mx-auto">
            Complete all 6 Challenges to unlock the Bonus Chapter — 4 brutal new tracks including the true final boss
          </p>
          <Link href="/challenges">
            <button className="mt-5 px-5 py-2 rounded-lg border border-white/15 text-white/30 hover:text-white hover:border-white/30 text-xs font-bold uppercase tracking-widest transition-all">
              View Challenges →
            </button>
          </Link>
        </motion.div>
      )}

      {/* Unlocked grid */}
      {unlocked && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {bonusLvls.map((level, index) => (
            <motion.div key={level.id} data-testid={`card-level-${level.id}`}
              initial={{ opacity:0, scale:0.95 }} animate={{ opacity:1, scale:1 }}
              transition={{ delay: index * 0.1 }}
              style={{ filter:`drop-shadow(0 0 12px hsl(${(hue + index*40)%360},80%,40%,0.3))` }}>
              <LevelCard level={level} storyLocked={false}
                beaten={isLevelBeaten(level.id)}
                isBoss={!!level.isBoss} isMini={!!level.isMiniBoss}
                mode={mode} creator={false} showDlc={false} isBonus />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Individual level card ──────────────────────────────────────────────────
type LevelType = NonNullable<ReturnType<typeof useLevels>["data"]>[number];

function LevelCard({
  level, storyLocked, beaten, isBoss, isMini, mode, creator, showDlc, isBonus = false
}: {
  level: LevelType; storyLocked: boolean; beaten: boolean;
  isBoss: boolean; isMini: boolean;
  mode: string; creator: boolean; showDlc: boolean; isBonus?: boolean;
}) {
  return (
    <div className={cn(
      "relative rounded-xl overflow-hidden border transition-all duration-300 group",
      storyLocked
        ? "border-white/5 opacity-50"
        : isBoss && isBonus
        ? "border-yellow-400/60 hover:border-yellow-300 hover:shadow-[0_0_50px_rgba(255,215,0,0.4)]"
        : isBoss
        ? "border-red-500/50 hover:border-red-400 hover:shadow-[0_0_40px_rgba(239,68,68,0.35)]"
        : isMini
        ? "border-orange-500/40 hover:border-orange-400 hover:shadow-[0_0_30px_rgba(249,115,22,0.3)]"
        : isBonus
        ? "border-cyan-500/30 hover:border-cyan-400 hover:shadow-[0_0_30px_rgba(0,255,255,0.25)]"
        : level.isDlc
        ? "border-yellow-500/30 hover:border-yellow-500 hover:shadow-[0_0_30px_rgba(234,179,8,0.2)]"
        : "border-white/10 hover:border-primary hover:shadow-[0_0_30px_rgba(255,0,85,0.2)]",
      !storyLocked && "hover:scale-[1.02]"
    )}>
      {/* Cover thumbnail */}
      <div className="aspect-video relative overflow-hidden" style={{ background: level.coverUrl || "#0a0020" }}>
        {/* Waveform decoration */}
        <div className="absolute inset-0 flex items-end justify-center gap-1 pb-4 opacity-30 group-hover:opacity-60 transition-opacity">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="w-2 rounded-t-sm" style={{
              height:`${20 + Math.sin(i*0.8)*30 + Math.cos(i*0.5)*20}%`,
              background: isBoss && isBonus ? "#FFD700" : isBoss ? "#FF4444" : isMini ? "#FF8800" : isBonus ? "#00FFFF" : level.isDlc ? "#FFCC00" : "#FF0055",
            }} />
          ))}
        </div>

        {/* Badges */}
        {isBoss && (
          <div className={cn("absolute top-3 left-3 flex items-center gap-1.5 text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded",
            isBonus ? "bg-yellow-500/90 text-black shadow-[0_0_16px_rgba(255,215,0,0.6)]" : "bg-red-600/90 text-white shadow-[0_0_12px_rgba(239,68,68,0.5)]")}>
            <Skull className="w-3.5 h-3.5" /> {isBonus ? "Final Boss" : "Boss"}
          </div>
        )}
        {isMini && !isBoss && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-orange-600/90 text-white text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded">
            <Swords className="w-3.5 h-3.5" /> Mini-Boss
          </div>
        )}
        {isBonus && !isBoss && !isMini && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-cyan-500/80 text-black text-xs font-bold uppercase tracking-widest px-2 py-1 rounded">
            <Star className="w-3 h-3" /> Bonus
          </div>
        )}
        {level.isDlc && (
          <div className="absolute top-3 right-3 bg-yellow-500/90 text-black text-xs font-bold uppercase tracking-widest px-2 py-1 rounded flex items-center gap-1">
            {creator ? <><ShieldCheck className="w-3 h-3" /> Creator</> : <><Crown className="w-3 h-3" /> DLC</>}
          </div>
        )}
        {beaten && !storyLocked && (
          <div className="absolute bottom-3 right-3 w-6 h-6 rounded-full bg-green-500/80 flex items-center justify-center text-white text-xs font-bold">✓</div>
        )}
      </div>

      {/* Info panel */}
      <div className="p-4 bg-black/80">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <h3 className={cn(
              "text-base font-black uppercase tracking-wider truncate",
              isBoss && isBonus ? "text-yellow-400" : isBoss ? "text-red-400" : isMini ? "text-orange-400" : isBonus ? "text-cyan-400" : "text-white"
            )}>
              {level.name}
            </h3>
            <p className="text-xs text-white/50 font-display truncate">{level.artist}</p>
          </div>
          {level.chapter && (
            <span className={cn("text-[10px] font-display tracking-widest uppercase shrink-0",
              level.chapter === 10 ? "text-yellow-400/50" : "text-white/25")}>
              Ch.{level.chapter}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs mb-4 flex-wrap">
          <span className={cn("font-bold uppercase tracking-wider flex items-center gap-1", DIFFICULTY_COLOR[level.difficulty] || "text-white/60")}>
            <Gauge className="w-3 h-3" /> {level.difficulty}
          </span>
          <span className="text-white/30">·</span>
          <span className="text-white/50 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {level.duration}s
          </span>
          <span className="text-white/30">·</span>
          <span className="text-white/50">{level.bpm} BPM</span>
        </div>

        {storyLocked ? (
          <div className="flex items-center gap-2 text-white/30 text-xs">
            <Lock className="w-4 h-4" />
            <span className="font-display tracking-wider uppercase">Complete previous track first</span>
          </div>
        ) : (
          <Link href={`/play/${level.id}?mode=${mode}`}>
            <button data-testid={`btn-play-level-${level.id}`}
              className={cn(
                "w-full py-3 rounded-lg font-black uppercase tracking-widest text-sm transition-all duration-200 flex items-center justify-center gap-2",
                isBoss && isBonus
                  ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/50 hover:bg-yellow-500/30 hover:shadow-[0_0_20px_rgba(255,215,0,0.4)]"
                  : isBoss
                  ? "bg-red-900/30 text-red-400 border border-red-500/40 hover:bg-red-900/50 hover:shadow-[0_0_15px_rgba(239,68,68,0.4)]"
                  : isMini
                  ? "bg-orange-900/30 text-orange-400 border border-orange-500/40 hover:bg-orange-900/50 hover:shadow-[0_0_15px_rgba(249,115,22,0.4)]"
                  : isBonus
                  ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/35 hover:bg-cyan-500/25 hover:shadow-[0_0_15px_rgba(0,255,255,0.3)]"
                  : level.isDlc
                  ? "bg-yellow-500/20 text-yellow-500 border border-yellow-500/40 hover:bg-yellow-500/30 hover:shadow-[0_0_15px_rgba(234,179,8,0.3)]"
                  : "bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30 hover:shadow-[0_0_15px_rgba(255,0,85,0.3)]"
              )}>
              {isBoss && isBonus ? <><Skull className="w-4 h-4" /> Final Challenge</>
               : isBoss            ? <><Skull className="w-4 h-4" /> Challenge Boss</>
               : <><Play className="w-4 h-4" /> Play</>}
            </button>
          </Link>
        )}
      </div>
    </div>
  );
}
