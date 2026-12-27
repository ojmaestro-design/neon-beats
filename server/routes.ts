import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { characters } from "@shared/schema";
import { api } from "@shared/routes";
import { insertCustomLevelSchema, insertLevelSchema } from "@shared/schema";
import { z } from "zod";
import { setupWebSocket } from "./websocket";

// Partial level update schema for the creator studio
const updateLevelSchema = insertLevelSchema.partial();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await storage.seedLevels();

  // === LEVELS ===
  app.get(api.levels.list.path, async (_req, res) => {
    const levels = await storage.getLevels();
    res.json(levels);
  });

  app.get(api.levels.get.path, async (req, res) => {
    const level = await storage.getLevel(Number(req.params.id));
    if (!level) return res.status(404).json({ message: "Level not found" });
    res.json(level);
  });

  // === SCORES ===
  app.get(api.scores.list.path, async (req, res) => {
    const scores = await storage.getScores(Number(req.params.levelId));
    res.json(scores);
  });

  app.post(api.scores.create.path, async (req, res) => {
    try {
      const input = api.scores.create.input.parse(req.body);
      const score = await storage.createScore(input);
      res.status(201).json(score);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      throw err;
    }
  });

  // === CHARACTERS ===
  app.get(api.characters.list.path, async (_req, res) => {
    const chars = await db.select().from(characters).orderBy(characters.id);
    res.json(chars);
  });

  // === CREATOR STUDIO — official level management ===
  // Update an existing level (story / DLC)
  app.put("/api/levels/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      const data = updateLevelSchema.parse(req.body);
      const level = await storage.updateLevel(id, data);
      if (!level) return res.status(404).json({ message: "Level not found" });
      res.json(level);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  // Create a new official level (story / DLC)
  app.post("/api/levels", async (req, res) => {
    try {
      const data = insertLevelSchema.parse(req.body);
      const level = await storage.createOfficialLevel(data);
      res.status(201).json(level);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  // Delete a level
  app.delete("/api/levels/:id", async (req, res) => {
    const id = Number(req.params.id);
    await storage.deleteLevel(id);
    res.status(204).end();
  });

  // === CUSTOM LEVELS ===
  // List all community levels
  app.get("/api/community", async (_req, res) => {
    const levels = await storage.getCustomLevels();
    res.json(levels);
  });

  // Get a specific custom level (uses the same level get route since they share the table)

  // Create a custom level
  app.post("/api/community", async (req, res) => {
    try {
      const input = insertCustomLevelSchema.parse(req.body);
      const level = await storage.createCustomLevel(input);
      res.status(201).json(level);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      throw err;
    }
  });

  setupWebSocket(httpServer);
  return httpServer;
}
