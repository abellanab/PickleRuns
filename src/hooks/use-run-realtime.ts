"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { subscribeRunChanges } from "@/lib/supabase/run-channel";

const DEBOUNCE_MS = 150;

export function useRunRealtime(runId: string | null, code: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!runId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const gameIds = new Set<string>();
    let runChanged = false;

    // The rotation trigger rewrites many queue rows at once; coalesce the burst
    // into a single refetch round.
    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const scoring = queryClient.isMutating({
          predicate: (m) => m.options.mutationKey?.[0] === "court-score" || m.options.mutationKey?.[0] === "game-score",
        });
        if (scoring > 0) {
          schedule();
          return;
        }
        queryClient.invalidateQueries({ queryKey: ["courts", code] });
        queryClient.invalidateQueries({ queryKey: ["queue", code] });
        queryClient.invalidateQueries({ queryKey: ["games", code] });
        if (runChanged) queryClient.invalidateQueries({ queryKey: ["run", code] });
        queryClient.invalidateQueries({ queryKey: ["fill-proposal", code] });
        for (const id of gameIds) {
          queryClient.invalidateQueries({ queryKey: ["game", code, id] });
        }
        gameIds.clear();
        runChanged = false;
      }, DEBOUNCE_MS);
    }

    const unsubscribe = subscribeRunChanges(runId, (change) => {
      if (change.table === "runs" || change.table === "resync") runChanged = true;
      if (change.table === "games" && typeof change.id === "string") gameIds.add(change.id);
      schedule();
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [runId, code, queryClient]);
}
