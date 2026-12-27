/**
 * Lets the game run as a plain web page (GitHub Pages) with no server.
 * It answers the game's "/api/..." requests itself: the built-in levels and
 * characters come from src/data, and anything the player makes or earns is
 * saved on their own device.
 *
 * Only switched on in the "pages" build (see client/.env.pages).
 */
import type { Character, Level, Score } from "@shared/schema";
import characters from "@/data/characters.json";
import builtInLevels from "@/data/levels.json";

const EDITS_KEY   = "neonbeats_level_edits";   // { [levelId]: changed fields only }
const CREATED_KEY = "neonbeats_levels_created";
const DELETED_KEY = "neonbeats_levels_deleted";
const SCORES_KEY  = "neonbeats_scores";
const FIRST_CREATED_ID = 1001;                 // well clear of built-in level ids

const BUILT_IN = builtInLevels as unknown as Level[];

function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) || "null") as T) ?? fallback; }
  catch { return fallback; }
}
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

function allLevels(): Level[] {
  const edits   = read<Record<string, Partial<Level>>>(EDITS_KEY, {});
  const deleted = read<number[]>(DELETED_KEY, []);
  return [
    ...BUILT_IN.filter(l => !deleted.includes(l.id)).map(l => ({ ...l, ...edits[l.id] })),
    ...read<Level[]>(CREATED_KEY, []),
  ];
}

function createLevel(data: Partial<Level>): Level {
  const created = read<Level[]>(CREATED_KEY, []);
  const id = Math.max(FIRST_CREATED_ID - 1, ...created.map(l => l.id)) + 1;
  const level = {
    isDlc: false, isCustom: false, createdBy: null, beatmap: null, storyOrder: null,
    chapter: 1, isBoss: false, isMiniBoss: false, ...data, id,
  } as Level;
  write(CREATED_KEY, [...created, level]);
  return level;
}

function updateLevel(id: number, data: Partial<Level>): Level | undefined {
  const builtIn = BUILT_IN.find(l => l.id === id);
  if (builtIn) {
    // Keep only what is different, so later fixes to built-in levels still arrive.
    const merged = { ...allLevels().find(l => l.id === id), ...data } as Record<string, unknown>;
    const changed = Object.fromEntries(Object.entries(merged).filter(([k, v]) =>
      k !== "id" && JSON.stringify(v) !== JSON.stringify((builtIn as Record<string, unknown>)[k])));
    write(EDITS_KEY, { ...read(EDITS_KEY, {}), [id]: changed });
  } else {
    write(CREATED_KEY, read<Level[]>(CREATED_KEY, []).map(l => l.id === id ? { ...l, ...data, id } : l));
  }
  return allLevels().find(l => l.id === id);
}

function deleteLevel(id: number) {
  if (BUILT_IN.some(l => l.id === id)) write(DELETED_KEY, [...read<number[]>(DELETED_KEY, []), id]);
  else write(CREATED_KEY, read<Level[]>(CREATED_KEY, []).filter(l => l.id !== id));
}

function reply(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json" },
  });
}

function handle(path: string, method: string, body: any): Response {
  if (path === "/api/characters") return reply(characters as Character[]);

  if (path === "/api/levels") {
    return method === "POST" ? reply(createLevel(body), 201) : reply(allLevels());
  }

  const scoresFor = path.match(/^\/api\/levels\/(\d+)\/scores$/);
  if (scoresFor) {
    return reply(read<Score[]>(SCORES_KEY, [])
      .filter(s => s.levelId === Number(scoresFor[1]))
      .sort((a, b) => b.score - a.score).slice(0, 10));
  }

  const one = path.match(/^\/api\/levels\/(\d+)$/);
  if (one) {
    const id = Number(one[1]);
    if (!allLevels().some(l => l.id === id)) return reply({ message: "Level not found" }, 404);
    if (method === "DELETE") { deleteLevel(id); return reply(null, 204); }
    return reply(method === "PUT" ? updateLevel(id, body) : allLevels().find(l => l.id === id));
  }

  if (path === "/api/scores" && method === "POST") {
    const scores = read<Score[]>(SCORES_KEY, []);
    const score = { ...body, id: Math.max(0, ...scores.map(s => s.id)) + 1, createdAt: new Date() } as Score;
    // Only the top 10 per level are ever shown, so don't let the list grow for ever.
    const sameLevel = [...scores.filter(s => s.levelId === score.levelId), score]
      .sort((a, b) => b.score - a.score).slice(0, 10);
    write(SCORES_KEY, [...scores.filter(s => s.levelId !== score.levelId), ...sameLevel]);
    return reply(score, 201);
  }

  if (path === "/api/community") {
    if (method === "POST") {
      const hue = (n: number) => (body.bpm * n) % 360;
      return reply(createLevel({
        ...body, artist: body.createdBy, isCustom: true, audioUrl: "mock",
        coverUrl: `linear-gradient(135deg, hsl(${hue(3)}, 80%, 30%) 0%, hsl(${hue(7)}, 80%, 50%) 100%)`,
      }), 201);
    }
    return reply(allLevels().filter(l => l.isCustom).sort((a, b) => b.id - a.id));
  }

  return reply({ message: "Not found" }, 404);
}

export const HAS_SERVER = !import.meta.env.VITE_LOCAL_DATA;

export function installLocalApi() {
  if (HAS_SERVER) return;
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
    if (!url.startsWith("/api/")) return realFetch(input, init);
    try {
      return handle(url, (init?.method ?? "GET").toUpperCase(), init?.body ? JSON.parse(String(init.body)) : null);
    } catch (e) {
      return reply({ message: e instanceof Error ? e.message : "Could not save on this device" }, 500);
    }
  };
}
