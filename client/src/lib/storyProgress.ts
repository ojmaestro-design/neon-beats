/**
 * Neon Beats — progress, economy, unlock, and challenge system (localStorage)
 */

// ── Keys ───────────────────────────────────────────────────────────────────
const STORAGE_KEY      = "neonbeats_story_beaten";
const CREATOR_KEY      = "neonbeats_creator";
const TOKENS_KEY       = "neonbeats_tokens";
const UNLOCKED_KEY     = "neonbeats_unlocked";
const CHALLENGES_KEY   = "neonbeats_challenges";
const PROFILE_KEY      = "neonbeats_profile";
const STORY_LEVEL_IDS  = [1, 2, 3, 4, 5];

// ── Character costs (tokens) ───────────────────────────────────────────────
export const CHAR_COSTS: Record<string, number> = {
  Cyan:  0,
  Blaze: 300,
  Volt:  500,
  Orbit: 1000,
  Hex:   500,
  Nova:  600,
  Vex:   500,
  Gem:   650,
  Octo:  750,
  Luna:  600,
};

// ── Rank token rewards ─────────────────────────────────────────────────────
export const RANK_TOKENS: Record<string, number> = {
  S: 500, A: 300, B: 150, C: 75, D: 25,
};

// ── Rank calculation ───────────────────────────────────────────────────────
export function calcRank(score: number, health: number, won: boolean): string {
  if (!won) return "F";
  const total = score + health * 1000;
  if (total >= 10000) return "S";
  if (total >= 6500)  return "A";
  if (total >= 3500)  return "B";
  if (total >= 1500)  return "C";
  return "D";
}

// ── Story progress ─────────────────────────────────────────────────────────
export function markLevelBeaten(levelId: number): void {
  const beaten = getBeatenLevels();
  if (!beaten.includes(levelId)) {
    beaten.push(levelId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(beaten));
  }
  // Auto-complete the completionist challenge
  if (isStoryComplete()) updateChallenge("completionist", true);
  // Auto-earn champion title when all bonus gauntlet levels cleared
  const updatedBeaten = getBeatenLevels();
  if ([8, 9, 10, 11].every(id => updatedBeaten.includes(id))) earnChampion();
}

export function getBeatenLevels(): number[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}

export function isStoryComplete(): boolean {
  const beaten = getBeatenLevels();
  return STORY_LEVEL_IDS.every(id => beaten.includes(id));
}

export function isLevelBeaten(id: number): boolean {
  return getBeatenLevels().includes(id);
}

export function getStoryProgress(): { beaten: number; total: number } {
  const beaten = getBeatenLevels().filter(id => STORY_LEVEL_IDS.includes(id));
  return { beaten: beaten.length, total: STORY_LEVEL_IDS.length };
}

// ── Build Mode gate ────────────────────────────────────────────────────────
export function isBuildModeUnlocked(): boolean {
  return isStoryComplete() || isCreatorMode();
}

// ── Neon Token economy ─────────────────────────────────────────────────────
export function getTokens(): number {
  return parseInt(localStorage.getItem(TOKENS_KEY) || "0", 10);
}

export function addTokens(amount: number): void {
  localStorage.setItem(TOKENS_KEY, String(getTokens() + amount));
}

export function spendTokens(amount: number): boolean {
  const current = getTokens();
  if (current < amount) return false;
  localStorage.setItem(TOKENS_KEY, String(current - amount));
  return true;
}

export type PlayerProfile = {
  displayName: string;
  frame: "neon" | "sunset" | "matrix" | "gold";
  badge: "rookie" | "groover" | "creator";
  ownedFrames: Array<PlayerProfile["frame"]>;
  ownedBadges: Array<PlayerProfile["badge"]>;
};

export const PROFILE_FRAME_COSTS: Record<PlayerProfile["frame"], number> = {
  neon: 0, sunset: 250, matrix: 400, gold: 750,
};
export const PROFILE_BADGE_COSTS: Record<PlayerProfile["badge"], number> = {
  rookie: 0, groover: 300, creator: 1000,
};

export function getProfile(): PlayerProfile {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
    const frame = saved.frame ?? "neon";
    const badge = saved.badge ?? "rookie";
    // Migrate older profiles: the currently equipped cosmetic was already owned.
    const ownedFrames = Array.from(new Set(["neon", ...(saved.ownedFrames || []), frame]));
    const ownedBadges = Array.from(new Set(["rookie", ...(saved.ownedBadges || []), badge]));
    return { displayName: "PLAYER", frame, badge, ownedFrames, ownedBadges };
  } catch {
    return { displayName: "PLAYER", frame: "neon", badge: "rookie", ownedFrames: ["neon"], ownedBadges: ["rookie"] };
  }
}
export function saveProfile(profile: PlayerProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
export function buyProfileFrame(frame: PlayerProfile["frame"]): boolean {
  const p = getProfile();
  if (p.ownedFrames.includes(frame)) {
    if (p.frame !== frame) saveProfile({ ...p, frame });
    return true;
  }
  if (!spendTokens(PROFILE_FRAME_COSTS[frame])) return false;
  saveProfile({ ...p, frame, ownedFrames: [...p.ownedFrames, frame] }); return true;
}
export function buyProfileBadge(badge: PlayerProfile["badge"]): boolean {
  const p = getProfile();
  if (badge === "creator" && !isCreatorMode()) return false;
  if (p.ownedBadges.includes(badge)) {
    if (p.badge !== badge) saveProfile({ ...p, badge });
    return true;
  }
  if (!spendTokens(PROFILE_BADGE_COSTS[badge])) return false;
  saveProfile({ ...p, badge, ownedBadges: [...p.ownedBadges, badge] }); return true;
}

// ── Character unlock system ────────────────────────────────────────────────
export function getUnlockedChars(): string[] {
  try { return JSON.parse(localStorage.getItem(UNLOCKED_KEY) || '["Cyan"]'); }
  catch { return ["Cyan"]; }
}

export function unlockChar(name: string): void {
  const list = getUnlockedChars();
  if (!list.includes(name)) {
    list.push(name);
    localStorage.setItem(UNLOCKED_KEY, JSON.stringify(list));
  }
}

export function isCharUnlocked(name: string): boolean {
  if (name === "Cyan") return true;
  if (isCreatorMode()) return true;
  return getUnlockedChars().includes(name);
}

export function tryUnlockChar(name: string): "already" | "bought" | "broke" {
  if (isCharUnlocked(name)) return "already";
  const cost = CHAR_COSTS[name] ?? 200;
  if (!spendTokens(cost)) return "broke";
  unlockChar(name);
  return "bought";
}

// ── Challenge system ───────────────────────────────────────────────────────
export interface Challenge {
  id: string;
  name: string;
  description: string;
  hint: string;
  reward: number;
  completed: boolean;
}

const DEFAULT_CHALLENGES: Challenge[] = [
  { id:"untouchable",   name:"Untouchable",    description:"Beat a level without losing a single heart",       hint:"No damage runs — perfect dodging required",          reward:400, completed:false },
  { id:"s_tier",        name:"S-Tier Legend",   description:"Earn an S rank on any level",                     hint:"Score 10,000+ combined (score + hearts remaining)",   reward:350, completed:false },
  { id:"hardcore",      name:"Hardcore Hero",   description:"Beat any level on Hardcore or Insane difficulty", hint:"Choose a Hardcore/Insane track from the level list",  reward:500, completed:false },
  { id:"trigger_happy", name:"Trigger Happy",   description:"Use your ability 10 or more times in one level",  hint:"Keep spamming SPACE — cooldown allows it eventually", reward:250, completed:false },
  { id:"boss_slayer",   name:"Boss Slayer",      description:"Defeat any boss level",                           hint:"Boss levels are marked with a skull icon",           reward:600, completed:false },
  { id:"completionist", name:"Completionist",   description:"Beat all 5 Story Mode levels",                    hint:"Finish the entire story campaign",                   reward:1000, completed:false },
];

export function getChallenges(): Challenge[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CHALLENGES_KEY) || "null");
    if (!saved) return DEFAULT_CHALLENGES;
    // Merge saved state with defaults (in case new challenges added)
    return DEFAULT_CHALLENGES.map(d => {
      const s = saved.find((c: Challenge) => c.id === d.id);
      return s ? { ...d, completed: s.completed } : d;
    });
  } catch {
    return DEFAULT_CHALLENGES;
  }
}

export function updateChallenge(id: string, completed: boolean): boolean {
  if (!completed) return false;
  const challenges = getChallenges();
  const challenge = challenges.find(c => c.id === id);
  if (!challenge || challenge.completed) return false;
  challenge.completed = true;
  localStorage.setItem(CHALLENGES_KEY, JSON.stringify(challenges));
  addTokens(challenge.reward);
  return true; // newly completed
}

export function isAllChallengesBeaten(): boolean {
  return isCreatorMode() || getChallenges().every(c => c.completed);
}

export function isChallengesUnlocked(): boolean {
  return isStoryComplete() || isCreatorMode();
}

// ── Creator / dev mode ────────────────────────────────────────────────────
export function isCreatorMode(): boolean {
  return localStorage.getItem(CREATOR_KEY) === "true";
}

export function enableCreatorMode(): void {
  localStorage.setItem(CREATOR_KEY, "true");
}

export function disableCreatorMode(): void {
  localStorage.removeItem(CREATOR_KEY);
}

export function toggleCreatorMode(): boolean {
  const next = !isCreatorMode();
  if (next) enableCreatorMode();
  else disableCreatorMode();
  return next;
}

// ── Custom Overworld NPCs ──────────────────────────────────────────────────
export interface OverworldNPC {
  id: string;
  x: number;
  y: number;
  name: string;
  color: string;
  lines: string[];
}
const OVERWORLD_NPC_KEY = "neonbeats_overworld_npcs";

export function getCustomNPCs(): OverworldNPC[] {
  try { return JSON.parse(localStorage.getItem(OVERWORLD_NPC_KEY) || "[]"); }
  catch { return []; }
}

export function saveCustomNPCs(npcs: OverworldNPC[]): void {
  localStorage.setItem(OVERWORLD_NPC_KEY, JSON.stringify(npcs));
}

// ── Custom Overworld Buildings ─────────────────────────────────────────────
export type BuildingType = "volcano" | "castle" | "tower" | "ruins" | "crystal" | "gate" | "shrine";

export interface OverworldBuilding {
  id: string;
  type: BuildingType;
  x: number;
  y: number;
  name: string;
  color: string;
  scale: number;
}

const OVERWORLD_BUILDINGS_KEY = "neonbeats_overworld_buildings";

export function getCustomBuildings(): OverworldBuilding[] {
  try { return JSON.parse(localStorage.getItem(OVERWORLD_BUILDINGS_KEY) || "[]"); }
  catch { return []; }
}

export function saveCustomBuildings(b: OverworldBuilding[]): void {
  localStorage.setItem(OVERWORLD_BUILDINGS_KEY, JSON.stringify(b));
}

// ── Custom Overworld Cutscenes ─────────────────────────────────────────────
export type CutsceneTrigger =
  | "intro"
  | "portal_0" | "portal_1" | "portal_2" | "portal_3" | "portal_4"
  | "story_complete";

export interface OverworldCutscene {
  id: string;
  title: string;
  lines: string[];
  trigger: CutsceneTrigger;
  bgColor: string;
}

const OVERWORLD_CUTSCENES_KEY = "neonbeats_overworld_cutscenes";
const OVERWORLD_PLAYED_KEY    = "neonbeats_cutscenes_played";

export function getCustomCutscenes(): OverworldCutscene[] {
  try { return JSON.parse(localStorage.getItem(OVERWORLD_CUTSCENES_KEY) || "[]"); }
  catch { return []; }
}

export function saveCustomCutscenes(c: OverworldCutscene[]): void {
  localStorage.setItem(OVERWORLD_CUTSCENES_KEY, JSON.stringify(c));
}

export function getPlayedCutscenes(): string[] {
  try { return JSON.parse(localStorage.getItem(OVERWORLD_PLAYED_KEY) || "[]"); }
  catch { return []; }
}

export function markCutscenePlayed(id: string): void {
  const played = getPlayedCutscenes();
  if (!played.includes(id)) {
    played.push(id);
    localStorage.setItem(OVERWORLD_PLAYED_KEY, JSON.stringify(played));
  }
}

// ── Quest system ─────────────────────────────────────────────────────────
export const QUESTS_KEY = "neonbeats_quests";

export interface Quest {
  id: string;
  npcId: string;       // which NPC gives this quest
  title: string;
  description: string;
  levelId: number;     // level to complete
  reward: { tokens: number; item?: string };
  status: "locked" | "available" | "active" | "complete" | "claimed";
}

// Built-in quests (keyed by id for easy lookup)
export const BUILTIN_QUESTS: Quest[] = [
  {
    id: "q_scout",
    npcId: "b2",
    title: "Circuit Rescue",
    description: "My friend got captured by machines in Portal 2! Can you rescue them?",
    levelId: 2,
    reward: { tokens: 400, item: "Circuit Shard" },
    status: "available",
  },
  {
    id: "q_mechanic",
    npcId: "b3",
    title: "Power Core Recovery",
    description: "The machines stole our power core from Portal 3. Without it we're doomed!",
    levelId: 3,
    reward: { tokens: 600, item: "Power Core" },
    status: "available",
  },
  {
    id: "q_survivor",
    npcId: "b4",
    title: "The Last Signal",
    description: "Someone is sending a signal from beyond Portal 4. Please find them!",
    levelId: 4,
    reward: { tokens: 800, item: "Beacon Fragment" },
    status: "available",
  },
  {
    id: "q_neo",
    npcId: "neo",
    title: "Neo's Data Chip",
    description: "My data chip got corrupted by the portal energy. Beat Portal 1 to reset it!",
    levelId: 1,
    reward: { tokens: 200, item: "Neo's Data Chip" },
    status: "available",
  },
];

export function getQuestStates(): Record<string, Quest["status"]> {
  try { return JSON.parse(localStorage.getItem(QUESTS_KEY) || "{}"); }
  catch { return {}; }
}

export function getQuestForNpc(npcId: string): Quest | null {
  const q = BUILTIN_QUESTS.find(q => q.npcId === npcId);
  if (!q) return null;
  const states = getQuestStates();
  return { ...q, status: states[q.id] ?? q.status };
}

export function getQuestById(questId: string): Quest | null {
  const q = BUILTIN_QUESTS.find(q => q.id === questId);
  if (!q) return null;
  const states = getQuestStates();
  return { ...q, status: states[q.id] ?? q.status };
}

export function activateQuest(questId: string): void {
  const states = getQuestStates();
  if (!states[questId] || states[questId] === "available") {
    states[questId] = "active";
    localStorage.setItem(QUESTS_KEY, JSON.stringify(states));
  }
}

export function checkQuestCompletion(levelId: number): Quest[] {
  // Check all active quests tied to this level and complete them
  const states = getQuestStates();
  const completed: Quest[] = [];
  for (const q of BUILTIN_QUESTS) {
    if (q.levelId === levelId && states[q.id] === "active") {
      states[q.id] = "complete";
      completed.push({ ...q, status: "complete" });
    }
  }
  if (completed.length > 0) {
    localStorage.setItem(QUESTS_KEY, JSON.stringify(states));
  }
  return completed;
}

export function claimQuestReward(questId: string): Quest | null {
  const states = getQuestStates();
  if (states[questId] !== "complete") return null;
  const q = BUILTIN_QUESTS.find(q => q.id === questId);
  if (!q) return null;
  states[questId] = "claimed";
  localStorage.setItem(QUESTS_KEY, JSON.stringify(states));
  addTokens(q.reward.tokens);
  return { ...q, status: "claimed" };
}

export function getInventoryItems(): string[] {
  try { return JSON.parse(localStorage.getItem("neonbeats_items") || "[]"); }
  catch { return []; }
}

export function addInventoryItem(item: string): void {
  const items = getInventoryItems();
  if (!items.includes(item)) {
    items.push(item);
    localStorage.setItem("neonbeats_items", JSON.stringify(items));
  }
}

// ── Champion / Nametag system ─────────────────────────────────────────────
const CHAMPION_KEY   = "neonbeats_champion";
const NAMETAG_KEY    = "neonbeats_nametag_color";
const BONUS_LEVEL_IDS = [8, 9, 10, 11]; // storyOrder 200-210 bonus chapter levels

export interface ChampionStatus {
  earned: boolean;
  tagColor: string;
}

export function getChampionStatus(): ChampionStatus {
  try {
    const raw = localStorage.getItem(CHAMPION_KEY);
    if (!raw) return { earned: false, tagColor: "#FFD700" };
    return JSON.parse(raw);
  } catch { return { earned: false, tagColor: "#FFD700" }; }
}

export function setChampionTagColor(color: string): void {
  const status = getChampionStatus();
  if (!status.earned) return;
  status.tagColor = color;
  localStorage.setItem(CHAMPION_KEY, JSON.stringify(status));
}

export function earnChampion(): void {
  const status = getChampionStatus();
  if (status.earned) return;
  localStorage.setItem(CHAMPION_KEY, JSON.stringify({ earned: true, tagColor: "#FFD700" }));
  addTokens(5000); // big reward
}

export function isChampionChallengeUnlocked(): boolean {
  if (isCreatorMode()) return true;
  // Unlock after all 6 normal challenges complete + story complete
  const challenges = getChallenges();
  return isStoryComplete() && challenges.every(c => c.completed);
}

export function isChampionGauntletBeaten(): boolean {
  const beaten = getBeatenLevels();
  return BONUS_LEVEL_IDS.every(id => beaten.includes(id));
}

// ── Delete save (fresh start) ─────────────────────────────────────────────
export function deleteSave(): void {
  // Creator content is deliberately separate from player save data.
  [STORAGE_KEY, TOKENS_KEY, UNLOCKED_KEY, CHALLENGES_KEY,
   "neonbeats_last_shape",
   CHAMPION_KEY, NAMETAG_KEY, "neonbeats_welcomed",
  ].forEach(k => localStorage.removeItem(k));
}
