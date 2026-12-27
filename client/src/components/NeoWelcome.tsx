import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

const WELCOME_KEY = "neonbeats_welcomed";

function NeoTV({ expression = "happy", size = 120 }: { expression?: "happy" | "excited" | "wink" | "star"; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const W = size, H = size;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2 - 4;
    const bodyW = W * 0.62, bodyH = H * 0.48;
    const bx = cx - bodyW / 2, by = cy - bodyH / 2;

    // Glow
    ctx.save(); ctx.shadowBlur = 28; ctx.shadowColor = "#00FFFF";
    // Body (rounded rect TV)
    const r = 10;
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + bodyW - r, by); ctx.arcTo(bx+bodyW, by, bx+bodyW, by+r, r);
    ctx.lineTo(bx+bodyW, by+bodyH-r); ctx.arcTo(bx+bodyW, by+bodyH, bx+bodyW-r, by+bodyH, r);
    ctx.lineTo(bx+r, by+bodyH); ctx.arcTo(bx, by+bodyH, bx, by+bodyH-r, r);
    ctx.lineTo(bx, by+r); ctx.arcTo(bx, by, bx+r, by, r);
    ctx.closePath();
    ctx.fillStyle = "#0a0a1a"; ctx.fill();
    ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    // Screen inner glow
    const screenPad = 8;
    ctx.save();
    const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, bodyW * 0.42);
    sg.addColorStop(0, "rgba(0,180,255,0.18)");
    sg.addColorStop(1, "rgba(0,80,180,0.05)");
    ctx.beginPath();
    ctx.roundRect(bx + screenPad, by + screenPad, bodyW - screenPad*2, bodyH - screenPad*2, 6);
    ctx.fillStyle = sg; ctx.fill(); ctx.restore();

    // Antenna
    ctx.save(); ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2.5;
    ctx.shadowBlur = 10; ctx.shadowColor = "#00FFFF";
    ctx.beginPath(); ctx.moveTo(cx, by); ctx.lineTo(cx - 12, by - 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, by); ctx.lineTo(cx + 10, by - 15); ctx.stroke();
    // Antenna tips
    ctx.beginPath(); ctx.arc(cx - 12, by - 18, 3, 0, Math.PI*2);
    ctx.fillStyle = "#00FFFF"; ctx.shadowBlur = 12; ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 10, by - 15, 3, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    // Eyes
    const eyeY = cy - 3;
    const eyeR = size * 0.07;
    ctx.save(); ctx.shadowBlur = 12; ctx.shadowColor = "#00FFFF";

    if (expression === "wink") {
      // Left = closed wink
      ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx - 14 - eyeR*0.8, eyeY); ctx.lineTo(cx - 14 + eyeR*0.8, eyeY); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 14, eyeY, eyeR, 0, Math.PI*2);
      ctx.fillStyle = "#00FFFF"; ctx.fill();
    } else if (expression === "star") {
      // Star eyes
      const drawStar = (x: number, y: number) => {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rr = i % 2 === 0 ? eyeR * 1.2 : eyeR * 0.5;
          i===0 ? ctx.moveTo(x+Math.cos(a)*rr, y+Math.sin(a)*rr) : ctx.lineTo(x+Math.cos(a)*rr, y+Math.sin(a)*rr);
        }
        ctx.closePath(); ctx.fillStyle = "#FFD700"; ctx.shadowColor = "#FFD700"; ctx.fill();
      };
      drawStar(cx - 14, eyeY); drawStar(cx + 14, eyeY);
    } else {
      ctx.fillStyle = "#00FFFF";
      ctx.beginPath(); ctx.arc(cx - 14, eyeY, eyeR, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 14, eyeY, eyeR, 0, Math.PI*2); ctx.fill();
      if (expression === "excited") {
        ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.arc(cx - 14, eyeY, eyeR + 3, 0, Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + 14, eyeY, eyeR + 3, 0, Math.PI*2); ctx.stroke();
      }
    }
    ctx.restore();

    // Mouth
    const mouthY = cy + eyeR * 2.5;
    ctx.save(); ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 2.5;
    ctx.shadowBlur = 8; ctx.shadowColor = "#00FFFF";
    if (expression === "happy" || expression === "wink" || expression === "star") {
      ctx.beginPath();
      ctx.arc(cx, mouthY - 3, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 9, mouthY); ctx.quadraticCurveTo(cx, mouthY + 6, cx + 9, mouthY);
      ctx.stroke();
    }
    ctx.restore();

    // Neo has no arms: a compact thruster hangs below the TV body.
    const legY = by + bodyH;
    ctx.save();
    ctx.shadowBlur = 12; ctx.shadowColor = "#00A8FF";
    ctx.fillStyle = "#071a3d"; ctx.strokeStyle = "#00A8FF"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, legY - 1); ctx.lineTo(cx + 18, legY - 1);
    ctx.lineTo(cx + 9, legY + 25); ctx.lineTo(cx, legY + 36);
    ctx.lineTo(cx - 9, legY + 25); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFD700"; ctx.strokeStyle = "#FFD700";
    for (const [x, y, c] of [[cx-9, legY+8, "#FFD700"], [cx+9, legY+8, "#B400FF"], [cx, legY+20, "#00FFFF"]] as const) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI*2); ctx.fill();
    }
    // Signature blue fire at the bottom of the thruster.
    ctx.fillStyle = "#008CFF"; ctx.shadowColor = "#008CFF"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(cx-8, legY+29); ctx.quadraticCurveTo(cx-4, legY+48, cx, legY+39); ctx.quadraticCurveTo(cx+4, legY+48, cx+8, legY+29); ctx.quadraticCurveTo(cx, legY+36, cx-8, legY+29); ctx.fill();
    ctx.fillStyle = "#9FE8FF"; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(cx-3, legY+31); ctx.quadraticCurveTo(cx, legY+42, cx+3, legY+31); ctx.fill();
    ctx.restore();

    // Small stabilizer feet, not arms.
    ctx.save(); ctx.strokeStyle = "#00FFFF88"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx - 10, legY); ctx.lineTo(cx - 14, legY + 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10, legY); ctx.lineTo(cx + 14, legY + 11); ctx.stroke();
    // Feet
    ctx.fillStyle = "#00FFFF88";
    ctx.beginPath(); ctx.ellipse(cx - 14, legY + 13, 6, 3, 0, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 14, legY + 13, 6, 3, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }, [expression, size]);

  return <canvas ref={canvasRef} width={size} height={size} style={{ imageRendering: "pixelated" }} />;
}

const STEPS = [
  {
    neo: "excited" as const,
    title: "Hey there! I'm NEO!",
    body: "Welcome to NEON BEATS — the rhythm dodge game. I'll be your guide in the overworld!",
    cta: "Nice to meet you!",
  },
  {
    neo: "happy" as const,
    title: "STORY MODE",
    body: "Start with Story Mode to explore the overworld map, talk to NPCs, and conquer portals in order. Beat the volcano boss to unlock more!",
    cta: "Got it!",
  },
  {
    neo: "wink" as const,
    title: "Your controls",
    body: "On iPad: use the left joystick to move, DASH to dash, and ⚡ for your special. On PC: WASD to move, SHIFT to dash, SPACE for ability.",
    cta: "Let's go!",
  },
  {
    neo: "star" as const,
    title: "Earn Neon Tokens ◈",
    body: "Beat levels to earn ◈ Neon Tokens! Use them to unlock new characters with unique abilities. You can find me in the overworld if you need help.",
    cta: "PLAY!",
  },
];

export function NeoWelcome({ onDone }: { onDone?: () => void }) {
  const [step, setStep] = useState(0);
  const [, setLocation] = useLocation();

  const isLast = step === STEPS.length - 1;
  const s = STEPS[step];

  const advance = () => {
    if (isLast) {
      localStorage.setItem(WELCOME_KEY, "true");
      onDone?.();
    } else {
      setStep(step + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
    >
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.22 }}
        className="w-full max-w-sm bg-black/95 rounded-2xl border border-cyan-500/30 p-6 shadow-[0_0_60px_rgba(0,255,255,0.08)]"
      >
        {/* Step dots */}
        <div className="flex gap-1.5 justify-center mb-5">
          {STEPS.map((_, i) => (
            <div key={i} className="rounded-full transition-all duration-300"
              style={{ width: i === step ? 18 : 6, height: 6, background: i === step ? "#00FFFF" : "rgba(0,255,255,0.2)", boxShadow: i === step ? "0 0 8px #00FFFF" : "none" }}
            />
          ))}
        </div>

        {/* Neo + speech bubble */}
        <div className="flex items-start gap-4 mb-5">
          <div className="flex-shrink-0">
            <NeoTV expression={s.neo} size={96} />
          </div>
          <div className="flex-1 bg-white/5 border border-cyan-500/20 rounded-xl rounded-tl-none p-3 mt-2">
            <div className="text-cyan-400 font-black text-xs uppercase tracking-widest mb-1">{s.title}</div>
            <p className="text-white/75 text-sm leading-relaxed">{s.body}</p>
          </div>
        </div>

        {/* CTA button */}
        <button
          onClick={advance}
          className="w-full py-3 rounded-xl font-black uppercase tracking-widest text-sm transition-all active:scale-95"
          style={{
            background: "linear-gradient(135deg, rgba(0,255,255,0.15), rgba(0,180,255,0.1))",
            border: "2px solid rgba(0,255,255,0.5)",
            color: "#00FFFF",
            boxShadow: "0 0 20px rgba(0,255,255,0.1)",
          }}
        >
          {s.cta} {isLast ? "→" : ""}
        </button>

        {/* Skip */}
        {!isLast && (
          <button
            onClick={() => { localStorage.setItem(WELCOME_KEY, "true"); onDone?.(); }}
            className="w-full mt-2 py-1.5 text-white/20 text-xs hover:text-white/40 transition-colors"
          >
            Skip intro
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}

export function useNeoWelcome() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const seen = localStorage.getItem(WELCOME_KEY);
    if (!seen) setShow(true);
  }, []);
  return { show, dismiss: () => setShow(false) };
}
