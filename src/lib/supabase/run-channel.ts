import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type RunChange = { table?: unknown; id?: unknown };
type RunChangeHandler = (change: RunChange) => void;

type RunChannelEntry = {
  channel: RealtimeChannel;
  handlers: Set<RunChangeHandler>;
  removalTimer: ReturnType<typeof setTimeout> | null;
};

// Keeps the channel alive across page-to-page navigation, where the old page's
// cleanup runs just before the new page subscribes.
const REMOVAL_GRACE_MS = 2000;

const entries = new Map<string, RunChannelEntry>();
const pendingRemovals = new Map<string, Promise<void>>();

function createEntry(runId: string): RunChannelEntry {
  const supabase = createClient();
  const handlers = new Set<RunChangeHandler>();
  let subscribedBefore = false;

  const dispatch = (change: RunChange) => {
    for (const handler of [...handlers]) handler(change);
  };

  const channel = supabase
    .channel(`run:${runId}`)
    .on("broadcast", { event: "changed" }, ({ payload }) => {
      const change: RunChange = payload ?? {};
      dispatch(change);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (subscribedBefore) dispatch({ table: "resync" });
        subscribedBefore = true;
        return;
      }
      if (status !== "CLOSED") {
        console.error(`Realtime channel run:${runId} failed:`, status);
      }
    });

  const entry: RunChannelEntry = { channel, handlers, removalTimer: null };
  entries.set(runId, entry);
  return entry;
}

function scheduleRemoval(runId: string, entry: RunChannelEntry) {
  if (entry.removalTimer) clearTimeout(entry.removalTimer);
  entry.removalTimer = setTimeout(() => {
    entry.removalTimer = null;
    if (entries.get(runId) !== entry || entry.handlers.size > 0) return;
    entries.delete(runId);

    // removeChannel resolves only after the server acks the leave. channel()
    // returns a still-leaving channel for the same topic and subscribe() on it
    // is a silent no-op, so a new subscriber must wait for this to settle.
    const removal: Promise<void> = createClient()
      .removeChannel(entry.channel)
      .then(
        () => undefined,
        () => undefined,
      )
      .then(() => {
        if (pendingRemovals.get(runId) === removal) pendingRemovals.delete(runId);
      });
    pendingRemovals.set(runId, removal);
  }, REMOVAL_GRACE_MS);
}

export function subscribeRunChanges(runId: string, handler: RunChangeHandler): () => void {
  const listener: RunChangeHandler = (change) => handler(change);
  let cancelled = false;
  let attached: RunChannelEntry | null = null;

  const attach = (entry: RunChannelEntry) => {
    if (entry.removalTimer) {
      clearTimeout(entry.removalTimer);
      entry.removalTimer = null;
    }
    entry.handlers.add(listener);
    attached = entry;
  };

  const pending = pendingRemovals.get(runId);
  if (pending) {
    void pending.then(() => {
      if (cancelled) return;
      attach(entries.get(runId) ?? createEntry(runId));
    });
  } else {
    attach(entries.get(runId) ?? createEntry(runId));
  }

  return () => {
    cancelled = true;
    const entry = attached;
    if (!entry) return;
    attached = null;
    entry.handlers.delete(listener);
    if (entry.handlers.size === 0) scheduleRemoval(runId, entry);
  };
}
