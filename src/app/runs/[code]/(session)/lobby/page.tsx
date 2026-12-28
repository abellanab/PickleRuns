"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CourtCard } from "@/components/ui/court-card";
import { NextUpStrip } from "@/components/ui/next-up-strip";
import { PastGamesList } from "@/components/ui/past-games-list";
import { PlayerStatusBanner } from "@/components/ui/player-status-banner";
import { QueuePanel } from "@/components/ui/queue-panel";
import { RunLoadError } from "@/components/ui/run-load-error";
import { RunNotice } from "@/components/ui/run-notice";
import { SessionTopbar } from "@/components/ui/session-topbar";
import { ApiError } from "@/lib/api/client";
import { COURT_COLORS, type CourtColor } from "@/lib/court-colors";
import { cn } from "@/lib/utils";
import { useRunRealtime } from "@/hooks/use-run-realtime";
import {
  useAddCourtMutation,
  useCourtScoreMutation,
  useCourtUndoMutation,
  useCourts,
  useRemoveCourtMutation,
  type CourtState,
} from "@/hooks/use-courts";
import { scoreErrorMessage, useScorePending, useEndGameMutation, useGames, useStartMatchMutation } from "@/hooks/use-game";
import { useHostJoinAsPlayer, useQueue } from "@/hooks/use-queue";
import { useRun, useRunStats } from "@/hooks/use-run";
import { useSessionUser } from "@/hooks/use-session";
import type { RunWire } from "@/types/api";

const MODE_LABELS: Record<RunWire["runMode"], string> = {
  score_only: "Score only",
  queue_only: "Queue only",
  score_and_queue: "Score + queue",
};

function readStoredEntryId(code: string): string | null {
  try {
    return localStorage.getItem(`pickleruns:entry:${code}`);
  } catch {
    return null;
  }
}

function AddCourtPicker({
  pending,
  onConfirm,
  onCancel,
}: {
  pending: boolean;
  onConfirm: (color: CourtColor | null) => void;
  onCancel: () => void;
}) {
  const [selected, setSelected] = useState<CourtColor | null>(null);
  const options: { value: CourtColor | null; label: string }[] = [
    { value: null, label: "Default" },
    ...COURT_COLORS,
  ];

  return (
    <div className="rounded-lg border border-border bg-bg-surface p-3 flex flex-col gap-3 md:col-span-full md:max-w-[420px]">
      <p className="font-display text-[12px] font-bold uppercase tracking-[0.08em] text-text-muted">
        Court outline color
      </p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Court outline color">
        {options.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.label}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelected(opt.value)}
              className={`min-h-[48px] rounded-md border bg-bg-hover px-3 flex items-center gap-2.5 font-display text-[13px] font-extrabold uppercase tracking-[0.03em] text-text-primary touch-manipulation select-none active:scale-[0.97] ${
                isSelected ? "border-accent ring-2 ring-accent" : "border-border"
              }`}
            >
              <span
                className="w-6 h-6 rounded-full border border-border flex-shrink-0"
                style={opt.value ? { backgroundColor: opt.value } : undefined}
              />
              {opt.label}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={pending}
          className="flex-1 min-h-[48px]"
        >
          Cancel
        </Button>
        <Button
          onClick={() => onConfirm(selected)}
          disabled={pending}
          className="flex-1 min-h-[48px]"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Add court
        </Button>
      </div>
    </div>
  );
}

export default function LobbyPage() {
  const { code } = useParams<{ code: string }>();

  const runQuery = useRun(code);
  const gamesQuery = useGames(code);
  const sessionQuery = useSessionUser();
  const courtsQuery = useCourts(code);
  const queueQuery = useQueue(code);
  const addCourtMutation = useAddCourtMutation(code);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [entryId, setEntryId] = useState<string | null>(null);

  useEffect(() => {
    setEntryId(readStoredEntryId(code));
  }, [code]);

  const run = runQuery.data ?? null;
  const games = gamesQuery.data ?? [];
  const runStatsQuery = useRunStats(code, run?.status === "completed");
  const userId = sessionQuery.data ?? null;
  const loading = runQuery.isPending || gamesQuery.isPending || sessionQuery.isPending;
  const courtsLoading = courtsQuery.isPending;

  const isHost = run?.isHost ?? false;
  const canManageRun = isHost && run?.status !== "completed";
  const completedGames = games.filter((g) => g.status === "completed");
  const courts = [...(courtsQuery.data?.courts ?? [])].sort((a, b) => a.number - b.number);
  // While a court is idle its fill proposal claims the head of the queue, so the
  // server's leftover group is the queue tail, not who is really next.
  const allCourtsBusy = courts.length > 0 && courts.every((c) => c.game !== null);
  const nextUp = allCourtsBusy ? (courtsQuery.data?.nextUp ?? []) : [];
  const isQueueMode = !!run && run.runMode !== "score_only";
  const hasLiveGame = courts.some((c) => c.game !== null);
  const waitingCount = queueQuery.data?.waiting.filter((e) => e.status === "waiting").length ?? 0;
  const showNextUp =
    !loading &&
    !!run &&
    run.status !== "completed" &&
    isQueueMode &&
    allCourtsBusy &&
    !courtsLoading &&
    !courtsQuery.isError;

  const hostJoin = useHostJoinAsPlayer(code, canManageRun && isQueueMode);
  const courtsGridClass = cn(
    "px-5 mt-4 flex flex-col gap-3 animate-fade-up md:px-0 md:grid md:gap-4",
    run?.runMode === "score_only"
      ? courts.length === 1
        ? "md:grid-cols-1 md:max-w-[720px] md:mx-auto xl:max-w-[880px] 3xl:max-w-[1100px]"
        : "md:grid-cols-[repeat(auto-fill,minmax(360px,1fr))] 3xl:gap-6"
      : "md:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] 2xl:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]",
  );

  const lagging = useRunRealtime(run?.id ?? null, code);

  if (runQuery.isError && !run) {
    return (
      <>
        <SessionTopbar run={null} loading={false} />
        <RunLoadError error={runQuery.error} retrying={runQuery.isFetching} onRetry={() => void runQuery.refetch()} />
      </>
    );
  }

  return (
    <>
      <SessionTopbar
        run={run}
        loading={loading}
        exitHref={!loading && userId !== null ? "/dashboard" : undefined}
        showEndRun={canManageRun}
        liveGameWarning={hasLiveGame}
        badge={hasLiveGame ? (
          <div className="flex items-center gap-[5px] font-display text-[12px] font-bold tracking-[0.1em] uppercase text-accent bg-accent-glow border border-border-accent px-2.5 py-1 rounded-[4px]">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-live-pulse flex-shrink-0" />
            Live
          </div>
        ) : undefined}
      />

      <div className="contents md:flex md:min-h-0 md:flex-1">
      <div className="flex-1 overflow-y-auto custom-scrollbar pb-8 md:min-w-0">
        <div className="contents md:block page-body 3xl:max-w-[1760px]">

        {!loading && run && (
          <div className="px-5 mt-4 flex items-center justify-between gap-3 md:px-0 md:justify-start">
            <span className="font-display text-[14px] font-extrabold uppercase tracking-[0.04em] text-text-primary truncate md:hidden">
              {run.name}
            </span>
            <span className="flex-shrink-0 font-display text-[10px] font-bold tracking-[0.12em] uppercase text-text-secondary border border-border rounded-full px-2.5 py-1">
              {MODE_LABELS[run.runMode]}
            </span>
          </div>
        )}

        {!loading && run && run.status !== "completed" && isQueueMode && (
          <div className="px-5 mt-3 md:hidden">
            <PlayerStatusBanner entryId={entryId} queue={queueQuery.data} courts={courts} />
          </div>
        )}

        {!loading && run && canManageRun && hostJoin.visible && (
          <div className="mx-5 mt-3 rounded-md border border-border bg-bg-surface px-4 py-3 flex flex-col gap-2.5 md:mx-0 md:max-w-[480px]">
            <span className="font-display text-[13px] font-bold text-text-secondary">
              You&apos;re not in the rotation
            </span>
            <Button
              variant="secondary"
              onClick={hostJoin.join}
              disabled={hostJoin.pending || !hostJoin.displayName}
              className="w-full min-h-[44px]"
            >
              {hostJoin.pending ? "Joining…" : "Join as player"}
            </Button>
            {!hostJoin.displayName && (
              <p className="font-body text-[12px] text-text-muted">
                Set your name in Account to join the rotation.
              </p>
            )}
            {hostJoin.error && (
              <p className="font-display text-[12px] font-bold text-warning animate-fade-in">{hostJoin.error}</p>
            )}
          </div>
        )}

        {/* RUN ENDED — celebration summary, only when the run is fully closed */}
        {!loading && run?.status === "completed" && runStatsQuery.data && (
          <div
            className="mx-5 mt-4 bg-bg-surface border border-border-accent rounded-lg overflow-hidden animate-fade-up md:mx-0"
            style={{ animationDelay: "0.04s" }}
          >
            <div className="h-[3px] bg-accent w-full" />

            <div className="px-4 pt-3.5 pb-4">
              {/* Session facts */}
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
                  Run ended
                </span>
                <span className="font-display text-[11px] font-semibold tracking-[0.04em] uppercase text-text-muted">
                  {new Date(runStatsQuery.data.startedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
              <span className="font-display text-[13px] font-semibold tracking-[0.02em] text-text-secondary mt-1 block">
                {runStatsQuery.data.gameCount} {runStatsQuery.data.gameCount === 1 ? "game" : "games"}
                {isQueueMode && (
                  <>
                    {" · "}
                    {runStatsQuery.data.playerCount} {runStatsQuery.data.playerCount === 1 ? "player" : "players"}
                  </>
                )}
              </span>

              {/* Top scorers leaderboard */}
              {!isQueueMode ? null : runStatsQuery.data.topScorers.length > 0 ? (
                <div className="mt-3.5 pt-3.5 border-t border-border">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[10px] font-bold tracking-[0.14em] uppercase text-accent">
                      Top Scorers
                    </span>
                    <span className="font-display text-[9px] font-bold tracking-[0.12em] uppercase text-text-muted">
                      Pts
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5 mt-2.5">
                    {runStatsQuery.data.topScorers.map((scorer, i) => (
                      <div key={`${scorer.displayName}-${i}`} className="flex items-center gap-3">
                        <span
                          className={`font-display text-[12px] font-black tabular-nums w-3 leading-none ${
                            i === 0 ? "text-accent" : "text-text-muted"
                          }`}
                        >
                          {i + 1}
                        </span>
                        <span className="font-display text-[14px] font-extrabold uppercase tracking-[-0.01em] text-text-primary leading-none flex-1 truncate">
                          {scorer.displayName}
                        </span>
                        <span
                          className={`font-display text-[16px] font-black tabular-nums leading-none ${
                            i === 0 ? "text-accent" : "text-text-primary"
                          }`}
                        >
                          {scorer.points}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <span className="font-display text-[12px] font-semibold text-text-muted mt-3.5 pt-3.5 border-t border-border block">
                  No scoring recorded
                </span>
              )}
            </div>
          </div>
        )}

        {/* COURTS */}
        {!loading && run && run.status !== "completed" && (
          <div className={courtsGridClass} style={{ animationDelay: "0.06s" }}>
            {courtsLoading && (
              <>
                <div className="h-[140px] rounded-lg bg-bg-surface animate-pulse" />
                <div className="h-[140px] rounded-lg bg-bg-surface animate-pulse" />
                <div className="hidden md:block h-[140px] rounded-lg bg-bg-surface animate-pulse" />
                <div className="hidden md:block h-[140px] rounded-lg bg-bg-surface animate-pulse" />
              </>
            )}

            {courtsQuery.isError && !courtsLoading && (
              <div className="rounded-md border border-border bg-bg-surface px-4 py-4 flex flex-col items-center gap-2 text-center md:col-span-full">
                <span className="font-body text-[13px] text-text-muted">Couldn&apos;t load courts.</span>
                <Button variant="secondary" onClick={() => courtsQuery.refetch()} className="min-h-[44px]">
                  Retry
                </Button>
              </div>
            )}

            {courts.map((court) => (
              <CourtSlot
                key={court.id}
                code={code}
                court={court}
                run={run}
                isHost={canManageRun}
                canRemove={courts.length > 1}
              />
            ))}

            {showNextUp && (
              <div className="md:hidden">
                <NextUpStrip nextUp={nextUp} waitingCount={waitingCount} />
              </div>
            )}

            {canManageRun && (
              <>
                {pickerOpen ? (
                  <AddCourtPicker
                    pending={addCourtMutation.isPending}
                    onCancel={() => setPickerOpen(false)}
                    onConfirm={(color) =>
                      addCourtMutation.mutate(color, { onSuccess: () => setPickerOpen(false) })
                    }
                  />
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => setPickerOpen(true)}
                    className="w-full min-h-[48px] md:w-auto md:min-w-[200px] md:col-span-full md:justify-self-start"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.5} />
                    Add court
                  </Button>
                )}
                {addCourtMutation.isError && (
                  <p className="font-display text-[12px] font-bold text-warning text-center animate-fade-in md:col-span-full">
                    {addCourtMutation.error.message}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <div className="md:hidden">
          <PastGamesList code={code} games={completedGames} runMode={run?.runMode} showHeader={!loading} />
        </div>

        {/* EMPTY STATE — no games yet, not host */}
        {!loading && completedGames.length === 0 && !isHost && (
          <div
            className="mx-5 mt-4 px-5 py-6 bg-bg-surface border border-dashed border-border rounded-md flex flex-col items-center gap-1.5 text-center animate-fade-up md:mx-0"
            style={{ animationDelay: "0.12s" }}
          >
            <span className="font-display text-[13px] font-bold tracking-[0.08em] uppercase text-text-muted">
              No games yet
            </span>
            <span className="font-body text-[12px] text-text-muted">
              Completed games will appear here
            </span>
          </div>
        )}

        {/* PAST GAMES — md+ full-width section under the courts */}
        <div className="hidden md:block md:mt-8 md:pb-4 md:empty:hidden">
          <PastGamesList code={code} games={completedGames} runMode={run?.runMode} showHeader={!loading} />
        </div>
        </div>
      </div>

      {!loading && run && run.status !== "completed" && isQueueMode && (
        <QueuePanel code={code} entryId={entryId} courts={courts} nextUp={nextUp} />
      )}
      </div>
      <RunNotice lagging={lagging} scoring={canManageRun && run?.runMode !== "queue_only"} />
    </>
  );
}

interface CourtSlotProps {
  code: string;
  court: CourtState;
  run: RunWire;
  isHost: boolean;
  canRemove: boolean;
}

function CourtSlot({ code, court, run, isHost, canRemove }: CourtSlotProps) {
  const game = court.game;
  const scorePending = useScorePending(code, game?.id ?? "");
  const endMutation = useEndGameMutation(code, game?.id ?? "");
  const startMutation = useStartMatchMutation(code);
  const removeMutation = useRemoveCourtMutation(code);
  const scoreMutation = useCourtScoreMutation(code, game?.id ?? "");
  const undoMutation = useCourtUndoMutation(code, game?.id ?? "");
  const [askWinner, setAskWinner] = useState(false);

  const proposal = court.fillProposal;

  function endMatch(winner?: "team_a" | "team_b") {
    endMutation.mutate(winner ? { winner } : undefined, {
      onSuccess: () => setAskWinner(false),
      onError: (err) => {
        if (err instanceof ApiError && err.code === "WINNER_REQUIRED") setAskWinner(true);
      },
    });
  }

  function handleEndTap() {
    if (run.runMode === "queue_only") {
      setAskWinner(true);
      return;
    }
    endMatch();
  }

  function handleStart() {
    if (run.runMode === "score_only") {
      startMutation.mutate({ courtId: court.id, sideA: [], sideB: [] });
      return;
    }
    if (!proposal) return;
    startMutation.mutate({
      courtId: court.id,
      sideA: proposal.sideA.map((p) => p.entryId),
      sideB: proposal.sideB.map((p) => p.entryId),
    });
  }

  const scoreError =
    scoreErrorMessage(scoreMutation.error) ?? (undoMutation.isError ? undoMutation.error.message : null);

  const endError =
    endMutation.isError &&
    !(endMutation.error instanceof ApiError && endMutation.error.code === "WINNER_REQUIRED")
      ? endMutation.error.message
      : null;

  return (
    <CourtCard
      code={code}
      court={court}
      runMode={run.runMode}
      winByTwo={run.winByTwo}
      isHost={isHost}
      canRemove={canRemove}
      proposal={proposal}
      askWinner={askWinner}
      scorePending={scorePending}
      endPending={endMutation.isPending}
      endError={endError}
      startPending={startMutation.isPending}
      startError={startMutation.isError ? startMutation.error.message : null}
      removePending={removeMutation.isPending}
      removeError={removeMutation.isError ? removeMutation.error.message : null}
      scoreError={scoreError}
      undoPending={undoMutation.isPending}
      onScorePlayer={(queueEntryId) => scoreMutation.mutate({ queueEntryId })}
      onScoreSide={(team) => scoreMutation.mutate({ team })}
      onUndo={() => undoMutation.mutate()}
      onEndTap={handleEndTap}
      onPickWinner={endMatch}
      onCancelWinner={() => setAskWinner(false)}
      onStart={handleStart}
      onRemove={() => removeMutation.mutate(court.id)}
    />
  );
}
