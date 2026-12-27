import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NeonButton } from "@/components/NeonButton";
import { motion } from "framer-motion";
import { ArrowLeft, Play, Upload, RotateCcw, Info } from "lucide-react";
import { insertCustomLevelSchema, type BeatObstacle } from "@shared/schema";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { isBuildModeUnlocked } from "@/lib/storyProgress";

// ── Types ─────────────────────────────────────────────────────────────────
type ObstacleType = "beam" | "pulse" | "laser";

interface GridCell {
  beat: number;
  type: ObstacleType;
}

interface CellObstacle extends BeatObstacle {
  color: string; // UI only
}

// ── Helpers ───────────────────────────────────────────────────────────────
const TYPE_COLOR: Record<ObstacleType, string> = {
  beam:  "#FF0055",
  pulse: "#B400FF",
  laser: "#FF8800",
};

const TYPE_LABEL: Record<ObstacleType, string> = {
  beam:  "BEAM",
  pulse: "PULSE",
  laser: "LASER",
};

const TYPES: ObstacleType[] = ["beam", "pulse", "laser"];

// Auto-generate reasonable positions based on beat index
function autoPosition(type: ObstacleType, beat: number, totalBeats: number): Omit<BeatObstacle, "type" | "beat"> {
  const thirds = [0.2, 0.5, 0.8];
  const sector = beat % 3;
  if (type === "beam") {
    return { x: thirds[sector], y: 0 };
  }
  if (type === "pulse") {
    const xs = [0.25, 0.5, 0.75, 0.5];
    const ys = [0.5, 0.3, 0.5, 0.7];
    return { x: xs[beat % 4], y: ys[beat % 4] };
  }
  // laser
  const angles = [30, -30, 60, -60, 45, -45];
  return { x: beat % 2 === 0 ? 0 : 1, y: thirds[sector], angle: angles[beat % 6] };
}

// ── Mini Canvas Preview ───────────────────────────────────────────────────
function MiniPreview({ obstacles, previewBeat, bpm }: { obstacles: CellObstacle[]; previewBeat: number; bpm: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const W = c.width, H = c.height;

    ctx.fillStyle = "#0a0a14";
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = "rgba(0,240,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Highlight active beat obstacles
    const active = obstacles.filter(o => o.beat === previewBeat);
    const nearby = obstacles.filter(o => Math.abs(o.beat - previewBeat) <= 2);

    nearby.forEach(obs => {
      const isActive = obs.beat === previewBeat;
      const alpha = isActive ? 1 : 0.25;
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = isActive ? 20 : 5;
      ctx.shadowColor = obs.color;

      if (obs.type === "beam") {
        const bx = obs.x * W;
        ctx.fillStyle = obs.color;
        ctx.fillRect(bx - 15, 0, 30, H);
      } else if (obs.type === "pulse") {
        ctx.beginPath();
        ctx.arc(obs.x * W, obs.y * H, isActive ? 30 : 10, 0, Math.PI * 2);
        ctx.strokeStyle = obs.color;
        ctx.lineWidth = 4;
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(obs.x * W, obs.y * H);
        ctx.rotate(((obs.angle || 45) * Math.PI) / 180);
        ctx.fillStyle = obs.color;
        ctx.fillRect(-15, -H, 30, H * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    });

    // Player placeholder
    ctx.fillStyle = "#00FFFF";
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#00FFFF";
    ctx.fillRect(W / 2 - 10, H / 2 - 10, 20, 20);
    ctx.shadowBlur = 0;
  }, [obstacles, previewBeat]);

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={160}
      className="rounded-lg border border-white/10 w-full"
    />
  );
}

// ── Main Level Editor ─────────────────────────────────────────────────────
export default function LevelEditor() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Build Mode gate — redirect if story not complete
  useEffect(() => {
    if (!isBuildModeUnlocked()) {
      setLocation("/");
    }
  }, [setLocation]);

  const [name, setName] = useState("My Awesome Level");
  const [createdBy, setCreatedBy] = useState("Player");
  const [bpm, setBpm] = useState(140);
  const [difficulty, setDifficulty] = useState<"Easy" | "Normal" | "Hard" | "Hardcore" | "Insane">("Normal");
  const [duration, setDuration] = useState(60);
  const [bar, setBar] = useState(0); // current bar (16 beats each)

  // obstacles: Map<"beat-type", BeatObstacle>
  const [placedObstacles, setPlacedObstacles] = useState<Map<string, CellObstacle>>(new Map());
  const [previewBeat, setPreviewBeat] = useState(0);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const previewRef = useRef<ReturnType<typeof setInterval>>();

  const totalBeats = Math.floor((duration * bpm) / 60);
  const totalBars = Math.ceil(totalBeats / 16);
  const visibleBeats = Array.from({ length: 16 }, (_, i) => bar * 16 + i).filter(b => b < totalBeats);

  const cellKey = (beat: number, type: ObstacleType) => `${beat}-${type}`;

  const toggleCell = useCallback((beat: number, type: ObstacleType) => {
    const key = cellKey(beat, type);
    setPlacedObstacles(prev => {
      const next = new Map(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        const pos = autoPosition(type, beat, totalBeats);
        next.set(key, {
          type, beat, ...pos,
          color: TYPE_COLOR[type],
        });
      }
      return next;
    });
  }, [totalBeats]);

  // Preview playback
  const startPreview = () => {
    if (isPreviewing) {
      clearInterval(previewRef.current);
      setIsPreviewing(false);
      setPreviewBeat(0);
      return;
    }
    setIsPreviewing(true);
    setPreviewBeat(0);
    let beat = 0;
    const stepMs = (60 / bpm) * 1000;
    previewRef.current = setInterval(() => {
      beat++;
      setPreviewBeat(beat);
      // Auto-scroll bar
      setBar(Math.floor(beat / 16));
      if (beat >= totalBeats) {
        clearInterval(previewRef.current);
        setIsPreviewing(false);
        setPreviewBeat(0);
        setBar(0);
      }
    }, stepMs);
  };

  useEffect(() => {
    return () => clearInterval(previewRef.current);
  }, []);

  const publish = useMutation({
    mutationFn: async () => {
      const beatmap = Array.from(placedObstacles.values()).map(({ color, ...obs }) => obs);
      const payload = insertCustomLevelSchema.parse({ name, createdBy, bpm, difficulty, duration, beatmap });
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to publish");
      }
      return res.json();
    },
    onSuccess: (level) => {
      queryClient.invalidateQueries({ queryKey: ["/api/community"] });
      toast({ title: "Level Published!", description: `"${name}" is now live in the community.` });
      setLocation(`/community`);
    },
    onError: (err: Error) => {
      toast({ title: "Publish failed", description: err.message, variant: "destructive" });
    },
  });

  const obstacleList = Array.from(placedObstacles.values());

  return (
    <div className="min-h-screen flex flex-col pb-8">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-white/5 px-4 sm:px-8 py-4">
        <div className="flex items-center gap-4 max-w-6xl mx-auto">
          <button
            data-testid="btn-editor-back"
            onClick={() => setLocation("/")}
            className="text-white/40 hover:text-white transition-colors p-2"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-lg sm:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
              <span className="text-yellow-400">✦</span> Level Editor
            </h1>
            <p className="text-xs text-white/30 font-display tracking-wider">
              {obstacleList.length} obstacles · {totalBeats} beats · {totalBars} bars
            </p>
          </div>
          <div className="flex gap-2">
            <button
              data-testid="btn-preview-toggle"
              onClick={startPreview}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-widest border transition-all",
                isPreviewing
                  ? "border-yellow-500 text-yellow-500 bg-yellow-500/10"
                  : "border-white/20 text-white/60 hover:text-white hover:border-white/40"
              )}
            >
              <Play className="w-3.5 h-3.5" />
              {isPreviewing ? "Stop" : "Preview"}
            </button>
            <NeonButton
              data-testid="btn-publish"
              variant="primary"
              size="sm"
              onClick={() => publish.mutate()}
              disabled={publish.isPending || name.trim().length === 0 || obstacleList.length === 0}
            >
              <Upload className="w-3.5 h-3.5 mr-1 inline" />
              {publish.isPending ? "Publishing..." : "Publish"}
            </NeonButton>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-8 pt-6 space-y-6">

        {/* Level Settings */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-white/40 mb-4">Level Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-white/40 uppercase tracking-widest mb-1">Level Name</label>
              <input
                data-testid="input-level-name"
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={60}
                className="w-full bg-black/50 border border-white/20 rounded-lg px-3 py-2 text-white font-bold text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs text-white/40 uppercase tracking-widest mb-1">Creator Name</label>
              <input
                data-testid="input-creator-name"
                value={createdBy}
                onChange={e => setCreatedBy(e.target.value)}
                maxLength={30}
                className="w-full bg-black/50 border border-white/20 rounded-lg px-3 py-2 text-white font-bold text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs text-white/40 uppercase tracking-widest mb-1">
                BPM — {bpm}
              </label>
              <input
                data-testid="slider-bpm"
                type="range" min={60} max={300} step={5}
                value={bpm}
                onChange={e => setBpm(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-white/20 mt-0.5">
                <span>60</span><span>300</span>
              </div>
            </div>
            <div>
              <label className="block text-xs text-white/40 uppercase tracking-widest mb-1">Difficulty</label>
              <select
                data-testid="select-difficulty"
                value={difficulty}
                onChange={e => setDifficulty(e.target.value as typeof difficulty)}
                className="w-full bg-black/50 border border-white/20 rounded-lg px-3 py-2 text-white font-bold text-sm focus:outline-none focus:border-primary transition-colors"
              >
                {["Easy", "Normal", "Hard", "Hardcore", "Insane"].map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-white/40 uppercase tracking-widest mb-1">
                Duration — {duration}s ({Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, "0")})
              </label>
              <input
                data-testid="slider-duration"
                type="range" min={15} max={300} step={15}
                value={duration}
                onChange={e => setDuration(Number(e.target.value))}
                className="w-full accent-secondary"
              />
              <div className="flex justify-between text-xs text-white/20 mt-0.5">
                <span>15s</span><span>5:00</span>
              </div>
            </div>
            <div className="flex flex-col justify-end">
              <button
                data-testid="btn-clear-beatmap"
                onClick={() => { setPlacedObstacles(new Map()); setBar(0); }}
                className="flex items-center gap-2 text-white/30 hover:text-white/60 text-xs font-bold uppercase tracking-widest transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear beatmap
              </button>
            </div>
          </div>
        </div>

        {/* Beat Grid + Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Beat Grid */}
          <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-white/40">
                Beat Grid — Bar {bar + 1}/{totalBars}
              </h2>
              <div className="flex gap-2">
                <button
                  data-testid="btn-prev-bar"
                  disabled={bar === 0}
                  onClick={() => setBar(b => Math.max(0, b - 1))}
                  className="px-2 py-1 text-xs border border-white/20 rounded text-white/50 hover:text-white hover:border-white/40 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                >◄</button>
                <button
                  data-testid="btn-next-bar"
                  disabled={bar >= totalBars - 1}
                  onClick={() => setBar(b => Math.min(totalBars - 1, b + 1))}
                  className="px-2 py-1 text-xs border border-white/20 rounded text-white/50 hover:text-white hover:border-white/40 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                >►</button>
              </div>
            </div>

            {/* Legend */}
            <div className="flex gap-4 mb-4">
              {TYPES.map(t => (
                <div key={t} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ background: TYPE_COLOR[t] }} />
                  <span className="text-xs text-white/40 font-bold uppercase tracking-wider">{TYPE_LABEL[t]}</span>
                </div>
              ))}
            </div>

            {/* Grid */}
            <div className="overflow-x-auto">
              <div className="min-w-max">
                {/* Beat Numbers */}
                <div className="flex gap-1 mb-1 pl-14">
                  {visibleBeats.map(b => (
                    <div
                      key={b}
                      className={cn(
                        "w-8 text-center text-xs font-mono transition-colors",
                        b === previewBeat && isPreviewing ? "text-yellow-400 font-bold" : "text-white/20"
                      )}
                    >
                      {(b % 4 === 0) ? b + 1 : "·"}
                    </div>
                  ))}
                </div>

                {/* Rows */}
                {TYPES.map(type => (
                  <div key={type} className="flex items-center gap-1 mb-2">
                    <div
                      className="w-12 text-right pr-2 text-xs font-bold uppercase tracking-wider flex-shrink-0"
                      style={{ color: TYPE_COLOR[type] }}
                    >
                      {TYPE_LABEL[type]}
                    </div>
                    {visibleBeats.map(b => {
                      const isPlaced = placedObstacles.has(cellKey(b, type));
                      const isActive = b === previewBeat && isPreviewing;
                      return (
                        <button
                          key={b}
                          data-testid={`cell-${type}-${b}`}
                          onClick={() => toggleCell(b, type)}
                          className={cn(
                            "w-8 h-8 rounded transition-all duration-100 border flex-shrink-0",
                            isPlaced
                              ? "border-opacity-100 scale-95"
                              : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10",
                            isActive && "ring-2 ring-yellow-400 ring-offset-1 ring-offset-black",
                            b % 4 === 0 && !isPlaced && "bg-white/8"
                          )}
                          style={isPlaced ? {
                            background: `${TYPE_COLOR[type]}30`,
                            borderColor: TYPE_COLOR[type],
                            boxShadow: `0 0 8px ${TYPE_COLOR[type]}60`,
                          } : {}}
                        >
                          {isPlaced && (
                            <div
                              className="w-full h-full rounded flex items-center justify-center text-xs font-bold"
                              style={{ color: TYPE_COLOR[type] }}
                            >
                              ●
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <p className="text-xs text-white/20 mt-4 flex items-center gap-1">
              <Info className="w-3 h-3" />
              Click any cell to place or remove an obstacle. Obstacles auto-position across the screen.
            </p>
          </div>

          {/* Preview + Stats */}
          <div className="space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <h2 className="text-sm font-bold uppercase tracking-widest text-white/40 mb-3">
                Screen Preview {isPreviewing && <span className="text-yellow-400 animate-pulse ml-2">● LIVE</span>}
              </h2>
              <MiniPreview
                obstacles={obstacleList}
                previewBeat={previewBeat}
                bpm={bpm}
              />
              <p className="text-xs text-white/20 mt-2">
                Beat {previewBeat + 1} of {totalBeats}
              </p>
            </div>

            {/* Stats */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-widest text-white/40">Stats</h2>
              {TYPES.map(t => {
                const count = obstacleList.filter(o => o.type === t).length;
                return (
                  <div key={t} className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: TYPE_COLOR[t] }}>
                      {TYPE_LABEL[t]}
                    </span>
                    <span className="text-sm font-black text-white">{count}</span>
                  </div>
                );
              })}
              <div className="border-t border-white/10 pt-3 flex items-center justify-between">
                <span className="text-xs text-white/40 uppercase tracking-wider">Total</span>
                <span className="text-sm font-black text-white">{obstacleList.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/40 uppercase tracking-wider">Density</span>
                <span className="text-sm font-bold text-white">
                  {totalBeats > 0 ? ((obstacleList.length / totalBeats) * 100).toFixed(0) : 0}%
                </span>
              </div>
            </div>

            {/* Tip */}
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
              <p className="text-xs text-white/50 leading-relaxed">
                <span className="text-primary font-bold">Tip:</span> Place obstacles on every 4th beat (bar lines) for a driving rhythm. Mix BEAM and PULSE for variety. LASER adds diagonal chaos!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

