import { db } from "./db";
import {
  levels,
  scores,
  characters,
  type Level,
  type Score,
  type InsertScore,
  type CreateScoreRequest,
  type InsertCustomLevel,
} from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  getLevels(): Promise<Level[]>;
  getLevel(id: number): Promise<Level | undefined>;
  getScores(levelId: number): Promise<Score[]>;
  createScore(score: CreateScoreRequest): Promise<Score>;
  getCustomLevels(): Promise<Level[]>;
  createCustomLevel(data: InsertCustomLevel): Promise<Level>;
  updateLevel(id: number, data: Partial<InsertLevel>): Promise<Level | undefined>;
  createOfficialLevel(data: InsertLevel): Promise<Level>;
  deleteLevel(id: number): Promise<void>;
  seedLevels(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getLevels(): Promise<Level[]> {
    return await db.select().from(levels).orderBy(levels.id);
  }

  async getLevel(id: number): Promise<Level | undefined> {
    const [level] = await db.select().from(levels).where(eq(levels.id, id));
    return level;
  }

  async getScores(levelId: number): Promise<Score[]> {
    return await db
      .select()
      .from(scores)
      .where(eq(scores.levelId, levelId))
      .orderBy(desc(scores.score))
      .limit(10);
  }

  async createScore(insertScore: CreateScoreRequest): Promise<Score> {
    const [score] = await db.insert(scores).values(insertScore).returning();
    return score;
  }

  async getCustomLevels(): Promise<Level[]> {
    return await db
      .select()
      .from(levels)
      .where(eq(levels.isCustom, true))
      .orderBy(desc(levels.id));
  }

  async updateLevel(id: number, data: Partial<InsertLevel>): Promise<Level | undefined> {
    const [updated] = await db
      .update(levels)
      .set(data)
      .where(eq(levels.id, id))
      .returning();
    return updated;
  }

  async createOfficialLevel(data: InsertLevel): Promise<Level> {
    const [level] = await db.insert(levels).values(data).returning();
    return level;
  }

  async deleteLevel(id: number): Promise<void> {
    await db.delete(levels).where(eq(levels.id, id));
  }

  async createCustomLevel(data: InsertCustomLevel): Promise<Level> {
    const [level] = await db
      .insert(levels)
      .values({
        name: data.name,
        artist: data.createdBy,
        createdBy: data.createdBy,
        bpm: data.bpm,
        difficulty: data.difficulty,
        duration: data.duration,
        beatmap: data.beatmap,
        isCustom: true,
        isDlc: false,
        audioUrl: "mock",
        coverUrl: `linear-gradient(135deg, hsl(${(data.bpm * 3) % 360}, 80%, 30%) 0%, hsl(${(data.bpm * 7) % 360}, 80%, 50%) 100%)`,
      })
      .returning();
    return level;
  }

  async seedLevels(): Promise<void> {
    // Always seed characters independently — they may be missing even if levels exist
    const existingChars = await db.select().from(characters);
    if (existingChars.length === 0) {
      await db.insert(characters).values([
        { name: "Cyan",  shape: "square",   isDlc: false, stats: JSON.stringify({ speed: 1,   dash: 1   }) },
        { name: "Blaze", shape: "triangle", isDlc: false, stats: JSON.stringify({ speed: 1.2, dash: 0.8 }) },
        { name: "Volt",  shape: "pentagon", isDlc: false, stats: JSON.stringify({ speed: 0.9, dash: 1.1 }) },
        { name: "Orbit", shape: "circle",   isDlc: false, stats: JSON.stringify({ speed: 1.1, dash: 0.9 }) },
        { name: "Hex",   shape: "hexagon",  isDlc: true,  stats: JSON.stringify({ speed: 0.8, dash: 1.5 }) },
        { name: "Nova",  shape: "star",     isDlc: true,  stats: JSON.stringify({ speed: 1.5, dash: 0.7 }) },
        { name: "Vex",   shape: "cross",    isDlc: true,  stats: JSON.stringify({ speed: 1,   dash: 1.2 }) },
        { name: "Gem",   shape: "diamond",  isDlc: true,  stats: JSON.stringify({ speed: 1.3, dash: 1.3 }) },
        { name: "Octo",  shape: "octagon",  isDlc: true,  stats: JSON.stringify({ speed: 0.7, dash: 2.0 }) },
        { name: "Luna",  shape: "crescent", isDlc: true,  stats: JSON.stringify({ speed: 1.4, dash: 1.0 }) },
      ]);
    }

    const existing = await this.getLevels();
    const hasMainLevels  = existing.some(l => (l.storyOrder ?? 0) < 200);
    const hasBonusLevels = existing.some(l => (l.storyOrder ?? 0) >= 200);

    if (!hasMainLevels) await db.insert(levels).values([
      {
        name: "Signal Rising", artist: "Synthex", bpm: 140, difficulty: "Easy",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #FF0055 0%, #00FFFF 100%)",
        duration: 90, storyOrder: 1, chapter: 1,
      },
      {
        name: "Grid Runner", artist: "Ciphervex", bpm: 155, difficulty: "Normal",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #FFD700 0%, #FF0055 100%)",
        duration: 100, storyOrder: 2, chapter: 2,
      },
      {
        name: "Pulse Code", artist: "Vektrix", bpm: 174, difficulty: "Hard",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #00FF88 0%, #0055FF 100%)",
        duration: 120, storyOrder: 3, chapter: 3,
      },
      {
        name: "Data Breach", artist: "Nullwave", bpm: 190, difficulty: "Hardcore",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #B400FF 0%, #FF0055 100%)",
        duration: 110, storyOrder: 4, chapter: 4,
      },
      {
        name: "System Collapse", artist: "Overclock", bpm: 200, difficulty: "Insane",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #000 0%, #F00 100%)",
        duration: 120, storyOrder: 10, chapter: 4, isBoss: true,
      },
      {
        name: "Void Entry", artist: "Phantombit", bpm: 130, difficulty: "Normal",
        isDlc: true, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #060010 0%, #00FFFF 100%)",
        duration: 95, storyOrder: 100, chapter: 5,
      },
      {
        name: "Nebula Rush", artist: "Starvex", bpm: 165, difficulty: "Hard",
        isDlc: true, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #001030 0%, #FF88FF 100%)",
        duration: 105, storyOrder: 101, chapter: 6,
      },
      {
        name: "Echo Collapse", artist: "Wraithcore", bpm: 180, difficulty: "Hardcore",
        isDlc: true, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #100010 0%, #55FF00 100%)",
        duration: 115, storyOrder: 102, chapter: 7, isMiniBoss: true,
      },
      {
        name: "Dark Matter", artist: "Nullvoid", bpm: 200, difficulty: "Insane",
        isDlc: true, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #080808 0%, #B400FF 100%)",
        duration: 130, storyOrder: 103, chapter: 8,
      },
      {
        name: "Void Sovereign", artist: "The Abyss", bpm: 220, difficulty: "Insane",
        isDlc: true, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #100 0%, #F0F 100%)",
        duration: 150, storyOrder: 110, chapter: 9, isBoss: true,
      },
    ]);

    // ── Bonus Chapter — unlocked after all challenges beaten ──────────────
    if (!hasBonusLevels) await db.insert(levels).values([
      {
        name: "Beyond The Grid", artist: "Synthex & Ciphervex", bpm: 195, difficulty: "Hardcore",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #001428 0%, #00FFFF 50%, #FF0055 100%)",
        duration: 120, storyOrder: 200, chapter: 10,
      },
      {
        name: "Singularity", artist: "Nullwave", bpm: 210, difficulty: "Insane",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #140028 0%, #FFD700 40%, #FF0055 100%)",
        duration: 130, storyOrder: 201, chapter: 10,
      },
      {
        name: "Overdrive Protocol", artist: "Vektrix & Overclock", bpm: 220, difficulty: "Insane",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #0A0010 0%, #B400FF 50%, #00FF88 100%)",
        duration: 140, storyOrder: 202, chapter: 10, isMiniBoss: true,
      },
      {
        name: "Neon Oblivion", artist: "The Neon Collective", bpm: 240, difficulty: "Insane",
        isDlc: false, audioUrl: "mock",
        coverUrl: "linear-gradient(135deg, #000 0%, #FF0055 25%, #B400FF 50%, #FFD700 75%, #00FFFF 100%)",
        duration: 180, storyOrder: 210, chapter: 10, isBoss: true,
      },
    ]);
  }
}

export const storage = new DatabaseStorage();
