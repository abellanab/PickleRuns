"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QueueBoard } from "@/components/ui/queue-board";
import { RunLoadError } from "@/components/ui/run-load-error";
import { RunNotice } from "@/components/ui/run-notice";
import { SessionTopbar } from "@/components/ui/session-topbar";
import { useIsMdUp } from "@/hooks/use-is-md-up";
import { useQueuePanelStore } from "@/stores/queue-panel.store";
import { useRunRealtime } from "@/hooks/use-run-realtime";
import { useHostJoinAsPlayer, useQueue, type QueueData } from "@/hooks/use-queue";
import { useRun } from "@/hooks/use-run";

const EMPTY_QUEUE: QueueData = { onCourt: [], waiting: [] };

export default function QueuePage() {
  const { code } = useParams<{ code: string }>();

  const runQuery = useRun(code);
  const queueQuery = useQueue(code);

  const run = runQuery.data ?? null;
  const queue = queueQuery.data ?? EMPTY_QUEUE;
  const loading = runQuery.isPending || queueQuery.isPending;

  const [showAddForm, setShowAddForm] = useState(false);

  // At md+ the lobby's player panel replaces this page; old links land on it open.
  const router = useRouter();
  const mdUp = useIsMdUp();
  useEffect(() => {
    if (!mdUp) return;
    useQueuePanelStore.getState().setExpanded(true);
    useQueuePanelStore.getState().setDrawerOpen(true);
    router.replace(`/runs/${code}/lobby`);
  }, [mdUp, router, code]);

  const lagging = useRunRealtime(run?.id ?? null, code);

  const isHost = run?.isHost ?? false;
  const canManageRun = isHost && run?.status !== "completed";
  const hostJoin = useHostJoinAsPlayer(code, canManageRun && run?.runMode !== "score_only");

  const onCourtCount = queue.onCourt.length;
  const waitingCount = queue.waiting.filter((e) => e.status === "waiting").length;
  const totalCount = onCourtCount + queue.waiting.length;

  const failedQuery = runQuery.isError && !run ? runQuery
    : queueQuery.isError && !queueQuery.data ? queueQuery : null;
  if (failedQuery) {
    return (
      <>
        <SessionTopbar run={null} loading={false} />
        <RunLoadError error={failedQuery.error} retrying={failedQuery.isFetching} onRetry={() => void failedQuery.refetch()} />
      </>
    );
  }

  if (run?.runMode === "score_only") {
    return (
      <>
        <SessionTopbar
          run={run}
          loading={loading}
          backHref={`/runs/${code}/lobby`}
          showEndRun={canManageRun}
        />
        <div className="flex-1 flex items-center justify-center px-5 text-center">
          <span className="font-display text-[13px] font-bold tracking-[0.08em] uppercase text-text-muted">
            This run has no queue
          </span>
        </div>
      </>
    );
  }

  return (
    <>
      <SessionTopbar
        run={run}
        loading={loading}
        backHref={`/runs/${code}/lobby`}
        showEndRun={canManageRun}
        liveGameWarning={onCourtCount > 0}
        badge={onCourtCount > 0 ? (
          <div className="flex items-center gap-[5px] font-display text-[12px] font-bold tracking-[0.1em] uppercase text-accent bg-accent-glow border border-border-accent px-2.5 py-1 rounded-[4px]">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-live-pulse flex-shrink-0" />
            {onCourtCount} on court
          </div>
        ) : undefined}
      />

      <RunNotice lagging={lagging} />

      {/* STATS STRIP */}
      {!loading && (
        <div
          className="bg-bg-surface border border-border rounded-md mx-5 mt-3.5 flex animate-fade-up md:hidden"
          style={{ animationDelay: "0.04s" }}
        >
          {[
            { label: "Waiting", value: waitingCount, accent: true },
            { label: "Players", value: totalCount, accent: false },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className={`flex flex-col items-center gap-0.5 p-2.5 flex-1 ${i > 0 ? "border-l border-border" : ""}`}
            >
              <span
                className={`font-display text-[18px] font-black leading-none ${stat.accent ? "text-accent" : "text-text-primary"}`}
              >
                {stat.value}
              </span>
              <span className="font-display text-[10px] font-bold tracking-[0.1em] uppercase text-text-muted">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* STATS STRIP — md+ (three tiles) */}
      {!loading && (
        <div className="hidden md:flex md:items-center md:gap-3 page-body 3xl:max-w-[1760px] md:pt-4 flex-shrink-0">
          <div className="bg-bg-surface border border-border rounded-md flex md:min-w-0 md:flex-1 md:max-w-[560px]">
            {[
              { label: "Waiting", value: waitingCount, accent: true },
              { label: "Players", value: totalCount, accent: false },
              { label: "On court", value: onCourtCount, accent: false },
            ].map((stat, i) => (
              <div
                key={stat.label}
                className={`flex flex-col items-center gap-0.5 p-2.5 flex-1 ${i > 0 ? "border-l border-border" : ""}`}
              >
                <span
                  className={`font-display text-[18px] font-black leading-none ${stat.accent ? "text-accent" : "text-text-primary"}`}
                >
                  {stat.value}
                </span>
                <span className="font-display text-[10px] font-bold tracking-[0.1em] uppercase text-text-muted">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
          {canManageRun && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="hidden md:flex lg:hidden min-h-11 flex-shrink-0 items-center gap-1.5 px-3 rounded-md bg-accent text-bg font-display text-[12px] font-extrabold tracking-[0.1em] uppercase transition-[color,background-color,border-color,transform] hover:bg-[#d4ff40] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Add player
            </button>
          )}
        </div>
      )}

      {/* SCROLLABLE BODY */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pb-24 md:pb-8 lg:overflow-hidden lg:pb-0 lg:flex lg:flex-col">
        <div className="contents md:block page-body 3xl:max-w-[1760px] lg:flex-1 lg:min-h-0 lg:grid lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-6 xl:gap-x-8 lg:pt-5">

        {!loading && canManageRun && hostJoin.visible && (
          <div className="mx-5 mt-4 flex flex-col gap-2 md:mx-0 md:max-w-[480px] lg:col-span-2 lg:row-start-1 lg:mt-0 lg:mb-4">
            <Button
              variant="secondary"
              onClick={hostJoin.join}
              disabled={hostJoin.pending || !hostJoin.displayName}
              className="w-full min-h-[44px]"
            >
              {hostJoin.pending ? "Joining…" : "Join as player"}
            </Button>
            {!hostJoin.displayName && (
              <p className="font-body text-[12px] text-text-muted text-center">
                Set your name in Account to join the rotation.
              </p>
            )}
            {hostJoin.error && (
              <p className="font-body text-[13px] text-danger text-center animate-fade-in">{hostJoin.error}</p>
            )}
          </div>
        )}

        <QueueBoard
          code={code}
          variant="page"
          addFormOpen={showAddForm}
          onAddFormOpenChange={setShowAddForm}
        />
        </div>
      </div>
    </>
  );
}
