"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { courtColorStyle } from "@/lib/court-colors";
import { useCourts, type CourtGame, type CourtState } from "@/hooks/use-courts";
import { useQueue } from "@/hooks/use-queue";
import { usePaymentQr } from "@/hooks/use-payment-qr";
import { useRun } from "@/hooks/use-run";
import { useRunRealtime } from "@/hooks/use-run-realtime";
import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import { PaymentQrCard } from "@/components/ui/payment-qr-card";
import { LiveScoreRow } from "@/components/ui/live-score-row";
import { RunNotice } from "@/components/ui/run-notice";
import { ScoreBoard } from "@/components/ui/score-board";
import { TeamMatchup } from "@/components/ui/team-panel";
import { getQueueNumber } from "@/components/ui/player-status-banner";

interface PlayerLiveViewProps {
  runCode: string;
  runName: string;
  entryId: string;
  displayName: string | null;
  onEntryGone: () => void;
  onJoinAsSomeoneElse: () => void;
}

const labelClass =
  "font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted";

export function PlayerLiveView({
  runCode,
  runName,
  entryId,
  displayName,
  onEntryGone,
  onJoinAsSomeoneElse,
}: PlayerLiveViewProps) {
  const router = useRouter();
  const runQuery = useRun(runCode);
  const queueQuery = useQueue(runCode);
  const courtsQuery = useCourts(runCode);
  const run = runQuery.data;
  const paymentQrUrl = usePaymentQr(runCode).data?.paymentQrUrl ?? null;
  const lagging = useRunRealtime(run?.id ?? null, runCode);

  const queue = queueQuery.data;
  const courts = courtsQuery.data?.courts;
  const isScoreMode = run?.runMode === "score_only" || run?.runMode === "score_and_queue";

  const myCourtEntry = queue?.onCourt.find((e) => e.id === entryId) ?? null;
  const myGame = courts?.find((c) => c.number === myCourtEntry?.courtNumber)?.game ?? null;
  const myWaiting = queue?.waiting.find((e) => e.id === entryId) ?? null;

  const redirectedRef = useRef(false);
  useEffect(() => {
    if (!myCourtEntry) {
      redirectedRef.current = false;
      return;
    }
    if (!isScoreMode || !myGame || redirectedRef.current) return;
    redirectedRef.current = true;
    router.replace(`/runs/${runCode}/game?gameId=${myGame.id}`);
  }, [myCourtEntry, isScoreMode, myGame, runCode, router]);

  // A stale cached queue may predate the join; only trust a settled fetch.
  const entryGone =
    queueQuery.isSuccess && !queueQuery.isFetching && !myCourtEntry && !myWaiting;
  useEffect(() => {
    if (entryGone) onEntryGone();
  }, [entryGone, onEntryGone]);

  if (run?.runMode === "score_only" && courts) {
    return (
      <ScoreOnlyLiveView
        runCode={runCode}
        runName={runName}
        courts={courts}
        winByTwo={run.winByTwo}
        lagging={lagging}
      />
    );
  }

  if (!run || !queue || !courts || entryGone) {
    return (
      <div className="app-shell px-5 md:w-full md:max-w-[1200px] md:px-6 lg:px-8 xl:px-10 2xl:max-w-[1360px] 3xl:max-w-[1560px]">
        <div className="pt-10 flex flex-col items-center gap-4 md:pt-[4.5rem] md:w-[320px] lg:w-[360px] xl:w-[400px]">
          <div className="h-4 w-32 bg-bg-surface rounded-md animate-pulse" />
          <div className="h-24 w-40 bg-bg-surface rounded-md animate-pulse" />
          <div className="h-4 w-28 bg-bg-surface rounded-md animate-pulse" />
        </div>
      </div>
    );
  }

  const liveGames = courts.flatMap((c) => (c.game ? [{ number: c.number, game: c.game }] : []));
  const waitingEntries = queue.waiting.filter((e) => e.status !== "removed");
  const showScores = run.runMode !== "queue_only";
  const showQueue = run.runMode !== "score_only";
  const myEntry = myCourtEntry ?? myWaiting;
  const name = displayName ?? myCourtEntry?.displayName ?? myWaiting?.displayName ?? null;

  const hasRightPane = liveGames.length > 0 || showQueue;

  let waitingNumber = 0;

  return (
    <div
      className={cn(
        "app-shell px-5 pb-10 md:grid md:w-full md:max-w-[1200px] md:grid-rows-[auto_repeat(4,auto)_1fr] md:px-6 md:pb-12 lg:px-8 xl:px-10 2xl:max-w-[1360px] 3xl:max-w-[1560px]",
        hasRightPane
          ? "md:grid-cols-[320px_minmax(0,1fr)] md:gap-x-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-x-6 xl:grid-cols-[400px_minmax(0,1fr)] xl:gap-x-8"
          : "md:grid-cols-[minmax(0,440px)] md:justify-center"
      )}
      style={myCourtEntry?.courtColor ? courtColorStyle(myCourtEntry.courtColor) : undefined}
    >
      <div className="contents md:block md:col-span-full md:row-start-1">
        <div className="pt-10 flex items-center justify-between animate-fade-up md:gap-4 md:border-b md:border-border md:pb-4 md:pt-8">
          <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-text-muted md:min-w-0 md:truncate md:text-[12px]">
            {runName}
          </span>
          <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-accent md:flex-shrink-0 md:text-[12px]">
            You&apos;re in
          </span>
        </div>
        <RunNotice lagging={lagging} className="-mx-5 md:-mx-6" />
      </div>

      {myCourtEntry ? (
        <OnCourtPanel
          courtNumber={myCourtEntry.courtNumber}
          partners={namesOf(myGame, entryId, "partners")}
          opponents={namesOf(myGame, entryId, "opponents")}
        />
      ) : (
        <Hero
          number={getQueueNumber(queue, entryId)}
          markedOut={myWaiting?.status === "marked_out"}
        />
      )}

      {name && (
        <div className="contents md:block md:col-start-1 md:min-w-0">
          <div className="w-full border-t border-border pt-4 flex items-center justify-center gap-2 md:min-w-0">
            <span className={labelClass}>Playing as</span>
            <span className="font-display text-[13px] font-black tracking-[0.08em] uppercase text-text-primary md:min-w-0 md:truncate">
              {name}
            </span>
            {myEntry?.isHost && <HostTag />}
          </div>
          {run.status !== "completed" && (
            <button
              type="button"
              onClick={onJoinAsSomeoneElse}
              className="mx-auto min-h-[44px] max-w-full px-3 flex items-center justify-center font-body text-[13px] text-text-muted underline underline-offset-2 decoration-border active:text-text-primary"
            >
              <span className="min-w-0 truncate">Not {name}?</span>
              <span className="flex-shrink-0">&nbsp;Join as someone else</span>
            </button>
          )}
        </div>
      )}

      {hasRightPane && (
        <div className="contents md:col-start-2 md:row-span-5 md:row-start-2 md:flex md:min-w-0 md:flex-col md:pt-10 md:[&>section:first-child]:mt-0">
          {liveGames.length > 0 && (
            <section className="mt-8 flex flex-col gap-2 md:grid md:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] md:gap-3 md:[--accent-dim:#a3d10e] md:[--accent-glow:rgba(198,255,26,0.15)] md:[--accent-rgb:198_255_26] md:[--accent:#c6ff1a] md:[--border-accent:rgba(198,255,26,0.3)]">
              <h2 className={cn(labelClass, "md:col-span-full")}>Live games</h2>
              {liveGames.map(({ number, game }) => (
                <div
                  key={game.id}
                  className="contents"
                  style={
                    myCourtEntry?.courtColor && myCourtEntry.courtNumber === number
                      ? courtColorStyle(myCourtEntry.courtColor)
                      : undefined
                  }
                >
                  {showScores ? (
                    <LiveScoreRow
                      courtNumber={number}
                      game={game}
                      showScores={showScores}
                      href={`/runs/${runCode}/game?gameId=${game.id}`}
                    />
                  ) : (
                    <QueueOnlyLiveCard courtNumber={number} game={game} />
                  )}
                </div>
              ))}
            </section>
          )}

          {showQueue && (
            <section className="mt-8 flex flex-col gap-2 md:grid md:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] md:gap-x-3">
              <h2 className={cn(labelClass, "md:col-span-full")}>Queue</h2>
              {waitingEntries.length === 0 ? (
                <p className="font-body text-[13px] text-text-muted md:col-span-full">
                  Nobody is waiting.
                </p>
              ) : (
                waitingEntries.map((e) => {
                  const isMarkedOut = e.status === "marked_out";
                  if (!isMarkedOut) waitingNumber += 1;
                  const mine = e.id === entryId;
                  return (
                    <div
                      key={e.id}
                      className={cn(
                        "min-h-[44px] rounded-md border px-3.5 flex items-center gap-3 md:min-w-0",
                        mine ? "border-border-accent bg-accent-glow" : "border-border bg-bg-surface",
                        isMarkedOut && "opacity-60"
                      )}
                    >
                      {!isMarkedOut && (
                        <span
                          className={cn(
                            "w-9 flex-shrink-0 font-display text-[16px] font-black tabular-nums",
                            mine ? "text-accent" : "text-text-secondary"
                          )}
                        >
                          #{waitingNumber}
                        </span>
                      )}
                      <Avatar name={e.displayName} src={e.avatarUrl} size="sm" host={e.isHost} />
                      <span className="min-w-0 flex-1 font-display text-[14px] font-black tracking-[0.03em] uppercase text-text-primary truncate 2xl:text-[15px]">
                        {e.displayName}
                      </span>
                      {e.isHost && <HostTag />}
                      {isMarkedOut && (
                        <span className="font-display text-[10px] font-bold tracking-[0.12em] uppercase text-text-muted">
                          Marked out
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>
      )}

      {paymentQrUrl && !run.isHost && (
        <section className="mt-8 rounded-md border border-border bg-bg-surface p-3 flex items-center gap-3 md:col-start-1 md:min-w-0">
          <PaymentQrCard url={paymentQrUrl} compact />
          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
            <div className="flex flex-col">
              <span className="font-display text-[14px] font-black tracking-[0.04em] uppercase text-text-primary">
                Pay the host
              </span>
              <span className="font-body text-[12px] text-text-muted">Tap to show the QR</span>
            </div>
            <Link
              href={`/runs/${runCode}/payment`}
              className="min-h-[44px] rounded-md border border-border bg-bg-raised text-text-secondary font-display text-[12px] font-bold tracking-[0.08em] uppercase flex items-center justify-center active:bg-bg-hover transition-transform active:scale-[0.97]"
            >
              Open payment page
            </Link>
          </div>
        </section>
      )}

      <div className="mt-8 flex gap-2.5 md:col-start-1 md:flex-col md:min-w-0">
        <FooterLink href={`/runs/${runCode}/lobby`}>
          <span className="truncate">All courts</span>
        </FooterLink>
        {showQueue && (
          <FooterLink href={`/runs/${runCode}/queue`}>
            <span className="truncate">Queue</span>
          </FooterLink>
        )}
        <FooterLink href={`/runs/${runCode}/payment`}>
          <Wallet className="w-4 h-4 shrink-0" />
          <span className="truncate">Payment</span>
        </FooterLink>
      </div>
    </div>
  );
}

function ScoreOnlyLiveView({
  runCode,
  runName,
  courts,
  winByTwo,
  lagging,
}: {
  runCode: string;
  runName: string;
  courts: CourtState[];
  winByTwo: boolean;
  lagging: boolean;
}) {
  const live = courts.flatMap((c) => (c.game ? [{ court: c, game: c.game }] : []));

  return (
    <div className="app-shell px-5 pb-10 md:w-full md:max-w-[1200px] md:px-6 lg:px-8 xl:px-10 2xl:max-w-[1360px] 3xl:max-w-[1560px]">
      <div className="pt-10 animate-fade-up md:border-b md:border-border md:pb-4 md:pt-8">
        <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-text-muted md:text-[12px]">
          {runName}
        </span>
      </div>
      <RunNotice lagging={lagging} className="-mx-5 md:-mx-6" />

      <div
        className={cn(
          "mt-6 flex flex-col gap-4",
          live.length === 1
            ? "md:mx-auto md:w-full md:max-w-[720px] xl:max-w-[880px] 3xl:max-w-[1100px]"
            : "md:grid md:grid-cols-[repeat(auto-fill,minmax(360px,1fr))]"
        )}
      >
        {live.length === 0 && (
          <p className="font-body text-[13px] text-text-muted">No match in progress</p>
        )}
        {live.map(({ court, game }) => (
          <div
            key={game.id}
            className="rounded-lg border border-border-accent bg-bg-surface px-4 py-3.5 flex flex-col gap-3"
            style={court.color ? courtColorStyle(court.color) : undefined}
          >
            <div className="flex items-center justify-between">
              <span className={labelClass}>{court.name ?? `Court ${court.number}`}</span>
              <span className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-[0.1em] uppercase text-[#3ddc84]">
                <span className="w-[7px] h-[7px] rounded-full bg-[#3ddc84] animate-live-pulse" />
                Live
              </span>
            </div>
            <ScoreBoard
              scoreA={game.scoreA}
              scoreB={game.scoreB}
              scoreGoal={game.scoreGoal}
              winByTwo={winByTwo}
            />
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-2.5">
        <FooterLink href={`/runs/${runCode}/lobby`}>
          <span className="truncate">All courts</span>
        </FooterLink>
      </div>
    </div>
  );
}

function QueueOnlyLiveCard({ courtNumber, game }: { courtNumber: number; game: CourtGame }) {
  return (
    <div className="rounded-md border border-border bg-bg-surface px-3.5 py-3 flex flex-col gap-2.5 md:min-w-0">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-accent">
          Court {courtNumber}
        </span>
        <span className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-[0.1em] uppercase text-[#3ddc84]">
          <span className="w-[7px] h-[7px] rounded-full bg-[#3ddc84] animate-live-pulse" />
          Live
        </span>
      </div>
      <TeamMatchup sideA={game.sideA} sideB={game.sideB} />
    </div>
  );
}

function namesOf(
  game: CourtGame | null,
  entryId: string,
  which: "partners" | "opponents"
): string[] {
  if (!game) return [];
  const mine = game.sideA.some((p) => p.entryId === entryId) ? game.sideA : game.sideB;
  const theirs = mine === game.sideA ? game.sideB : game.sideA;
  return which === "partners"
    ? mine.filter((p) => p.entryId !== entryId).map((p) => p.displayName)
    : theirs.map((p) => p.displayName);
}

function Hero({ number, markedOut }: { number: number | null; markedOut: boolean }) {
  if (markedOut || number === null) {
    return (
      <div className="py-10 flex flex-col items-center justify-center md:col-start-1 md:min-w-0">
        <span className="font-display text-[32px] font-black tracking-[0.04em] uppercase text-text-secondary leading-none">
          Marked out
        </span>
      </div>
    );
  }

  const upNext = number <= 4;
  const ahead = number - 1;

  return (
    <div className="py-10 flex flex-col items-center justify-center md:col-start-1 md:min-w-0">
      <span className={cn(labelClass, "tracking-[0.2em] mb-3 animate-fade-up")}>
        Your number
      </span>
      <div className="relative flex items-center justify-center animate-fade-up">
        <div className="absolute w-56 h-40 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
        <span
          className={cn(
            "relative font-display text-[96px] font-black tracking-[-0.02em] leading-none",
            upNext ? "text-accent" : "text-text-primary"
          )}
        >
          #{number}
        </span>
      </div>
      <span
        className={cn(
          "font-display text-[16px] font-black tracking-[0.08em] uppercase leading-none mt-3 animate-fade-up",
          upNext ? "text-accent" : "text-text-secondary"
        )}
      >
        {upNext ? "Up next" : `${ahead} ${ahead === 1 ? "player" : "players"} ahead`}
      </span>
    </div>
  );
}

function OnCourtPanel({
  courtNumber,
  partners,
  opponents,
}: {
  courtNumber: number | null;
  partners: string[];
  opponents: string[];
}) {
  return (
    <div className="my-10 rounded-md border border-border-accent bg-accent-glow px-4 py-6 flex flex-col items-center gap-3 text-center md:col-start-1 md:min-w-0">
      <span className="font-display text-[28px] font-black tracking-[0.04em] uppercase text-accent leading-tight md:max-w-full md:break-words">
        {`You're on Court ${courtNumber ?? ""}`.trim()}
      </span>
      {partners.length > 0 && <Detail label="With" value={partners.join(" + ")} />}
      {opponents.length > 0 && <Detail label="Against" value={opponents.join(" + ")} />}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <span className="font-body text-[14px] text-text-secondary md:max-w-full md:break-words">
      <span className={labelClass}>{label}</span> {value}
    </span>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="min-h-[44px] min-w-0 flex-1 px-2 rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 active:bg-bg-hover transition-transform active:scale-[0.97]"
    >
      {children}
    </Link>
  );
}
