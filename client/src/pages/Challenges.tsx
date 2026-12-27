import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, Trophy, Lock, CheckCircle2, Star } from "lucide-react";
import { getChallenges, isAllChallengesBeaten, isChallengesUnlocked, getTokens, type Challenge } from "@/lib/storyProgress";
import { cn } from "@/lib/utils";

const CHALLENGE_COLORS: Record<string, string> = {
  untouchable:   "#00FFFF",
  s_tier:        "#FFD700",
  hardcore:      "#FF0055",
  trigger_happy: "#B400FF",
  boss_slayer:   "#FF6600",
  completionist: "#00FF88",
};

export default function Challenges() {
  const [, setLocation] = useLocation();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [allDone, setAllDone] = useState(false);
  const [tokens, setTokens] = useState(0);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const c = getChallenges();
    setChallenges(c);
    setAllDone(isAllChallengesBeaten());
    setTokens(getTokens());
    setUnlocked(isChallengesUnlocked());
  }, []);

  const done  = challenges.filter(c => c.completed).length;
  const total = challenges.length;

  return (
    <div className="min-h-screen bg-background flex flex-col p-4 sm:p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/8 via-background to-background -z-10" />

      {/* Header */}
      <div className="flex items-center gap-3 mb-8 max-w-2xl mx-auto w-full">
        <button onClick={() => setLocation("/")}
          className="text-white/40 hover:text-white transition-colors p-1">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <Trophy className="w-6 h-6 text-yellow-400" />
          <h1 className="text-2xl font-black uppercase tracking-wider text-white">Challenges</h1>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <div className="text-sm font-bold text-yellow-400 flex items-center gap-1">
            <span>◈</span><span>{tokens.toLocaleString()}</span>
          </div>
          <div className="text-sm text-white/40 font-bold">{done}/{total}</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="max-w-2xl mx-auto w-full mb-6">
        <div className="h-2 bg-white/8 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${total > 0 ? (done/total)*100 : 0}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500"
            style={{ boxShadow: "0 0 12px #00FFFF" }}
          />
        </div>
        <div className="flex justify-between mt-1.5 text-xs text-white/25 font-display uppercase tracking-widest">
          <span>{done} completed</span>
          <span>{total - done} remaining</span>
        </div>
      </div>

      {/* Party banner */}
      {allDone && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl mx-auto w-full mb-6 rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-center"
        >
          <div className="text-yellow-400 font-black text-lg uppercase tracking-widest">
            🎉 ALL CHALLENGES COMPLETE — PARTY TIME! 🎉
          </div>
          <div className="text-yellow-400/60 text-sm mt-1">The home screen is celebrating your victory</div>
        </motion.div>
      )}

      {/* Locked state */}
      {!unlocked && (
        <div className="max-w-2xl mx-auto w-full text-center py-16">
          <Lock className="w-12 h-12 text-white/20 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white/40 uppercase tracking-widest mb-2">Locked</h2>
          <p className="text-white/25 text-sm">Beat all 5 Story Mode levels to unlock Challenges</p>
        </div>
      )}

      {/* Challenge list */}
      {unlocked && (
        <div className="max-w-2xl mx-auto w-full space-y-3">
          {challenges.map((c, i) => {
            const color = CHALLENGE_COLORS[c.id] ?? "#00FFFF";
            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07 }}
                className={cn(
                  "rounded-xl border p-4 sm:p-5 transition-all",
                  c.completed
                    ? "border-white/15 bg-white/4"
                    : "border-white/8 bg-white/2 hover:border-white/15"
                )}
                style={c.completed ? { borderColor: `${color}40`, background: `${color}08` } : {}}
              >
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className="flex-shrink-0 mt-0.5">
                    {c.completed
                      ? <CheckCircle2 className="w-6 h-6" style={{ color }} />
                      : <div className="w-6 h-6 rounded-full border-2 border-white/15" />
                    }
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={cn("font-black text-base uppercase tracking-wide", c.completed ? "" : "text-white")}
                        style={c.completed ? { color } : {}}>
                        {c.name}
                      </span>
                      {c.completed && (
                        <span className="text-xs font-bold uppercase tracking-widest px-2 py-0.5 rounded-full"
                          style={{ background: `${color}20`, color }}>
                          Complete
                        </span>
                      )}
                    </div>
                    <p className={cn("text-sm mt-0.5", c.completed ? "text-white/50" : "text-white/70")}>
                      {c.description}
                    </p>
                    {!c.completed && (
                      <p className="text-xs text-white/25 italic mt-1">{c.hint}</p>
                    )}
                  </div>

                  {/* Reward */}
                  <div className="flex-shrink-0 text-right">
                    <div className={cn("font-black text-sm flex items-center gap-1 justify-end",
                      c.completed ? "text-white/30 line-through" : "text-yellow-400")}>
                      <Star className="w-3 h-3" />
                      <span>◈{c.reward}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <div className="h-16" />
    </div>
  );
}
