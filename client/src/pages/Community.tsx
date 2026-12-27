import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, Play, Pencil, Users, Clock, Gauge, Star } from "lucide-react";
import { NeonButton } from "@/components/NeonButton";
import { cn } from "@/lib/utils";
import type { Level } from "@shared/schema";
import type { BeatObstacle } from "@shared/schema";
import { isBuildModeUnlocked } from "@/lib/storyProgress";
import { useEffect } from "react";

const DIFF_COLOR: Record<string, string> = {
  Easy: "text-emerald-400",
  Normal: "text-yellow-400",
  Hard: "text-orange-400",
  Hardcore: "text-red-400",
  Insane: "text-pink-500",
};

function obstacleCount(level: Level): number {
  if (!level.beatmap) return 0;
  return (level.beatmap as BeatObstacle[]).length;
}

export default function Community() {
  const [, setLocation] = useLocation();

  // Build Mode gate — redirect if story not complete
  useEffect(() => {
    if (!isBuildModeUnlocked()) {
      setLocation("/");
    }
  }, [setLocation]);

  const { data: levels, isLoading } = useQuery<Level[]>({
    queryKey: ["/api/community"],
    queryFn: async () => {
      const res = await fetch("/api/community", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load community levels");
      return res.json();
    },
  });

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-white/5 px-4 sm:px-8 py-4">
        <div className="flex items-center gap-4 max-w-6xl mx-auto">
          <Link href="/">
            <button
              data-testid="btn-community-back"
              className="text-white/40 hover:text-white transition-colors p-2"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Community Levels
            </h1>
            <p className="text-xs text-white/30 font-display tracking-wider">
              {levels?.length ?? "..."} player-made tracks
            </p>
          </div>
          <NeonButton
            data-testid="btn-create-level"
            variant="primary"
            size="sm"
            onClick={() => setLocation("/editor")}
          >
            <Pencil className="w-3.5 h-3.5 mr-1 inline" />
            Create
          </NeonButton>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-32">
              <div className="text-2xl animate-pulse text-primary font-display tracking-widest">
                LOADING COMMUNITY...
              </div>
            </div>
          )}

          {!isLoading && (!levels || levels.length === 0) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center py-32 text-center space-y-6"
            >
              <div className="text-6xl opacity-20">✦</div>
              <h2 className="text-2xl font-black text-white/40 uppercase tracking-wider">
                No community levels yet
              </h2>
              <p className="text-white/30 text-sm max-w-sm">
                Be the first to create and share a level! Beat all 5 Story Mode levels to unlock the editor.
              </p>
              <NeonButton
                variant="primary"
                onClick={() => setLocation("/editor")}
                data-testid="btn-create-first-level"
              >
                <Pencil className="w-4 h-4 mr-2 inline" />
                Create a Level
              </NeonButton>
            </motion.div>
          )}

          {levels && levels.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {levels.map((level, index) => (
                <motion.div
                  key={level.id}
                  data-testid={`card-community-${level.id}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06 }}
                >
                  <div className="rounded-xl overflow-hidden border border-primary/20 hover:border-primary/60 hover:shadow-[0_0_30px_rgba(255,0,85,0.15)] hover:scale-[1.02] transition-all duration-300 bg-black/40 group">
                    {/* Cover gradient */}
                    <div
                      className="h-28 relative overflow-hidden"
                      style={{ background: level.coverUrl || "linear-gradient(135deg, #111, #333)" }}
                    >
                      {/* Visualizer bars */}
                      <div className="absolute inset-0 flex items-end justify-center gap-1 pb-3 opacity-40 group-hover:opacity-70 transition-opacity">
                        {Array.from({ length: 16 }).map((_, i) => (
                          <div
                            key={i}
                            className="w-1.5 rounded-t-sm bg-white"
                            style={{ height: `${15 + Math.sin(i * 1.1) * 40 + Math.cos(i * 0.7) * 20}%` }}
                          />
                        ))}
                      </div>
                      <div className="absolute top-3 left-3 bg-primary/80 text-white text-xs font-bold uppercase tracking-widest px-2 py-0.5 rounded flex items-center gap-1">
                        <Star className="w-3 h-3" /> Community
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-4">
                      <h3 className="text-base font-black uppercase tracking-wider text-white truncate mb-0.5">
                        {level.name}
                      </h3>
                      <p className="text-xs text-white/40 mb-3">
                        by <span className="text-white/60 font-bold">{level.createdBy || level.artist}</span>
                      </p>

                      <div className="flex items-center gap-3 text-xs mb-4">
                        <span className={cn("font-bold flex items-center gap-1", DIFF_COLOR[level.difficulty] || "text-white/60")}>
                          <Gauge className="w-3 h-3" /> {level.difficulty}
                        </span>
                        <span className="text-white/30">·</span>
                        <span className="text-white/50">{level.bpm} BPM</span>
                        <span className="text-white/30">·</span>
                        <span className="text-white/50 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {level.duration}s
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs text-white/30">
                          {obstacleCount(level)} obstacles
                        </span>
                        <Link href={`/play/${level.id}?mode=party`}>
                          <button
                            data-testid={`btn-play-community-${level.id}`}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30 text-xs font-black uppercase tracking-widest transition-all"
                          >
                            <Play className="w-3.5 h-3.5" /> Play
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
