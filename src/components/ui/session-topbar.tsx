"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Share2, X, Check, Copy, MoreVertical, Flag, ChevronLeft, MessageSquare } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";
import { useScorePending } from "@/hooks/use-game";
import { useCloseRunMutation } from "@/hooks/use-run";
import { useFeedbackStore } from "@/stores/feedback.store";

interface SessionTopbarProps {
  run: { name: string; location: string | null; sessionCode: string; status: "lobby" | "active" | "completed" } | null;
  loading: boolean;
  badge?: React.ReactNode;
  backHref?: string;
  exitHref?: string;
  menuAction?: { label: string; onSelect: () => void };
  showEndRun?: boolean;
  liveGameWarning?: boolean;
  keepBackAtMd?: boolean;
}

export function SessionTopbar({ run, loading, badge, backHref, exitHref, menuAction, showEndRun, liveGameWarning, keepBackAtMd }: SessionTopbarProps) {
  const router = useRouter();
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  const [showShare, setShowShare] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const [showEndRunConfirm, setShowEndRunConfirm] = useState(false);
  const scorePending = useScorePending(run?.sessionCode ?? "");
  const joinUrlRef = useRef<HTMLSpanElement>(null);

  const closeRunMutation = useCloseRunMutation(run?.sessionCode ?? "");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const joinUrl = origin ? `${origin}/runs/${run?.sessionCode}/join` : "";

  // A completed run can't be joined (the queue rejects it), so the join/share
  // invite is hidden once the run is over — for everyone, not just the host.
  const isCompleted = run?.status === "completed";

  async function handleCopy() {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
    } catch {
      const node = joinUrlRef.current;
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const endingRun = closeRunMutation.isPending || closeRunMutation.isSuccess;

  function handleEndRun() {
    closeRunMutation.mutate(undefined, { onSuccess: () => router.push("/history") });
  }

  return (
    <>
      <div className="topbar">
        <div className="flex flex-col gap-0.5 min-w-[52px] md:min-w-0 flex-1">
          {loading ? (
            <>
              <div className="h-[11px] w-20 bg-bg-hover rounded-sm animate-pulse" />
              <div className="h-5 w-36 bg-bg-hover rounded-sm mt-0.5 animate-pulse" />
            </>
          ) : (
            <>
              <span className="font-display text-[11px] font-bold tracking-[0.12em] uppercase text-text-muted truncate">
                {run?.location ?? "Pickleball Run"}
              </span>
              <span className="font-display text-[20px] font-black tracking-[0.02em] uppercase text-text-primary leading-none truncate">
                {run?.name ?? "—"}
              </span>
              {run && (
                <span className="hidden md:inline-flex xl:hidden w-fit mt-1 font-display text-[11px] font-bold tracking-[0.14em] text-text-secondary border border-border rounded-sm px-2 py-0.5">
                  {run.sessionCode}
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2 min-w-0 md:flex-shrink-0">
          {badge}
          {(menuAction || showEndRun) && !isCompleted && (
            <button
              type="button"
              onClick={() => setShowShare(true)}
              aria-label="Share run"
              className="hidden md:flex h-9 items-center justify-center gap-2 px-3 rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
            >
              <Share2 className="w-4 h-4" />
              <span className="font-display text-[12px] font-bold tracking-[0.08em] uppercase">Share</span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => openFeedback(e.currentTarget)}
            aria-label="Send feedback"
            className="md:hidden relative w-9 h-9 flex flex-shrink-0 items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] before:absolute before:-inset-1 before:content-[''] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          {menuAction || showEndRun ? (
            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowMenu((v) => !v)}
                aria-label="More options"
                aria-expanded={showMenu}
                className="w-9 h-9 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {showMenu && (
                <>
                  <div
                    className="fixed inset-0 z-[200]"
                    onClick={() => setShowMenu(false)}
                  />
                  <div className="absolute right-0 top-full mt-1.5 z-[201] bg-bg-raised border border-border rounded-lg overflow-hidden shadow-lg min-w-[160px] origin-top-right animate-scale-in">
                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() => { setShowMenu(false); setShowShare(true); }}
                        className="md:hidden w-full flex items-center gap-2.5 px-4 py-3 text-left text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors"
                      >
                        <Share2 className="w-4 h-4 flex-shrink-0" />
                        <span className="font-display text-[13px] font-bold tracking-[0.06em] uppercase">Share</span>
                      </button>
                    )}
                    {menuAction && (
                      <>
                        <div className={cn("h-px bg-border mx-3", !isCompleted && "md:hidden")} />
                        <button
                          type="button"
                          onClick={() => { setShowMenu(false); menuAction.onSelect(); }}
                          className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-[#ff6060] hover:bg-danger/[0.08] transition-colors"
                        >
                          <Flag className="w-4 h-4 flex-shrink-0" />
                          <span className="font-display text-[13px] font-bold tracking-[0.06em] uppercase">{menuAction.label}</span>
                        </button>
                      </>
                    )}
                    {showEndRun && (
                      <>
                        <div className={cn("h-px bg-border mx-3", !isCompleted && !menuAction && "md:hidden")} />
                        <button
                          type="button"
                          onClick={() => { setShowMenu(false); closeRunMutation.reset(); setShowEndRunConfirm(true); }}
                          className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-[#ff6060] hover:bg-danger/[0.08] transition-colors"
                        >
                          <Flag className="w-4 h-4 flex-shrink-0" />
                          <span className="font-display text-[13px] font-bold tracking-[0.06em] uppercase">End Run</span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            !isCompleted && (
              <button
                type="button"
                onClick={() => setShowShare(true)}
                aria-label="Share run"
                className="w-9 h-9 md:w-auto md:px-3 md:gap-2 flex flex-shrink-0 items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
              >
                <Share2 className="w-4 h-4" />
                <span className="hidden md:inline font-display text-[12px] font-bold tracking-[0.08em] uppercase">Share</span>
              </button>
            )
          )}
          {exitHref && (
            <Link
              href={exitHref}
              aria-label="Exit"
              className="md:hidden w-9 h-9 flex flex-shrink-0 items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
            >
              <X className="w-4 h-4" />
            </Link>
          )}
          {backHref && (
            <Link
              href={backHref}
              aria-label="Back"
              className={cn(
                "w-9 h-9 flex flex-shrink-0 items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[color,background-color,border-color,transform] active:scale-[0.97] hover:border-text-muted hover:text-text-primary",
                !keepBackAtMd && "md:hidden"
              )}
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {showShare && run && (
        <>
          <div
            className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setShowShare(false)}
          />
          <div className="fixed inset-0 z-[111] pointer-events-none flex items-center justify-center px-5">
            <div className="pointer-events-auto w-full max-w-[340px] max-h-[90dvh] overflow-y-auto bg-bg-raised border border-border rounded-xl p-6 flex flex-col items-center gap-5 animate-scale-in">

              <div className="w-full flex items-center justify-between">
                <span className="font-display text-[14px] font-black tracking-[0.08em] uppercase text-text-primary">
                  Join this Run
                </span>
                <button
                  type="button"
                  onClick={() => setShowShare(false)}
                  aria-label="Close"
                  className="w-7 h-7 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-muted transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 bg-bg-surface border border-border rounded-lg">
                <QRCodeSVG
                  value={joinUrl}
                  size={180}
                  bgColor="#23272a"
                  fgColor="#d4d8db"
                />
              </div>

              <div className="flex flex-col items-center gap-1">
                <span className="font-display text-[10px] font-bold tracking-[0.16em] uppercase text-text-muted">
                  Session Code
                </span>
                <span className="font-display text-[32px] font-black tracking-[0.12em] uppercase text-accent leading-none">
                  {run.sessionCode}
                </span>
              </div>

              <span className="w-full font-display text-[10px] font-bold tracking-[0.16em] uppercase text-text-muted">
                Share this run
              </span>
              <div className="w-full flex items-center gap-2 bg-bg-surface border border-border rounded-md px-3 py-2.5">
                <span ref={joinUrlRef} className="font-body text-[12px] text-text-muted flex-1 truncate select-all">
                  {joinUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex items-center gap-1.5 font-display text-[11px] font-bold tracking-[0.08em] uppercase flex-shrink-0 transition-colors ${
                    copied ? "text-accent" : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

            </div>
          </div>
        </>
      )}

      {showEndRunConfirm && (
        <>
          <div
            className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => !endingRun && setShowEndRunConfirm(false)}
          />
          <div className="fixed inset-0 z-[111] pointer-events-none flex items-center justify-center px-5">
            <div className="pointer-events-auto w-full max-w-[320px] max-h-[90dvh] overflow-y-auto bg-bg-raised border border-border rounded-xl p-6 flex flex-col gap-5 animate-scale-in">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
                  End this run?
                </span>
                <span className="font-body text-[13px] text-text-secondary leading-[1.5]">
                  This closes the run for everyone. This can&apos;t be undone.
                </span>
                {liveGameWarning && (
                  <span className="font-body text-[13px] text-[#ff6060] leading-[1.5] font-semibold animate-fade-in">
                    A game is still live — it will be ended too.
                  </span>
                )}
              </div>
              {closeRunMutation.isError && (
                <p role="alert" className="text-sm text-warning">Couldn’t end this run. Check your connection and try again.</p>
              )}
              {scorePending && <p role="status" className="text-sm text-text-secondary">Saving scores…</p>}
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={endingRun}
                  onClick={() => !endingRun && setShowEndRunConfirm(false)}
                  className="flex-1 h-11 rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-colors hover:border-text-muted hover:text-text-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleEndRun}
                  disabled={endingRun || scorePending}
                  className="flex-1 h-11 rounded-md border border-danger bg-danger/[0.08] text-[#ff6060] font-display text-[13px] font-black tracking-[0.1em] uppercase transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:bg-danger/[0.16] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {endingRun ? "Ending…" : "End Run"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
