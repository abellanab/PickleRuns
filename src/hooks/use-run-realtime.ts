"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { subscribeRunChanges } from "@/lib/supabase/run-channel";
import type { RunWire } from "@/types/api";

const COALESCE_MS = 150;

// Spreads the refetches of a crowd watching the same run.
const VIEWER_SPREAD_MS = 1000;

// Refetches the run's queries when something changes. Returns true while live updates are down.
export function useRunRealtime(runId: string | null, code: string): boolean {
  const queryClient = useQueryClient();
  const [lagging, setLagging] = useState(false);

  useEffect(() => {
    if (!runId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const gameIds = new Set<string>();
    let moreThanScore = false;
    let runChanged = false;
    let resync = false;

    function schedule(delay: number) {
      timer = setTimeout(() => {
        timer = null;
        const scoring = queryClient.isMutating({
          predicate: (m) => m.options.mutationKey?.[0] === "court-score" || m.options.mutationKey?.[0] === "game-score",
        });
        if (scoring > 0) {
          schedule(COALESCE_MS);
          return;
        }
        queryClient.invalidateQueries({ queryKey: ["courts", code] });
        if (moreThanScore) {
          queryClient.invalidateQueries({ queryKey: ["queue", code] });
          queryClient.invalidateQueries({ queryKey: ["games", code] });
          queryClient.invalidateQueries({ queryKey: ["fill-proposal", code] });
        }
        if (runChanged) queryClient.invalidateQueries({ queryKey: ["run", code] });
        if (resync) {
          queryClient.invalidateQueries({ queryKey: ["game", code] });
        } else {
          for (const id of gameIds) {
            queryClient.invalidateQueries({ queryKey: ["game", code, id] });
          }
        }
        gameIds.clear();
        moreThanScore = false;
        runChanged = false;
        resync = false;
      }, delay);
    }

    const unsubscribe = subscribeRunChanges(
      runId,
      (change) => {
        if (change.table === "resync") resync = true;
        if (change.table === "runs" || change.table === "resync") runChanged = true;
        if (change.table === "games" && typeof change.id === "string") gameIds.add(change.id);
        if (change.score !== true) moreThanScore = true;
        if (timer) return;
        const isHost = queryClient.getQueryData<RunWire>(["run", code])?.isHost ?? false;
        schedule(COALESCE_MS + (isHost ? 0 : Math.random() * VIEWER_SPREAD_MS));
      },
      setLagging,
    );

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
      setLagging(false);
    };
  }, [runId, code, queryClient]);

  return lagging;
}
