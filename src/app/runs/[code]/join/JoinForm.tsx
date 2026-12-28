"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PlayerLiveView } from "@/components/ui/player-live-view";
import { useAddQueueEntryMutation } from "@/hooks/use-queue";
import { useProfile } from "@/hooks/use-profile";
import { useRun } from "@/hooks/use-run";
import { ApiError } from "@/lib/api/client";

interface Props {
  runCode: string;
  currentUser: { id: string; displayName: string | null } | null;
}

const inputClass = cn(
  "w-full h-13 bg-bg-surface border border-border rounded-md",
  "px-3.5",
  "font-body text-[16px] md:text-[15px] text-text-primary",
  "outline-none transition-[transform,color,background-color,border-color,box-shadow,opacity]",
  "placeholder:text-text-muted",
  "focus:border-border-accent focus:bg-bg-hover"
);

export function JoinPageClient({ runCode, currentUser }: Props) {
  const { data: run, isPending, isError } = useRun(runCode);

  if (isError) {
    return (
      <div className="app-shell px-5 md:justify-center">
        <div className="pt-10 flex flex-col items-center justify-center text-center gap-3 md:rounded-2xl md:border md:border-border md:bg-bg-raised md:p-10">
          <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
            Run not found
          </span>
          <span className="font-body text-[13px] text-text-muted">
            Check the code and try again.
          </span>
          <Link
            href="/"
            className="mt-4 font-display text-[13px] font-bold tracking-[0.08em] uppercase text-accent underline underline-offset-2"
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  if (isPending || !run) {
    return (
      <div className="app-shell px-5 md:justify-center">
        <div className="pt-10 h-12 w-40 bg-bg-surface rounded-md animate-pulse" />
      </div>
    );
  }

  if (run.runMode === "score_only") {
    return (
      <div className="app-shell px-5 md:justify-center">
        <div className="pt-10 flex flex-col items-center justify-center text-center gap-3 md:rounded-2xl md:border md:border-border md:bg-bg-raised md:p-10">
          <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
            This run has no queue
          </span>
          <span className="font-body text-[13px] text-text-muted">
            Scores are kept by the host. Follow along live.
          </span>
          <Link
            href={`/runs/${runCode}/lobby`}
            className="mt-4 min-h-[44px] inline-flex items-center font-display text-[13px] font-bold tracking-[0.08em] uppercase text-accent underline underline-offset-2"
          >
            Watch live scores
          </Link>
          <Link
            href="/"
            className="mt-4 min-h-[44px] inline-flex items-center font-display text-[13px] font-bold tracking-[0.08em] uppercase text-accent underline underline-offset-2"
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return <JoinForm runCode={runCode} runName={run.name} runLocation={run.location} currentUser={currentUser} />;
}

interface JoinFormProps {
  runCode: string;
  runName: string;
  runLocation?: string | null;
  currentUser: { id: string; displayName: string | null } | null;
}

export default function JoinForm({ runCode, runName, runLocation, currentUser }: JoinFormProps) {

  const { data: profile } = useProfile({ enabled: !!currentUser });
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? profile?.displayName ?? currentUser?.displayName ?? "";
  const [error, setError] = useState("");
  const [entry, setEntry] = useState<{ id: string; displayName: string | null } | null>(null);
  const [storageChecked, setStorageChecked] = useState(false);
  const addEntry = useAddQueueEntryMutation(runCode, "self_join");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`pickleruns:entry:${runCode}`);
      if (stored) setEntry({ id: stored, displayName: null });
    } catch {
      // Storage can be blocked; fall through to the join form.
    }
    setStorageChecked(true);
  }, [runCode]);

  const handleEntryGone = useCallback(() => {
    try {
      localStorage.removeItem(`pickleruns:entry:${runCode}`);
    } catch {
      // Nothing to clear if storage is blocked.
    }
    setEntry(null);
  }, [runCode]);

  function handleJoinAsSomeoneElse() {
    handleEntryGone();
    // The account name belongs to the person who already joined.
    setTypedName("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Name is required");
      return;
    }
    setError("");

    try {
      const data = await addEntry.mutateAsync(trimmed);
      try {
        localStorage.setItem(`pickleruns:entry:${runCode}`, data.id);
      } catch {
        // Storage can be blocked; the player status banner simply won't show.
      }
      setEntry({ id: data.id, displayName: data.displayName });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (!storageChecked) {
    return (
      <div className="app-shell px-5 md:justify-center">
        <div className="pt-10 h-12 w-40 bg-bg-surface rounded-md animate-pulse" />
      </div>
    );
  }

  if (entry) {
    return (
      <PlayerLiveView
        runCode={runCode}
        runName={runName}
        entryId={entry.id}
        displayName={entry.displayName}
        onEntryGone={handleEntryGone}
        onJoinAsSomeoneElse={handleJoinAsSomeoneElse}
      />
    );
  }

  return (
    <div className="app-shell app-shell--fluid px-5 md:px-0 md:grid md:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] md:grid-rows-[auto_1fr] xl:grid-cols-2">
      <div className="pt-4 flex items-center md:col-start-2 md:row-start-1 md:px-10 md:pt-8 xl:px-16">
        <Link
          href="/"
          aria-label="Back to home"
          className="w-9 h-9 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:border-accent-dim hover:text-accent hover:bg-accent-glow active:scale-[0.97]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
      </div>
      <div className="pt-8 flex flex-col gap-[2px] animate-fade-up md:col-start-1 md:row-span-2 md:row-start-1 md:sticky md:top-0 md:h-dvh md:self-start md:justify-center md:overflow-y-auto md:border-r md:border-border md:bg-bg-raised md:px-10 md:py-10 xl:px-16">
        <div className="hidden md:flex md:flex-col md:gap-2 md:mb-10">
          <Link
            href="/"
            className="w-fit font-display text-[28px] font-black uppercase leading-none tracking-[-0.01em] text-text-primary transition-opacity hover:opacity-70 xl:text-[34px]"
          >
            PICKLERUNS
          </Link>
          <div className="h-0.5 w-12 rounded-sm bg-accent" />
        </div>
        <p className="hidden md:block font-display text-[12px] font-bold tracking-[0.18em] uppercase text-text-muted">
          You&apos;re invited
        </p>
        <p className="hidden md:block mt-2 break-words font-display text-[44px] font-black tracking-[-0.01em] uppercase text-accent leading-[0.95] xl:text-[56px] 3xl:text-[64px]">
          {runName}
        </p>
        {runLocation && (
          <p className="hidden md:block mt-3 break-words font-body text-[15px] text-text-secondary">
            {runLocation}
          </p>
        )}
        <p className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-accent mb-1 md:hidden">
          {runName}
        </p>
        <h1 className="font-display text-[52px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none md:mt-10 md:text-[36px]">
          Join
          <br />
          Queue
        </h1>
        <div className="w-12 h-0.5 bg-accent rounded-sm mt-2.5" />
        <p className="font-display text-[14px] font-bold tracking-[0.1em] uppercase text-text-muted mt-2.5">
          Enter your name or nickname to get in line
        </p>
      </div>

      <div className="flex-1 flex flex-col justify-end pb-12 md:col-start-2 md:row-start-2 md:mx-auto md:w-full md:max-w-[500px] md:justify-center md:px-10 md:py-10 xl:max-w-[516px]">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div
            className="flex flex-col gap-1.5 animate-fade-up"
            style={{ animationDelay: "0.1s" }}
          >
            <label htmlFor="join-name" className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted pl-[2px]">
              Name
            </label>
            <input
              id="join-name"
              aria-invalid={!!error}
              aria-describedby={error ? "join-name-error" : undefined}
              value={name}
              onChange={(e) => {
                setTypedName(e.target.value);
                setError("");
              }}
              autoFocus
              autoCapitalize="words"
              autoComplete="nickname"
              enterKeyHint="go"
              maxLength={50}
              className={inputClass}
              placeholder="e.g. Kobe"
            />
          </div>

          {error && (
            <p id="join-name-error" role="alert" className="font-body text-[13px] text-danger animate-slide-in">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full animate-fade-up"
            style={{ animationDelay: "0.16s" }}
            disabled={addEntry.isPending}
          >
            {addEntry.isPending ? "Joining…" : "Join Queue"}
          </Button>

          {!currentUser && (
            <p
              className="text-center font-body text-[13px] text-text-muted animate-fade-up"
              style={{ animationDelay: "0.22s" }}
            >
              Already have an account?{" "}
              <Link
                href={`/login?next=/runs/${runCode}/join`}
                className="font-semibold text-text-secondary underline underline-offset-2 decoration-border hover:text-text-primary transition-colors"
              >
                Sign in
              </Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
