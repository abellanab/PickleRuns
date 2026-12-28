"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { AccountMenu } from "@/components/ui/account-menu";
import JoinByCodeForm from "@/components/ui/JoinByCodeForm";
import HostRequestSheet from "@/components/ui/HostRequestSheet";
import { useRuns, useCloseRunMutation, type RunSummary } from "@/hooks/use-run";
import { useHostStatus } from "@/hooks/use-host-request";
import { useProfile } from "@/hooks/use-profile";
import { Plus, ChevronRight, Clock } from "lucide-react";

type InitialUser = {
  id: string;
  email: string;
  metadata: Record<string, unknown> | undefined;
};

export type DashboardClientProps = {
  initialUser: InitialUser;
};

type DashboardRun = Pick<
  RunSummary,
  "id" | "name" | "location" | "status" | "sessionCode" | "gameCount" | "isHost"
>;

const RECENT_RUNS_LIMIT = 5;

function formatRunDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(iso));
}

function mapRuns(runs: RunSummary[]): DashboardRun[] {
  return runs.map((r) => ({
    id: r.id,
    name: r.name,
    location: r.location,
    status: r.status,
    sessionCode: r.sessionCode,
    gameCount: r.gameCount,
    isHost: r.isHost,
  }));
}

export default function DashboardClient({ initialUser }: DashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent") === "host";

  const [showConflictModal, setShowConflictModal] = useState(false);
  const [hostPromptDismissed, setHostPromptDismissed] = useState(false);
  const [showHostModal, setShowHostModal] = useState(false);

  const {
    data: runs = [],
    isPending: isRunsPending,
    isError: isRunsError,
    refetch: refetchRuns,
  } = useRuns(true);
  const {
    data: hostStatus,
    isError: isHostStatusError,
    refetch: refetchHostStatus,
  } = useHostStatus();

  const isApproved = hostStatus === "approved";
  const isPending = hostStatus === "pending";
  const isDenied = hostStatus === "denied";
  const canBecomeHost = hostStatus === "none";

  const dismissKey = `pickleruns:host-prompt-dismissed:${initialUser.id}`;

  useEffect(() => {
    if (intent) {
      try {
        localStorage.removeItem(dismissKey);
      } catch {
        // localStorage may be unavailable — fall back to the in-memory default.
      }
      setHostPromptDismissed(false);
      return;
    }
    try {
      setHostPromptDismissed(localStorage.getItem(dismissKey) === "true");
    } catch {
      // localStorage may be unavailable — keep the prompt visible.
    }
  }, [intent, dismissKey]);

  function handleDismissHostPrompt() {
    setHostPromptDismissed(true);
    try {
      localStorage.setItem(dismissKey, "true");
    } catch {
      // Persisting is best-effort; the prompt stays dismissed for this session regardless.
    }
  }

  const { data: profile } = useProfile();
  const metaDisplayName = initialUser.metadata?.displayName;
  const avatarName =
    profile?.displayName ||
    (typeof metaDisplayName === "string" ? metaDisplayName : "") ||
    initialUser.email;
  const avatarUrl = profile?.avatarUrl ?? null;
  const email = initialUser.email;
  const visibleRuns: DashboardRun[] = mapRuns(runs);

  const openRuns = visibleRuns.filter((r) => r.status === "active" || r.status === "lobby");
  const hostedRun = openRuns.find((r) => r.isHost);
  const activeRun = hostedRun ?? openRuns[0] ?? null;

  const completedCount = visibleRuns.filter((r) => r.status === "completed").length;

  const recentRuns = [...runs]
    .filter((r) => r.id !== activeRun?.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, RECENT_RUNS_LIMIT);

  const closeRun = useCloseRunMutation(hostedRun?.sessionCode ?? "");

  function handleStartRun() {
    if (hostedRun) {
      closeRun.reset();
      setShowConflictModal(true);
    } else {
      router.push("/create-run");
    }
  }

  const metaName = initialUser.metadata?.displayName;
  const defaultHostName = typeof metaName === "string" ? metaName : "";

  function openHostModal() {
    setShowHostModal(true);
  }

  async function handleCloseAndStart() {
    if (!hostedRun) return;
    try {
      await closeRun.mutateAsync();
      setShowConflictModal(false);
      router.push("/create-run");
    } catch {
      // Keep the modal open so the host can retry.
    }
  }

  return (
    <div className="app-shell app-shell--fluid px-5 md:px-0">
      <div className="contents md:flex md:flex-1 md:flex-col page-body md:max-w-[1280px]">

      {/* WORDMARK */}
      <div className="pt-14 flex flex-col gap-[2px] animate-fade-up">
        <div className="flex items-start justify-between">
          <h1 className="font-display text-[52px] md:text-[64px] xl:text-[72px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none">
            Pickle
            <br />
            Runs
          </h1>
          <AccountMenu
            avatarName={avatarName}
            avatarUrl={avatarUrl}
            displayName={profile?.displayName}
            email={email}
            isPending={isPending}
            isApproved={isApproved}
            isDenied={isDenied}
            onRequestHost={openHostModal}
          />
        </div>
        <div className="w-12 h-0.5 bg-accent rounded-sm mt-2.5" />
        <p className="font-display text-[14px] font-bold tracking-[0.1em] uppercase text-text-muted mt-2.5">
          Run your game
        </p>
      </div>

      {/* ACTIONS */}
      <div className="contents md:grid md:grid-cols-2 lg:grid-cols-[440px_minmax(0,560px)] md:gap-x-6 lg:gap-x-10 xl:gap-x-16 md:items-start md:pt-9 md:pb-10">
      <div className="flex-1 flex flex-col pt-9 pb-10 md:min-w-0 md:pt-0 md:pb-0">
        <div className="flex flex-col gap-5">

          {activeRun && (
            <button
              onClick={() => router.push(`/runs/${activeRun.sessionCode}/lobby`)}
              className="w-full flex flex-col gap-3 px-[18px] py-4 rounded-md border border-border-accent border-l-[3px] border-l-accent bg-accent/[0.04] hover:bg-accent/[0.08] transition-[transform,background-color] active:scale-[0.98] text-left animate-fade-up"
              style={{ animationDelay: "0.1s" }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-[7px] h-[7px] rounded-full bg-[#3ddc84] flex-shrink-0 animate-live-pulse" />
                  <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-accent-dim">
                    {activeRun.isHost ? "Live" : "Live · You're in"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
                    {activeRun.gameCount} {activeRun.gameCount === 1 ? "Game" : "Games"}
                  </span>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-display text-[22px] font-extrabold tracking-[0.02em] uppercase text-text-primary leading-none md:min-w-0 md:[overflow-wrap:anywhere]">
                  {activeRun.name}
                </span>
                {activeRun.location && (
                  <span className="font-body text-[12px] font-medium text-text-muted uppercase">
                    {activeRun.location}
                  </span>
                )}
              </div>
            </button>
          )}

          <div
            className="flex flex-col gap-2.5 animate-fade-up"
            style={{ animationDelay: "0.14s" }}
          >
            <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
              {activeRun ? "Join another run" : "Join a run"}
            </span>
            <JoinByCodeForm />
          </div>

          {isApproved && (
            <>
              <div
                className="flex items-center gap-2.5 animate-fade-up"
                style={{ animationDelay: "0.18s" }}
              >
                <div className="flex-1 h-px bg-border" />
                <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
                  or
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <button
                onClick={handleStartRun}
                className={cn(
                  "w-full h-14 rounded-md animate-fade-up",
                  "bg-accent text-bg",
                  "font-display text-[17px] font-extrabold tracking-[0.1em] uppercase",
                  "flex items-center justify-center gap-2",
                  "transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:-translate-y-px hover:bg-[#d4ff40] active:scale-[0.98]"
                )}
                style={{ animationDelay: "0.22s" }}
              >
                <Plus className="w-4 h-4" />
                Start a Run
              </button>
            </>
          )}

          {isHostStatusError && (
            <div className="w-full flex items-center justify-between gap-3 px-[18px] py-3 rounded-md border border-border bg-bg-surface animate-fade-up">
              <span className="font-body text-[13px] text-text-secondary">
                Couldn&apos;t load your host status.
              </span>
              <button
                type="button"
                onClick={() => refetchHostStatus()}
                className="h-11 px-3 flex items-center justify-center font-display text-[13px] font-bold tracking-[0.08em] uppercase text-accent"
              >
                Retry
              </button>
            </div>
          )}

          {isPending && (
            <div
              className="w-full h-14 rounded-md border border-border bg-bg-surface flex items-center justify-center gap-2 animate-fade-up transition-transform active:scale-[0.97]"
              style={{ animationDelay: "0.22s" }}
            >
              <Clock className="w-4 h-4 text-text-muted" />
              <span className="font-display text-[15px] font-extrabold tracking-[0.1em] uppercase text-text-muted">
                Host Request Pending
              </span>
            </div>
          )}

          {completedCount > 0 && (
            <button
              onClick={() => router.push("/history")}
              className="w-full flex md:hidden items-center justify-between px-[18px] py-3 rounded-md border border-border bg-bg-surface hover:bg-bg-hover transition-[transform,background-color] active:scale-[0.98] text-left animate-fade-up"
              style={{ animationDelay: "0.26s" }}
            >
              <div className="flex flex-col gap-[5px]">
                <span className="font-display text-[18px] font-extrabold tracking-[0.02em] uppercase text-text-secondary leading-none">
                  Runs You&apos;ve Played
                </span>
                <span className="font-display text-[12px] font-semibold tracking-[0.1em] uppercase text-text-muted">
                  {completedCount} completed
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
            </button>
          )}
        </div>

        {/* Become a host — demoted footer nudge */}
        {canBecomeHost && !hostPromptDismissed && (
          <div
            className="mt-auto pt-8 w-full flex flex-col gap-4 animate-fade-up"
            style={{ animationDelay: "0.3s" }}
          >
            <div className="w-full flex flex-col gap-4 px-[18px] py-5 rounded-md border border-border-accent border-l-[3px] border-l-accent bg-accent/[0.04]">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-[20px] font-extrabold tracking-[0.02em] uppercase text-text-primary leading-none">
                  Run Your Own Court
                </span>
                <span className="font-body text-[13px] text-text-secondary leading-[1.5]">
                  Hosting is free and instant. Pick a name and start your own run.
                </span>
              </div>
              <div className="flex flex-col gap-2.5">
                <button
                  onClick={openHostModal}
                  className="w-full h-12 flex items-center justify-center rounded-md bg-accent text-bg font-display text-[15px] font-extrabold tracking-[0.1em] uppercase transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:-translate-y-px hover:bg-[#d4ff40] active:scale-[0.98]"
                >
                  Become a Host
                </button>
                <button
                  onClick={handleDismissHostPrompt}
                  className="w-full h-11 flex items-center justify-center rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,transform] hover:bg-bg-hover hover:text-text-primary active:scale-[0.97]"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        )}

        {canBecomeHost && hostPromptDismissed && (
          <button
            onClick={openHostModal}
            className="mt-auto pt-8 w-full text-center font-body text-[13px] text-text-muted transition-colors hover:text-text-secondary animate-fade-up disabled:opacity-50"
            style={{ animationDelay: "0.3s" }}
          >
            Want to run your own court?{" "}
            <span className="font-semibold text-text-secondary underline underline-offset-2 decoration-border">
              Become a host
            </span>
          </button>
        )}

        {isDenied && (
          <div
            className="mt-auto pt-8 w-full animate-fade-up"
            style={{ animationDelay: "0.3s" }}
          >
            <div className="w-full flex flex-col gap-1.5 px-[18px] py-5 rounded-md border border-border bg-bg-surface">
              <span className="font-display text-[20px] font-extrabold tracking-[0.02em] uppercase text-text-primary leading-none">
                Hosting Unavailable
              </span>
              <span className="font-body text-[13px] text-text-secondary leading-[1.5]">
                Host access isn&apos;t available for this account. Contact{" "}
                <a
                  href="mailto:support@pickleruns.website"
                  className="underline underline-offset-2"
                >
                  support@pickleruns.website
                </a>
                .
              </span>
            </div>
          </div>
        )}
      </div>

      <section
        aria-labelledby="recent-runs-heading"
        className="hidden md:flex md:min-w-0 md:flex-col md:gap-3 md:animate-fade-up"
        style={{ animationDelay: "0.18s" }}
      >
        <h2
          id="recent-runs-heading"
          className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted"
        >
          Recent runs
        </h2>

        {isRunsPending && (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[72px] rounded-md border border-border bg-bg-surface animate-pulse"
                style={{ animationDelay: `${i * 0.08}s` }}
              />
            ))}
          </div>
        )}

        {!isRunsPending && isRunsError && (
          <div className="flex items-center justify-between gap-3 px-[18px] py-3 rounded-md border border-border bg-bg-surface">
            <span className="font-body text-[13px] text-text-secondary">
              Couldn&apos;t load your runs.
            </span>
            <button
              type="button"
              onClick={() => refetchRuns()}
              className="h-11 px-3 flex items-center justify-center font-display text-[13px] font-bold tracking-[0.08em] uppercase text-accent"
            >
              Retry
            </button>
          </div>
        )}

        {!isRunsPending && !isRunsError && recentRuns.length === 0 && (
          <div className="flex flex-col items-center gap-1.5 px-[18px] py-10 rounded-md border border-dashed border-border text-center">
            <span className="font-display text-[15px] font-bold tracking-[0.08em] uppercase text-text-secondary">
              {activeRun ? "No other runs yet" : "No runs yet"}
            </span>
            <span className="font-body text-[13px] text-text-muted">
              Runs you host or join will show up here
            </span>
          </div>
        )}

        {!isRunsPending && !isRunsError && recentRuns.length > 0 && (
          <>
            <ul className="flex flex-col gap-2">
              {recentRuns.map((run) => {
                const meta = [
                  run.location,
                  formatRunDate(run.createdAt),
                  run.gameCount > 0
                    ? `${run.gameCount} ${run.gameCount === 1 ? "Game" : "Games"}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={run.id} className="min-w-0">
                    <Link
                      href={`/runs/${run.sessionCode}/lobby`}
                      className="flex min-h-[64px] items-center gap-3 px-4 py-3 rounded-md border border-border bg-bg-surface hover:bg-bg-hover transition-[transform,background-color] active:scale-[0.98] md:hover:-translate-y-px"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="font-display text-[17px] font-extrabold tracking-[0.02em] uppercase text-text-primary leading-none truncate">
                          {run.name}
                        </span>
                        <span className="font-display text-[11px] font-bold tracking-[0.1em] uppercase text-text-muted truncate">
                          {meta}
                        </span>
                      </div>
                      {run.status !== "completed" && (
                        <span className="flex-shrink-0 font-display text-[11px] font-bold tracking-[0.14em] uppercase text-accent-dim">
                          {run.status === "active" ? "Live" : "Lobby"}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 flex-shrink-0 text-text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link
              href="/history"
              className="h-12 flex items-center justify-center rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,transform] hover:bg-bg-hover hover:text-text-primary active:scale-[0.97]"
            >
              View all history
            </Link>
          </>
        )}
      </section>
      </div>
      </div>

      {showConflictModal && hostedRun && (
        <>
          <div
            className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => !closeRun.isPending && setShowConflictModal(false)}
          />
          <div className="fixed inset-0 z-[111] pointer-events-none flex items-center justify-center px-5">
            <div role="dialog" aria-modal="true" aria-label="Run in progress" className="pointer-events-auto w-full max-w-[320px] md:max-w-[400px] bg-bg-raised border border-border rounded-xl p-6 flex flex-col gap-5 animate-scale-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
                    Run in Progress
                  </span>
                  <span className="font-body text-[13px] text-text-secondary leading-[1.5]">
                    You’re hosting {hostedRun.name}. Closing it ends all live games and can’t be undone.
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={closeRun.isPending}
                  onClick={() => setShowConflictModal(false)}
                  className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary transition-colors"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={closeRun.isPending}
                  onClick={() => router.push(`/runs/${hostedRun.sessionCode}/lobby`)}
                  className="w-full h-11 flex items-center justify-center rounded-md bg-accent text-bg font-display text-[13px] font-black tracking-[0.08em] uppercase transition-[opacity,transform] hover:opacity-90 active:scale-[0.97]"
                >
                  Continue Run
                </button>
                {closeRun.isError && (
                  <p role="alert" className="text-sm text-warning">Couldn’t close this run. Check your connection and try again.</p>
                )}
                <button
                  type="button"
                  onClick={handleCloseAndStart}
                  disabled={closeRun.isPending}
                  className="w-full h-11 flex items-center justify-center rounded-md border border-danger/40 bg-danger/[0.06] text-[#ff6060] font-display text-[13px] font-black tracking-[0.08em] uppercase transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:bg-danger/[0.12] disabled:opacity-50 active:scale-[0.97]"
                >
                  {closeRun.isPending ? "Closing..." : "Close & Start New"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      <HostRequestSheet
        open={showHostModal}
        onClose={() => setShowHostModal(false)}
        defaultName={defaultHostName}
      />
    </div>
  );
}
