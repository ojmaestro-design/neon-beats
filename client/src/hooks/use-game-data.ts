import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertScore } from "@shared/routes";
import type { Character } from "@shared/schema";

// === CHARACTERS ===

export function useCharacters() {
  return useQuery<Character[]>({
    queryKey: [api.characters.list.path],
    queryFn: async () => {
      const res = await fetch(api.characters.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch characters");
      return res.json();
    },
  });
}

// === LEVELS ===

export function useLevels() {
  return useQuery({
    queryKey: [api.levels.list.path],
    queryFn: async () => {
      const res = await fetch(api.levels.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch levels");
      return api.levels.list.responses[200].parse(await res.json());
    },
  });
}

export function useLevel(id: number) {
  return useQuery({
    queryKey: [api.levels.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.levels.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch level");
      return api.levels.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

// === SCORES ===

export function useScores(levelId: number) {
  return useQuery({
    queryKey: [api.scores.list.path, levelId],
    queryFn: async () => {
      const url = buildUrl(api.scores.list.path, { levelId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch scores");
      return api.scores.list.responses[200].parse(await res.json());
    },
    enabled: !!levelId,
  });
}

export function useCreateScore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertScore) => {
      const validated = api.scores.create.input.parse(data);
      const res = await fetch(api.scores.create.path, {
        method: api.scores.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = api.scores.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to submit score");
      }
      return api.scores.create.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      // Invalidate the specific level's scores
      const url = buildUrl(api.scores.list.path, { levelId: variables.levelId });
      queryClient.invalidateQueries({ queryKey: [api.scores.list.path, variables.levelId] });
    },
  });
}
