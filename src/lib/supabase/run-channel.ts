import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

// `score` is set when only the score of a game changed.
export type RunChange = { table?: unknown; id?: unknown; score?: unknown };
type RunChangeHandler = (change: RunChange) => void;
type LaggingHandler = (lagging: boolean) => void;
type RunListener = { onChange: RunChangeHandler; onLagging?: LaggingHandler };

type RunChannelEntry = {
  runId: string;
  channel: RealtimeChannel | null;
  listeners: Set<RunListener>;
  removalTimer: ReturnType<typeof setTimeout> | null;
  subscribedBefore: boolean;
  lagging: boolean;
  lagTimer: ReturnType<typeof setTimeout> | null;
  pollTimer: ReturnType<typeof setTimeout> | null;
};

// Keeps the channel alive across page-to-page navigation, where the old page's
// cleanup runs just before the new page subscribes.
const REMOVAL_GRACE_MS = 2000;

// A normal connect or a short blip is over well before this, so neither shows a notice.
const LAG_NOTICE_MS = 5000;

// Random, so a crowd that lost its connection together does not refetch together.
const POLL_MIN_MS = 10_000;
const POLL_JITTER_MS = 5000;

const entries = new Map<string, RunChannelEntry>();
const pendingRemovals = new Map<string, Promise<void>>();

function dispatch(entry: RunChannelEntry, change: RunChange) {
  for (const listener of [...entry.listeners]) listener.onChange(change);
}

function setLagging(entry: RunChannelEntry, lagging: boolean) {
  if (entry.lagging === lagging) return;
  entry.lagging = lagging;
  for (const listener of [...entry.listeners]) listener.onLagging?.(lagging);
}

function stopTimers(entry: RunChannelEntry) {
  if (entry.lagTimer) clearTimeout(entry.lagTimer);
  if (entry.pollTimer) clearTimeout(entry.pollTimer);
  entry.lagTimer = null;
  entry.pollTimer = null;
}

function schedulePoll(entry: RunChannelEntry) {
  entry.pollTimer = setTimeout(
    () => {
      if (!entry.channel) openChannel(entry);
      if (!document.hidden) dispatch(entry, { table: "resync" });
      schedulePoll(entry);
    },
    POLL_MIN_MS + Math.random() * POLL_JITTER_MS,
  );
}

function markDown(entry: RunChannelEntry) {
  if (entry.pollTimer) return;
  entry.lagTimer = setTimeout(() => setLagging(entry, true), LAG_NOTICE_MS);
  schedulePoll(entry);
}

function openChannel(entry: RunChannelEntry) {
  const channel = createClient()
    .channel(`run:${entry.runId}`)
    .on("broadcast", { event: "changed" }, ({ payload }) => {
      const change: RunChange = payload ?? {};
      dispatch(entry, change);
    });
  entry.channel = channel;

  channel.subscribe((status) => {
    if (entries.get(entry.runId) !== entry || entry.channel !== channel) return;
    if (status === "SUBSCRIBED") {
      const missedChanges = entry.subscribedBefore || entry.lagging;
      entry.subscribedBefore = true;
      stopTimers(entry);
      setLagging(entry, false);
      if (missedChanges) dispatch(entry, { table: "resync" });
      return;
    }
    if (status === "CLOSED") {
      // A closed channel never rejoins on its own; the next poll opens a new one.
      entry.channel = null;
    } else {
      console.error(`Realtime channel run:${entry.runId} failed:`, status);
    }
    markDown(entry);
  });
}

function createEntry(runId: string): RunChannelEntry {
  const entry: RunChannelEntry = {
    runId,
    channel: null,
    listeners: new Set(),
    removalTimer: null,
    subscribedBefore: false,
    lagging: false,
    lagTimer: null,
    pollTimer: null,
  };
  entries.set(runId, entry);
  markDown(entry);
  openChannel(entry);
  return entry;
}

function scheduleRemoval(runId: string, entry: RunChannelEntry) {
  if (entry.removalTimer) clearTimeout(entry.removalTimer);
  entry.removalTimer = setTimeout(() => {
    entry.removalTimer = null;
    if (entries.get(runId) !== entry || entry.listeners.size > 0) return;
    entries.delete(runId);
    stopTimers(entry);
    if (!entry.channel) return;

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

// `onLagging` reports when live updates have been down long enough to tell the user. Until they are
// back, listeners get a `resync` change every 10 to 15 seconds instead.
export function subscribeRunChanges(
  runId: string,
  onChange: RunChangeHandler,
  onLagging?: LaggingHandler,
): () => void {
  const listener: RunListener = { onChange, onLagging };
  let cancelled = false;
  let attached: RunChannelEntry | null = null;

  const attach = (entry: RunChannelEntry) => {
    if (entry.removalTimer) {
      clearTimeout(entry.removalTimer);
      entry.removalTimer = null;
    }
    entry.listeners.add(listener);
    attached = entry;
    if (entry.lagging) onLagging?.(true);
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
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) scheduleRemoval(runId, entry);
  };
}
