"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

// Note: this hook and useGameRealtime both join the run:<runId> broadcast
// topic. Today only one is mounted at a time (queue/game/lobby are different
// routes), but mounting both on the same page will create duplicate channels.
// Don't co-locate.

export function useQueueRealtime(runId: string | null, onInvalidate: () => void) {
  const onInvalidateRef = useRef(onInvalidate);
  useEffect(() => {
    onInvalidateRef.current = onInvalidate;
  }, [onInvalidate]);

  useEffect(() => {
    if (!runId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`run:${runId}`)
      .on("broadcast", { event: "changed" }, ({ payload }) => {
        const change: { table?: unknown } = payload ?? {};
        if (change.table === "queue_entries") onInvalidateRef.current();
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED" && status !== "CLOSED") {
          console.error(`Realtime channel run:${runId} failed:`, status);
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [runId]);
}
