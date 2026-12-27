import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

const CREDITS = [
  { type: "spacer" },
  { type: "title",    text: "NEON BEATS" },
  { type: "subtitle", text: "An Original Rhythm Adventure" },
  { type: "spacer" },
  { type: "spacer" },
  { type: "heading",  text: "Game Design & Development" },
  { type: "name",     text: "The Neon Beats Team" },
  { type: "spacer" },
  { type: "heading",  text: "Music System" },
  { type: "name",     text: "Procedural Web Audio API Engine" },
  { type: "detail",   text: "Every track generated live — no two plays sound the same" },
  { type: "spacer" },
  { type: "heading",  text: "Playable Characters" },
  { type: "name",     text: "Cyan · Blaze · Volt · Orbit" },
  { type: "detail",   text: "DLC: Hex · Vex · Nova · Gem · Octo · Luna" },
  { type: "spacer" },
  { type: "heading",  text: "Story Levels" },
  { type: "name",     text: "The Tutorial" },
  { type: "name",     text: "The Drop" },
  { type: "name",     text: "Bass Rush" },
  { type: "name",     text: "Neon Storm" },
  { type: "name",     text: "The Final Beat" },
  { type: "spacer" },
  { type: "heading",  text: "DLC Expansion" },
  { type: "name",     text: "Hex Gauntlet · Void Pulse · Crystal Core" },
  { type: "name",     text: "Nova Rush · The Rift (Boss)" },
  { type: "spacer" },
  { type: "heading",  text: "Special Thanks" },
  { type: "name",     text: "Everyone who dodged, dashed, and survived" },
  { type: "detail",   text: "Built with React · TypeScript · Canvas · Web Audio API" },
  { type: "spacer" },
  { type: "spacer" },
  { type: "big",      text: "YOU BEAT THE GAME" },
  { type: "subtitle", text: "Challenges are now unlocked" },
  { type: "detail",   text: "6 challenges await on the home screen" },
  { type: "spacer" },
  { type: "spacer" },
  { type: "logo",     text: "♫ Stay Neon ♫" },
  { type: "spacer" },
  { type: "spacer" },
  { type: "spacer" },
];

// Neon particle system
interface Particle {
  x: number; y: number; vx: number; vy: number;
  size: number; hue: number; alpha: number; life: number;
}

export default function Credits() {
  const [, setLocation] = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef(0);
  const animRef   = useRef<number>();
  const particles = useRef<Particle[]>([]);
  const [done, setDone] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Particle canvas background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);

    const spawnParticle = () => {
      particles.current.push({
        x: Math.random() * canvas.width,
        y: canvas.height + 10,
        vx: (Math.random() - 0.5) * 1.2,
        vy: -(0.4 + Math.random() * 1.2),
        size: 1.5 + Math.random() * 3,
        hue: Math.random() * 360,
        alpha: 0.8,
        life: 1.0,
      });
    };

    let frame = 0;
    const draw = () => {
      frame++;
      ctx.fillStyle = "rgba(8,8,18,0.18)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (frame % 3 === 0) spawnParticle();

      particles.current = particles.current.filter(p => {
        p.x  += p.vx; p.y += p.vy; p.life -= 0.004; p.alpha = p.life * 0.8;
        if (p.life <= 0) return false;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.shadowBlur  = 12;
        ctx.shadowColor = `hsl(${p.hue},100%,65%)`;
        ctx.fillStyle   = `hsl(${p.hue},100%,65%)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      animRef.current = requestAnimationFrame(draw);
    };
    animRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  // Auto-scroll credits text
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const SPEED = 0.6;
    let raf: number;
    const scroll = () => {
      scrollRef.current += SPEED;
      el.scrollTop = scrollRef.current;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) {
        setDone(true);
        return;
      }
      raf = requestAnimationFrame(scroll);
    };
    raf = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(raf);
  }, [skipping]);

  const skip = () => {
    setSkipping(true);
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    setTimeout(() => setDone(true), 400);
  };

  useEffect(() => {
    if (done) {
      const t = setTimeout(() => setLocation("/"), 2200);
      return () => clearTimeout(t);
    }
  }, [done, setLocation]);

  return (
    <div className="fixed inset-0 bg-[#080812] overflow-hidden">
      {/* Particle canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.7)_100%)] pointer-events-none" />

      {/* Credits scroll */}
      <div
        ref={containerRef}
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ scrollBehavior: "auto" }}
      >
        <div className="flex flex-col items-center px-6 pb-screen" style={{ paddingTop: "100vh", paddingBottom: "80vh" }}>
          {CREDITS.map((line, i) => {
            if (line.type === "spacer") {
              return <div key={i} className="h-12" />;
            }
            if (line.type === "title") {
              return (
                <div key={i} className="text-center mb-2">
                  <h1 className="text-6xl sm:text-8xl font-black italic text-white"
                    style={{ textShadow: "0 0 40px #00FFFF, 0 0 80px #FF005560, 0 0 120px #B400FF40" }}>
                    {line.text}
                  </h1>
                </div>
              );
            }
            if (line.type === "big") {
              return (
                <div key={i} className="text-center my-4">
                  <div className="text-4xl sm:text-5xl font-black text-yellow-400"
                    style={{ textShadow: "0 0 30px #FFD700, 0 0 60px #FFD70050" }}>
                    {line.text}
                  </div>
                </div>
              );
            }
            if (line.type === "logo") {
              return (
                <div key={i} className="text-center mt-4">
                  <div className="text-3xl font-black text-cyan-400 tracking-widest"
                    style={{ textShadow: "0 0 20px #00FFFF" }}>
                    {line.text}
                  </div>
                </div>
              );
            }
            if (line.type === "subtitle") {
              return (
                <p key={i} className="text-center text-cyan-400 text-lg font-display tracking-widest uppercase">
                  {line.text}
                </p>
              );
            }
            if (line.type === "heading") {
              return (
                <div key={i} className="text-center mt-8 mb-2">
                  <p className="text-white/35 text-xs font-bold uppercase tracking-[0.3em] font-display">
                    {line.text}
                  </p>
                  <div className="h-px w-40 mx-auto mt-2 bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent" />
                </div>
              );
            }
            if (line.type === "name") {
              return (
                <p key={i} className="text-center text-white text-xl font-bold tracking-wide my-1">
                  {line.text}
                </p>
              );
            }
            if (line.type === "detail") {
              return (
                <p key={i} className="text-center text-white/35 text-sm italic my-0.5">
                  {line.text}
                </p>
              );
            }
            return null;
          })}
        </div>
      </div>

      {/* Top gradient fade */}
      <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-[#080812] to-transparent pointer-events-none" />
      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 inset-x-0 h-40 bg-gradient-to-t from-[#080812] to-transparent pointer-events-none" />

      {/* Skip button */}
      <AnimatePresence>
        {!done && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={skip}
            className="absolute bottom-8 right-8 px-5 py-2.5 rounded-xl border border-white/15 bg-black/60 text-white/40 hover:text-white hover:border-white/30 text-sm font-bold uppercase tracking-widest transition-all backdrop-blur"
          >
            Skip →
          </motion.button>
        )}
      </AnimatePresence>

      {/* "Returning to menu…" message */}
      <AnimatePresence>
        {done && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute inset-0 flex items-end justify-center pb-16 pointer-events-none"
          >
            <p className="text-white/40 text-sm font-display tracking-widest uppercase animate-pulse">
              Returning to menu…
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
