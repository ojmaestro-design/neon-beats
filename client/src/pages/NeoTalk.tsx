import { Link } from "wouter";
import { ArrowLeft, MessageCircle, Bug, Swords, BookOpen, Send, Sparkles, Radio, Shield } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Topic = "briefing" | "bugs" | "strategy" | "lore";
type Message = { from: "neo" | "player"; text: string; topic?: Topic };

const topicData: Record<Exclude<Topic, "briefing">, { label: string; icon: typeof Bug; color: string; intro: string; replies: string[] }> = {
  bugs: {
    label: "Patch status", icon: Bug, color: "#FF8800",
    intro: "PATCH CHANNEL // live maintenance notes",
    replies: [
      "The local co-op input fix is in the patch queue. I am watching for the Enter key being held after a Player 2 dash.",
      "Boss designs now have a runtime sync check. If a boss looks like the default, open Creator Admin and run Content Scan before changing the design again.",
      "World-map creator content is protected from Fresh Start. That is intentional: player saves and authored worlds are separate systems.",
    ],
  },
  strategy: {
    label: "Combat coach", icon: Swords, color: "#00FF88",
    intro: "TACTICAL CHANNEL // recommend a strategy",
    replies: [
      "Do not hug the arena edges. Beams give you less reaction space there. Stay near the centre until you read the warning colour.",
      "Save your dash for a confirmed collision or a laser sweep. It has no cooldown, so use it to cross danger rather than panic-spam it.",
      "In local co-op, Player 2 can revive Player 1 by touching the neon orb. Keep one player moving while the other lines up the revive.",
      "For bosses, watch the charge animation: the longer the face holds its expression, the more important the next attack telegraph is.",
    ],
  },
  lore: {
    label: "World archive", icon: BookOpen, color: "#B400FF",
    intro: "ARCHIVE CHANNEL // recovered from the Source",
    replies: [
      "NEO-7 was built to translate rhythm signals from the Source. The N on my screen is not a name tag. It is a handshake protocol.",
      "The portals are not random doors. Each one is a compressed song fragment, and the bosses are corrupted conductors guarding the beat.",
      "Neon Tokens are crystallised score data. That is why the same currency can unlock a character, a profile frame, or a badge.",
    ],
  },
};

export default function NeoTalk() {
  const [topic, setTopic] = useState<Topic>("briefing");
  const [messages, setMessages] = useState<Message[]>([
    { from: "neo", text: "NEO-7 online. I can brief you on current patches, combat strategy, and the Neon Beats world. Ask me something specific." },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");

  const activeTopic = topic === "briefing" ? null : topicData[topic];
  const suggestions = useMemo(() => topic === "briefing"
    ? ["What bugs are being patched?", "How do I beat a boss?", "Tell me about the Source"]
    : topicData[topic].replies.slice(0, 2), [topic]);

  const neoReply = (question: string): string => {
    const q = question.toLowerCase();
    if (q.includes("bug") || q.includes("patch") || q.includes("broken")) return topicData.bugs.replies[0] + " " + topicData.bugs.replies[1];
    if (q.includes("boss") || q.includes("attack") || q.includes("beat") || q.includes("strategy")) return topicData.strategy.replies[1] + " " + topicData.strategy.replies[3];
    if (q.includes("coop") || q.includes("co-op") || q.includes("player 2") || q.includes("second player")) return "Player 2 has a dedicated touch control pad in the bottom-right during a local co-op level: arrows to move, DASH to evade, and ⚡ for their ability.";
    if (q.includes("token") || q.includes("profile") || q.includes("badge")) return topicData.lore.replies[2] + " Your profile keeps owned cosmetics separate from what you currently equip.";
    if (q.includes("source") || q.includes("lore") || q.includes("neo") || q.includes("portal")) return topicData.lore.replies[Math.floor(Math.random() * topicData.lore.replies.length)];
    return "I do not have that signal mapped yet. Try asking about bugs, bosses, co-op, tokens, portals, strategy, or the Source.";
  };

  const speak = (text: string, selectedTopic?: Topic) => {
    if (!text.trim() || typing) return;
    const question = text.trim();
    const reply = selectedTopic && selectedTopic !== "briefing"
      ? topicData[selectedTopic].replies[Math.floor(Math.random() * topicData[selectedTopic].replies.length)]
      : neoReply(question);
    setMessages(prev => [...prev, { from: "player", text: question }, { from: "neo", text: reply, topic: selectedTopic }]);
    setInput("");
    setTyping(true);
    setTyped("");
    let i = 0;
    const timer = window.setInterval(() => {
      i++;
      setTyped(reply.slice(0, i));
      if (i >= reply.length) { window.clearInterval(timer); setTyping(false); }
    }, 12);
  };

  useEffect(() => {
    if (!typing) setTyped("");
  }, [typing]);

  return <div className="min-h-screen bg-background text-white flex flex-col">
    <header className="flex items-center gap-4 px-4 sm:px-8 py-4 border-b border-white/5">
      <Link href="/"><button className="flex items-center gap-2 text-white/60 hover:text-white p-2"><ArrowLeft className="w-5 h-5"/><span className="text-sm font-bold uppercase tracking-wider">Back</span></button></Link>
      <h1 className="text-xl font-black uppercase tracking-widest text-cyan-300">Talk To Neo</h1>
      <div className="ml-auto flex items-center gap-2 text-[10px] text-green-300 uppercase tracking-widest"><Radio className="w-3 h-3 animate-pulse"/> Signal live</div>
    </header>
    <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-8 grid lg:grid-cols-[220px_1fr] gap-5">
      <aside className="space-y-2">
        <div className="text-[10px] text-white/30 uppercase tracking-[.25em] font-black mb-3">Neural channels</div>
        <button onClick={()=>setTopic("briefing")} className={`w-full flex items-center gap-2 rounded-xl p-3 text-left text-xs font-black uppercase tracking-wider border ${topic==="briefing"?"border-cyan-400/60 bg-cyan-400/10 text-cyan-300":"border-white/10 text-white/50"}`}><Sparkles className="w-4 h-4"/> Briefing</button>
        {(Object.keys(topicData) as Array<Exclude<Topic,"briefing">>).map(id=>{const t=topicData[id]; const Icon=t.icon; return <button key={id} onClick={()=>setTopic(id)} className={`w-full flex items-center gap-2 rounded-xl p-3 text-left text-xs font-black uppercase tracking-wider border ${topic===id?"border-white/40":"border-white/10 text-white/50"}`} style={topic===id?{borderColor:t.color,color:t.color,background:`${t.color}12`}:{}}><Icon className="w-4 h-4"/>{t.label}</button>})}
        <div className="mt-6 rounded-xl border border-white/10 bg-black/30 p-3 text-[10px] text-white/30 leading-relaxed"><Shield className="w-4 h-4 text-cyan-400 mb-2"/>Neo answers from the current Neon Beats systems and patch notes.</div>
      </aside>
      <div className="rounded-2xl border border-cyan-400/30 bg-black/60 shadow-[0_0_60px_rgba(0,255,255,.08)] overflow-hidden flex flex-col min-h-[560px]">
        <div className="p-5 border-b border-white/10 flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl border-2 border-cyan-400 bg-cyan-400/10 flex items-center justify-center shadow-[0_0_24px_rgba(0,255,255,.3)]"><div className="text-4xl font-black text-cyan-300">N</div></div>
          <div><div className="flex items-center gap-2 text-cyan-300 text-xs font-black uppercase tracking-[.3em]"><MessageCircle className="w-4 h-4"/> NEO-7</div><div className="text-white/35 text-xs mt-1">{activeTopic?.intro ?? "adaptive game assistant // ready for questions"}</div></div>
        </div>
        <div className="flex-1 p-5 space-y-4 overflow-y-auto">
          {messages.map((m,i)=><div key={i} className={`flex ${m.from==="player"?"justify-end":"justify-start"}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.from==="player"?"bg-purple-500/15 border border-purple-400/30 text-purple-100":"bg-cyan-400/5 border border-cyan-400/20 text-white/75"}`}><div className="text-[9px] uppercase tracking-widest font-black mb-1" style={{color:m.from==="player"?"#B400FF":"#00FFFF"}}>{m.from==="player"?"You":"Neo"}</div>{m.from==="neo" && i===messages.length-1 && typing ? typed : m.text}</div></div>)}
          {suggestions.length > 0 && !typing && <div className="flex flex-wrap gap-2 pt-2">{suggestions.map(s=><button key={s} onClick={()=>s.startsWith("What")||s.startsWith("How")||s.startsWith("Tell")?speak(s):speak(s,topic)} className="rounded-full border border-cyan-400/25 px-3 py-2 text-[10px] text-cyan-300 hover:bg-cyan-400/10">{s}</button>)}</div>}
        </div>
        <form onSubmit={e=>{e.preventDefault();speak(input);}} className="p-4 border-t border-white/10 flex gap-2">
          <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask Neo about Neon Beats..." className="min-w-0 flex-1 rounded-xl bg-black/60 border border-white/15 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/60"/>
          <button disabled={!input.trim()||typing} className="rounded-xl border border-cyan-400/50 px-4 text-cyan-300 disabled:opacity-30"><Send className="w-4 h-4"/></button>
        </form>
      </div>
    </main>
  </div>;
}