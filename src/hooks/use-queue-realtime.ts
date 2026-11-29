"use client";

import { useEffect, useRef } from "react";
import { subscribeRunChanges } from "@/lib/supabase/run-channel";

export function useQueueRealtime(runId: string | null, onInvalidate: () => void) {
  const onInvalidateRef = useRef(onInvalidate);
  useEffect(() => {
    onInvalidateRef.current = onInvalidate;
  }, [onInvalidate]);

  useEffect(() => {
    if (!runId) return;
    return subscribeRunChanges(runId, (change) => {
      if (change.table === "queue_entries" || change.table === "resync") onInvalidateRef.current();
    });
  }, [runId]);
}
