import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Volume2, VolumeX, Music, Info, AlertTriangle, Trash2, Gamepad2, Tablet, Monitor, Trophy } from "lucide-react";
import { NeonButton } from "@/components/NeonButton";
import { AudioEngine } from "@/lib/audioEngine";
import { isCreatorMode, deleteSave, getTokens, getChampionStatus, setChampionTagColor, isChampionGauntletBeaten } from "@/lib/storyProgress";

const MUSIC_KEY  = "neonbeats_music_on";
const VOLUME_KEY = "neonbeats_volume";

export default function Settings() {
  const [musicOn,  setMusicOn]  = useState(() => localStorage.getItem(MUSIC_KEY) !== "false");
  const [volume,   setVolume]   = useState(() => parseInt(localStorage.getItem(VOLUME_KEY) || "80", 10));
  const [creator,  setCreator]  = useState(false);
  const [tokens,   setTokens]   = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleted,  setDeleted]  = useState(false);
  const [controlTab, setControlTab] = useState<"ipad"|"pc">("pc");
  const [champion, setChampion] = useState({ earned: false, tagColor: "#FFD700" });
  const [tagColor, setTagColor] = useState("#FFD700");
  const audioRef = useRef<AudioEngine | null>(null);

  useEffect(() => {
    setCreator(isCreatorMode());
    setTokens(getTokens());
    const ch = getChampionStatus();
    setChampion(ch);
    setTagColor(ch.tagColor);
    // Auto-detect if touch device for default tab
    if (navigator.maxTouchPoints > 0) setControlTab("ipad");
  }, []);

  const handleTagColorChange = (col: string) => {
    setTagColor(col);
    setChampionTagColor(col);
    setChampion(c => ({ ...c, tagColor: col }));
  };

  useEffect(() => {
    if (!musicOn) { audioRef.current?.stop(); return; }
    if (!audioRef.current) {
      audioRef.current = new AudioEngine();
      audioRef.current.prepare({ bpm: 120, style: "ambient", seed: 99 });
    }
    audioRef.current.start();
    return () => audioRef.current?.stop();
  }, [musicOn]);

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    localStorage.setItem(MUSIC_KEY, String(next));
  };

  const changeVolume = (v: number) => {
    setVolume(v);
    localStorage.setItem(VOLUME_KEY, String(v));
  };

  const handleDeleteSave = () => {
    deleteSave();
    setDeleted(true);
    setShowDeleteConfirm(false);
    setTokens(0);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="sticky top-0 z-40 bg-background/90 backdrop-blur border-b border-white/5 px-4 sm:px-8 py-4">
        <div className="flex items-center gap-4 max-w-lg mx-auto">
          <Link href="/">
            <button
              data-testid="btn-back-settings"
              className="flex items-center gap-2 text-white/60 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/5"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-bold uppercase tracking-wider">Back</span>
            </button>
          </Link>
          <h1 className="text-xl font-black uppercase tracking-widest text-white">Settings</h1>
        </div>
      </div>

      <div className="flex-1 px-4 sm:px-8 py-8 max-w-lg mx-auto w-full space-y-6">

        {/* Token balance */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-black/40 border border-yellow-500/30 rounded-xl p-4 flex items-center justify-between"
        >
          <div>
            <div className="text-xs text-yellow-400/60 uppercase tracking-widest mb-0.5">Neon Tokens</div>
            <div className="text-2xl font-black text-yellow-400">{tokens.toLocaleString()}</div>
          </div>
          <div className="text-yellow-400/40 text-4xl">◈</div>
        </motion.div>

        {/* Audio */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-black/40 border border-white/10 rounded-xl p-5 space-y-5"
        >
          <div className="flex items-center gap-2 text-white/60 text-xs uppercase tracking-widest font-bold">
            <Music className="w-4 h-4" /> Audio
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-white text-sm">Menu Music</div>
              <div className="text-xs text-white/30">Procedural ambient on home &amp; level screens</div>
            </div>
            <button
              data-testid="btn-toggle-music"
              onClick={toggleMusic}
              className="relative w-12 h-6 rounded-full transition-colors duration-200 flex-shrink-0"
              style={{ background: musicOn ? "#00FFFF33" : "rgba(255,255,255,0.08)", border: `2px solid ${musicOn ? "#00FFFF" : "rgba(255,255,255,0.15)"}` }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200"
                style={{
                  left: musicOn ? "calc(100% - 18px)" : "2px",
                  background: musicOn ? "#00FFFF" : "rgba(255,255,255,0.3)",
                  boxShadow: musicOn ? "0 0 8px #00FFFF" : "none",
                }}
              />
            </button>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <div className="font-bold text-white text-sm flex items-center gap-1.5">
                {volume === 0 ? <VolumeX className="w-4 h-4 text-white/40" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
                Master Volume
              </div>
              <span className="text-xs font-black text-cyan-400">{volume}%</span>
            </div>
            <input
              data-testid="slider-volume"
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={e => changeVolume(Number(e.target.value))}
              className="w-full accent-cyan-400"
              style={{ accentColor: "#00FFFF" }}
            />
          </div>
        </motion.div>

        {/* Controls Reference */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-black/40 border border-white/10 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/60 text-xs uppercase tracking-widest font-bold">
              <Gamepad2 className="w-4 h-4" /> Controls
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setControlTab("ipad")}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-widest transition-all"
                style={{ background: controlTab==="ipad" ? "rgba(0,255,255,0.12)" : "transparent", color: controlTab==="ipad" ? "#00FFFF" : "rgba(255,255,255,0.3)", border: `1px solid ${controlTab==="ipad"?"#00FFFF40":"rgba(255,255,255,0.1)"}` }}
              >
                <Tablet className="w-3 h-3" /> iPad
              </button>
              <button
                onClick={() => setControlTab("pc")}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-widest transition-all"
                style={{ background: controlTab==="pc" ? "rgba(0,255,255,0.12)" : "transparent", color: controlTab==="pc" ? "#00FFFF" : "rgba(255,255,255,0.3)", border: `1px solid ${controlTab==="pc"?"#00FFFF40":"rgba(255,255,255,0.1)"}` }}
              >
                <Monitor className="w-3 h-3" /> PC
              </button>
            </div>
          </div>

          {controlTab === "ipad" ? (
            <div className="space-y-2">
              {[["Move","Left half joystick"],["Dash","DASH button (bottom-left)"],["Ability","⚡ button (bottom-right)"],["Talk / Interact","TALK button (overworld)"]].map(([a,b]) => (
                <div key={a} className="flex justify-between text-sm">
                  <span className="text-white/40">{a}</span>
                  <span className="text-white font-bold">{b}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <div className="text-[10px] text-white/25 uppercase tracking-widest mb-1.5">Player 1</div>
                {[["Move","WASD"],["Dash (no cooldown)","SHIFT"],["Ability","SPACE"],["Talk / Interact","SPACE (overworld)"]].map(([a,b]) => (
                  <div key={a} className="flex justify-between text-sm mb-1.5">
                    <span className="text-white/40">{a}</span>
                    <span className="text-white font-bold">{b}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/8 pt-3">
                <div className="text-[10px] text-white/25 uppercase tracking-widest mb-1.5">Player 2 (Local Co-op)</div>
                {[["Move","Arrow Keys"],["Dash","Enter"],["Ability",". (period)"]].map(([a,b]) => (
                  <div key={a} className="flex justify-between text-sm mb-1.5">
                    <span className="text-white/40">{a}</span>
                    <span className="text-orange-400 font-bold">{b}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        {/* Champion Status */}
        {(champion.earned || isChampionGauntletBeaten()) && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-yellow-500/8 border border-yellow-500/30 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-yellow-400/80 text-xs uppercase tracking-widest font-bold">
              <Trophy className="w-4 h-4" /> Champion Status
            </div>
            <div className="flex items-center gap-3">
              <div className="text-2xl font-black" style={{ color: tagColor, textShadow: `0 0 16px ${tagColor}` }}>
                ★ CHAMPION
              </div>
              <div className="text-white/30 text-xs">Online nametag colour:</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {["#FFD700","#00FFFF","#FF0055","#B400FF","#00FF88","#FF8800","#FF44FF","#FFFFFF"].map(col => (
                <button
                  key={col}
                  onClick={() => handleTagColorChange(col)}
                  className="w-8 h-8 rounded-full border-2 transition-all active:scale-90"
                  style={{ background: col, borderColor: tagColor===col ? "#FFFFFF" : "transparent", boxShadow: tagColor===col ? `0 0 12px ${col}` : "none" }}
                />
              ))}
            </div>
            <p className="text-white/25 text-xs">Your nametag shows above your shape in online lobbies.</p>
          </motion.div>
        )}

        {/* Creator badge — only visible once creator mode is already on */}
        {creator && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4 text-center"
          >
            <div className="text-purple-400 font-black uppercase tracking-widest text-sm">
              ◆ Creator Mode Active ◆
            </div>
            <div className="text-purple-400/50 text-xs mt-1">All content unlocked · No token costs</div>
          </motion.div>
        )}

        {/* About */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-black/40 border border-white/10 rounded-xl p-5"
        >
          <div className="flex items-center gap-2 text-white/60 text-xs uppercase tracking-widest font-bold mb-3">
            <Info className="w-4 h-4" /> About
          </div>
          <div className="text-white/40 text-xs leading-relaxed">
            <span className="text-cyan-400 font-black">NEON BEATS</span> — an original rhythm action game.<br />
            Beat levels to earn <span className="text-yellow-400 font-bold">◈ Neon Tokens</span> and unlock new characters.
          </div>
        </motion.div>

        {/* Danger Zone */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-red-950/20 border border-red-500/20 rounded-xl p-5"
        >
          <div className="flex items-center gap-2 text-red-400/70 text-xs uppercase tracking-widest font-bold mb-4">
            <AlertTriangle className="w-4 h-4" /> Danger Zone
          </div>

          {deleted ? (
            <div className="text-center py-2">
              <div className="text-green-400 text-sm font-bold mb-1">Save data deleted.</div>
              <div className="text-white/30 text-xs">Return to the home screen to start fresh.</div>
            </div>
          ) : (
            <>
              <div className="text-white/50 text-xs leading-relaxed mb-4">
                <span className="text-red-400 font-bold">Fresh Start</span> erases player progress, tokens, unlocked characters, and challenge completions. Creator Studio world-map content is protected.
              </div>
              <button
                data-testid="btn-delete-save"
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-red-400/70 text-sm font-bold uppercase tracking-widest hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-400 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                Delete Save Data
              </button>
            </>
          )}
        </motion.div>

      </div>

      {/* Delete confirmation modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-black/95 border border-red-500/40 rounded-2xl p-6 max-w-sm w-full shadow-[0_0_60px_rgba(255,0,0,0.15)]"
            >
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="w-6 h-6 text-red-400 flex-shrink-0" />
                <h2 className="text-lg font-black uppercase tracking-widest text-red-400">Delete Save?</h2>
              </div>

              <p className="text-white/60 text-sm leading-relaxed mb-2">This will permanently erase:</p>
              <ul className="text-white/40 text-xs space-y-1 mb-5 ml-3">
                <li>• All story progress</li>
                <li>• All Neon Tokens (◈)</li>
                <li>• All unlocked characters</li>
                <li>• All challenge completions</li>
                <li>• Creator Studio world-map content is kept</li>
              </ul>
              <p className="text-red-400/70 text-xs font-bold uppercase tracking-widest mb-6">
                ⚠ This cannot be undone.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-3 rounded-xl border border-white/15 text-white/50 text-sm font-bold uppercase tracking-widest hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button
                  data-testid="btn-confirm-delete"
                  onClick={handleDeleteSave}
                  className="flex-1 py-3 rounded-xl bg-red-900/40 border border-red-500/60 text-red-400 text-sm font-bold uppercase tracking-widest hover:bg-red-900/60 transition-all"
                >
                  Delete Everything
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
