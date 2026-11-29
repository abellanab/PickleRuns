"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { subscribeRunChanges } from "@/lib/supabase/run-channel";

export function useGameRealtime(runId: string | null, code: string, gameId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!runId || !gameId) return;
    return subscribeRunChanges(runId, (change) => {
      if (change.table === "resync" || (change.table === "games" && change.id === gameId)) {
        queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
      }
    });
  }, [runId, code, gameId, queryClient]);
}
