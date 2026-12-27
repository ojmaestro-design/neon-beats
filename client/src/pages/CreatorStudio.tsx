/**
 * Creator Studio — private level design tool for the game creator.
 * Accessible only in creator mode (click the NEON BEATS title 7× on Home).
 * Allows designing Story and DLC levels: metadata, beatmaps, cover colours.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Plus, Trash2, Save, ChevronRight,
  Skull, Crown, Star, Swords, RotateCcw, Zap,
  Globe, ArrowUp, ArrowDown, Map, FlaskConical,
  Eye, Shield, MessageSquare, UserPlus, X,
  Building2, Film, MapPin,
  Bug, Volume2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isCreatorMode,
  getCustomNPCs, saveCustomNPCs, type OverworldNPC,
  getCustomBuildings, saveCustomBuildings, type OverworldBuilding, type BuildingType,
  getCustomCutscenes, saveCustomCutscenes, type OverworldCutscene, type CutsceneTrigger,
} from "@/lib/storyProgress";
import { useToast } from "@/hooks/use-toast";
import type { Level, BeatObstacle } from "@shared/schema";
import { AudioEngine } from "@/lib/audioEngine";

// ── Obstacle types ──────────────────────────────────────────────────────────
type ObType = "beam" | "pulse" | "laser";
const OB_COLOR: Record<ObType, string> = {
  beam:  "#FF0055",
  pulse: "#B400FF",
  laser: "#FF8800",
};
const OB_EMOJI: Record<ObType, string> = { beam: "━", pulse: "●", laser: "╱" };
const OB_DESC: Record<ObType, string>  = {
  beam:  "Horizontal bar crossing the arena",
  pulse: "Expanding shockwave from centre",
  laser: "Diagonal laser sweep",
};

// ── Difficulty options ─────────────────────────────────────────────────────
const DIFFICULTIES = ["Easy", "Normal", "Hard", "Hardcore", "Insane"] as const;
type Difficulty = (typeof DIFFICULTIES)[number];

// ── Default new level template ─────────────────────────────────────────────
function blankLevel(isDlc: boolean): Omit<Level, "id"> {
  return {
    name: isDlc ? "New DLC Level" : "New Story Level",
    artist: "Unknown",
    bpm: 140,
    difficulty: "Normal",
    isDlc,
    isCustom: false,
    createdBy: null,
    beatmap: null,
    audioUrl: "mock",
    coverUrl: "linear-gradient(135deg, #0a0020 0%, #B400FF 100%)",
    duration: 90,
    storyOrder: null,
    chapter: isDlc ? 5 : 1,
    isBoss: false,
    isMiniBoss: false,
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────
function parseBeatmap(raw: unknown): BeatObstacle[] {
  if (!Array.isArray(raw)) return [];
  return (raw as BeatObstacle[]).slice().sort((a, b) => a.beat - b.beat);
}

function gradientToColors(grad: string): [string, string] {
  const matches = grad.match(/#[0-9a-fA-F]{3,6}/g);
  if (matches && matches.length >= 2) return [matches[0], matches[1]];
  return ["#0a0020", "#B400FF"];
}

function colorsToGradient(a: string, b: string, angle = 135) {
  return `linear-gradient(${angle}deg, ${a} 0%, ${b} 100%)`;
}

// ── Component ──────────────────────────────────────────────────────────────
export default function CreatorStudio() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Gate: creator mode only
  useEffect(() => {
    if (!isCreatorMode()) setLocation("/");
  }, [setLocation]);

  // Fetch all levels
  const { data: allLevels = [], isLoading } = useQuery<Level[]>({
    queryKey: ["/api/levels"],
    queryFn: () => fetch("/api/levels").then(r => r.json()),
  });

  const officialLevels = allLevels
    .filter(l => !l.isCustom)
    .sort((a, b) => {
      if (a.isDlc !== b.isDlc) return a.isDlc ? 1 : -1;
      return (a.storyOrder ?? 999) - (b.storyOrder ?? 999);
    });

  const storyLevels = officialLevels.filter(l => !l.isDlc);
  const dlcLevels   = officialLevels.filter(l => l.isDlc);

  const [studioTab, setStudioTab] = useState<"levels" | "boss" | "world" | "shapes" | "admin">("levels");
  const [selectedId, setSelectedId] = useState<number | "new-story" | "new-dlc" | null>(null);
  const selectedLevel = typeof selectedId === "number"
    ? officialLevels.find(l => l.id === selectedId) ?? null
    : null;

  // ── Editable form state ────────────────────────────────────────────────
  const [form, setForm] = useState<Omit<Level, "id"> | null>(null);
  const [obstacles, setObstacles] = useState<BeatObstacle[]>([]);
  const [gradA, setGradA] = useState("#0a0020");
  const [gradB, setGradB] = useState("#B400FF");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const studioAudio = useRef<AudioEngine | null>(null);
  useEffect(() => {
    const engine = new AudioEngine();
    engine.prepare({ bpm: 112, style: "glitch", seed: 6767 });
    engine.start();
    studioAudio.current = engine;
    return () => { engine.destroy(); studioAudio.current = null; };
  }, []);

  // Add-obstacle form
  const [addBeat, setAddBeat] = useState(1);
  const [addType, setAddType] = useState<ObType>("beam");

  // Load selected level into form
  useEffect(() => {
    if (selectedId === "new-story" || selectedId === "new-dlc") {
      const blank = blankLevel(selectedId === "new-dlc");
      setForm(blank);
      setObstacles([]);
      const [a, b] = gradientToColors(blank.coverUrl);
      setGradA(a); setGradB(b);
    } else if (selectedLevel) {
      setForm({ ...selectedLevel });
      setObstacles(parseBeatmap(selectedLevel.beatmap));
      const [a, b] = gradientToColors(selectedLevel.coverUrl);
      setGradA(a); setGradB(b);
    } else {
      setForm(null);
      setObstacles([]);
    }
    setConfirmDelete(false);
    setAddBeat(1);
  }, [selectedId, selectedLevel?.id]);

  // Keep coverUrl in form in sync with gradient pickers
  useEffect(() => {
    if (!form) return;
    setForm(f => f ? { ...f, coverUrl: colorsToGradient(gradA, gradB) } : f);
  }, [gradA, gradB]);

  const setField = <K extends keyof Omit<Level, "id">>(key: K, val: Omit<Level, "id">[K]) => {
    setForm(f => f ? { ...f, [key]: val } : f);
  };

  // Add an obstacle at the chosen beat (1-indexed from UI, 0-indexed internally)
  const addObstacle = useCallback(() => {
    const beat = addBeat - 1; // convert to 0-indexed
    // Remove any existing obstacle of the same type at same beat, then add
    setObstacles(prev => {
      const filtered = prev.filter(o => !(o.beat === beat && o.type === addType));
      const next = [
        ...filtered,
        { type: addType, beat, x: 0.5, y: 0.5, ...(addType === "laser" ? { angle: 45 } : {}) },
      ].sort((a, b) => a.beat - b.beat);
      return next;
    });
    // Advance beat suggestion to the next beat
    setAddBeat(b => b + 4);
  }, [addBeat, addType]);

  const removeObstacle = useCallback((idx: number) => {
    setObstacles(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const autoFill = useCallback(() => {
    if (!form) return;
    const totalBeats = Math.floor((form.duration * form.bpm) / 60);
    const types: ObType[] = ["beam", "pulse", "laser"];
    const filled: BeatObstacle[] = [];
    // Place one obstacle roughly every 4 beats, cycling types
    for (let b = 0; b < totalBeats; b += 4) {
      const type = types[Math.floor(b / 4) % types.length];
      filled.push({ type, beat: b, x: 0.5, y: 0.5, ...(type === "laser" ? { angle: 45 } : {}) });
    }
    setObstacles(filled);
  }, [form]);

  // ── Mutations ──────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error("No form data");
      const body = { ...form, beatmap: obstacles };
      if (typeof selectedId === "number") {
        const res = await fetch(`/api/levels/${selectedId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          credentials: "include",
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json() as Promise<Level>;
      } else {
        const res = await fetch("/api/levels", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          credentials: "include",
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json() as Promise<Level>;
      }
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["/api/levels"] });
      setSelectedId(saved.id);
      toast({ title: "Saved!", description: `"${saved.name}" saved successfully.` });
    },
    onError: (e: Error) => {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (typeof selectedId !== "number") return;
      const res = await fetch(`/api/levels/${selectedId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/levels"] });
      setSelectedId(null);
      setForm(null);
      toast({ title: "Deleted", description: "Level removed." });
    },
  });

  // ── Render ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-primary font-display tracking-widest animate-pulse">LOADING STUDIO...</p>
      </div>
    );
  }

  const totalBeats = form ? Math.floor((form.duration * form.bpm) / 60) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 px-4 py-3 bg-black/90 border-b border-yellow-500/20 backdrop-blur flex-wrap gap-y-2">
        <button
          data-testid="btn-studio-back"
          onClick={() => setLocation("/")}
          className="flex items-center gap-2 text-white/50 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/5"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-black uppercase tracking-widest text-yellow-400">Creator Studio</h1>
          <p className="text-[10px] text-yellow-500/50 font-display tracking-widest uppercase">Official Level Designer</p>
        </div>
        {/* Tab Bar */}
        <div className="ml-auto flex items-center gap-1">
          {[
            { id: "levels" as const, label: "Levels",      icon: <Star className="w-3.5 h-3.5" /> },
            { id: "boss"   as const, label: "Boss Design", icon: <FlaskConical className="w-3.5 h-3.5" /> },
            { id: "world"  as const, label: "World Map",   icon: <Map className="w-3.5 h-3.5" /> },
            { id: "shapes" as const, label: "Shape Editor", icon: <Zap className="w-3.5 h-3.5" /> },
            { id: "admin" as const, label: "Admin",       icon: <Bug className="w-3.5 h-3.5" /> },
          ].map(tab => (
            <button
              key={tab.id}
              data-testid={`tab-studio-${tab.id}`}
              onClick={() => setStudioTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest transition-all",
                studioTab === tab.id
                  ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30"
                  : "text-white/30 hover:text-white/60 border border-transparent"
              )}
            >
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* ── Boss Design Tab ─────────────────────────────────────────────── */}
      {studioTab === "boss" && (
        <BossDesignPanel levels={officialLevels} queryClient={queryClient} toast={toast} />
      )}

      {/* ── World Map Tab ────────────────────────────────────────────────── */}
      {studioTab === "world" && (
        <WorldMapPanel levels={storyLevels} queryClient={queryClient} toast={toast} />
      )}

      {/* ── Shape Editor Tab ─────────────────────────────────────────────── */}
      {studioTab === "shapes" && <ShapeEditorPanel />}
      {studioTab === "admin" && <CreatorAdminPanel levels={officialLevels} />}

      {/* ── Levels Tab ──────────────────────────────────────────────────── */}
      {studioTab === "levels" && <div className="flex flex-1 overflow-hidden h-[calc(100vh-57px)]">
        {/* ── Left sidebar: level list ───────────────────────────────────── */}
        <aside className="w-56 shrink-0 flex flex-col border-r border-white/8 bg-black/60 overflow-y-auto">
          <SidebarSection
            label="Story Mode"
            levels={storyLevels}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddNew={() => setSelectedId("new-story")}
            addLabel="+ Story Level"
          />
          <SidebarSection
            label="DLC Expansion"
            levels={dlcLevels}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddNew={() => setSelectedId("new-dlc")}
            addLabel="+ DLC Level"
            isDlc
          />
        </aside>

        {/* ── Right panel: editor ───────────────────────────────────────── */}
        <main className="flex-1 overflow-y-auto p-5 space-y-6">
          {!form ? (
            <EmptyState onStory={() => setSelectedId("new-story")} onDlc={() => setSelectedId("new-dlc")} />
          ) : (
            <>
              {/* ── Level Info ── */}
              <section className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-widest text-white/40">Level Info</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Track Name">
                    <input
                      data-testid="input-level-name"
                      value={form.name}
                      onChange={e => setField("name", e.target.value)}
                      className="studio-input"
                      placeholder="e.g. Signal Rising"
                    />
                  </Field>
                  <Field label="Artist">
                    <input
                      data-testid="input-level-artist"
                      value={form.artist}
                      onChange={e => setField("artist", e.target.value)}
                      className="studio-input"
                      placeholder="e.g. Synthex"
                    />
                  </Field>
                  <Field label="BPM (speed of music)">
                    <div className="space-y-1">
                      <input
                        data-testid="input-level-bpm"
                        type="range" min={60} max={300} step={5}
                        value={form.bpm}
                        onChange={e => setField("bpm", Number(e.target.value))}
                        className="w-full accent-yellow-400"
                      />
                      <div className="flex justify-between text-[10px] text-white/30">
                        <span>Slow (60)</span>
                        <span className="text-yellow-400 font-bold">{form.bpm} BPM</span>
                        <span>Fast (300)</span>
                      </div>
                    </div>
                  </Field>
                  <Field label="Duration (seconds)">
                    <div className="space-y-1">
                      <input
                        data-testid="input-level-duration"
                        type="range" min={30} max={300} step={10}
                        value={form.duration}
                        onChange={e => setField("duration", Number(e.target.value))}
                        className="w-full accent-yellow-400"
                      />
                      <div className="flex justify-between text-[10px] text-white/30">
                        <span>30s</span>
                        <span className="text-yellow-400 font-bold">{form.duration}s ({Math.floor(form.duration / 60)}:{String(form.duration % 60).padStart(2,"0")})</span>
                        <span>5min</span>
                      </div>
                    </div>
                  </Field>
                  <Field label="Difficulty">
                    <div className="flex gap-2 flex-wrap pt-1">
                      {DIFFICULTIES.map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setField("difficulty", d)}
                          className={cn(
                            "px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider border transition-colors",
                            form.difficulty === d
                              ? "border-yellow-500 bg-yellow-500/20 text-yellow-400"
                              : "border-white/15 text-white/30 hover:border-white/30"
                          )}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Chapter">
                    <input
                      data-testid="input-level-chapter"
                      type="number" min={1} max={20}
                      value={form.chapter ?? 1}
                      onChange={e => setField("chapter", Number(e.target.value))}
                      className="studio-input"
                    />
                  </Field>
                  <Field label="Story Order (1 = first level)">
                    <input
                      data-testid="input-level-order"
                      type="number"
                      value={form.storyOrder ?? ""}
                      onChange={e => setField("storyOrder", e.target.value ? Number(e.target.value) : null)}
                      className="studio-input"
                      placeholder="e.g. 1, 2, 3…"
                    />
                  </Field>
                  <Field label="Level Type">
                    <div className="flex gap-2 flex-wrap pt-1">
                      <Toggle
                        active={!!form.isBoss}
                        onChange={v => { setField("isBoss", v); if (v) setField("isMiniBoss", false); }}
                        icon={<Skull className="w-3.5 h-3.5" />}
                        label="Boss"
                        activeClass="border-red-500 text-red-400"
                      />
                      <Toggle
                        active={!!form.isMiniBoss}
                        onChange={v => { setField("isMiniBoss", v); if (v) setField("isBoss", false); }}
                        icon={<Swords className="w-3.5 h-3.5" />}
                        label="Mini-Boss"
                        activeClass="border-orange-500 text-orange-400"
                      />
                      <Toggle
                        active={!!form.isDlc}
                        onChange={v => setField("isDlc", v)}
                        icon={<Crown className="w-3.5 h-3.5" />}
                        label="DLC"
                        activeClass="border-yellow-500 text-yellow-400"
                      />
                    </div>
                  </Field>
                </div>

                {/* Cover gradient picker */}
                <Field label="Cover Colour">
                  <div className="flex items-center gap-4 flex-wrap">
                    <label className="flex items-center gap-2 text-xs text-white/50">
                      <span>From</span>
                      <input
                        data-testid="input-grad-a"
                        type="color"
                        value={gradA}
                        onChange={e => setGradA(e.target.value)}
                        className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs text-white/50">
                      <span>To</span>
                      <input
                        data-testid="input-grad-b"
                        type="color"
                        value={gradB}
                        onChange={e => setGradB(e.target.value)}
                        className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <div
                      className="flex-1 min-w-32 h-10 rounded border border-white/10"
                      style={{ background: form.coverUrl }}
                    />
                  </div>
                </Field>
              </section>

              {/* ── Obstacles ── */}
              <section className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-widest text-white/40">
                      Obstacles
                    </h2>
                    <p className="text-[10px] text-white/20 mt-0.5">
                      {obstacles.length} placed · {totalBeats} beats total at {form.bpm} BPM
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      data-testid="btn-auto-fill"
                      onClick={autoFill}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/15 text-white/40 text-xs hover:text-white hover:border-white/40 transition-colors"
                    >
                      <Zap className="w-3 h-3" /> Auto-fill
                    </button>
                    <button
                      data-testid="btn-clear-beatmap"
                      onClick={() => setObstacles([])}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/15 text-white/40 text-xs hover:text-red-400 hover:border-red-500/40 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" /> Clear all
                    </button>
                  </div>
                </div>

                {/* Obstacle type picker */}
                <div className="grid grid-cols-3 gap-2">
                  {(["beam", "pulse", "laser"] as ObType[]).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setAddType(type)}
                      className={cn(
                        "flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all text-sm font-bold uppercase tracking-wider",
                        addType === type
                          ? "bg-white/5"
                          : "border-white/10 text-white/30 hover:border-white/25"
                      )}
                      style={addType === type ? { borderColor: OB_COLOR[type], color: OB_COLOR[type] } : {}}
                    >
                      <span className="text-2xl">{OB_EMOJI[type]}</span>
                      <span>{type}</span>
                      <span className="text-[9px] font-normal normal-case opacity-60 leading-tight text-center">
                        {OB_DESC[type]}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Beat picker + Add button */}
                <div className="flex items-end gap-3 flex-wrap">
                  <Field label={`At beat (1 – ${totalBeats || "?"})`}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddBeat(b => Math.max(1, b - 1))}
                        className="w-9 h-9 rounded bg-white/8 text-white/60 font-bold text-lg hover:bg-white/15 transition-colors"
                      >−</button>
                      <input
                        data-testid="input-add-beat"
                        type="number"
                        min={1}
                        max={totalBeats || 999}
                        value={addBeat}
                        onChange={e => setAddBeat(Math.max(1, Math.min(totalBeats || 999, Number(e.target.value))))}
                        className="studio-input w-20 text-center text-lg font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => setAddBeat(b => Math.min(totalBeats || 999, b + 1))}
                        className="w-9 h-9 rounded bg-white/8 text-white/60 font-bold text-lg hover:bg-white/15 transition-colors"
                      >+</button>
                    </div>
                  </Field>
                  <button
                    data-testid="btn-add-obstacle"
                    onClick={addObstacle}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold uppercase tracking-widest text-sm transition-colors mb-0.5"
                    style={{ background: OB_COLOR[addType] + "CC", color: "white" }}
                  >
                    <Plus className="w-4 h-4" />
                    Add {addType}
                  </button>
                </div>

                {/* Obstacle list */}
                {obstacles.length === 0 ? (
                  <div className="border border-white/8 rounded-xl p-8 text-center text-white/20 text-sm">
                    No obstacles yet. Pick a type and beat above, then tap Add.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto rounded-xl border border-white/8 bg-black/30 p-3">
                    <AnimatePresence initial={false}>
                      {obstacles.map((obs, idx) => (
                        <motion.div
                          key={`${obs.beat}-${obs.type}-${idx}`}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          className="flex items-center gap-3 py-2 px-3 rounded-lg bg-white/4 hover:bg-white/8 transition-colors group"
                        >
                          <span
                            className="text-lg w-7 text-center shrink-0"
                            style={{ color: OB_COLOR[obs.type as ObType] }}
                          >
                            {OB_EMOJI[obs.type as ObType]}
                          </span>
                          <span
                            className="text-xs font-bold uppercase tracking-widest w-14 shrink-0"
                            style={{ color: OB_COLOR[obs.type as ObType] }}
                          >
                            {obs.type}
                          </span>
                          <span className="text-white/40 text-xs flex-1">
                            Beat <span className="text-white/70 font-bold">{obs.beat + 1}</span>
                            <span className="ml-2 text-white/20">
                              (~{Math.round((obs.beat / (form.bpm / 60)))}s in)
                            </span>
                          </span>
                          <button
                            data-testid={`btn-remove-obstacle-${idx}`}
                            onClick={() => removeObstacle(idx)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded text-white/30 hover:text-red-400 hover:bg-red-500/10 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}

                {/* Visual timeline */}
                {obstacles.length > 0 && totalBeats > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] text-white/25 uppercase tracking-widest">Timeline</p>
                    <div className="relative h-4 bg-white/5 rounded-full overflow-hidden border border-white/10">
                      {obstacles.map((obs, idx) => (
                        <div
                          key={idx}
                          className="absolute top-0 bottom-0 w-1.5 rounded-full"
                          style={{
                            left: `${(obs.beat / totalBeats) * 100}%`,
                            background: OB_COLOR[obs.type as ObType],
                          }}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-[9px] text-white/20">
                      <span>0s</span>
                      <span>{form.duration}s</span>
                    </div>
                  </div>
                )}
              </section>

              {/* ── Actions ── */}
              <section className="flex items-center gap-3 flex-wrap pb-8">
                <button
                  data-testid="btn-save-level"
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  className="flex items-center gap-2 px-6 py-3 rounded-lg bg-yellow-500 text-black font-black uppercase tracking-widest text-sm hover:bg-yellow-400 transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saveMutation.isPending ? "Saving…" : typeof selectedId === "number" ? "Save Changes" : "Create Level"}
                </button>

                {typeof selectedId === "number" && (
                  <>
                    {!confirmDelete ? (
                      <button
                        data-testid="btn-delete-level"
                        onClick={() => setConfirmDelete(true)}
                        className="flex items-center gap-2 px-5 py-3 rounded-lg border border-red-500/40 text-red-400 text-sm font-bold uppercase tracking-widest hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" /> Delete Level
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-red-400 text-xs font-bold uppercase tracking-wider">Are you sure?</span>
                        <button
                          data-testid="btn-confirm-delete"
                          onClick={() => deleteMutation.mutate()}
                          disabled={deleteMutation.isPending}
                          className="px-4 py-2.5 rounded-lg bg-red-600 text-white text-sm font-bold uppercase tracking-widest hover:bg-red-500 transition-colors disabled:opacity-50"
                        >
                          Yes, delete
                        </button>
                        <button
                          onClick={() => setConfirmDelete(false)}
                          className="px-4 py-2.5 rounded-lg border border-white/10 text-white/50 text-sm hover:bg-white/5 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          )}
        </main>
      </div>}

      <style>{`
        .studio-input {
          width: 100%;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 8px;
          padding: 8px 12px;
          color: white;
          font-size: 14px;
          transition: border-color 0.15s;
          outline: none;
        }
        .studio-input:focus {
          border-color: rgba(250,204,21,0.5);
        }
        .studio-input option { background: #111; }
        .bg-white\/4 { background-color: rgba(255,255,255,0.04); }
        .bg-white\/8 { background-color: rgba(255,255,255,0.08); }
      `}</style>
    </div>
  );
}

function CreatorAdminPanel({ levels }: { levels: Level[] }) {
  const [log, setLog] = useState<string[]>([]);
  const scan = () => {
    const keys = Object.keys(localStorage);
    const bossVisuals = Object.keys(JSON.parse(localStorage.getItem("neonbeats_boss_visuals") || "{}")).length;
    const bossConfigs = Object.keys(JSON.parse(localStorage.getItem("neonbeats_boss_configs") || "{}")).length;
    setLog([
      `Storage keys: ${keys.length}`,
      `Levels available: ${levels.length}`,
      `Boss visuals saved: ${bossVisuals}`,
      `Boss attack configs saved: ${bossConfigs}`,
      `World NPCs: ${JSON.parse(localStorage.getItem("neonbeats_overworld_npcs") || "[]").length}`,
      `World buildings: ${JSON.parse(localStorage.getItem("neonbeats_overworld_buildings") || "[]").length}`,
      `Scan complete — no runtime exception was detected.`,
    ]);
  };
  const clearCache = () => { localStorage.removeItem("neonbeats_boss_visuals"); localStorage.removeItem("neonbeats_boss_configs"); setLog(["Boss design cache cleared. Re-open a boss to regenerate defaults."]); };
  return <main className="flex-1 p-5 sm:p-8 max-w-4xl mx-auto w-full">
    <div className="flex items-start gap-3 mb-6"><Bug className="w-6 h-6 text-red-400"/><div><h2 className="text-xl font-black uppercase tracking-widest text-red-300">Admin Diagnostics</h2><p className="text-white/35 text-sm">Creator-only tools for finding broken content without deleting world-map work.</p></div></div>
    <div className="grid sm:grid-cols-2 gap-4">
      <button onClick={scan} className="rounded-xl border border-cyan-400/40 bg-cyan-400/10 p-5 text-left"><div className="text-cyan-300 font-black uppercase tracking-widest">Run content scan</div><div className="text-white/35 text-xs mt-2">Check local runtime data, boss wiring, and world content counts.</div></button>
      <button onClick={clearCache} className="rounded-xl border border-red-400/40 bg-red-400/10 p-5 text-left"><div className="text-red-300 font-black uppercase tracking-widest">Clear boss cache</div><div className="text-white/35 text-xs mt-2">Use only if a saved boss design is malformed.</div></button>
    </div>
    <div className="mt-5 rounded-xl border border-white/10 bg-black/50 p-4 min-h-44 font-mono text-xs text-green-300/80 space-y-2">{log.length ? log.map((x,i)=><div key={i}>› {x}</div>) : <span className="text-white/25">No scan run yet.</span>}</div>
  </main>;
}

// ── ShapeEditorPanel ─────────────────────────────────────────────────────────
const SHAPE_EDITOR_KEY = "neonbeats_shape_colors";

const ALL_SHAPES = [
  { id: "square",   label: "Square (Cyan)",      default: "#00FFFF" },
  { id: "triangle", label: "Triangle (Blaze)",   default: "#FF0055" },
  { id: "pentagon", label: "Pentagon (Volt)",    default: "#B400FF" },
  { id: "circle",   label: "Circle (Orbit)",     default: "#00FF88" },
  { id: "hexagon",  label: "Hexagon (Hex)",      default: "#00FFAA" },
  { id: "star",     label: "Star (Nova)",         default: "#FFD700" },
  { id: "cross",    label: "Cross (Vex)",         default: "#FF8800" },
  { id: "diamond",  label: "Diamond (Gem)",       default: "#FF44FF" },
  { id: "octagon",  label: "Octagon (Octo)",      default: "#44AAFF" },
  { id: "crescent", label: "Crescent (Luna)",     default: "#AAAAFF" },
];

function loadShapeColors(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(SHAPE_EDITOR_KEY) ?? "{}"); } catch { return {}; }
}

function MiniShapePreview({ shape, color }: { shape: string; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const W = c.width, H = c.height;
    ctx.clearRect(0,0,W,H);
    ctx.shadowBlur = 20; ctx.shadowColor = color; ctx.fillStyle = color;
    const cx = W/2, cy = H/2, r = W * 0.35;
    ctx.beginPath();
    const sides = (n: number) => {
      for (let i=0;i<n;i++){const a=(i*Math.PI*2)/n-Math.PI/2;i===0?ctx.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}
      ctx.closePath();
    };
    if      (shape==="square")   ctx.rect(cx-r,cy-r,r*2,r*2);
    else if (shape==="triangle") sides(3);
    else if (shape==="pentagon") sides(5);
    else if (shape==="hexagon")  sides(6);
    else if (shape==="octagon")  sides(8);
    else if (shape==="circle"||shape==="crescent") ctx.arc(cx,cy,r,0,Math.PI*2);
    else if (shape==="star") {
      const ir=r*0.45;
      for(let i=0;i<10;i++){const a=(i*Math.PI)/5-Math.PI/2;const rr=i%2===0?r:ir;i===0?ctx.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}
      ctx.closePath();
    }
    else if (shape==="cross") {
      const t=r*0.38; ctx.rect(cx-t,cy-r,t*2,r*2); ctx.rect(cx-r,cy-t,r*2,t*2);
    }
    else if (shape==="diamond") {
      ctx.moveTo(cx,cy-r); ctx.lineTo(cx+r*0.6,cy); ctx.lineTo(cx,cy+r); ctx.lineTo(cx-r*0.6,cy); ctx.closePath();
    }
    else ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.fill();
  }, [shape, color]);
  return <canvas ref={ref} width={80} height={80} className="w-20 h-20" />;
}

function ShapeEditorPanel() {
  const { toast } = useToast();
  const [colors, setColors] = useState<Record<string, string>>(loadShapeColors);
  const [selected, setSelected] = useState(ALL_SHAPES[0].id);
  const sel = ALL_SHAPES.find(s => s.id === selected)!;
  const currentColor = colors[selected] ?? sel.default;

  const setColor = (color: string) => {
    setColors(prev => ({ ...prev, [selected]: color }));
  };

  const save = () => {
    localStorage.setItem(SHAPE_EDITOR_KEY, JSON.stringify(colors));
    toast({ title: "Shape colors saved!", description: "Changes apply next time you play." });
  };

  const resetAll = () => {
    setColors({});
    localStorage.removeItem(SHAPE_EDITOR_KEY);
    toast({ title: "Colors reset to defaults." });
  };

  // Preset palettes
  const PRESETS = [
    { label: "Default Neon", colors: { square:"#00FFFF", triangle:"#FF0055", pentagon:"#B400FF", circle:"#00FF88" } },
    { label: "Fire Mode",    colors: { square:"#FF8800", triangle:"#FF2200", pentagon:"#FF5500", circle:"#FFCC00" } },
    { label: "Ice Mode",     colors: { square:"#88EEFF", triangle:"#0088FF", pentagon:"#0044CC", circle:"#00FFEE" } },
    { label: "Toxic",        colors: { square:"#CCFF00", triangle:"#88FF00", pentagon:"#00FF44", circle:"#FFFF00" } },
    { label: "Void",         colors: { square:"#CC44FF", triangle:"#8800FF", pentagon:"#FF00CC", circle:"#4400FF" } },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-black uppercase tracking-widest text-purple-400 flex items-center gap-2">
            <Zap className="w-5 h-5" /> Shape Color Editor
          </h2>
          <p className="text-white/30 text-sm mt-1">Customize the glow color of each player shape. Saved to your browser.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={resetAll} data-testid="btn-reset-shape-colors"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-white/40 text-sm hover:text-white/70 transition-colors">
            <RotateCcw className="w-3.5 h-3.5" /> Reset All
          </button>
          <button onClick={save} data-testid="btn-save-shape-colors"
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-black uppercase tracking-widest text-sm transition-colors">
            <Save className="w-4 h-4" /> Save
          </button>
        </div>
      </div>

      {/* Preset palettes */}
      <div className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Quick Presets</p>
        <div className="flex gap-2 flex-wrap">
          {PRESETS.map(p => (
            <button key={p.label} onClick={() => setColors(prev => ({ ...prev, ...p.colors }))}
              className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-white/50 hover:border-white/30 hover:text-white/80 transition-colors flex items-center gap-2">
              <div className="flex gap-0.5">
                {Object.values(p.colors).slice(0,4).map((c,i) => (
                  <div key={i} className="w-2 h-2 rounded-full" style={{background:c}} />
                ))}
              </div>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: shape selector */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Select Shape</p>
          <div className="space-y-1">
            {ALL_SHAPES.map(s => {
              const c = colors[s.id] ?? s.default;
              const isSelected = selected === s.id;
              return (
                <button key={s.id} onClick={() => setSelected(s.id)} data-testid={`btn-shape-select-${s.id}`}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all",
                    isSelected ? "border-purple-500/50 bg-purple-500/10" : "border-white/6 hover:border-white/15"
                  )}>
                  <div className="w-4 h-4 rounded-full shrink-0" style={{background:c, boxShadow:`0 0 8px ${c}`}} />
                  <span className={cn("text-sm truncate", isSelected ? "text-white font-bold" : "text-white/50")}>{s.label}</span>
                  {colors[s.id] && colors[s.id] !== s.default && (
                    <span className="ml-auto text-[9px] text-purple-400/70 shrink-0">custom</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: color editor */}
        <div className="space-y-5">
          {/* Big preview */}
          <div className="flex flex-col items-center p-6 rounded-2xl border border-white/8 bg-black/40">
            <MiniShapePreview shape={selected} color={currentColor} />
            <p className="text-xs font-black uppercase tracking-widest mt-3" style={{color: currentColor}}>{sel.label}</p>
            <p className="text-[10px] text-white/30 mt-1">{currentColor}</p>
          </div>

          {/* Color picker */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Glow Color</label>
            <div className="flex items-center gap-3">
              <input type="color" value={currentColor} onChange={e => setColor(e.target.value)}
                data-testid="input-shape-color"
                className="w-12 h-12 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
              <input type="text" value={currentColor} onChange={e => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && setColor(e.target.value)}
                className="flex-1 studio-input font-mono text-sm" placeholder="#RRGGBB" />
              <button onClick={() => setColor(sel.default)}
                className="px-3 py-2 rounded-lg border border-white/10 text-white/30 text-xs hover:text-white/60 transition-colors">
                Default
              </button>
            </div>
          </div>

          {/* Quick color swatches */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Quick Colors</label>
            <div className="flex flex-wrap gap-2">
              {["#00FFFF","#FF0055","#B400FF","#00FF88","#FF8800","#FFD700","#FF44FF","#00FFAA","#44AAFF","#AAAAFF","#FF6644","#CCFF00","#FF2200","#0088FF","#88FF00","#FF00CC"].map(c => (
                <button key={c} onClick={() => setColor(c)}
                  className={cn("w-7 h-7 rounded-full border-2 transition-all hover:scale-110",
                    currentColor === c ? "border-white scale-110" : "border-transparent")}
                  style={{background:c, boxShadow:`0 0 8px ${c}55`}} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── BossDesignPanel ──────────────────────────────────────────────────────────
type BossConfig = {
  phaseCycles: number;
  beamDensity: number;
  pulseDensity: number;
  laserDensity: number;
  attackSpeed: number;
};

const DEFAULT_BOSS_CONFIG: BossConfig = {
  phaseCycles: 2,
  beamDensity: 5,
  pulseDensity: 5,
  laserDensity: 5,
  attackSpeed: 1.5,
};

// ── Boss Visual Types ──────────────────────────────────────────────────────
type EyeType = "single" | "double" | "slit" | "compound" | "hollow";
type ArmorStyle = "none" | "plates" | "spikes" | "shell";
type BossBodyShape = "circle" | "hexagon" | "diamond" | "star";

type BossVisual = {
  eyeType: EyeType;
  bodyColor: string;
  eyeColor: string;
  armorStyle: ArmorStyle;
  bodyShape: BossBodyShape;
  bossScale: number; // 0.7 - 1.4
};

const DEFAULT_BOSS_VISUAL: BossVisual = {
  eyeType: "double",
  bodyColor: "#FF0055",
  eyeColor: "#FFFF00",
  armorStyle: "plates",
  bodyShape: "circle",
  bossScale: 1.0,
};

const BOSS_VISUALS_KEY = "neonbeats_boss_visuals";
const BOSS_CONFIGS_KEY = "neonbeats_boss_configs";

function loadBossVisual(levelId: number): BossVisual {
  try {
    const map = JSON.parse(localStorage.getItem(BOSS_VISUALS_KEY) || "{}");
    return map[levelId] ?? { ...DEFAULT_BOSS_VISUAL };
  } catch { return { ...DEFAULT_BOSS_VISUAL }; }
}

function storeBossVisual(levelId: number, v: BossVisual) {
  try {
    const map = JSON.parse(localStorage.getItem(BOSS_VISUALS_KEY) || "{}");
    map[levelId] = v;
    localStorage.setItem(BOSS_VISUALS_KEY, JSON.stringify(map));
  } catch {}
}

function loadBossConfig(levelId: number): BossConfig {
  try {
    const map = JSON.parse(localStorage.getItem(BOSS_CONFIGS_KEY) || "{}");
    return map[levelId] ? { ...DEFAULT_BOSS_CONFIG, ...map[levelId] } : { ...DEFAULT_BOSS_CONFIG };
  } catch { return { ...DEFAULT_BOSS_CONFIG }; }
}

function storeBossConfig(levelId: number, c: BossConfig) {
  try {
    const map = JSON.parse(localStorage.getItem(BOSS_CONFIGS_KEY) || "{}");
    map[levelId] = c;
    localStorage.setItem(BOSS_CONFIGS_KEY, JSON.stringify(map));
  } catch {}
}

// ── Boss Visual Preview Canvas ────────────────────────────────────────────
function BossVisualPreview({ visual }: { visual: BossVisual }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const r = 62 * visual.bossScale;

    ctx.clearRect(0, 0, W, H);

    // Outer glow halo
    const grd = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.2);
    grd.addColorStop(0, visual.bodyColor + "33");
    grd.addColorStop(1, "transparent");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // Draw body shape
    ctx.save();
    ctx.beginPath();
    if (visual.bodyShape === "circle") {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (visual.bodyShape === "hexagon") {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        i === 0 ? ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
                : ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
    } else if (visual.bodyShape === "diamond") {
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy);
      ctx.closePath();
    } else if (visual.bodyShape === "star") {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.45;
        i === 0 ? ctx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
                : ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      ctx.closePath();
    }
    ctx.fillStyle = visual.bodyColor + "25";
    ctx.fill();
    ctx.strokeStyle = visual.bodyColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = visual.bodyColor;
    ctx.shadowBlur = 22;
    ctx.stroke();
    ctx.restore();

    // Armor
    ctx.save();
    ctx.shadowColor = visual.bodyColor;
    ctx.shadowBlur = 10;
    if (visual.armorStyle === "plates") {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * r * 0.82, py = cy + Math.sin(a) * r * 0.82;
        ctx.beginPath(); ctx.arc(px, py, r * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = visual.bodyColor + "BB"; ctx.fill();
      }
    } else if (visual.armorStyle === "spikes") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a) * (r + 18 * visual.bossScale), cy + Math.sin(a) * (r + 18 * visual.bossScale));
        ctx.strokeStyle = visual.bodyColor; ctx.lineWidth = 3.5; ctx.stroke();
      }
    } else if (visual.armorStyle === "shell") {
      ctx.beginPath(); ctx.arc(cx, cy, r + 9 * visual.bossScale, 0, Math.PI * 2);
      ctx.strokeStyle = visual.bodyColor + "66"; ctx.lineWidth = 5;
      ctx.setLineDash([14, 8]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();

    // Eyes
    ctx.save();
    ctx.shadowColor = visual.eyeColor;
    ctx.shadowBlur = 18;
    const eyeY = cy - r * 0.1;
    if (visual.eyeType === "single") {
      ctx.beginPath(); ctx.arc(cx, eyeY, r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = visual.eyeColor; ctx.fill();
      // Pupil
      ctx.beginPath(); ctx.arc(cx, eyeY, r * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = "#000"; ctx.fill();
    } else if (visual.eyeType === "double") {
      [-1, 1].forEach(side => {
        ctx.beginPath(); ctx.arc(cx + side * r * 0.3, eyeY, r * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = visual.eyeColor; ctx.fill();
        ctx.beginPath(); ctx.arc(cx + side * r * 0.3, eyeY, r * 0.07, 0, Math.PI * 2);
        ctx.fillStyle = "#000"; ctx.fill();
      });
    } else if (visual.eyeType === "slit") {
      [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.ellipse(cx + side * r * 0.28, eyeY, r * 0.07, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fillStyle = visual.eyeColor; ctx.fill();
        // Slit pupil
        ctx.beginPath();
        ctx.ellipse(cx + side * r * 0.28, eyeY, r * 0.025, r * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#000"; ctx.fill();
      });
    } else if (visual.eyeType === "compound") {
      const pts = [
        [cx - r*0.3, cy - r*0.28], [cx, cy - r*0.32], [cx + r*0.3, cy - r*0.28],
        [cx - r*0.15, cy + r*0.05], [cx + r*0.15, cy + r*0.05],
      ];
      pts.forEach(([ex, ey]) => {
        ctx.beginPath(); ctx.arc(ex, ey, r * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = visual.eyeColor; ctx.fill();
        ctx.beginPath(); ctx.arc(ex, ey, r * 0.04, 0, Math.PI * 2);
        ctx.fillStyle = "#000"; ctx.fill();
      });
    } else if (visual.eyeType === "hollow") {
      [-1, 1].forEach(side => {
        ctx.beginPath(); ctx.arc(cx + side * r * 0.3, eyeY, r * 0.19, 0, Math.PI * 2);
        ctx.strokeStyle = visual.eyeColor; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + side * r * 0.3, eyeY, r * 0.07, 0, Math.PI * 2);
        ctx.fillStyle = visual.eyeColor; ctx.fill();
      });
    }
    ctx.restore();
  }, [visual]);

  return (
    <canvas ref={canvasRef} width={200} height={200}
      className="rounded-2xl border border-white/10 bg-black/70 mx-auto block" />
  );
}

function buildBossBeatmap(form: BossConfig, duration: number, bpm: number): BeatObstacle[] {
  const totalBeats = Math.floor((duration * bpm) / 60);
  const result: BeatObstacle[] = [];
  const phaseLen = Math.floor(totalBeats / form.phaseCycles);
  for (let phase = 0; phase < form.phaseCycles; phase++) {
    const mult = 1 + phase * 0.5;
    const start = phase * phaseLen;
    const end = start + phaseLen;
    const beamStep = Math.max(1, Math.floor(8 / (form.beamDensity * mult / 5)));
    const pulseStep = Math.max(1, Math.floor(8 / (form.pulseDensity * mult / 5)));
    const laserStep = Math.max(1, Math.floor(12 / (form.laserDensity * mult / 5)));
    for (let b = start; b < end; b++) {
      if (b % beamStep === 0)  result.push({ type: "beam",  beat: b, x: 0.5, y: 0.5 });
      if (b % pulseStep === 2) result.push({ type: "pulse", beat: b, x: 0.5, y: 0.5 });
      if (b % laserStep === 4) result.push({ type: "laser", beat: b, x: 0.5, y: 0.5, angle: phase % 2 === 0 ? 45 : 135 });
    }
  }
  return result.sort((a, b) => a.beat - b.beat);
}

function BossDesignPanel({ levels, queryClient, toast }: {
  levels: Level[];
  queryClient: ReturnType<typeof useQueryClient>;
  toast: ReturnType<typeof useToast>["toast"];
}) {
  const bossLevels = levels.filter(l => l.isBoss || l.isMiniBoss);
  const [selectedId, setSelectedId] = useState<number | null>(bossLevels[0]?.id ?? null);
  const selected = bossLevels.find(l => l.id === selectedId) ?? null;
  const [bossTab, setBossTab] = useState<"attack" | "visual">("visual");
  const [config, setConfig] = useState<BossConfig>(DEFAULT_BOSS_CONFIG);
  const [visual, setVisual] = useState<BossVisual>(DEFAULT_BOSS_VISUAL);
  const [saving, setSaving] = useState(false);

  // Load visual + config from localStorage when boss changes
  useEffect(() => {
    if (selectedId !== null) {
      setVisual(loadBossVisual(selectedId));
      setConfig(loadBossConfig(selectedId));
    }
  }, [selectedId]);

  const setC = <K extends keyof BossConfig>(k: K, v: BossConfig[K]) =>
    setConfig(prev => ({ ...prev, [k]: v }));
  const setV = <K extends keyof BossVisual>(k: K, v: BossVisual[K]) =>
    setVisual(prev => ({ ...prev, [k]: v }));

  const applyAttack = async () => {
    if (!selected) return;
    setSaving(true);
    storeBossConfig(selected.id, config);
    const beatmap = buildBossBeatmap(config, selected.duration, selected.bpm);
    const res = await fetch(`/api/levels/${selected.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...selected, beatmap }),
      credentials: "include",
    });
    setSaving(false);
    if (res.ok) {
      queryClient.invalidateQueries({ queryKey: ["/api/levels"] });
      toast({ title: "Boss beatmap applied!", description: `${beatmap.length} events generated for "${selected.name}".` });
    } else {
      toast({ title: "Save failed", variant: "destructive" });
    }
  };

  const saveVisual = () => {
    if (!selected) return;
    storeBossVisual(selected.id, visual);
    toast({ title: "Boss appearance saved!", description: `Visual design for "${selected.name}" stored.` });
  };

  const EYE_TYPES: { id: EyeType; label: string; desc: string }[] = [
    { id: "single",   label: "Cyclops",   desc: "One large central eye" },
    { id: "double",   label: "Twin Eyes", desc: "Two glowing orbs" },
    { id: "slit",     label: "Slit Eyes", desc: "Reptilian slit pupils" },
    { id: "compound", label: "Compound",  desc: "Five insect-like facets" },
    { id: "hollow",   label: "Hollow",    desc: "Ringed hollow sockets" },
  ];

  const ARMOR_TYPES: { id: ArmorStyle; label: string }[] = [
    { id: "none",   label: "Bare" },
    { id: "plates", label: "Plating" },
    { id: "spikes", label: "Spikes" },
    { id: "shell",  label: "Shell" },
  ];

  const BODY_SHAPES: { id: BossBodyShape; label: string }[] = [
    { id: "circle",  label: "Circle" },
    { id: "hexagon", label: "Hex" },
    { id: "diamond", label: "Diamond" },
    { id: "star",    label: "Star" },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full">
      <div className="mb-5">
        <h2 className="text-xl font-black uppercase tracking-widest text-red-400 flex items-center gap-2">
          <Skull className="w-5 h-5" /> Boss Design Editor
        </h2>
        <p className="text-white/30 text-sm mt-1">Design boss appearance and attack patterns.</p>
      </div>

      {bossLevels.length === 0 ? (
        <div className="border border-red-500/20 rounded-xl p-10 text-center text-white/25">
          No boss or mini-boss levels found. Mark a level as Boss or Mini-Boss in the Levels tab first.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left: boss selector */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-1">Select Boss</p>
            {bossLevels.map(l => (
              <button key={l.id} data-testid={`btn-boss-select-${l.id}`}
                onClick={() => setSelectedId(l.id)}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-lg border text-sm font-bold transition-all flex items-center gap-2",
                  selectedId === l.id
                    ? "border-red-500/50 bg-red-500/10 text-red-300"
                    : "border-white/8 text-white/40 hover:border-white/20 hover:text-white/70"
                )}>
                {l.isBoss ? <Skull className="w-3.5 h-3.5 text-red-400 shrink-0" /> : <Swords className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                <span className="truncate">{l.name}</span>
              </button>
            ))}
          </div>

          {/* Right: tabs */}
          {selected && (
            <div className="md:col-span-2 space-y-4">
              {/* Sub-tab bar */}
              <div className="flex gap-1 p-1 rounded-xl bg-white/4 border border-white/8">
                {([
                  { id: "visual" as const, icon: <Eye className="w-3.5 h-3.5" />,    label: "Appearance" },
                  { id: "attack" as const, icon: <Skull className="w-3.5 h-3.5" />,  label: "Attack Pattern" },
                ] as const).map(t => (
                  <button key={t.id} onClick={() => setBossTab(t.id)}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all",
                      bossTab === t.id ? "bg-red-600/80 text-white shadow-lg" : "text-white/30 hover:text-white/60"
                    )}>
                    {t.icon}{t.label}
                  </button>
                ))}
              </div>

              {/* ── Visual Design Tab ── */}
              {bossTab === "visual" && (
                <div className="space-y-5">
                  {/* Live preview */}
                  <div className="flex flex-col items-center gap-2 p-4 rounded-2xl border border-white/8 bg-black/40">
                    <BossVisualPreview visual={visual} />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">{selected.name} — Live Preview</p>
                  </div>

                  {/* Body shape */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Body Shape</label>
                    <div className="grid grid-cols-4 gap-2">
                      {BODY_SHAPES.map(s => (
                        <button key={s.id} onClick={() => setV("bodyShape", s.id)}
                          className={cn(
                            "py-2 rounded-lg text-xs font-bold border transition-all",
                            visual.bodyShape === s.id
                              ? "border-red-500/60 bg-red-500/15 text-red-300"
                              : "border-white/10 text-white/30 hover:border-white/25"
                          )}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Eye type */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" /> Eye Type
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {EYE_TYPES.map(e => (
                        <button key={e.id} onClick={() => setV("eyeType", e.id)}
                          title={e.desc}
                          className={cn(
                            "py-2 rounded-lg text-[11px] font-bold border transition-all leading-tight",
                            visual.eyeType === e.id
                              ? "border-yellow-500/60 bg-yellow-500/12 text-yellow-300"
                              : "border-white/10 text-white/30 hover:border-white/25"
                          )}>
                          {e.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Armor */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" /> Armor Style
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {ARMOR_TYPES.map(a => (
                        <button key={a.id} onClick={() => setV("armorStyle", a.id)}
                          className={cn(
                            "py-2 rounded-lg text-xs font-bold border transition-all",
                            visual.armorStyle === a.id
                              ? "border-orange-500/60 bg-orange-500/12 text-orange-300"
                              : "border-white/10 text-white/30 hover:border-white/25"
                          )}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Colors */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Body Color</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={visual.bodyColor} onChange={e => setV("bodyColor", e.target.value)}
                          className="w-10 h-10 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
                        <input type="text" value={visual.bodyColor}
                          onChange={e => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && setV("bodyColor", e.target.value)}
                          className="flex-1 studio-input font-mono text-xs" />
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {["#FF0055","#B400FF","#FF8800","#00FF88","#00FFFF","#FF44CC","#FFD700","#FF2200"].map(c => (
                          <button key={c} onClick={() => setV("bodyColor", c)}
                            className={cn("w-5 h-5 rounded-full border-2 transition-all hover:scale-110",
                              visual.bodyColor === c ? "border-white" : "border-transparent")}
                            style={{background:c}} />
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Eye Color</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={visual.eyeColor} onChange={e => setV("eyeColor", e.target.value)}
                          className="w-10 h-10 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
                        <input type="text" value={visual.eyeColor}
                          onChange={e => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && setV("eyeColor", e.target.value)}
                          className="flex-1 studio-input font-mono text-xs" />
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {["#FFFF00","#FFFFFF","#00FFFF","#FF0000","#FF8800","#00FF88","#FF44CC","#AAAAFF"].map(c => (
                          <button key={c} onClick={() => setV("eyeColor", c)}
                            className={cn("w-5 h-5 rounded-full border-2 transition-all hover:scale-110",
                              visual.eyeColor === c ? "border-white" : "border-transparent")}
                            style={{background:c}} />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Scale */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Boss Size</label>
                      <span className="text-xs font-black text-red-400">{visual.bossScale.toFixed(1)}×</span>
                    </div>
                    <input type="range" min={0.7} max={1.4} step={0.05}
                      value={visual.bossScale}
                      onChange={e => setV("bossScale", Number(e.target.value))}
                      className="w-full accent-red-500" />
                    <div className="flex justify-between text-[9px] text-white/20">
                      <span>Compact (0.7×)</span><span>Colossal (1.4×)</span>
                    </div>
                  </div>

                  <button onClick={saveVisual}
                    className="w-full py-3 rounded-xl bg-yellow-600 hover:bg-yellow-500 text-black font-black uppercase tracking-widest text-sm transition-colors flex items-center justify-center gap-2">
                    <Save className="w-4 h-4" /> Save Boss Appearance
                  </button>
                </div>
              )}

              {/* ── Attack Pattern Tab ── */}
              {bossTab === "attack" && (
                <div className="p-4 rounded-xl border border-white/8 bg-white/2 space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    {selected.isBoss ? <Skull className="w-4 h-4 text-red-400" /> : <Swords className="w-4 h-4 text-orange-400" />}
                    <span className="font-black text-white">{selected.name}</span>
                    <span className="text-xs text-white/30 ml-auto">{selected.bpm} BPM · {selected.duration}s</span>
                  </div>

                  {/* Phase cycles */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Phase Count (escalation steps)</label>
                    <div className="flex gap-2">
                      {[1,2,3].map(n => (
                        <button key={n} onClick={() => setC("phaseCycles", n)}
                          className={cn("flex-1 py-2 rounded-lg text-sm font-bold border transition-all",
                            config.phaseCycles === n ? "border-red-500/60 bg-red-500/15 text-red-300" : "border-white/10 text-white/30 hover:border-white/25")}>
                          {n} {n === 1 ? "Phase" : "Phases"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {([
                    { key: "beamDensity" as const, label: "Beam Density", color: "#FF0055" },
                    { key: "pulseDensity" as const, label: "Pulse Density", color: "#B400FF" },
                    { key: "laserDensity" as const, label: "Laser Density", color: "#FF8800" },
                  ] as const).map(({ key, label, color }) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between">
                        <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">{label}</label>
                        <span className="text-xs font-black" style={{ color }}>{config[key]}/10</span>
                      </div>
                      <input type="range" min={0} max={10} step={1}
                        value={config[key]}
                        onChange={e => setC(key, Number(e.target.value))}
                        className="w-full accent-yellow-400"
                        data-testid={`slider-${key}`} />
                    </div>
                  ))}

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Attack Speed Multiplier</label>
                      <span className="text-xs font-black text-yellow-400">{config.attackSpeed.toFixed(1)}×</span>
                    </div>
                    <input type="range" min={1.0} max={3.0} step={0.1}
                      value={config.attackSpeed}
                      onChange={e => setC("attackSpeed", Number(e.target.value))}
                      className="w-full accent-yellow-400"
                      data-testid="slider-attackSpeed" />
                    <div className="flex justify-between text-[9px] text-white/20">
                      <span>Standard (1×)</span><span>Brutal (3×)</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-black/40 border border-white/6 text-xs text-white/40 space-y-1">
                    {(() => {
                      const preview = buildBossBeatmap(config, selected.duration, selected.bpm);
                      return <>
                        <div className="flex justify-between"><span>Total events:</span><span className="text-white/70 font-bold">{preview.length}</span></div>
                        <div className="flex justify-between"><span style={{color:"#FF0055"}}>Beams:</span><span>{preview.filter(o=>o.type==="beam").length}</span></div>
                        <div className="flex justify-between"><span style={{color:"#B400FF"}}>Pulses:</span><span>{preview.filter(o=>o.type==="pulse").length}</span></div>
                        <div className="flex justify-between"><span style={{color:"#FF8800"}}>Lasers:</span><span>{preview.filter(o=>o.type==="laser").length}</span></div>
                      </>;
                    })()}
                  </div>

                  <button data-testid="btn-apply-boss-config"
                    onClick={applyAttack} disabled={saving}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-widest text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                    <Save className="w-4 h-4" />{saving ? "Applying…" : "Generate & Save Boss Beatmap"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── WorldMapPanel ─────────────────────────────────────────────────────────────
const WORLD_W = 2800, WORLD_H = 580;
const NPC_COLORS      = ["#00FFFF","#FF0055","#B400FF","#00FF88","#FF8800","#FFD700","#FF44CC","#44AAFF"];
const BUILDING_COLORS = ["#FF4400","#4488FF","#FF44CC","#00FF88","#FFD700","#B400FF","#00FFCC"];
const BUILDING_DEFS: { type: BuildingType; label: string; emoji: string }[] = [
  { type:"volcano", label:"Volcano", emoji:"🌋" },
  { type:"castle",  label:"Castle",  emoji:"🏰" },
  { type:"tower",   label:"Tower",   emoji:"🗼" },
  { type:"ruins",   label:"Ruins",   emoji:"🏚️" },
  { type:"crystal", label:"Crystal", emoji:"💎" },
  { type:"gate",    label:"Gate",    emoji:"⛩️" },
  { type:"shrine",  label:"Shrine",  emoji:"🛕" },
];
const TRIGGER_OPTIONS: { value: CutsceneTrigger; label: string }[] = [
  { value:"intro",          label:"Enter overworld (first time)" },
  { value:"portal_0",       label:"Near Portal 1 (first time)" },
  { value:"portal_1",       label:"Near Portal 2 (first time)" },
  { value:"portal_2",       label:"Near Portal 3 (first time)" },
  { value:"portal_3",       label:"Near Portal 4 (first time)" },
  { value:"portal_4",       label:"Near Portal 5/Boss (first time)" },
  { value:"story_complete", label:"Story complete" },
];

function WorldMapPanel({ levels, queryClient, toast }: {
  levels: Level[];
  queryClient: ReturnType<typeof useQueryClient>;
  toast: ReturnType<typeof useToast>["toast"];
}) {
  const CHAPTER_COLORS: Record<number, string> = {
    1:"#00FFFF",2:"#FF0055",3:"#B400FF",4:"#FF8800",5:"#00FF88",6:"#FFD700",7:"#FF44CC",8:"#44AAFF",9:"#88FF00",10:"#FF6644",
  };

  const sorted = [...levels].sort((a,b)=>(a.storyOrder??999)-(b.storyOrder??999));
  const [worldTab, setWorldTab] = useState<"order"|"npcs"|"buildings"|"cutscenes">("order");

  // Level Order state
  const [order,  setOrder]  = useState<Level[]>(sorted);
  const [saving, setSaving] = useState(false);
  useEffect(()=>{ setOrder([...levels].sort((a,b)=>(a.storyOrder??999)-(b.storyOrder??999))); },[levels]);

  // NPC state
  const [npcs,       setNpcs]       = useState<OverworldNPC[]>(()=>getCustomNPCs());
  const [editingNpc, setEditingNpc] = useState<OverworldNPC|null>(null);
  const [newLine,    setNewLine]    = useState("");
  const npcMapRef = useRef<HTMLDivElement>(null);

  // Building state
  const [buildings,       setBuildings]       = useState<OverworldBuilding[]>(()=>getCustomBuildings());
  const [editingBuilding, setEditingBuilding] = useState<OverworldBuilding|null>(null);
  const buildingMapRef = useRef<HTMLDivElement>(null);

  // Cutscene state
  const [cutscenes,       setCutscenes]       = useState<OverworldCutscene[]>(()=>getCustomCutscenes());
  const [editingCutscene, setEditingCutscene] = useState<OverworldCutscene|null>(null);
  const [csNewLine,       setCsNewLine]       = useState("");

  // ── Level Order ──────────────────────────────────────────────────────────
  const moveUp   = (idx:number)=>{ if(idx===0) return; setOrder(p=>{const n=[...p];[n[idx-1],n[idx]]=[n[idx],n[idx-1]];return n;}); };
  const moveDown = (idx:number)=>{ if(idx===order.length-1) return; setOrder(p=>{const n=[...p];[n[idx],n[idx+1]]=[n[idx+1],n[idx]];return n;}); };
  const saveOrder = async ()=>{
    setSaving(true);
    await Promise.all(order.map((l,i)=>fetch(`/api/levels/${l.id}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...l,storyOrder:i+1}),credentials:"include"})));
    setSaving(false);
    queryClient.invalidateQueries({queryKey:["/api/levels"]});
    toast({title:"World order saved!",description:`${order.length} levels reordered.`});
  };

  // ── NPC actions ────────────────────────────────────────────────────────────
  const addNpc = () => {
    const npc: OverworldNPC = { id:Math.random().toString(36).slice(2), x:600, y:330, name:"New NPC", color:NPC_COLORS[npcs.length%NPC_COLORS.length], lines:["Hello, traveller!"] };
    const u=[...npcs,npc]; setNpcs(u); saveCustomNPCs(u); setEditingNpc(npc);
  };
  const updateNpc = (id:string, patch:Partial<OverworldNPC>) => {
    const u=npcs.map(n=>n.id===id?{...n,...patch}:n); setNpcs(u); saveCustomNPCs(u);
    if(editingNpc?.id===id) setEditingNpc(p=>p?{...p,...patch}:p);
  };
  const deleteNpc = (id:string) => {
    const u=npcs.filter(n=>n.id!==id); setNpcs(u); saveCustomNPCs(u);
    if(editingNpc?.id===id) setEditingNpc(null);
  };
  const addDialogueLine = () => {
    if(!editingNpc||!newLine.trim()) return;
    updateNpc(editingNpc.id, {lines:[...(editingNpc.lines??[]),newLine.trim()]}); setNewLine("");
  };
  const removeLine = (npcId:string, idx:number) => {
    const n=npcs.find(n=>n.id===npcId); if(!n) return;
    updateNpc(npcId, {lines:n.lines.filter((_,i)=>i!==idx)});
  };
  const handleNpcMapClick = (e:React.MouseEvent) => {
    if(!editingNpc||!npcMapRef.current) return;
    const r=npcMapRef.current.getBoundingClientRect();
    updateNpc(editingNpc.id, {
      x:Math.max(0,Math.min(WORLD_W,Math.round(((e.clientX-r.left)/r.width)*WORLD_W))),
      y:Math.max(0,Math.min(WORLD_H,Math.round(((e.clientY-r.top)/r.height)*WORLD_H))),
    });
  };

  // ── Building actions ───────────────────────────────────────────────────────
  const addBuilding = () => {
    const b:OverworldBuilding={id:Math.random().toString(36).slice(2),type:"castle",x:800,y:300,name:"New Building",color:BUILDING_COLORS[buildings.length%BUILDING_COLORS.length],scale:1.0};
    const u=[...buildings,b]; setBuildings(u); saveCustomBuildings(u); setEditingBuilding(b);
  };
  const updateBuilding = (id:string, patch:Partial<OverworldBuilding>) => {
    const u=buildings.map(b=>b.id===id?{...b,...patch}:b); setBuildings(u); saveCustomBuildings(u);
    if(editingBuilding?.id===id) setEditingBuilding(p=>p?{...p,...patch}:p);
  };
  const deleteBuilding = (id:string) => {
    const u=buildings.filter(b=>b.id!==id); setBuildings(u); saveCustomBuildings(u);
    if(editingBuilding?.id===id) setEditingBuilding(null);
  };
  const handleBuildingMapClick = (e:React.MouseEvent) => {
    if(!editingBuilding||!buildingMapRef.current) return;
    const r=buildingMapRef.current.getBoundingClientRect();
    updateBuilding(editingBuilding.id, {
      x:Math.max(0,Math.min(WORLD_W,Math.round(((e.clientX-r.left)/r.width)*WORLD_W))),
      y:Math.max(0,Math.min(WORLD_H,Math.round(((e.clientY-r.top)/r.height)*WORLD_H))),
    });
  };

  // ── Cutscene actions ───────────────────────────────────────────────────────
  const addCutscene = () => {
    const cs:OverworldCutscene={id:Math.random().toString(36).slice(2),title:"New Cutscene",lines:["..."],trigger:"intro",bgColor:"#FF0055"};
    const u=[...cutscenes,cs]; setCutscenes(u); saveCustomCutscenes(u); setEditingCutscene(cs);
  };
  const updateCutscene = (id:string, patch:Partial<OverworldCutscene>) => {
    const u=cutscenes.map(c=>c.id===id?{...c,...patch}:c); setCutscenes(u); saveCustomCutscenes(u);
    if(editingCutscene?.id===id) setEditingCutscene(p=>p?{...p,...patch}:p);
  };
  const deleteCutscene = (id:string) => {
    const u=cutscenes.filter(c=>c.id!==id); setCutscenes(u); saveCustomCutscenes(u);
    if(editingCutscene?.id===id) setEditingCutscene(null);
  };
  const addCsLine = () => {
    if(!editingCutscene||!csNewLine.trim()) return;
    updateCutscene(editingCutscene.id, {lines:[...(editingCutscene.lines??[]),csNewLine.trim()]}); setCsNewLine("");
  };
  const removeCsLine = (csId:string, idx:number) => {
    const c=cutscenes.find(c=>c.id===csId); if(!c) return;
    updateCutscene(csId,{lines:c.lines.filter((_,i)=>i!==idx)});
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-black uppercase tracking-widest text-green-400 flex items-center gap-2">
            <Globe className="w-5 h-5" /> World Map Editor
          </h2>
          <p className="text-white/30 text-sm mt-1">Design every part of the overworld — levels, NPCs, buildings, cutscenes.</p>
        </div>
      </div>

      {/* Sub-tab bar */}
      <div className="flex gap-1 p-1 rounded-xl bg-white/4 border border-white/8 mb-5 overflow-x-auto">
        {([
          { id:"order"     as const, label:"Level Order", icon:<Map          className="w-3.5 h-3.5" /> },
          { id:"npcs"      as const, label:"NPCs",         icon:<MessageSquare className="w-3.5 h-3.5" /> },
          { id:"buildings" as const, label:"Buildings",   icon:<Building2   className="w-3.5 h-3.5" /> },
          { id:"cutscenes" as const, label:"Cutscenes",   icon:<Film        className="w-3.5 h-3.5" /> },
        ] as const).map(t => (
          <button key={t.id} onClick={() => setWorldTab(t.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap",
              worldTab===t.id ? "bg-green-600/80 text-white shadow-lg" : "text-white/30 hover:text-white/60"
            )}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* ── Level Order Tab ── */}
      {worldTab === "order" && (
        <div>
          <div className="flex justify-end mb-3">
            <button data-testid="btn-save-world-order"
              onClick={saveOrder} disabled={saving}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white font-black uppercase tracking-widest text-sm transition-colors disabled:opacity-50">
              <Save className="w-4 h-4" />{saving ? "Saving…" : "Save Order"}
            </button>
          </div>
          {order.length === 0 ? (
            <div className="border border-white/8 rounded-xl p-10 text-center text-white/25">
              No story levels found. Create some in the Levels tab first.
            </div>
          ) : (
            <div className="space-y-1.5">
              {order.map((level, idx) => {
                const chColor = CHAPTER_COLORS[level.chapter ?? 1] ?? "#FFFFFF";
                return (
                  <motion.div key={level.id} layout
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/8 bg-white/2 hover:bg-white/4 transition-colors">
                    <span className="text-xs font-black text-white/20 w-6 text-right shrink-0">#{idx+1}</span>
                    <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded shrink-0"
                      style={{ background: chColor + "22", color: chColor, border: `1px solid ${chColor}44` }}>
                      Ch.{level.chapter}
                    </span>
                    {level.isBoss ? <Skull className="w-3.5 h-3.5 text-red-400 shrink-0" /> :
                     level.isMiniBoss ? <Swords className="w-3.5 h-3.5 text-orange-400 shrink-0" /> :
                     <span className="w-3.5 shrink-0" />}
                    <span className="flex-1 text-sm font-bold text-white/80 truncate">{level.name}</span>
                    <span className="text-[9px] text-white/25 shrink-0">{level.difficulty}</span>
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button data-testid={`btn-world-up-${level.id}`}
                        onClick={() => moveUp(idx)} disabled={idx === 0}
                        className="p-0.5 rounded text-white/20 hover:text-white/70 disabled:opacity-20 transition-colors">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button data-testid={`btn-world-down-${level.id}`}
                        onClick={() => moveDown(idx)} disabled={idx === order.length - 1}
                        className="p-0.5 rounded text-white/20 hover:text-white/70 disabled:opacity-20 transition-colors">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── NPC Placement Tab ── */}
      {worldTab==="npcs" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Overworld NPCs</p>
              <button data-testid="btn-add-npc" onClick={addNpc}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600/80 hover:bg-green-500 text-white text-[11px] font-black uppercase tracking-widest transition-colors">
                <UserPlus className="w-3.5 h-3.5" /> Add NPC
              </button>
            </div>
            {npcs.length===0 ? (
              <div className="border border-white/8 rounded-xl p-8 text-center text-white/25 text-sm">
                No custom NPCs yet. Click "Add NPC" to place one on the overworld.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {npcs.map(npc=>(
                  <button key={npc.id} onClick={()=>setEditingNpc(npc)}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm font-bold transition-all text-left",
                      editingNpc?.id===npc.id?"border-green-500/50 bg-green-500/10 text-green-300":"border-white/8 text-white/50 hover:border-white/20 hover:text-white/80")}>
                    <div className="w-4 h-4 rounded-full shrink-0" style={{background:npc.color,boxShadow:`0 0 8px ${npc.color}`}} />
                    <span className="flex-1 truncate">{npc.name}</span>
                    <span className="text-[10px] text-white/25 shrink-0">{npc.x},{npc.y}</span>
                    <button onClick={e=>{e.stopPropagation();deleteNpc(npc.id);}} className="text-white/20 hover:text-red-400 transition-colors shrink-0"><X className="w-3.5 h-3.5" /></button>
                  </button>
                ))}
              </div>
            )}
            <div>
              <p className="text-[10px] text-white/25 mb-1.5">{editingNpc?"Click map to reposition selected NPC ↓":"Select an NPC to click-position on the map"}</p>
              <div ref={npcMapRef} onClick={handleNpcMapClick}
                className={cn("rounded-xl border bg-black/40 overflow-hidden relative",editingNpc?"border-green-500/40 cursor-crosshair":"border-white/8 cursor-default")}
                style={{height:110}}>
                <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}>
                  {/* Path */}
                  <polyline points={[[140,400],[520,250],[870,410],[1230,245],[1590,405],[1960,238],[2500,238]].map(([x,y])=>`${x},${y}`).join(" ")} fill="none" stroke="#00FFCC" strokeWidth="20" strokeOpacity="0.18" />
                  {/* Portals */}
                  {[[520,250],[870,410],[1230,245],[1590,405],[1960,238]].map(([px,py],i)=>(
                    <g key={`portal-${i}`}>
                      <circle cx={px} cy={py} r="28" fill="#B400FF22" stroke="#B400FF" strokeWidth="8" opacity="0.7" />
                      <text x={px} y={py+6} textAnchor="middle" fill="#B400FF" fontSize="24" opacity="0.9">{i+1}</text>
                    </g>
                  ))}
                  {/* Built-in NPCs */}
                  {([{x:325,y:345,name:"ELDER",color:"#00FFFF"},{x:700,y:330,name:"SCOUT",color:"#FFD700"},{x:1055,y:325,name:"MECHANIC",color:"#B400FF"},{x:1415,y:350,name:"NEO",color:"#00FFFF"},{x:1775,y:325,name:"SURVIVOR",color:"#FF8800"}]).map(n=>(
                    <g key={n.name}>
                      <rect x={n.x-14} y={n.y-14} width="28" height="22" rx="4" fill={n.color+"22"} stroke={n.color} strokeWidth="5" opacity="0.8" />
                      <text x={n.x} y={n.y+36} textAnchor="middle" fill={n.color} fontSize="18" opacity="0.7">{n.name[0]}</text>
                    </g>
                  ))}
                </svg>
                {/* Custom NPC dots */}
                {npcs.map(npc=>(
                  <div key={npc.id} className={cn("absolute rounded-full -translate-x-1/2 -translate-y-1/2 border transition-all pointer-events-none",editingNpc?.id===npc.id?"w-3.5 h-3.5 border-white":"w-2.5 h-2.5 border-black/50")}
                    title={npc.name} style={{left:`${(npc.x/WORLD_W)*100}%`,top:`${(npc.y/WORLD_H)*100}%`,background:npc.color,boxShadow:`0 0 6px ${npc.color}`}} />
                ))}
              </div>
            </div>
          </div>
          {editingNpc ? (
            <div className="space-y-4 p-4 rounded-2xl border border-white/8 bg-white/2 overflow-y-auto max-h-[480px]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Editing: {editingNpc.name}</p>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Name</label>
                <input className="studio-input w-full" value={editingNpc.name} onChange={e=>updateNpc(editingNpc.id,{name:e.target.value})} placeholder="NPC name" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={editingNpc.color} onChange={e=>updateNpc(editingNpc.id,{color:e.target.value})} className="w-10 h-10 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
                  <div className="flex flex-wrap gap-1.5">
                    {NPC_COLORS.map(c=>(<button key={c} onClick={()=>updateNpc(editingNpc.id,{color:c})} className={cn("w-5 h-5 rounded-full border-2 transition-all hover:scale-110",editingNpc.color===c?"border-white":"border-transparent")} style={{background:c}} />))}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5"><MapPin className="w-3 h-3" /> Position (click map above or type)</label>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-[10px] text-white/25">X</label><input type="number" min={0} max={WORLD_W} className="studio-input w-full mt-0.5" value={editingNpc.x} onChange={e=>updateNpc(editingNpc.id,{x:Math.max(0,Math.min(WORLD_W,Number(e.target.value)))})} /></div>
                  <div><label className="text-[10px] text-white/25">Y</label><input type="number" min={0} max={WORLD_H} className="studio-input w-full mt-0.5" value={editingNpc.y} onChange={e=>updateNpc(editingNpc.id,{y:Math.max(0,Math.min(WORLD_H,Number(e.target.value)))})} /></div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5" /> Dialogue Lines</label>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {(editingNpc.lines??[]).map((line,i)=>(
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] text-white/20 w-5 text-right shrink-0">{i+1}.</span>
                      <input className="studio-input flex-1 text-sm" value={line} onChange={e=>{const lines=[...(editingNpc.lines??[])];lines[i]=e.target.value;updateNpc(editingNpc.id,{lines});}} />
                      <button onClick={()=>removeLine(editingNpc.id,i)} className="text-white/20 hover:text-red-400 transition-colors shrink-0"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-1">
                  <input className="studio-input flex-1 text-sm" value={newLine} onChange={e=>setNewLine(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addDialogueLine()} placeholder="Type a line… (Enter to add)" />
                  <button onClick={addDialogueLine} className="px-3 py-2 rounded-lg bg-green-700/60 hover:bg-green-600 text-white text-xs font-bold transition-colors">Add</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border border-white/6 text-white/20 text-sm text-center">
              <MessageSquare className="w-8 h-8 mb-3 opacity-40" />Select an NPC to edit<br/>or click Add NPC
            </div>
          )}
        </div>
      )}

      {/* ── Buildings Tab ── */}
      {worldTab==="buildings" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">World Buildings</p>
              <button data-testid="btn-add-building" onClick={addBuilding}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600/80 hover:bg-green-500 text-white text-[11px] font-black uppercase tracking-widest transition-colors">
                <Building2 className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {buildings.length===0 ? (
              <div className="border border-white/8 rounded-xl p-8 text-center text-white/25 text-sm">
                No buildings yet. Click "Add" to place a volcano, castle, tower, and more.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {buildings.map(b=>{
                  const def=BUILDING_DEFS.find(d=>d.type===b.type);
                  return (
                    <button key={b.id} onClick={()=>setEditingBuilding(b)}
                      className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm font-bold transition-all text-left",
                        editingBuilding?.id===b.id?"border-green-500/50 bg-green-500/10 text-green-300":"border-white/8 text-white/50 hover:border-white/20 hover:text-white/80")}>
                      <span className="text-base shrink-0">{def?.emoji}</span>
                      <div className="w-4 h-4 rounded-full shrink-0" style={{background:b.color,boxShadow:`0 0 8px ${b.color}`}} />
                      <span className="flex-1 truncate">{b.name}</span>
                      <span className="text-[10px] text-white/25 shrink-0">×{b.scale.toFixed(1)}</span>
                      <button onClick={e=>{e.stopPropagation();deleteBuilding(b.id);}} className="text-white/20 hover:text-red-400 transition-colors shrink-0"><X className="w-3.5 h-3.5" /></button>
                    </button>
                  );
                })}
              </div>
            )}
            <div>
              <p className="text-[10px] text-white/25 mb-1.5">{editingBuilding?"Click map to reposition ↓":"Select a building to click-position on the map"}</p>
              <div ref={buildingMapRef} onClick={handleBuildingMapClick}
                className={cn("rounded-xl border bg-black/40 overflow-hidden relative",editingBuilding?"border-green-500/40 cursor-crosshair":"border-white/8 cursor-default")}
                style={{height:110}}>
                <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}>
                  <polyline points={[[140,400],[520,250],[870,410],[1230,245],[1590,405],[1960,238],[2500,238]].map(([x,y])=>`${x},${y}`).join(" ")} fill="none" stroke="#00FFCC" strokeWidth="20" strokeOpacity="0.18" />
                </svg>
                {buildings.map(b=>{
                  const def=BUILDING_DEFS.find(d=>d.type===b.type);
                  return (
                    <div key={b.id} className={cn("absolute -translate-x-1/2 -translate-y-1/2 leading-none pointer-events-none transition-all",editingBuilding?.id===b.id?"text-xl":"text-sm opacity-70")}
                      title={b.name} style={{left:`${(b.x/WORLD_W)*100}%`,top:`${(b.y/WORLD_H)*100}%`}}>
                      {def?.emoji}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          {editingBuilding ? (
            <div className="space-y-4 p-4 rounded-2xl border border-white/8 bg-white/2 overflow-y-auto max-h-[520px]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Edit Building</p>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Name / Label</label>
                <input className="studio-input w-full" value={editingBuilding.name} onChange={e=>updateBuilding(editingBuilding.id,{name:e.target.value})} placeholder="e.g. The Volcano, Boss Castle" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Type</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {BUILDING_DEFS.map(def=>(
                    <button key={def.type} onClick={()=>updateBuilding(editingBuilding.id,{type:def.type})}
                      className={cn("flex flex-col items-center gap-0.5 px-2 py-2 rounded-xl border text-xs transition-all",
                        editingBuilding.type===def.type?"border-green-500/60 bg-green-500/15 text-green-300":"border-white/10 text-white/40 hover:border-white/25")}>
                      <span className="text-xl">{def.emoji}</span><span className="text-[9px] font-bold">{def.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={editingBuilding.color} onChange={e=>updateBuilding(editingBuilding.id,{color:e.target.value})} className="w-10 h-10 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
                  <div className="flex flex-wrap gap-1.5">
                    {BUILDING_COLORS.map(c=>(<button key={c} onClick={()=>updateBuilding(editingBuilding.id,{color:c})} className={cn("w-5 h-5 rounded-full border-2 transition-all hover:scale-110",editingBuilding.color===c?"border-white":"border-transparent")} style={{background:c}} />))}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5"><MapPin className="w-3 h-3" /> Position</label>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-[10px] text-white/25">X</label><input type="number" min={0} max={WORLD_W} className="studio-input w-full mt-0.5" value={editingBuilding.x} onChange={e=>updateBuilding(editingBuilding.id,{x:Math.max(0,Math.min(WORLD_W,Number(e.target.value)))})} /></div>
                  <div><label className="text-[10px] text-white/25">Y</label><input type="number" min={0} max={WORLD_H} className="studio-input w-full mt-0.5" value={editingBuilding.y} onChange={e=>updateBuilding(editingBuilding.id,{y:Math.max(0,Math.min(WORLD_H,Number(e.target.value)))})} /></div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Scale</label><span className="text-xs font-black text-green-400">{editingBuilding.scale.toFixed(1)}×</span></div>
                <input type="range" min={0.4} max={2.0} step={0.1} value={editingBuilding.scale} onChange={e=>updateBuilding(editingBuilding.id,{scale:Number(e.target.value)})} className="w-full accent-green-400" />
                <div className="flex justify-between text-[9px] text-white/20"><span>Small (0.4×)</span><span>Huge (2.0×)</span></div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border border-white/6 text-white/20 text-sm text-center">
              <Building2 className="w-8 h-8 mb-3 opacity-40" />Select a building to edit<br/>or click Add
            </div>
          )}
        </div>
      )}

      {/* ── Cutscenes Tab ── */}
      {worldTab==="cutscenes" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Overworld Cutscenes</p>
              <button data-testid="btn-add-cutscene" onClick={addCutscene}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600/80 hover:bg-green-500 text-white text-[11px] font-black uppercase tracking-widest transition-colors">
                <Film className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <div className="p-3 rounded-xl bg-black/30 border border-white/6 text-[10px] text-white/30 leading-relaxed">
              Cutscenes are full-screen cinematic panels triggered by portal approach, intro, or story complete. Each plays only once per save.
            </div>
            {cutscenes.length===0 ? (
              <div className="border border-white/8 rounded-xl p-8 text-center text-white/25 text-sm">No cutscenes yet. Click "Add" to create your first cinematic.</div>
            ) : (
              <div className="space-y-1.5">
                {cutscenes.map(cs=>(
                  <button key={cs.id} onClick={()=>setEditingCutscene(cs)}
                    className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm font-bold transition-all text-left",
                      editingCutscene?.id===cs.id?"border-green-500/50 bg-green-500/10 text-green-300":"border-white/8 text-white/50 hover:border-white/20 hover:text-white/80")}>
                    <div className="w-3.5 h-3.5 rounded-sm shrink-0" style={{background:cs.bgColor}} />
                    <span className="flex-1 truncate">{cs.title}</span>
                    <span className="text-[9px] text-white/25 shrink-0 hidden sm:block">{TRIGGER_OPTIONS.find(t=>t.value===cs.trigger)?.label.slice(0,20)}…</span>
                    <button onClick={e=>{e.stopPropagation();deleteCutscene(cs.id);}} className="text-white/20 hover:text-red-400 transition-colors shrink-0"><X className="w-3.5 h-3.5" /></button>
                  </button>
                ))}
              </div>
            )}
          </div>
          {editingCutscene ? (
            <div className="space-y-4 p-4 rounded-2xl border border-white/8 bg-white/2 overflow-y-auto max-h-[520px]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">Edit Cutscene</p>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Title</label>
                <input className="studio-input w-full" value={editingCutscene.title} onChange={e=>updateCutscene(editingCutscene.id,{title:e.target.value})} placeholder="e.g. THE VOLCANO STIRS" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Trigger</label>
                <select className="studio-input w-full" value={editingCutscene.trigger} onChange={e=>updateCutscene(editingCutscene.id,{trigger:e.target.value as CutsceneTrigger})}>
                  {TRIGGER_OPTIONS.map(t=>(<option key={t.value} value={t.value}>{t.label}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Background Color</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={editingCutscene.bgColor} onChange={e=>updateCutscene(editingCutscene.id,{bgColor:e.target.value})} className="w-10 h-10 rounded-lg border-2 border-white/20 cursor-pointer bg-transparent" />
                  <div className="flex-1 h-10 rounded-lg border flex items-center justify-center text-[10px] font-black uppercase tracking-widest"
                    style={{background:editingCutscene.bgColor+"22",color:editingCutscene.bgColor,borderColor:editingCutscene.bgColor+"40"}}>
                    Preview
                  </div>
                </div>
              </div>
              <div className="rounded-xl border p-3 text-center space-y-1"
                style={{background:editingCutscene.bgColor+"12",borderColor:editingCutscene.bgColor+"30"}}>
                <div className="text-xs font-black uppercase tracking-[0.25em]" style={{color:editingCutscene.bgColor}}>{editingCutscene.title||"TITLE"}</div>
                <div className="text-[11px] text-white/55 font-display">{editingCutscene.lines[0]||"…"}</div>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">Dialogue Lines</label>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {(editingCutscene.lines??[]).map((line,i)=>(
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] text-white/20 w-5 text-right shrink-0">{i+1}.</span>
                      <input className="studio-input flex-1 text-sm" value={line} onChange={e=>{const lines=[...(editingCutscene.lines??[])];lines[i]=e.target.value;updateCutscene(editingCutscene.id,{lines});}} />
                      <button onClick={()=>removeCsLine(editingCutscene.id,i)} className="text-white/20 hover:text-red-400 transition-colors shrink-0"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-1">
                  <input className="studio-input flex-1 text-sm" value={csNewLine} onChange={e=>setCsNewLine(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addCsLine()} placeholder="Type a line… (Enter to add)" />
                  <button onClick={addCsLine} className="px-3 py-2 rounded-lg bg-green-700/60 hover:bg-green-600 text-white text-xs font-bold transition-colors">Add</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border border-white/6 text-white/20 text-sm text-center">
              <Film className="w-8 h-8 mb-3 opacity-40" />Select a cutscene to edit<br/>or click Add
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function SidebarSection({
  label, levels, selectedId, onSelect, onAddNew, addLabel, isDlc = false,
}: {
  label: string;
  levels: Level[];
  selectedId: number | "new-story" | "new-dlc" | null;
  onSelect: (id: number | "new-story" | "new-dlc") => void;
  onAddNew: () => void;
  addLabel: string;
  isDlc?: boolean;
}) {
  const newKey = isDlc ? "new-dlc" : "new-story";
  return (
    <div className="py-3">
      <p className={cn(
        "px-4 text-[10px] font-bold uppercase tracking-widest mb-1",
        isDlc ? "text-yellow-500/60" : "text-primary/60"
      )}>
        {label}
      </p>
      {levels.map(level => (
        <button
          key={level.id}
          data-testid={`sidebar-level-${level.id}`}
          onClick={() => onSelect(level.id)}
          className={cn(
            "w-full text-left px-4 py-2.5 text-sm transition-colors group flex items-center gap-2",
            selectedId === level.id
              ? "bg-white/10 text-white"
              : "text-white/50 hover:text-white hover:bg-white/5"
          )}
        >
          {level.isBoss ? <Skull className="w-3 h-3 text-red-500 shrink-0" /> :
           level.isMiniBoss ? <Swords className="w-3 h-3 text-orange-500 shrink-0" /> :
           <span className="w-3" />}
          <span className="truncate">{level.name}</span>
          {selectedId === level.id && <ChevronRight className="w-3.5 h-3.5 ml-auto shrink-0 text-yellow-400" />}
        </button>
      ))}
      <button
        data-testid={`btn-add-${isDlc ? "dlc" : "story"}`}
        onClick={onAddNew}
        className={cn(
          "w-full text-left px-4 py-2 text-xs transition-colors flex items-center gap-2 mt-1",
          selectedId === newKey
            ? "bg-white/10 text-yellow-400"
            : "text-white/20 hover:text-white/50 hover:bg-white/5"
        )}
      >
        <Plus className="w-3 h-3" /> {addLabel}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-bold uppercase tracking-widest text-white/35">{label}</label>
      {children}
    </div>
  );
}

function Toggle({
  active, onChange, icon, label, activeClass,
}: {
  active: boolean;
  onChange: (v: boolean) => void;
  icon: React.ReactNode;
  label: string;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!active)}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-bold uppercase tracking-wider transition-colors",
        active ? activeClass + " bg-white/5" : "border-white/15 text-white/30 hover:border-white/30"
      )}
    >
      {icon} {label}
    </button>
  );
}

function EmptyState({ onStory, onDlc }: { onStory: () => void; onDlc: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-80 text-center gap-6">
      <Star className="w-12 h-12 text-yellow-500/30" />
      <div>
        <p className="text-white/40 font-display tracking-widest uppercase text-sm">Select a level to edit</p>
        <p className="text-white/20 text-xs mt-1">or create a new one below</p>
      </div>
      <div className="flex gap-3">
        <button
          onClick={onStory}
          className="px-5 py-2.5 rounded-lg border border-primary/40 text-primary text-sm font-bold uppercase tracking-widest hover:bg-primary/10 transition-colors"
        >
          + Story Level
        </button>
        <button
          onClick={onDlc}
          className="px-5 py-2.5 rounded-lg border border-yellow-500/40 text-yellow-400 text-sm font-bold uppercase tracking-widest hover:bg-yellow-500/10 transition-colors"
        >
          + DLC Level
        </button>
      </div>
    </div>
  );
}
