import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, UserRound, LockKeyhole, Check, Coins } from "lucide-react";
import { getProfile, saveProfile, getTokens, buyProfileFrame, buyProfileBadge, PROFILE_FRAME_COSTS, PROFILE_BADGE_COSTS, isCreatorMode, type PlayerProfile } from "@/lib/storyProgress";

const frames: { id: PlayerProfile["frame"]; label: string; colors: string }[] = [
  { id: "neon", label: "Neon Grid", colors: "#00FFFF,#B400FF" },
  { id: "sunset", label: "Sunset Pulse", colors: "#FF0055,#FF8800" },
  { id: "matrix", label: "Matrix Rain", colors: "#00FF88,#00FFFF" },
  { id: "gold", label: "Gold Champion", colors: "#FFD700,#FF8800" },
];
const badges: { id: PlayerProfile["badge"]; label: string }[] = [
  { id: "rookie", label: "Rookie" }, { id: "groover", label: "Groover" }, { id: "creator", label: "Creator" },
];

export default function Profile() {
  const [profile, setProfile] = useState(getProfile);
  const [tokens, setTokens] = useState(getTokens);
  const [name, setName] = useState(profile.displayName);
  const [message, setMessage] = useState("");
  const refresh = () => { setProfile(getProfile()); setTokens(getTokens()); };
  const buy = (ok: boolean, restricted = false) => { setMessage(restricted ? "Creator badge is reserved for the creator." : ok ? "Profile updated." : "Not enough Neon Tokens."); refresh(); setTimeout(() => setMessage(""), 1800); };
  const setNameAndSave = () => { const next = { ...profile, displayName: name.trim().slice(0, 16) || "PLAYER" }; saveProfile(next); setProfile(next); setMessage("Name saved."); };
  return (
    <div className="min-h-screen bg-background text-white">
      <header className="sticky top-0 z-40 flex items-center gap-4 px-4 sm:px-8 py-4 bg-background/90 backdrop-blur border-b border-white/5">
        <Link href="/"><button className="flex items-center gap-2 text-white/60 hover:text-white p-2"><ArrowLeft className="w-5 h-5" /><span className="text-sm font-bold uppercase tracking-wider">Back</span></button></Link>
        <h1 className="text-xl font-black uppercase tracking-widest">Profile</h1>
        <div className="ml-auto flex items-center gap-2 text-yellow-400 font-black"><Coins className="w-4 h-4" />{tokens.toLocaleString()}</div>
      </header>
      <main className="max-w-lg mx-auto px-4 py-8 space-y-6">
        <section className="rounded-2xl border border-cyan-400/30 bg-cyan-400/5 p-6 text-center">
          <div className="mx-auto mb-4 w-24 h-24 rounded-2xl p-1" style={{ background: `linear-gradient(135deg,${frames.find(f=>f.id===profile.frame)?.colors})` }}>
            <div className="w-full h-full rounded-xl bg-black flex items-center justify-center"><UserRound className="w-12 h-12 text-cyan-300" /></div>
          </div>
          <div className="text-cyan-400 text-xs uppercase tracking-[.3em] font-black">{profile.badge}</div>
          <div className="text-white/40 text-xs mt-1">Your online multiplayer identity</div>
          <div className="flex gap-2 mt-5">
            <input value={name} onChange={e=>setName(e.target.value)} maxLength={16} className="min-w-0 flex-1 rounded-lg bg-black/60 border border-white/15 px-3 py-2 text-sm text-white" placeholder="Display name" />
            <button onClick={setNameAndSave} className="rounded-lg border border-cyan-400/50 px-4 text-cyan-300 text-xs font-black uppercase">Save</button>
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-[.25em] text-white/50 font-black">Profile Frames</h2>
          {frames.map(f => { const active=profile.frame===f.id; const owned=profile.ownedFrames.includes(f.id); const cost=PROFILE_FRAME_COSTS[f.id]; return (
            <button key={f.id} onClick={()=>buy(buyProfileFrame(f.id))} className="w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all" style={{borderColor:active?"#00FFFF66":"#ffffff18",background:active?"#00FFFF0d":"#ffffff05"}}>
              <span className="w-9 h-9 rounded-lg" style={{background:`linear-gradient(135deg,${f.colors})`, boxShadow:`0 0 12px ${f.colors.split(",")[0]}55`}} />
              <span className="flex-1 text-sm font-bold">{f.label}</span>{active?<Check className="w-4 h-4 text-cyan-300"/>:owned?<span className="text-cyan-300 text-[10px] font-black uppercase">Owned</span>:cost>0?<span className="text-yellow-400 text-xs font-black">◈ {cost}</span>:<LockKeyhole className="w-4 h-4 text-white/30"/>}
            </button>
          );})}
        </section>
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-[.25em] text-white/50 font-black">Badges</h2>
          <div className="grid grid-cols-3 gap-2">{badges.map(b=>{const active=profile.badge===b.id; const owned=profile.ownedBadges.includes(b.id); const restricted=b.id==="creator"&&!isCreatorMode(); const cost=PROFILE_BADGE_COSTS[b.id]; return <button key={b.id} onClick={()=>{if (!restricted) buy(buyProfileBadge(b.id)); else buy(false,true);}} className="p-3 rounded-xl border text-center text-xs font-bold" style={{borderColor:active?"#FFD70088":"#ffffff18",color:active?"#FFD700":"#ffffff99"}}>{b.label}<div className="mt-2 text-[10px] text-yellow-400">{restricted?"CREATOR ONLY":active?"EQUIPPED":owned?"OWNED":cost?`◈ ${cost}`:"FREE"}</div></button>})}</div>
        </section>
        {message && <div className="text-center text-cyan-300 text-xs font-bold uppercase tracking-widest">{message}</div>}
      </main>
    </div>
  );
}