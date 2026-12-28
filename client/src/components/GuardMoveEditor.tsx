import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import {
  DEFAULT_GUARD_MOVES, drawGuardMoving, GUARD_LEVEL_ID, GUARD_MOVE_LIMITS, guardDome,
  loadGuardMoves, makeGuardSprites, storeGuardMoves, type GuardMoves,
} from "@/lib/guardBoss";

const SLIDERS: { key: keyof GuardMoves; label: string; low: string; high: string; step: number }[] = [
  { key: "arms",  label: "Arm swing",     low: "Still",  high: "Wild",  step: 1 },
  { key: "legs",  label: "Leg stomp",     low: "Still",  high: "Wild",  step: 1 },
  { key: "walk",  label: "Side to side",  low: "Stays put", high: "Far", step: 1 },
  { key: "size",  label: "How big he is", low: "Smaller", high: "Huge", step: 1 },
  { key: "rings", label: "Ring speed",    low: "Slow",   high: "Fast",  step: 0.2 },
];

const VIEW_W = 640, VIEW_H = 445; // the shape of an iPad screen, shrunk

/** Creator Studio: change how the Prison Guard moves and watch it live. */
export function GuardMoveEditor({ bpm }: { bpm: number }) {
  const [moves, setMoves] = useState<GuardMoves>(loadGuardMoves);
  const [saved, setSaved] = useState(true);
  const movesRef = useRef(moves);
  movesRef.current = moves;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    // Draw him once at the largest size, then shrink that to match the slider
    const full = VIEW_H * GUARD_MOVE_LIMITS.size[1] / 100, sprites = makeGuardSprites(1, full);
    const shrink = VIEW_W / 1180;
    let raf = 0, tick = 0, ring: { x: number; y: number; r: number } | null = null;
    const draw = () => {
      const m = movesRef.current, height = VIEW_H * m.size / 100, beat = tick * bpm / 3600;
      const x = VIEW_W / 2 + Math.sin(tick * 0.008) * VIEW_W * 0.028 * m.walk, y = height * 0.5 + 6 + Math.sin(tick * 0.035) * 4;
      ctx.fillStyle = "#07080F"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.save(); ctx.translate(x, y); ctx.scale(height / full, height / full);
      drawGuardMoving(ctx, sprites, { x: 0, y: 0, height: full, tick, beat, moves: m }); ctx.restore();
      if (!ring || ring.r > VIEW_W) { const d = guardDome(1, x, y, height); ring = { x: d.x, y: d.y, r: d.r }; }
      ring.r += m.rings * shrink;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = "#FF2D95"; ctx.stroke();
      ctx.fillStyle = "#00FFFF"; ctx.fillRect(VIEW_W / 2 - 10, VIEW_H * 0.88 - 10, 20, 20);
      tick++; raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [bpm]);

  const change = (next: GuardMoves) => { setMoves(next); setSaved(false); };
  const save = () => {
    try { storeGuardMoves(moves); setSaved(true); toast({ title: "Saved!", description: "Play Maximum Security to see him move." }); return true; }
    catch { toast({ title: "Could not save on this device", variant: "destructive" }); return false; }
  };

  return (
    <div className="md:col-span-2 space-y-5">
      <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} data-testid="canvas-guard-preview"
        className="w-full rounded-2xl border border-pink-500/30" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
        {SLIDERS.map(s => (
          <label key={s.key} className="block">
            <span className="flex justify-between text-sm font-bold text-white/80">
              {s.label}<span className="text-pink-400">{moves[s.key]}</span>
            </span>
            <input type="range" data-testid={`slider-guard-${s.key}`} className="w-full h-10 accent-pink-500"
              min={GUARD_MOVE_LIMITS[s.key][0]} max={GUARD_MOVE_LIMITS[s.key][1]} step={s.step} value={moves[s.key]}
              onChange={e => change({ ...moves, [s.key]: Number(e.target.value) })} />
            <span className="flex justify-between text-xs text-white/50"><span>{s.low}</span><span>{s.high}</span></span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button data-testid="btn-guard-save" onClick={save}
          className="py-3 rounded-xl font-black uppercase tracking-widest text-sm bg-pink-600 text-white">{saved ? "Saved" : "Save"}</button>
        <button data-testid="btn-guard-test" onClick={() => save() && setLocation(`/play/${GUARD_LEVEL_ID}?mode=training`)}
          className="py-3 rounded-xl font-black uppercase tracking-widest text-sm border border-cyan-400/60 text-cyan-300">Save and test</button>
        <button data-testid="btn-guard-reset" onClick={() => change({ ...DEFAULT_GUARD_MOVES })}
          className="py-3 rounded-xl font-black uppercase tracking-widest text-sm border border-white/20 text-white/60">Back to normal</button>
      </div>
    </div>
  );
}
