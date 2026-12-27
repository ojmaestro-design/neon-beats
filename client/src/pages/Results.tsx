import { useEffect, useState } from "react";
import { useParams, Link } from "wouter";
import { useLevel, useCreateScore, useScores } from "@/hooks/use-game-data";
import { NeonButton } from "@/components/NeonButton";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, ArrowLeft, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { calcRank, RANK_TOKENS, addTokens, updateChallenge, checkQuestCompletion, addInventoryItem } from "@/lib/storyProgress";

const RANK_STYLE: Record<string, { text: string; shadow: string; label: string }> = {
  S: { text: "text-yellow-400", shadow: "drop-shadow-[0_0_18px_rgba(250,204,21,0.9)]", label: "PERFECT" },
  A: { text: "text-green-400",  shadow: "drop-shadow-[0_0_12px_rgba(74,222,128,0.7)]", label: "GREAT"   },
  B: { text: "text-blue-400",   shadow: "drop-shadow-[0_0_10px_rgba(96,165,250,0.6)]", label: "GOOD"    },
  C: { text: "text-orange-400", shadow: "",                                               label: "CLEAR"   },
  D: { text: "text-gray-400",   shadow: "",                                               label: "CLOSE"   },
  F: { text: "text-red-500",    shadow: "drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]",    label: "FAILED"  },
};

export default function Results() {
  const { id } = useParams();
  const params  = new URLSearchParams(window.location.search);
  const score       = Number(params.get("score") || 0);
  const mode        = params.get("mode") || "story";
  const win         = params.get("win") === "true";
  const health      = Number(params.get("health") || 0);
  const abilityUses = Number(params.get("abilityUses") || 0);
  const difficulty  = params.get("difficulty") || "Normal";
  const isBoss      = params.get("isBoss") === "true";

  const { data: level }      = useLevel(Number(id));
  const { data: highScores } = useScores(Number(id));
  const createScore          = useCreateScore();

  const rank       = calcRank(score, health, win);
  const tokenReward = win && mode !== "training" ? (RANK_TOKENS[rank] ?? 0) : 0;
  const rs         = RANK_STYLE[rank] ?? RANK_STYLE["D"];

  const [showTokens, setShowTokens] = useState(false);

  const [completedQuests, setCompletedQuests] = useState<{title:string;item?:string;tokens:number}[]>([]);

  // Submit score + grant tokens + check challenges + quests once on mount
  useEffect(() => {
    if (win && mode !== "training") {
      createScore.mutate({ levelId: Number(id), playerName: "Player 1", score, rank, mode });
      if (tokenReward > 0) addTokens(tokenReward);
      // Challenge checks
      updateChallenge("untouchable",   health === 3);
      updateChallenge("s_tier",        rank === "S");
      updateChallenge("hardcore",      difficulty === "Hardcore" || difficulty === "Insane");
      updateChallenge("trigger_happy", abilityUses >= 10);
      updateChallenge("boss_slayer",   isBoss);
      // Quest completion checks
      const done = checkQuestCompletion(Number(id));
      if (done.length > 0) {
        done.forEach(q => { if (q.reward.item) addInventoryItem(q.reward.item); });
        setCompletedQuests(done.map(q => ({ title: q.title, item: q.reward.item, tokens: q.reward.tokens })));
      }
    }
    const t = setTimeout(() => setShowTokens(true), 800);
    return () => clearTimeout(t);
  }, []);

  if (!level) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 sm:p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-primary/5 via-background to-background -z-10" />
      <div className="scanlines" />

      <motion.div
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-10 items-center"
      >
        {/* Left: Score card */}
        <div className="space-y-6 text-center md:text-left">
          <div className="space-y-1">
            <h2 className="text-secondary tracking-widest uppercase font-bold text-lg">
              {win ? "Level Complete" : "Game Over"}
            </h2>
            <h1 className="text-4xl sm:text-5xl font-black italic text-white neon-text leading-tight">
              {level.name}
            </h1>
          </div>

          {/* Rank + score row */}
          <div className="flex items-center gap-8 justify-center md:justify-start">
            <div className="text-center">
              <div className="text-xs text-white/40 uppercase tracking-widest mb-1">Rank</div>
              <div className={cn("text-7xl font-black italic", rs.text, rs.shadow)}>
                {rank}
              </div>
              <div className={cn("text-xs font-black uppercase tracking-widest mt-1", rs.text)}>
                {rs.label}
              </div>
            </div>

            <div className="w-px h-20 bg-white/10" />

            <div className="text-center">
              <div className="text-xs text-white/40 uppercase tracking-widest mb-1">Score</div>
              <div className="text-4xl font-black text-white">{score.toLocaleString()}</div>
              {health > 0 && (
                <div className="text-xs text-pink-400 mt-1">{health} ♥ remaining</div>
              )}
            </div>
          </div>

          {/* Token reward */}
          <AnimatePresence>
            {showTokens && tokenReward > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="flex items-center gap-3 justify-center md:justify-start bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-5 py-3"
              >
                <span className="text-yellow-400 text-2xl font-black">◈</span>
                <div>
                  <div className="text-yellow-400 font-black text-lg">+{tokenReward} Neon Tokens</div>
                  <div className="text-yellow-400/50 text-xs uppercase tracking-widest">{rank} Rank reward</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quest completions */}
          <AnimatePresence>
            {showTokens && completedQuests.map((q, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.3 + i * 0.15 }}
                className="flex items-center gap-3 justify-center md:justify-start bg-purple-500/10 border border-purple-500/30 rounded-xl px-5 py-3"
              >
                <span className="text-purple-400 text-xl font-black">⚡</span>
                <div>
                  <div className="text-purple-300 font-black text-sm">Quest Complete: {q.title}</div>
                  <div className="text-purple-400/60 text-xs mt-0.5">
                    Return to the NPC to claim ◈{q.tokens} tokens{q.item ? ` + ${q.item}` : ""}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Rank guide */}
          <div className="grid grid-cols-5 gap-1 text-center">
            {(["S","A","B","C","D"] as const).map(r => {
              const st = RANK_STYLE[r];
              return (
                <div key={r} className={cn("py-2 rounded-lg border", r===rank ? "border-white/20 bg-white/5" : "border-white/5")}>
                  <div className={cn("font-black text-lg", st.text)}>{r}</div>
                  <div className="text-white/30 text-[9px] font-bold">◈{RANK_TOKENS[r]}</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3">
            <Link href={`/play/${id}?mode=${mode}`}>
              <NeonButton fullWidth variant="primary">
                <RefreshCw className="w-4 h-4 mr-2 inline" /> Replay
              </NeonButton>
            </Link>
            <Link href={`/levels?mode=${mode}`}>
              <NeonButton fullWidth variant="secondary">
                <ArrowLeft className="w-4 h-4 mr-2 inline" /> Level Select
              </NeonButton>
            </Link>
          </div>
        </div>

        {/* Right: Leaderboard */}
        <div className="bg-black/40 border border-white/10 rounded-xl p-5 backdrop-blur-md">
          <div className="flex items-center gap-2 mb-5 text-lg font-bold uppercase tracking-wider text-secondary">
            <Trophy className="w-5 h-5" /> Top Scores
          </div>
          <div className="space-y-2">
            {highScores?.map((s, idx) => (
              <div key={s.id} className={cn(
                "flex items-center justify-between p-3 rounded-lg bg-white/5 border border-transparent hover:border-white/10 transition-colors",
                idx === 0 && "border-yellow-500/30 bg-yellow-500/5"
              )}>
                <div className="flex items-center gap-3">
                  <span className={cn("font-mono font-black w-5 text-sm", idx===0 ? "text-yellow-400" : "text-white/30")}>
                    #{idx+1}
                  </span>
                  <span className="font-bold text-white text-sm">{s.playerName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-white/60 text-sm">{s.score.toLocaleString()}</span>
                  <span className={cn("font-black w-5 text-center text-sm", RANK_STYLE[s.rank]?.text ?? "text-white/40")}>
                    {s.rank}
                  </span>
                </div>
              </div>
            ))}
            {(!highScores || highScores.length === 0) && (
              <div className="text-center py-8 text-white/20 italic text-sm">No scores yet. Be the first!</div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
