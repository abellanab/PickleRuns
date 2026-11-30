"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { CompactQueueList } from "@/components/ui/compact-queue-list";
import { PlayerStatusBanner } from "@/components/ui/player-status-banner";
import { QueueBoard } from "@/components/ui/queue-board";
import type { CourtPlayer, CourtState } from "@/hooks/use-courts";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useQueue } from "@/hooks/use-queue";
import { useRun } from "@/hooks/use-run";
import { useSessionUser } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { useHydrateQueuePanel, useQueuePanelStore } from "@/stores/queue-panel.store";

const MD_UP = "(min-width: 768px)";
const LG_UP = "(min-width: 1024px)";

type PanelHeaderProps = {
  count: number | null;
  expanded: boolean;
  onToggle: () => void;
  autoFocusToggle?: boolean;
};

function PanelHeader({ count, expanded, onToggle, autoFocusToggle }: PanelHeaderProps) {
  const title = (
    <span className="flex min-w-0 items-center gap-2">
      <Users className="h-4 w-4 flex-shrink-0 text-text-muted" />
      <span className="font-display text-[13px] font-extrabold uppercase tracking-[0.12em] text-text-primary">
        Players
      </span>
      {count !== null && (
        <span className="rounded-sm border border-border bg-bg-hover px-2 py-0.5 font-display text-[11px] font-bold tracking-[0.08em] text-text-muted">
          {count}
        </span>
      )}
    </span>
  );

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={false}
        aria-label="Expand players panel"
        className="flex min-h-[56px] w-full flex-shrink-0 items-center justify-between gap-2 border-b border-border px-3 text-left outline-none transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        {title}
        <ChevronLeft className="h-5 w-5 flex-shrink-0 text-text-muted" />
      </button>
    );
  }

  return (
    <div className="flex min-h-[56px] flex-shrink-0 items-center justify-between gap-2 border-b border-border px-3">
      {title}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded
        aria-label="Collapse players panel"
        autoFocus={autoFocusToggle}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-sm border border-border bg-bg-hover text-text-muted outline-none transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.97]"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

type QueuePanelProps = {
  code: string;
  entryId: string | null;
  courts: CourtState[];
  nextUp: CourtPlayer[];
};

export function QueuePanel({ code, entryId, courts, nextUp }: QueuePanelProps) {
  useHydrateQueuePanel();
  const mdUp = useMediaQuery(MD_UP);
  const lgUp = useMediaQuery(LG_UP);
  const expanded = useQueuePanelStore((s) => s.expanded);
  const setExpanded = useQueuePanelStore((s) => s.setExpanded);
  const drawerState = useQueuePanelStore((s) => s.drawerOpen);
  const setDrawerOpen = useQueuePanelStore((s) => s.setDrawerOpen);
  const [addFormOpen, setAddFormOpen] = useState(false);

  const queueQuery = useQueue(code);
  const runQuery = useRun(code);
  const sessionQuery = useSessionUser();

  const queue = queueQuery.data;
  const run = runQuery.data ?? null;
  const userId = sessionQuery.data ?? null;
  const isHost = !!userId && !!run && userId === run.hostId;
  const count = queue ? queue.onCourt.length + queue.waiting.length : null;

  const fullInPlace = lgUp && expanded;
  const drawerOpen = mdUp && !lgUp && drawerState;

  // Only on a real breakpoint change: the rail and /queue redirect open the drawer before this mounts.
  const prevLgUp = useRef(lgUp);
  useEffect(() => {
    if (prevLgUp.current !== lgUp) setDrawerOpen(false);
    prevLgUp.current = lgUp;
  }, [lgUp, setDrawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  const openPanel = () => (lgUp ? setExpanded(true) : setDrawerOpen(true));

  if (!mdUp) return null;

  const statusBanner = (
    <div className="flex-shrink-0 px-3 pt-3 empty:hidden">
      <PlayerStatusBanner entryId={entryId} queue={queue} courts={courts} />
    </div>
  );

  const board = (
    <QueueBoard
      code={code}
      variant="panel"
      addFormOpen={addFormOpen}
      onAddFormOpenChange={setAddFormOpen}
    />
  );

  return (
    <>
      <aside
        aria-label="Players"
        className={cn(
          "flex min-h-0 w-[260px] flex-shrink-0 flex-col overflow-hidden border-l border-border bg-bg-raised transition-[width] duration-200 ease-out motion-reduce:transition-none",
          fullInPlace ? "lg:w-[420px] xl:w-[480px] 3xl:w-[520px]" : "xl:w-[300px]",
        )}
      >
        <div className="flex min-h-0 w-full min-w-[260px] flex-1 flex-col">
          <PanelHeader count={count} expanded={fullInPlace} onToggle={() => (fullInPlace ? setExpanded(false) : openPanel())} />
          {statusBanner}
          {fullInPlace ? (
            <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">{board}</div>
          ) : (
            <>
              <div
                onClick={openPanel}
                className="min-h-0 flex-1 cursor-pointer overflow-y-auto custom-scrollbar"
              >
                <CompactQueueList queue={queue} nextUp={nextUp} isError={queueQuery.isError} />
              </div>
              <div className="flex-shrink-0 border-t border-border p-3">
                <button
                  type="button"
                  onClick={openPanel}
                  className="flex min-h-11 w-full items-center justify-center rounded-md border border-border bg-bg-surface px-3 font-display text-[12px] font-extrabold uppercase tracking-[0.1em] text-text-secondary outline-none transition-[color,background-color,border-color,transform] hover:border-border-accent hover:text-text-primary focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.97]"
                >
                  {isHost ? "Adjust players" : "View all players"}
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {drawerOpen && (
        <>
          <div className="fixed inset-0 z-[80] bg-black/60 animate-fade-in" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Players"
            className="fixed inset-y-0 right-0 z-[85] flex w-[420px] flex-col animate-slide-in-right border-l border-border bg-bg-raised shadow-[-8px_0_32px_rgba(0,0,0,0.5)]"
          >
            <PanelHeader count={count} expanded onToggle={() => setDrawerOpen(false)} autoFocusToggle />
            {statusBanner}
            <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">{board}</div>
          </aside>
        </>
      )}
    </>
  );
}
