import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertScore } from "@shared/routes";
import { z } from "zod";

export function useScores(levelId: number) {
  return useQuery({
    queryKey: [api.scores.list.path, levelId],
    queryFn: async () => {
      const url = buildUrl(api.scores.list.path, { levelId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch scores");
      return api.scores.list.responses[200].parse(await res.json());
    },
    enabled: !!levelId && !isNaN(levelId),
  });
}

export function useCreateScore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertScore) => {
      // Ensure we coerce numbers if coming from weird inputs, 
      // but usually type safety handles this.
      const validated = api.scores.create.input.parse(data);
      
      const res = await fetch(api.scores.create.path, {
        method: "POST",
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
