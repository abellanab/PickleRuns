"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import { RunLoadError } from "@/components/ui/run-load-error";
import { RunNotice } from "@/components/ui/run-notice";
import { ScoreBoard } from "@/components/ui/score-board";
import { ScoreNumber } from "@/components/ui/score-number";
import { SessionTopbar } from "@/components/ui/session-topbar";
import { useRunRealtime } from "@/hooks/use-run-realtime";
import {
  scoreErrorMessage,
  useEndGameMutation,
  useGameDetails,
  useGames,
  useScoreMutation,
  useScorePending,
  useUndoScoreMutation,
  type PlayerData,
} from "@/hooks/use-game";
import { useCourts } from "@/hooks/use-courts";
import { courtColorStyle } from "@/lib/court-colors";
import { cn } from "@/lib/utils";
import { useRun } from "@/hooks/use-run";

type Side = "team_a" | "team_b";

const SIDE_LABEL: Record<Side, string> = { team_a: "Side A", team_b: "Side B" };

export default function GamePage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gameIdOverride = searchParams.get("gameId");
  const fromLobby = searchParams.get("from") === "lobby";

  const runQuery = useRun(code);
  const gamesQuery = useGames(code);

  const run = runQuery.data ?? null;

  const games = gamesQuery.data;
  const currentGameId = useMemo(() => {
    if (!games) return null;
    if (gameIdOverride && games.some((g) => g.id === gameIdOverride)) return gameIdOverride;
    const current =
      games.find((g) => g.status === "active") ??
      games.find((g) => g.status === "pending") ??
      games[0] ??
      null;
    return current?.id ?? null;
  }, [games, gameIdOverride]);

  const detailsQuery = useGameDetails(code, currentGameId);
  const details = detailsQuery.data ?? null;

  const [showEndSheet, setShowEndSheet] = useState(false);

  const scoreMutation = useScoreMutation(code, currentGameId ?? "");
  const undoMutation = useUndoScoreMutation(code, currentGameId ?? "");
  const endGameMutation = useEndGameMutation(code, currentGameId ?? "");

  const submitting = useScorePending(code, currentGameId ?? "");

  const lagging = useRunRealtime(run?.id ?? null, code);

  const isQueueOnly = run?.runMode === "queue_only";
  const scoreOnly = run?.runMode === "score_only";

  useEffect(() => {
    if (isQueueOnly) router.replace(`/runs/${code}/lobby`);
  }, [isQueueOnly, code, router]);

  const courts = useCourts(code).data?.courts ?? [];
  const pillsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pillsRef.current
      ?.querySelector<HTMLElement>('[data-active="true"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [currentGameId, courts.length]);

  function openCourtGame(gameId: string) {
    const params = new URLSearchParams({ gameId });
    if (fromLobby) params.set("from", "lobby");
    router.replace(`/runs/${code}/game?${params.toString()}`);
  }

  const loading =
    runQuery.isPending ||
    gamesQuery.isPending ||
    (!!currentGameId && detailsQuery.isPending);

  const isHost = run?.isHost ?? false;
  const toLobby = isHost || fromLobby;
  const homeHref = toLobby ? `/runs/${code}/lobby` : `/runs/${code}/join`;
  const homeLabel = toLobby ? "Back to lobby" : "Back to my status";
  const game = details?.game ?? null;
  const isCompleted = game?.status === "completed";
  const canScore = isHost && !!game && !isCompleted;

  const sideA = details?.players.filter((p) => p.team === "team_a") ?? [];
  const sideB = details?.players.filter((p) => p.team === "team_b") ?? [];
  const lastEvent = details?.recentEvents[0] ?? null;

  function score(queueEntryId: string) {
    if (!canScore) return;
    scoreMutation.mutate({ queueEntryId });
  }

  function scoreSide(team: Side) {
    if (!canScore) return;
    scoreMutation.mutate({ team });
  }

  function undo() {
    if (!canScore || submitting || !lastEvent) return;
    undoMutation.mutate();
  }

  function endMatch(winner?: Side) {
    endGameMutation.mutate(winner ? { winner } : undefined, {
      onSuccess: () => setShowEndSheet(false),
    });
  }

  const failedQuery = runQuery.isError && !run ? runQuery
    : gamesQuery.isError && !games ? gamesQuery
    : detailsQuery.isError && !details ? detailsQuery : null;
  if (failedQuery) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <SessionTopbar run={null} loading={false} />
        <RunLoadError error={failedQuery.error} retrying={failedQuery.isFetching} onRetry={() => void failedQuery.refetch()} />
      </div>
    );
  }

  if (loading || isQueueOnly) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <SessionTopbar run={null} loading={true} />
        <div className="flex-1 flex items-center justify-center">
          <div className="font-display text-[13px] font-bold tracking-[0.1em] uppercase text-text-muted animate-pulse">
            Loading…
          </div>
        </div>
      </div>
    );
  }

  if (!details || !game) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <SessionTopbar run={run} loading={false} backHref={homeHref} keepBackAtMd />
        <div className="flex-1 flex flex-col items-center justify-center gap-5 px-5">
          <span className="font-display text-[14px] font-bold tracking-[0.1em] uppercase text-text-muted text-center">
            No active game
          </span>
          <Link
            href={homeHref}
            className="min-h-[48px] px-6 flex items-center justify-center bg-accent text-bg font-display font-black tracking-[0.1em] uppercase text-[14px] rounded-md active:scale-[0.98] transition-transform"
          >
            {homeLabel}
          </Link>
        </div>
      </div>
    );
  }

  const currentCourt = courts.find((c) => c.game?.id === game.id) ?? null;
  const isLevel = game.scoreA === game.scoreB;
  const leader: Side = game.scoreA > game.scoreB ? "team_a" : "team_b";
  const winByTwo = run?.winByTwo ?? false;
  const scoreGoal = game.scoreGoal;
  const endError = endGameMutation.isError ? endGameMutation.error.message : null;
  const scoreError =
    scoreErrorMessage(scoreMutation.error) ?? (undoMutation.isError ? undoMutation.error.message : null);

  return (
    <div
      className={cn(
        "flex flex-col h-full overflow-hidden relative 3xl:w-full 3xl:max-w-[1760px] 3xl:mx-auto",
        !scoreOnly &&
          "lg:grid lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px] lg:grid-rows-[auto_auto_minmax(0,1fr)_auto]",
      )}
      style={currentCourt?.color ? courtColorStyle(currentCourt.color) : undefined}
    >
      <div className="contents lg:block lg:col-span-2 lg:row-start-1">
        <SessionTopbar
          run={run}
          loading={false}
          backHref={homeHref}
          keepBackAtMd
          badge={
            <span className="font-display text-[12px] font-bold tracking-[0.1em] uppercase text-accent bg-accent-glow border border-border-accent px-2.5 py-1 rounded-[4px]">
              {currentCourt ? `Court ${currentCourt.number} · Game ${game.gameNumber}` : `Game ${game.gameNumber}`}
            </span>
          }
        />
      </div>

      {courts.length > 1 && (
        <div
          ref={pillsRef}
          className="flex gap-2 overflow-x-auto snap-x px-5 py-2 flex-shrink-0 custom-scrollbar md:flex-wrap md:overflow-visible md:px-6 md:py-3 lg:col-start-2 lg:row-start-2 lg:px-5 lg:pt-4 lg:pb-2 xl:px-6"
        >
          {courts.map((court) => {
            const live = court.game;
            const active = !!live && live.id === game.id;
            const base =
              "snap-center flex-shrink-0 min-h-[44px] px-4 rounded-md border flex items-center gap-2 font-display text-[12px] font-extrabold tracking-[0.08em] uppercase whitespace-nowrap transition-[transform,background-color,border-color,color] duration-fast ease-out-soft";
            const label = court.name ?? `Court ${court.number}`;
            if (!live) {
              return (
                <span
                  key={court.id}
                  aria-disabled="true"
                  style={court.color ? { borderColor: court.color } : undefined}
                  className={`${base} border-border bg-bg-surface text-text-muted opacity-60`}
                >
                  {label}
                  <span className="text-[10px] font-semibold">Open</span>
                </span>
              );
            }
            return (
              <button
                key={court.id}
                type="button"
                data-active={active}
                aria-current={active ? "true" : undefined}
                style={court.color ? courtColorStyle(court.color) : undefined}
                onClick={() => openCourtGame(live.id)}
                className={`${base} active:scale-[0.97] ${
                  active
                    ? "border-border-accent bg-accent-glow text-accent"
                    : "border-border bg-bg-surface text-text-secondary"
                }`}
              >
                {label}
                <span className="text-[11px] tabular-nums">
                  {live.scoreA}–{live.scoreB}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto custom-scrollbar",
          scoreOnly ? "flex flex-col" : "lg:contents",
        )}
      >
        {scoreOnly ? (
          <div className="my-auto w-full px-5 py-3 flex flex-col gap-4 md:mx-auto md:max-w-[960px] md:px-6 lg:max-w-[1200px] xl:max-w-[1400px] 3xl:max-w-[1600px]">
            <ScoreBoard
              size="page"
              scoreA={game.scoreA}
              scoreB={game.scoreB}
              scoreGoal={scoreGoal}
              winByTwo={winByTwo}
              winner={isCompleted ? game.winner : null}
              onScore={canScore ? scoreSide : undefined}
              disabled={undoMutation.isPending}
            />
            {isCompleted && (
              <MatchOverCard
                winner={game.winner}
                homeHref={homeHref}
                homeLabel={homeLabel}
                className="md:mx-auto md:w-full md:max-w-[560px]"
              />
            )}
            {scoreError && (
              <p className="font-display text-[12px] font-bold text-warning text-center animate-fade-in">{scoreError}</p>
            )}
          </div>
        ) : (
        <>
        <div className="contents lg:flex lg:flex-col lg:col-start-1 lg:row-start-2 lg:row-span-3 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-border custom-scrollbar">
          <div className={cn("px-5 mt-1 md:px-6 lg:px-8 xl:px-10 lg:mt-auto", !isCompleted && "lg:mb-auto")}>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2 gap-2 md:gap-4">
              <ScoreColumn
                label="Side A"
                value={game.scoreA}
                won={isCompleted && game.winner === "team_a"}
              />
              <span className="font-display text-[32px] font-black text-text-muted leading-none tracking-[-0.04em] pt-3 md:text-[48px] xl:text-[64px]">
                —
              </span>
              <ScoreColumn
                label="Side B"
                value={game.scoreB}
                won={isCompleted && game.winner === "team_b"}
              />
            </div>
            <p className="text-center font-display text-[12px] font-semibold tracking-[0.08em] uppercase text-text-muted md:text-[14px] lg:mt-2">
              First to {scoreGoal}
              {winByTwo ? ", win by 2" : ""}
            </p>
          </div>

          {isCompleted && (
            <MatchOverCard
              winner={game.winner}
              homeHref={homeHref}
              homeLabel={homeLabel}
              className="mx-5 mt-4 md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[560px] lg:mb-auto lg:mt-6 lg:w-[calc(100%-4rem)] xl:w-[calc(100%-5rem)]"
            />
          )}
        </div>

        <div className="contents lg:flex lg:flex-col lg:col-start-2 lg:row-start-3 lg:min-h-0 lg:overflow-y-auto lg:px-5 xl:px-6 custom-scrollbar">
          <div className="px-5 mt-4 pb-4 flex flex-col gap-4 md:px-6 md:grid md:grid-cols-2 lg:flex lg:flex-col lg:px-0 lg:mt-1">
            <SidePanel
              label="Side A"
              players={sideA}
              canScore={canScore}
              disabled={undoMutation.isPending}
              won={isCompleted && game.winner === "team_a"}
              onScore={score}
            />
            <SidePanel
              label="Side B"
              players={sideB}
              canScore={canScore}
              disabled={undoMutation.isPending}
              won={isCompleted && game.winner === "team_b"}
              onScore={score}
            />
          </div>

          {scoreError && (
            <p className="px-5 pb-3 font-display text-[12px] font-bold text-warning text-center animate-fade-in md:px-6 lg:px-0">
              {scoreError}
            </p>
          )}
        </div>
        </>
        )}
      </div>

      <RunNotice lagging={lagging} scoring={canScore} className="lg:col-span-2 lg:row-start-5" />

      {canScore && (
        <div
          className={cn(
            "bottom-bar flex-col !items-stretch gap-2 md:flex-row md:px-6 md:pb-6",
            scoreOnly
              ? "md:mx-auto md:w-full md:max-w-[960px] lg:max-w-[1200px] xl:max-w-[1400px] 3xl:max-w-[1600px]"
              : "lg:flex-col lg:col-start-2 lg:row-start-4 lg:mt-0 lg:px-5 lg:pb-5 xl:px-6",
          )}
        >
          <button
            type="button"
            onClick={undo}
            disabled={submitting || !lastEvent}
            className={cn(
              "w-full min-h-[48px] px-4 flex items-center justify-center gap-2 rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase active:bg-bg-hover disabled:opacity-40 md:flex-1 md:w-auto",
              !scoreOnly && "lg:flex-none lg:w-full",
            )}
          >
            <RotateCcw className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">
              {lastEvent ? `Undo · ${lastEvent.displayName ?? SIDE_LABEL[lastEvent.team]}` : "Undo"}
            </span>
          </button>
          <button
            type="button"
            disabled={submitting || endGameMutation.isPending}
            onClick={() => setShowEndSheet(true)}
            className={cn(
              "w-full min-h-[48px] rounded-md border border-danger bg-danger/[0.08] text-[#ff6060] font-display text-[13px] font-black tracking-[0.1em] uppercase transition-[background-color,transform] duration-fast active:scale-[0.97] active:bg-danger/[0.16] md:w-[220px] md:flex-shrink-0",
              !scoreOnly && "lg:w-full",
            )}
          >
            End match
          </button>
        </div>
      )}

      {showEndSheet && canScore && (
        <>
          <div
            className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setShowEndSheet(false)}
          />
          <div className="fixed inset-0 z-[111] pointer-events-none flex items-center justify-center px-5">
            <div className="pointer-events-auto w-full max-w-[320px] max-h-[90dvh] overflow-y-auto bg-bg-raised border border-border rounded-xl p-6 flex flex-col gap-5 animate-scale-in">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
                  {isLevel ? "Who won?" : "End this match?"}
                </span>
                <span className="font-body text-[13px] text-text-secondary leading-[1.5]">
                  {isLevel
                    ? "The score is level. Pick the winning side."
                    : `${SIDE_LABEL[leader]} leads`}{" "}
                  <strong className="text-text-primary">
                    {game.scoreA} – {game.scoreB}
                  </strong>
                </span>
              </div>

              {isLevel ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {(["team_a", "team_b"] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => endMatch(side)}
                      disabled={endGameMutation.isPending}
                      className="min-h-[56px] rounded-md border border-border-accent bg-accent-glow text-accent font-display text-[14px] font-black tracking-[0.08em] uppercase transition-transform duration-fast active:scale-[0.97] disabled:opacity-40"
                    >
                      {SIDE_LABEL[side]}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => endMatch()}
                  disabled={endGameMutation.isPending}
                  className="min-h-[48px] rounded-md border border-danger bg-danger/[0.08] text-[#ff6060] font-display text-[13px] font-black tracking-[0.1em] uppercase transition-[background-color,transform] duration-fast active:scale-[0.97] active:bg-danger/[0.16] disabled:opacity-40"
                >
                  {endGameMutation.isPending ? "Ending…" : "End match"}
                </button>
              )}

              {endError && (
                <p className="font-display text-[12px] font-bold text-warning text-center animate-fade-in">
                  {endError}
                </p>
              )}

              <button
                type="button"
                onClick={() => setShowEndSheet(false)}
                className="min-h-[44px] rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[background-color,transform] duration-fast active:scale-[0.97] active:bg-bg-hover"
              >
                Cancel
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MatchOverCard({
  winner,
  homeHref,
  homeLabel,
  className,
}: {
  winner: Side | null;
  homeHref: string;
  homeLabel: string;
  className: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-border-accent bg-accent-glow px-4 py-4 flex flex-col items-center gap-3 animate-scale-in",
        className,
      )}
    >
      <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
        Match over
      </span>
      <span className="font-display text-[26px] font-black tracking-[0.02em] uppercase text-accent leading-none md:text-[32px]">
        {winner ? `${SIDE_LABEL[winner]} wins` : "Final"}
      </span>
      <Link
        href={homeHref}
        className="w-full min-h-[48px] rounded-md bg-accent text-bg font-display text-[14px] font-extrabold tracking-[0.1em] uppercase flex items-center justify-center transition-transform duration-fast ease-out-soft active:scale-[0.97]"
      >
        {homeLabel}
      </Link>
    </div>
  );
}

function ScoreColumn({ label, value, won }: { label: string; value: number; won: boolean }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted md:text-[13px] xl:text-[14px]">
        {label}
      </span>
      <ScoreNumber
        value={value}
        className={`font-display font-black leading-[0.88] tracking-[-0.02em] select-none tabular-nums transition-colors duration-base md:!text-[length:clamp(110px,min(calc((100vw_-_var(--rail-w))*0.24),28vh),220px)] lg:!text-[length:clamp(120px,min(calc((100vw_-_var(--rail-w)_-_400px)*0.34),34vh),360px)] xl:!text-[length:clamp(120px,min(calc((100vw_-_var(--rail-w)_-_440px)*0.34),34vh),360px)] 3xl:!text-[length:clamp(180px,min(calc((100vw_-_var(--rail-w)_-_440px)*0.34),40vh),480px)] ${
          won ? "text-accent" : "text-text-primary"
        }`}
        style={{ fontSize: "clamp(80px, 24vw, 150px)" }}
      />
    </div>
  );
}

function SidePanel({
  label,
  players,
  canScore,
  disabled,
  won,
  onScore,
}: {
  label: string;
  players: PlayerData[];
  canScore: boolean;
  disabled: boolean;
  won: boolean;
  onScore: (queueEntryId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className={`font-display text-[11px] font-black tracking-[0.14em] uppercase border-b pb-1 md:text-[12px] 2xl:text-[13px] ${
          won ? "text-accent border-border-accent" : "text-text-muted border-border"
        }`}
      >
        {label}
      </div>
      {players.map((player) => {
        const content = (
          <>
            <span className="flex items-center gap-2.5 min-w-0">
              <Avatar name={player.displayName} src={player.avatarUrl} size="sm" host={player.isHost} />
              <span className="font-display text-[18px] font-black tracking-[0.03em] uppercase text-text-primary leading-none truncate text-left 3xl:text-[20px]">
                {player.displayName}
              </span>
              {player.isHost && <HostTag />}
            </span>
            <span className="flex items-baseline gap-1.5 flex-shrink-0">
              <ScoreNumber
                value={player.points}
                className="font-display text-[24px] font-black leading-none text-accent tabular-nums 3xl:text-[28px]"
              />
              <span className="font-display text-[10px] font-semibold tracking-[0.12em] uppercase text-text-muted">
                pts
              </span>
            </span>
          </>
        );
        const base =
          "w-full min-h-[72px] bg-bg-surface border rounded-md px-4 flex items-center justify-between gap-3 select-none";
        return canScore ? (
          <button
            key={player.queueEntryId}
            type="button"
            onClick={() => onScore(player.queueEntryId)}
            disabled={disabled}
            className={`${base} border-border-accent transition-[transform,background-color] [transition-duration:80ms] active:scale-[0.97] active:bg-accent-glow disabled:opacity-60`}
            style={{ WebkitTapHighlightColor: "transparent" }}
          >
            {content}
          </button>
        ) : (
          <div key={player.queueEntryId} className={`${base} border-border`}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
