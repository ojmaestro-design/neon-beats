import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===
export const levels = pgTable("levels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  artist: text("artist").notNull(),
  bpm: integer("bpm").notNull(),
  difficulty: text("difficulty").notNull(),
  isDlc: boolean("is_dlc").default(false),
  isCustom: boolean("is_custom").default(false),
  createdBy: text("created_by"),
  beatmap: jsonb("beatmap"), // BeatObstacle[] for custom levels
  audioUrl: text("audio_url").notNull(),
  coverUrl: text("cover_url").notNull(),
  duration: integer("duration").notNull(),
  storyOrder: integer("story_order"),
  chapter: integer("chapter").default(1),
  isBoss: boolean("is_boss").default(false),
  isMiniBoss: boolean("is_mini_boss").default(false),
});

export const characters = pgTable("characters", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  shape: text("shape").notNull(),
  isDlc: boolean("is_dlc").default(false),
  stats: text("stats").notNull(),
});

export const scores = pgTable("scores", {
  id: serial("id").primaryKey(),
  playerName: text("player_name").notNull(),
  levelId: integer("level_id").notNull(),
  score: integer("score").notNull(),
  rank: text("rank").notNull(),
  mode: text("mode").notNull().default("story"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === BEATMAP TYPES ===
export interface BeatObstacle {
  type: "beam" | "pulse" | "laser";
  beat: number;     // 0-indexed beat position
  x: number;        // 0–1 normalized screen position
  y: number;        // 0–1 normalized (pulse center, laser start)
  angle?: number;   // degrees (laser only)
}

// === SCHEMAS ===
export const insertLevelSchema = createInsertSchema(levels).omit({ id: true });
export const insertScoreSchema = createInsertSchema(scores).omit({ id: true, createdAt: true });

export const insertCustomLevelSchema = z.object({
  name: z.string().min(1).max(60),
  createdBy: z.string().min(1).max(30),
  bpm: z.number().int().min(60).max(300),
  difficulty: z.enum(["Easy", "Normal", "Hard", "Hardcore", "Insane"]),
  duration: z.number().int().min(15).max(300),
  beatmap: z.array(z.object({
    type: z.enum(["beam", "pulse", "laser"]),
    beat: z.number(),
    x: z.number(),
    y: z.number(),
    angle: z.number().optional(),
  })),
});

export type InsertCustomLevel = z.infer<typeof insertCustomLevelSchema>;

// === TYPES ===
export type Level = typeof levels.$inferSelect;
export type InsertLevel = z.infer<typeof insertLevelSchema>;
export type Score = typeof scores.$inferSelect;
export type InsertScore = z.infer<typeof insertScoreSchema>;
export type CreateScoreRequest = InsertScore;
export type LevelResponse = Level;
export type ScoreResponse = Score;
export type Character = typeof characters.$inferSelect;
