"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Note: this hook and useQueueRealtime both join the run:<runId> broadcast
// topic. Today only one is mounted at a time (queue/game/lobby are different
// routes), but mounting both on the same page will create duplicate channels.
// Don't co-locate.

export function useGameRealtime(runId: string | null, code: string, gameId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!runId || !gameId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`run:${runId}`)
      .on("broadcast", { event: "changed" }, ({ payload }) => {
        const change: { table?: unknown; id?: unknown } = payload ?? {};
        if (change.table === "games" && change.id === gameId) {
          queryClient.invalidateQueries({ queryKey: ["game", code, gameId] });
        }
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED" && status !== "CLOSED") {
          console.error(`Realtime channel run:${runId} failed:`, status);
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [runId, code, gameId, queryClient]);
}
