"use client";

import { useRef } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPost, apiPatch } from "@/lib/api/client";
import { randomId } from "@/lib/utils";

export type GameData = {
  id: string;
  gameNumber: number;
  status: "pending" | "active" | "completed";
  scoreGoal: number;
  scoreA: number;
  scoreB: number;
  winner: "team_a" | "team_b" | null;
  startedAt: string | null;
  endedAt: string | null;
};

export type PlayerData = {
  queueEntryId: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  team: "team_a" | "team_b";
  points: number;
};

export type EventData = {
  id: string;
  queueEntryId: string | null;
  displayName: string | null;
  team: "team_a" | "team_b";
  points: number;
  createdAt: string;
};

export type ScoreInput = { queueEntryId: string } | { team: "team_a" | "team_b" };

export type GameDetails = {
  game: GameData;
  players: PlayerData[];
  recentEvents: EventData[];
};

export function useGames(code: string) {
  return useQuery({
    queryKey: ["games", code],
    queryFn: () => apiGet<GameData[]>(`/api/runs/${code}/games`),
  });
}

export function useGameDetails(code: string, gameId: string | null) {
  return useQuery({
    queryKey: ["game", code, gameId],
    queryFn: () => apiGet<GameDetails>(`/api/runs/${code}/games/${gameId}`),
    enabled: !!gameId,
  });
}

// The id lets the server recognise a resent tap, so a point whose reply was lost is not added twice.
export type ScoreTap = ScoreInput & { eventId: string };

const GHOST_TAP_MS = 100;
const SCORE_RETRIES = 4;

// Points and undos of one game are sent one at a time, in the order they were tapped.
export function scoreScope(gameId: string) {
  return { id: `score:${gameId}` };
}

export function useScorePending(code: string, gameId?: string) {
  return useIsMutating({
    predicate: ({ options: { mutationKey: key } }) =>
      (key?.[0] === "game-score" || key?.[0] === "court-score") &&
      key[1] === code && (gameId === undefined || key[2] === gameId),
  }) > 0;
}

export function retryScore(failureCount: number, err: Error): boolean {
  return failureCount < SCORE_RETRIES && (!(err instanceof ApiError) || err.code === "NETWORK");
}

export function useScoreTap(mutate: (tap: ScoreTap) => void) {
  const last = useRef({ key: "", at: 0 });
  return (input: ScoreInput) => {
    const key = "team" in input ? input.team : input.queueEntryId;
    const now = Date.now();
    // Some touch screens report one touch twice.
    if (last.current.key === key && now - last.current.at < GHOST_TAP_MS) return;
    last.current = { key, at: now };
    mutate({ ...input, eventId: randomId() });
  };
}

export function scoreErrorMessage(err: Error | null): string | null {
  if (!err) return null;
  if (!(err instanceof ApiError) || err.code === "NETWORK") {
    return "Couldn't send that point. Check your connection, then check the score.";
  }
  // One tap too many after the winning point is not worth an error.
  if (err.code === "DUPLICATE_SCORE" || err.code === "GAME_COMPLETED") return null;
  return err.message;
}

type ScoreResult = { event: EventData; game: GameData };

function isLastScoreInFlight(queryClient: QueryClient, code: string, gameId: string) {
  return queryClient.isMutating({ mutationKey: ["game-score", code, gameId] }) <= 1;
}

function applyServerGame(
  queryClient: QueryClient,
  code: string,
  gameId: string,
  game: GameData,
) {
  queryClient.setQueryData<GameDetails>(["game", code, gameId], (prev) =>
    prev ? { ...prev, game } : prev,
  );
  if (game.status === "completed") {
    queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
    queryClient.invalidateQueries({ queryKey: ["courts", code] });
    queryClient.invalidateQueries({ queryKey: ["queue", code] });
    queryClient.invalidateQueries({ queryKey: ["games", code] });
  }
}

export function useScoreMutation(code: string, gameId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationKey: ["game-score", code, gameId],
    scope: scoreScope(gameId),
    retry: retryScore,
    mutationFn: (tap: ScoreTap) =>
      apiPost<ScoreResult>(`/api/runs/${code}/games/${gameId}/score`, tap),
    // Cancel any in-flight game refetch so its stale response can't land after
    // the optimistic value and snap the score back.
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["game", code, gameId] });
      queryClient.setQueryData<GameDetails>(["game", code, gameId], (prev) => {
        if (!prev) return prev;
        const scorer =
          "queueEntryId" in input
            ? prev.players.find((p) => p.queueEntryId === input.queueEntryId)
            : undefined;
        const team = "team" in input ? input.team : scorer?.team;
        if (!team) return prev;
        const optimisticEvent: EventData = {
          id: input.eventId,
          queueEntryId: scorer?.queueEntryId ?? null,
          displayName: scorer?.displayName ?? null,
          team,
          points: 1,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          game: {
            ...prev.game,
            scoreA: prev.game.scoreA + (team === "team_a" ? 1 : 0),
            scoreB: prev.game.scoreB + (team === "team_b" ? 1 : 0),
            status: prev.game.status === "pending" ? "active" : prev.game.status,
          },
          players: prev.players.map((p) =>
            scorer && p.queueEntryId === scorer.queueEntryId ? { ...p, points: p.points + 1 } : p,
          ),
          recentEvents: [optimisticEvent, ...prev.recentEvents].slice(0, 10),
        };
      });
    },
    onSuccess: ({ game }) => {
      if (game.status === "completed" || isLastScoreInFlight(queryClient, code, gameId)) {
        applyServerGame(queryClient, code, gameId, game);
      }
    },
    onError: () => {
      if (isLastScoreInFlight(queryClient, code, gameId)) {
        queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
      }
    },
  });
  return { ...mutation, mutate: useScoreTap(mutation.mutate) };
}

export function useUndoScoreMutation(code: string, gameId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["game-score", code, gameId],
    scope: scoreScope(gameId),
    mutationFn: () => apiPatch<ScoreResult>(`/api/runs/${code}/games/${gameId}/score`),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["game", code, gameId] });
      queryClient.setQueryData<GameDetails>(["game", code, gameId], (prev) => {
        if (!prev || prev.recentEvents.length === 0) return prev;
        const last = prev.recentEvents[0];
        return {
          ...prev,
          game: {
            ...prev.game,
            scoreA: Math.max(0, prev.game.scoreA - (last.team === "team_a" ? last.points : 0)),
            scoreB: Math.max(0, prev.game.scoreB - (last.team === "team_b" ? last.points : 0)),
          },
          players: prev.players.map((p) =>
            last.queueEntryId !== null && p.queueEntryId === last.queueEntryId
              ? { ...p, points: Math.max(0, p.points - last.points) }
              : p,
          ),
          recentEvents: prev.recentEvents.slice(1),
        };
      });
    },
    onSuccess: ({ game }) => {
      if (game.status === "completed" || isLastScoreInFlight(queryClient, code, gameId)) {
        applyServerGame(queryClient, code, gameId, game);
        queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
      }
    },
    onError: () => {
      if (isLastScoreInFlight(queryClient, code, gameId)) {
        queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
      }
    },
  });
}

export function useEndGameMutation(code: string, gameId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: scoreScope(gameId),
    mutationFn: async (input?: { winner?: "team_a" | "team_b" }) => {
      const updated = await apiPatch<GameData>(
        `/api/runs/${code}/games/${gameId}`,
        input?.winner ? { winner: input.winner } : undefined,
      );
      queryClient.setQueryData<GameDetails>(["game", code, gameId], (prev) =>
        prev ? { ...prev, game: updated } : prev,
      );
      return updated;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["games", code] });
      queryClient.invalidateQueries({ queryKey: ["courts", code] });
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
    },
  });
}

export function useStartMatchMutation(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { courtId: string; sideA: string[]; sideB: string[] }) =>
      apiPost<GameData>(`/api/runs/${code}/games`, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["games", code] });
      queryClient.invalidateQueries({ queryKey: ["courts", code] });
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
      queryClient.invalidateQueries({ queryKey: ["fill-proposal", code] });
    },
  });
}
