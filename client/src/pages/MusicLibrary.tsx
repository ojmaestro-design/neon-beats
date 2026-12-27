import { Link, useLocation } from "wouter";
import { useLevels } from "@/hooks/use-game-data";
import { motion } from "framer-motion";
import { ArrowLeft, Play, Pause, Crown, Clock, Gauge, Skull, Swords, Star, Music, Disc } from "lucide-react";
import { cn } from "@/lib/utils";
import { isLevelBeaten } from "@/lib/storyProgress";
import { useEffect, useRef, useState } from "react";
import type { Level } from "@shared/schema";
import { AudioEngine, levelToStyle } from "@/lib/audioEngine";

// Module-level singleton so only one track plays at a time
let globalEngine: AudioEngine | null = null;
let globalPlayingId: number | null = null;
const globalListeners: Set<() => void> = new Set();

const DIFFICULTY_COLOR: Record<string, string> = {
  Easy: "text-emerald-400",
  Normal: "text-yellow-400",
  Hard: "text-orange-400",
  Hardcore: "text-red-400",
  Insane: "text-pink-500",
};

const SECTION_COLORS = {
  story: { border: "border-primary/30", badge: "bg-primary/20 text-primary", label: "Story Mode" },
  dlc:   { border: "border-yellow-500/30", badge: "bg-yellow-500/20 text-yellow-400", label: "DLC Expansion" },
  bonus: { border: "border-cyan-500/30", badge: "bg-cyan-500/20 text-cyan-400", label: "Bonus Chapter" },
};

function MiniWave({ level, playing }: { level: Level; playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef  = useRef<number>(0);
  const tickRef   = useRef(0);

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const W = c.width, H = c.height;
    const bars = 18;
    const col = level.isBoss ? "#FF4444" : level.isMiniBoss ? "#FF8800" : (level.storyOrder ?? 0) >= 200 ? "#00FFFF" : level.isDlc ? "#FFCC00" : "#FF0055";

    const draw = () => {
      tickRef.current++;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < bars; i++) {
        const base = 0.25 + Math.sin(i * 0.7) * 0.2 + Math.cos(i * 0.4) * 0.1;
        const anim = playing ? Math.sin(tickRef.current * 0.12 + i * 0.45) * 0.3 : 0;
        const h = (base + anim) * H;
        const x = (i / bars) * W;
        const bw = (W / bars) - 1;
        ctx.fillStyle = col;
        ctx.globalAlpha = playing ? 0.7 + anim * 0.4 : 0.35;
        ctx.fillRect(x, H - h, bw, h);
      }
      ctx.globalAlpha = 1;
      frameRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frameRef.current);
  }, [playing, level.id]);

  return <canvas ref={canvasRef} width={120} height={36} className="w-full h-full" />;
}

function useGlobalPlaying(levelId: number) {
  const [playing, setPlayingState] = useState(false);
  useEffect(() => {
    const listener = () => setPlayingState(globalPlayingId === levelId);
    globalListeners.add(listener);
    listener();
    return () => { globalListeners.delete(listener); };
  }, [levelId]);
  return playing;
}

function notifyListeners() {
  globalListeners.forEach(fn => fn());
}

function TrackCard({ level, idx, mode }: { level: Level; idx: number; mode: string }) {
  const playing = useGlobalPlaying(level.id);
  const beaten = isLevelBeaten(level.id);
  const isBonus = (level.storyOrder ?? 0) >= 200;
  const section = isBonus ? "bonus" : level.isDlc ? "dlc" : "story";
  const sc = SECTION_COLORS[section];

  const togglePlay = () => {
    if (globalPlayingId === level.id) {
      // Stop current
      globalEngine?.stop();
      globalPlayingId = null;
      notifyListeners();
    } else {
      // Stop previous
      if (globalEngine) { globalEngine.stop(); globalEngine.destroy(); globalEngine = null; }
      // Start new
      const engine = new AudioEngine();
      engine.prepare({ bpm: level.bpm, style: levelToStyle(level.bpm, level.difficulty, level.id), seed: level.id });
      engine.start();
      globalEngine = engine;
      globalPlayingId = level.id;
      notifyListeners();
    }
  };

  return (
    <motion.div
      data-testid={`card-track-${level.id}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.04 }}
      className={cn(
        "group flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 hover:bg-white/3",
        sc.border,
        "bg-black/40"
      )}
    >
      {/* Mini waveform / play button */}
      <div
        className="relative w-20 h-9 rounded-lg overflow-hidden shrink-0 cursor-pointer select-none"
        style={{ background: level.coverUrl }}
        onClick={togglePlay}
      >
        <div className="absolute inset-0"><MiniWave level={level} playing={playing} /></div>
        <div className={cn("absolute inset-0 flex items-center justify-center transition-opacity",
          playing ? "opacity-100" : "opacity-0 group-hover:opacity-80")}>
          <div className="w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
            {playing
              ? <Pause className="w-3 h-3 text-white" />
              : <Play className="w-3 h-3 text-white ml-0.5" />}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={cn("text-sm font-black uppercase tracking-wide truncate",
            level.isBoss ? "text-red-400" : level.isMiniBoss ? "text-orange-400" : isBonus ? "text-cyan-400" : "text-white")}>
            {level.name}
          </span>
          {level.isBoss && <span className="text-[9px] bg-red-900/50 text-red-400 border border-red-500/30 rounded px-1 shrink-0 flex items-center gap-0.5"><Skull className="w-2.5 h-2.5"/>BOSS</span>}
          {level.isMiniBoss && !level.isBoss && <span className="text-[9px] bg-orange-900/50 text-orange-400 border border-orange-500/30 rounded px-1 shrink-0"><Swords className="w-2.5 h-2.5 inline"/>MINI</span>}
          {beaten && <span className="text-[9px] text-green-400 shrink-0">✓</span>}
        </div>
        <div className="text-xs text-white/35 truncate">{level.artist}</div>
        <div className="flex items-center gap-3 mt-1 flex-wrap">
          <span className={cn("text-[10px] font-bold uppercase flex items-center gap-0.5", DIFFICULTY_COLOR[level.difficulty] ?? "text-white/40")}>
            <Gauge className="w-2.5 h-2.5"/>{level.difficulty}
          </span>
          <span className="text-[10px] text-white/30 flex items-center gap-0.5">
            <Clock className="w-2.5 h-2.5"/>{level.duration}s
          </span>
          <span className="text-[10px] text-white/30">{level.bpm} BPM</span>
          {level.chapter && <span className="text-[10px] text-white/20">Ch.{level.chapter}</span>}
        </div>
      </div>

      {/* Badge + Play */}
      <div className="flex flex-col items-end gap-2 shrink-0">
        <span className={cn("text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded", sc.badge)}>
          {isBonus ? <><Star className="w-2 h-2 inline mr-0.5"/>Bonus</> : level.isDlc ? <><Crown className="w-2 h-2 inline mr-0.5"/>DLC</> : "Story"}
        </span>
        <Link href={`/play/${level.id}?mode=${mode}`}>
          <button data-testid={`btn-play-track-${level.id}`}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all
              bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 hover:shadow-[0_0_12px_rgba(255,0,85,0.3)]">
            <Play className="w-3 h-3"/> Play
          </button>
        </Link>
      </div>
    </motion.div>
  );
}

export default function MusicLibrary() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const mode   = params.get("mode") || "story";

  const { data: levels = [], isLoading } = useLevels();

  const [filter, setFilter] = useState<"all"|"story"|"dlc"|"bonus">("all");
  const [search, setSearch] = useState("");

  const storyLevels = levels.filter(l => !l.isDlc && (l.storyOrder ?? 0) < 200).sort((a,b) => (a.storyOrder??999)-(b.storyOrder??999));
  const dlcLevels   = levels.filter(l => l.isDlc).sort((a,b) => (a.storyOrder??999)-(b.storyOrder??999));
  const bonusLevels = levels.filter(l => !l.isDlc && (l.storyOrder ?? 0) >= 200).sort((a,b) => (a.storyOrder??999)-(b.storyOrder??999));

  const allSorted = [...storyLevels, ...dlcLevels, ...bonusLevels];
  const filtered  = allSorted.filter(l => {
    const q = search.toLowerCase();
    const matchesSearch = !q || l.name.toLowerCase().includes(q) || l.artist.toLowerCase().includes(q) || l.difficulty.toLowerCase().includes(q);
    const isBonus = (l.storyOrder ?? 0) >= 200;
    const matchesCat =
      filter === "all" ||
      (filter === "story" && !l.isDlc && !isBonus) ||
      (filter === "dlc"   && l.isDlc) ||
      (filter === "bonus" && isBonus);
    return matchesSearch && matchesCat;
  });

  const total   = allSorted.length;
  const beaten  = allSorted.filter(l => isLevelBeaten(l.id)).length;
  const totalDur = Math.round(allSorted.reduce((s, l) => s + (l.duration ?? 0), 0) / 60);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-white/6 px-4 sm:px-8 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <button data-testid="btn-back-library"
            onClick={() => setLocation("/")}
            className="flex items-center gap-2 text-white/50 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/5">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Disc className="w-6 h-6 text-cyan-400 shrink-0" />
            <div>
              <h1 className="text-xl font-black uppercase tracking-wider text-white leading-none">Music Library</h1>
              <p className="text-[10px] text-white/30 font-display tracking-widest uppercase mt-0.5">
                {total} tracks · {beaten} beaten · ~{totalDur} min total
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
            {(["all","story","dlc","bonus"] as const).map(f => (
              <button key={f}
                data-testid={`btn-filter-${f}`}
                onClick={() => setFilter(f)}
                className={cn("px-2.5 py-1 rounded-lg border transition-all",
                  filter === f
                    ? "border-cyan-500/60 text-cyan-400 bg-cyan-500/10"
                    : "border-white/10 text-white/30 hover:border-white/25 hover:text-white/60"
                )}>
                {f === "all" ? "All" : f === "story" ? "Story" : f === "dlc" ? "DLC" : <><Star className="w-2.5 h-2.5 inline mb-0.5 mr-0.5"/>Bonus</>}
              </button>
            ))}
          </div>
        </div>
        {/* Search */}
        <div className="max-w-3xl mx-auto mt-3">
          <div className="relative">
            <Music className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
            <input
              data-testid="input-library-search"
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tracks, artists, difficulty…"
              className="w-full pl-9 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-white/25 focus:outline-none focus:border-cyan-500/50 focus:bg-white/7 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="border-b border-white/5 bg-black/30">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-3 flex items-center gap-6 text-xs text-white/30 overflow-x-auto">
          <span className="shrink-0">{storyLevels.length} story tracks</span>
          <span className="text-white/10">·</span>
          <span className="shrink-0 text-yellow-400/60">{dlcLevels.length} DLC tracks</span>
          <span className="text-white/10">·</span>
          <span className="shrink-0 text-cyan-400/60">{bonusLevels.length} bonus tracks</span>
          <span className="text-white/10">·</span>
          <span className="shrink-0">{beaten}/{total} cleared</span>
        </div>
      </div>

      {/* Track list */}
      <div className="flex-1 p-4 sm:p-8">
        <div className="max-w-3xl mx-auto">
          {isLoading ? (
            <div className="text-center py-32 text-primary animate-pulse font-display tracking-widest">LOADING LIBRARY…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-32 text-white/20 font-display tracking-widest uppercase">No tracks found</div>
          ) : (
            <div className="space-y-2">
              {filtered.map((level, i) => (
                <TrackCard key={level.id} level={level} idx={i} mode={mode} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
