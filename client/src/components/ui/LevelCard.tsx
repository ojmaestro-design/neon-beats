import { motion } from "framer-motion";
import { Level } from "@shared/schema";
import { Play, Music } from "lucide-react";
import { cn } from "@/lib/utils";

interface LevelCardProps {
  level: Level;
  onSelect: (level: Level) => void;
  index: number;
}

export function LevelCard({ level, onSelect, index }: LevelCardProps) {
  const isDlc = level.isDlc;
  const colorClass = isDlc ? "text-accent border-accent" : "text-secondary border-secondary";
  const bgClass = isDlc ? "hover:shadow-[0_0_30px_rgba(255,215,0,0.2)]" : "hover:shadow-[0_0_30px_rgba(0,240,255,0.2)]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      onClick={() => onSelect(level)}
      className={cn(
        "group relative h-64 cursor-pointer overflow-hidden rounded-xl border-2 transition-all duration-300",
        isDlc ? "border-accent/30 hover:border-accent" : "border-secondary/30 hover:border-secondary",
        bgClass,
        "bg-black/40 backdrop-blur-sm"
      )}
    >
      {/* Background Visual */}
      <div className={cn(
        "absolute inset-0 bg-gradient-to-br opacity-20 transition-opacity group-hover:opacity-40",
        isDlc ? "from-accent via-transparent to-transparent" : "from-secondary via-transparent to-transparent"
      )} />
      
      {/* Abstract Shape Overlay */}
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/5 blur-3xl group-hover:bg-white/10" />

      {/* Content */}
      <div className="relative flex h-full flex-col justify-between p-6">
        <div>
          <div className="flex items-start justify-between">
            {isDlc && (
              <span className="mb-2 inline-block rounded bg-accent px-2 py-0.5 font-mono text-xs font-bold text-black shadow-[0_0_10px_rgba(255,215,0,0.5)]">
                DLC EXPANSION
              </span>
            )}
            <Music className={cn("h-6 w-6 opacity-50", colorClass)} />
          </div>
          <h3 className="mt-2 font-display text-2xl font-bold leading-none tracking-wider text-white">
            {level.name}
          </h3>
          <p className="mt-1 font-body text-sm text-muted-foreground uppercase tracking-widest">
            {level.artist}
          </p>
        </div>

        <div className="flex items-end justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">BPM</span>
              <span className={cn("font-mono text-xl font-bold", colorClass)}>{level.bpm}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">DIFFICULTY</span>
              <span className="font-display text-sm font-bold text-white">{level.difficulty}</span>
            </div>
          </div>

          <motion.div
            whileHover={{ scale: 1.1 }}
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-full border-2 bg-black/50 backdrop-blur shadow-lg",
              colorClass
            )}
          >
            <Play className="ml-1 h-5 w-5 fill-current" />
          </motion.div>
        </div>
      </div>

      {/* Hover Scanline */}
      <div className="absolute inset-0 translate-y-full bg-gradient-to-b from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-y-[-200%]" />
    </motion.div>
  );
}
