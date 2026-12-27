import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { NeonButton } from "@/components/NeonButton";
import { Music, Zap, Trophy, Crown, Pencil, Users, Lock, ShieldCheck, Sparkles, Clapperboard, Settings, Star, MessageCircle, UserRound } from "lucide-react";
import {
  isStoryComplete,
  getStoryProgress,
  isBuildModeUnlocked,
  isCreatorMode,
  toggleCreatorMode,
  getTokens,
  isAllChallengesBeaten,
  isChallengesUnlocked,
} from "@/lib/storyProgress";
import { useState, useEffect, useCallback, useRef } from "react";
import { AudioEngine } from "@/lib/audioEngine";
import { NeoWelcome, useNeoWelcome } from "@/components/NeoWelcome";

function PartyParticle({ i }: { i: number }) {
  const colors = ["#FF0055","#00FFFF","#B400FF","#FFD700","#00FF88","#FF8800"];
  const col  = colors[i % colors.length];
  const left = (i * 13.7) % 100;
  const delay = (i * 0.37) % 4;
  const dur  = 2.5 + (i * 0.23) % 2.5;
  const size = 4 + (i * 1.3) % 6;
  return (
    <div className="absolute rounded-full pointer-events-none" style={{
      left:`${left}%`, bottom:"0", width:size, height:size,
      background:col, boxShadow:`0 0 ${size*2}px ${col}`,
      animation:`floatUp ${dur}s ${delay}s infinite ease-in`, opacity:0.7,
    }} />
  );
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [storyDone,          setStoryDone]         = useState(false);
  const [buildUnlocked,      setBuildUnlocked]      = useState(false);
  const [creator,            setCreator]            = useState(false);
  const [progress,           setProgress]           = useState({ beaten: 0, total: 5 });
  const [creatorToast,       setCreatorToast]       = useState<string | null>(null);
  const [tokens,             setTokens]             = useState(0);
  const [party,              setParty]              = useState(false);
  const [challengesUnlocked, setChallengesUnlocked] = useState(false);
  const { show: showNeo, dismiss: dismissNeo } = useNeoWelcome();

  // Passcode modal
  const [showPasscode, setShowPasscode] = useState(false);
  const [passDigits,   setPassDigits]   = useState<number[]>([]);
  const [passShake,    setPassShake]    = useState(false);
  const [titleAnim,    setTitleAnim]    = useState(0);

  useEffect(() => {
    setStoryDone(isStoryComplete());
    setBuildUnlocked(isBuildModeUnlocked());
    setCreator(isCreatorMode());
    setProgress(getStoryProgress());
    setTokens(getTokens());
    setParty(isAllChallengesBeaten());
    setChallengesUnlocked(isChallengesUnlocked());
  }, []);

  const homeAudioRef = useRef<AudioEngine | null>(null);
  useEffect(() => {
    const musicOn = localStorage.getItem("neonbeats_music_on") !== "false";
    if (!musicOn) return;
    const eng = new AudioEngine();
    eng.prepare({ bpm: 128, style: "chiptune", seed: 7 });
    eng.start();
    homeAudioRef.current = eng;
    return () => { homeAudioRef.current?.stop(); homeAudioRef.current = null; };
  }, []);

  const [hue, setHue] = useState(0);
  useEffect(() => {
    if (!party) return;
    const iv = setInterval(() => setHue(h => (h + 1.5) % 360), 40);
    return () => clearInterval(iv);
  }, [party]);

  // ── Passcode logic ────────────────────────────────────────────────────────
  const handleTitleClick = useCallback(() => {
    setTitleAnim(a => a + 1);
    setShowPasscode(true);
  }, []);

  const handlePassDigit = useCallback((d: number) => {
    setPassDigits(prev => {
      const next = [...prev, d];
      if (next.length === 4) {
        if (next.join("") === "6767") {
          const nowCreator = toggleCreatorMode();
          setCreator(nowCreator);
          setBuildUnlocked(isBuildModeUnlocked());
          setChallengesUnlocked(isChallengesUnlocked());
          setParty(isAllChallengesBeaten());
          setCreatorToast(nowCreator ? "◆ Creator Mode ON" : "Creator Mode OFF");
          setTimeout(() => setCreatorToast(null), 3000);
          setShowPasscode(false);
          return [];
        } else {
          setPassShake(true);
          setTimeout(() => { setPassShake(false); setPassDigits([]); }, 650);
          return next;
        }
      }
      return next;
    });
  }, []);

  const handlePassBackspace = useCallback(() => setPassDigits(d => d.slice(0, -1)), []);
  const handlePassClose = useCallback(() => { setShowPasscode(false); setPassDigits([]); }, []);

  const container = { hidden:{ opacity:0 }, show:{ opacity:1, transition:{ staggerChildren:0.08 } } };
  const item      = { hidden:{ y:20, opacity:0 }, show:{ y:0, opacity:1 } };

  const titleShadow = party
    ? `0 0 30px hsl(${hue},100%,60%), 0 0 60px hsl(${(hue+120)%360},100%,50%,0.4)`
    : creator
    ? "0 0 30px #FFD700, 0 0 60px #FFD70040"
    : "0 0 30px #FF0055, 0 0 60px #FF005540";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative p-4 sm:p-8 pb-24">
      <AnimatePresence>
        {showNeo && <NeoWelcome onDone={dismissNeo} />}
      </AnimatePresence>
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none -z-10" />

      {party && (
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          {Array.from({ length: 28 }, (_, i) => <PartyParticle key={i} i={i} />)}
          <div className="absolute inset-0" style={{ background:`radial-gradient(ellipse at center, hsl(${hue},80%,20%,0.15) 0%, transparent 70%)` }} />
        </div>
      )}

      {party && (
        <motion.div
          initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }}
          className="fixed top-0 inset-x-0 z-30 text-center py-2 text-xs font-black uppercase tracking-[0.2em]"
          style={{ background:`linear-gradient(90deg,hsl(${hue},100%,50%,0.2),hsl(${(hue+180)%360},100%,50%,0.2))`, color:`hsl(${hue},100%,75%)` }}
        >
          🎉 ALL CHALLENGES COMPLETE — THE PARTY NEVER STOPS 🎉
        </motion.div>
      )}

      <AnimatePresence>
        {creatorToast && (
          <motion.div
            initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-5 py-3 rounded-xl border border-yellow-500/40 bg-black/90 text-yellow-400 text-sm font-bold uppercase tracking-widest shadow-[0_0_30px_rgba(234,179,8,0.3)]"
          >
            <ShieldCheck className="w-4 h-4" />
            {creatorToast}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        variants={container} initial="hidden" animate="show"
        className="w-full max-w-xl text-center space-y-8 sm:space-y-10 relative z-10"
      >
        {/* Title — tap to open passcode */}
        <motion.div variants={item} className="space-y-2">
          <motion.h1
            key={titleAnim}
            data-testid="title-neonbeats"
            onClick={handleTitleClick}
            initial={{ scale: 1 }}
            animate={titleAnim > 0 ? { scale:[1,1.09,0.96,1.02,1], filter:["brightness(1)","brightness(2.2)","brightness(1)"] } : { scale:1 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="text-5xl sm:text-7xl md:text-8xl font-black italic text-white tracking-tighter cursor-pointer select-none"
            style={{ textShadow: titleShadow }}
          >
            NEON <span className={creator ? "text-yellow-400" : party ? "" : "text-primary"}
              style={party ? { color:`hsl(${(hue+60)%360},100%,65%)` } : {}}>
              BEATS
            </span>
          </motion.h1>
          <p className="text-base sm:text-xl text-cyan-400 font-display tracking-widest uppercase">
            Rhythm · Dodge · Survive
          </p>
          {creator && (
            <p className="text-xs text-yellow-500/70 font-display tracking-widest uppercase flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Creator Mode
            </p>
          )}
          {party && (
            <p className="text-xs font-black uppercase tracking-widest animate-pulse" style={{ color:`hsl(${hue},100%,70%)` }}>
              ★ Challenge Master ★
            </p>
          )}
        </motion.div>

        {/* Game Mode Buttons */}
        <motion.div variants={item} className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* Story Mode = Overworld */}
          <NeonButton data-testid="btn-story-mode" variant="primary" fullWidth
            className="h-24 sm:h-28 text-xl group flex flex-col items-center justify-center gap-1.5 py-4"
            onClick={() => setLocation("/overworld")}>
            <Music className="w-7 h-7 group-hover:scale-125 transition-transform" />
            <span>Story Mode</span>
            <span className="text-xs font-normal opacity-60 tracking-normal normal-case">
              {progress.beaten > 0 ? `${progress.beaten}/${progress.total} cleared` : "Explore the world"}
            </span>
          </NeonButton>

          <NeonButton data-testid="btn-party-mode" variant="secondary" fullWidth
            className="h-24 sm:h-28 text-xl group flex flex-col items-center justify-center gap-1.5 py-4"
            onClick={() => setLocation("/levels?mode=party")}>
            <Zap className="w-7 h-7 group-hover:scale-125 transition-transform" />
            <span>Party Mode</span>
            <span className="text-xs font-normal opacity-60 tracking-normal normal-case">All tracks · no locks</span>
          </NeonButton>

          <NeonButton data-testid="btn-training-mode" variant="accent" fullWidth
            className="h-24 sm:h-28 text-xl group flex flex-col items-center justify-center gap-1.5 py-4"
            onClick={() => setLocation("/levels?mode=training")}>
            <Trophy className="w-7 h-7 group-hover:scale-125 transition-transform" />
            <span>Training</span>
            <span className="text-xs font-normal opacity-60 tracking-normal normal-case">Practice · Invincible</span>
          </NeonButton>

          <NeonButton data-testid="btn-dlc-mode" variant="dlc" fullWidth
            className="h-24 sm:h-28 text-xl group flex flex-col items-center justify-center gap-1.5 py-4 border-yellow-500 text-yellow-500"
            onClick={() => setLocation("/levels?mode=story&dlc=true")}>
            <Crown className="w-7 h-7 group-hover:scale-125 transition-transform" />
            <span>DLC Expansion</span>
            {creator ? (
              <span className="text-xs font-normal opacity-70 tracking-normal normal-case flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Creator Access
              </span>
            ) : (
              <span className="text-xs font-normal opacity-60 tracking-normal normal-case">Bonus levels · Free!</span>
            )}
          </NeonButton>
        </motion.div>

        {/* Challenges */}
        {challengesUnlocked && (
          <motion.div variants={item}>
            <NeonButton data-testid="btn-challenges" variant="primary" fullWidth
              className="h-16 text-sm group flex items-center justify-center gap-2"
              style={party ? {
                borderColor:`hsl(${hue},100%,60%)`, color:`hsl(${hue},100%,70%)`,
                boxShadow:`0 0 24px hsl(${hue},100%,50%,0.4)`
              } : { borderColor:"#FFD700", color:"#FFD700", boxShadow:"0 0 20px rgba(255,215,0,0.3)" }}
              onClick={() => setLocation("/challenges")}>
              <Star className="w-5 h-5 group-hover:scale-125 transition-transform" />
              Challenges
              {party ? (
                <span className="text-xs font-normal opacity-70 tracking-normal normal-case ml-1">All complete!</span>
              ) : (
                <span className="text-xs font-normal opacity-60 tracking-normal normal-case ml-1">6 to beat</span>
              )}
            </NeonButton>
          </motion.div>
        )}

        {/* Build Mode */}
        <motion.div variants={item} className="space-y-2">
          <p className="text-xs text-white/25 font-display tracking-widest uppercase flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            Build Mode
            {buildUnlocked
              ? <span className="text-green-400">— Unlocked</span>
              : <span className="text-white/20">— Beat Story to unlock</span>}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {buildUnlocked ? (
              <>
                <NeonButton data-testid="btn-community" variant="secondary" fullWidth
                  className="h-16 text-sm group flex items-center justify-center gap-2"
                  onClick={() => setLocation("/community")}>
                  <Users className="w-5 h-5 group-hover:scale-125 transition-transform" />
                  Community
                </NeonButton>
                <NeonButton data-testid="btn-level-editor" variant="primary" fullWidth
                  className="h-16 text-sm group flex items-center justify-center gap-2 border-yellow-400 text-yellow-400"
                  style={{ borderColor:"#FACC15", color:"#FACC15", boxShadow:"0 0 20px rgba(250,204,21,0.3)" }}
                  onClick={() => setLocation("/editor")}>
                  <Pencil className="w-5 h-5 group-hover:scale-125 transition-transform" />
                  Level Editor
                </NeonButton>
              </>
            ) : (
              <>
                <LockedBuildButton icon={<Users className="w-4 h-4" />} label="Community" progress={progress} />
                <LockedBuildButton icon={<Pencil className="w-4 h-4" />} label="Level Editor" progress={progress} />
              </>
            )}
          </div>
        </motion.div>

        {/* Creator Studio */}
        {creator && (
          <motion.div variants={item}>
            <NeonButton data-testid="btn-creator-studio" variant="primary" fullWidth
              className="h-14 text-sm group flex items-center justify-center gap-2 border-yellow-500 text-yellow-400"
              style={{ borderColor:"#FACC15", color:"#FACC15", boxShadow:"0 0 24px rgba(250,204,21,0.25)" }}
              onClick={() => setLocation("/creator")}>
              <Clapperboard className="w-5 h-5 group-hover:scale-125 transition-transform" />
              Creator Studio
              <span className="text-xs font-normal opacity-60 tracking-normal normal-case ml-1">Design Story &amp; DLC levels</span>
            </NeonButton>
          </motion.div>
        )}

        {!storyDone && (
          <motion.p variants={item} className="text-xs text-white/20 font-display tracking-wider">
            Beat all {progress.total} Story Mode levels to unlock Build Mode ({progress.beaten}/{progress.total})
          </motion.p>
        )}
      </motion.div>

      {/* Bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-between gap-2 px-4 py-3 border-t border-white/8 bg-black/80 backdrop-blur">
        <div className="flex items-center gap-2 text-yellow-400 font-black text-sm min-w-0">
          <span>◈</span>
          <span>{tokens.toLocaleString()}</span>
          <span className="text-yellow-400/50 text-xs font-normal hidden sm:inline">tokens</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-testid="btn-music-library"
            onClick={() => setLocation("/music-library")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/12 bg-white/4 text-white/50 hover:text-cyan-400 hover:border-cyan-500/30 transition-all text-xs font-bold uppercase tracking-wider"
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Library</span>
          </button>
          <button
            data-testid="btn-talk-neo"
            onClick={() => setLocation("/neo")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-400/30 bg-cyan-400/5 text-cyan-300 hover:text-white hover:border-cyan-300/60 transition-all text-xs font-bold uppercase tracking-wider"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Talk To Neo</span>
          </button>
          <button
            data-testid="btn-profile"
            onClick={() => setLocation("/profile")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-purple-400/30 bg-purple-400/5 text-purple-300 hover:text-white hover:border-purple-300/60 transition-all text-xs font-bold uppercase tracking-wider"
          >
            <UserRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Profile</span>
          </button>
          <button
            data-testid="btn-settings"
            onClick={() => setLocation("/settings")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 text-white/60 hover:text-white hover:border-white/30 transition-all text-xs font-bold uppercase tracking-wider"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>

      {/* ── Passcode Modal ── */}
      <AnimatePresence>
        {showPasscode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm"
            onClick={handlePassClose}
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.88, opacity: 0 }}
              transition={{ type: "spring", damping: 18, stiffness: 300 }}
              onClick={e => e.stopPropagation()}
            >
              <motion.div
                animate={passShake ? { x: [-14, 14, -10, 10, -5, 5, 0] } : { x: 0 }}
                transition={{ duration: 0.45 }}
                className="bg-black/97 border border-white/15 rounded-2xl p-7 w-72 max-w-[88vw] text-center shadow-[0_0_60px_rgba(0,255,255,0.08)]"
              >
              <div className="text-white/25 text-[10px] uppercase tracking-[0.35em] font-bold mb-7">
                Enter Code
              </div>

              {/* Progress dots */}
              <div className="flex justify-center gap-4 mb-8">
                {[0,1,2,3].map(i => (
                  <div key={i}
                    className="w-3.5 h-3.5 rounded-full border-2 transition-all duration-150"
                    style={{
                      borderColor: passDigits.length > i ? "#00FFFF" : "rgba(255,255,255,0.18)",
                      background:  passDigits.length > i ? "#00FFFF" : "transparent",
                      boxShadow:   passDigits.length > i ? "0 0 10px #00FFFF" : "none",
                    }}
                  />
                ))}
              </div>

              {passShake && (
                <div className="text-red-400 text-xs font-bold uppercase tracking-widest mb-3 -mt-4">
                  Wrong code
                </div>
              )}

              {/* Numpad */}
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[1,2,3,4,5,6,7,8,9].map(d => (
                  <button
                    key={d}
                    data-testid={`btn-pass-${d}`}
                    onClick={() => handlePassDigit(d)}
                    disabled={passDigits.length >= 4}
                    className="h-14 rounded-xl border border-white/15 bg-white/5 text-white font-black text-xl hover:bg-white/12 hover:border-cyan-500/40 active:scale-93 transition-all disabled:opacity-30"
                  >{d}</button>
                ))}
                <button
                  onClick={() => setPassDigits([])}
                  className="h-14 rounded-xl border border-white/8 bg-white/2 text-white/30 text-xs font-bold hover:bg-white/6 transition-all"
                >CLR</button>
                <button
                  data-testid="btn-pass-0"
                  onClick={() => handlePassDigit(0)}
                  disabled={passDigits.length >= 4}
                  className="h-14 rounded-xl border border-white/15 bg-white/5 text-white font-black text-xl hover:bg-white/12 hover:border-cyan-500/40 active:scale-93 transition-all disabled:opacity-30"
                >0</button>
                <button
                  onClick={handlePassBackspace}
                  className="h-14 rounded-xl border border-white/8 bg-white/2 text-white/30 text-lg hover:bg-white/6 transition-all"
                >⌫</button>
              </div>

              <button
                onClick={handlePassClose}
                className="w-full py-2.5 rounded-lg border border-white/8 text-white/25 text-xs font-bold uppercase tracking-widest hover:border-white/18 hover:text-white/40 transition-all"
              >Cancel</button>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes floatUp {
          0%   { transform: translateY(0)   scale(1);   opacity: 0.7; }
          50%  { transform: translateY(-45vh) scale(1.1); opacity: 0.5; }
          100% { transform: translateY(-90vh) scale(0.6); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

function LockedBuildButton({ icon, label, progress }: { icon: React.ReactNode; label: string; progress: { beaten: number; total: number } }) {
  return (
    <div
      data-testid={`btn-${label.toLowerCase().replace(" ", "-")}-locked`}
      title={`Beat all ${progress.total} Story levels to unlock (${progress.beaten}/${progress.total})`}
      className="h-16 flex items-center justify-center gap-2 rounded border-2 border-white/8 text-white/20 text-sm cursor-not-allowed select-none"
    >
      <Lock className="w-4 h-4" />
      {icon}
      <span className="font-display tracking-wide text-xs uppercase">{label}</span>
    </div>
  );
}
