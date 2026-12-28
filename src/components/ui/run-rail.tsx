"use client";

import { useState } from "react";
import { useParams, usePathname } from "next/navigation";
import { Check, ChevronsUpDown, Copy, Home, List, MessageSquare, Wallet, X } from "lucide-react";
import { AccountMenu } from "@/components/ui/account-menu";
import { Avatar } from "@/components/ui/avatar";
import { RailButton, RailFrame, RailLink, RailLogo, RailNav, type RailNavItem } from "@/components/ui/rail-nav";
import { useIsMdUp } from "@/hooks/use-is-md-up";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useProfile } from "@/hooks/use-profile";
import { useRun } from "@/hooks/use-run";
import { useSessionUser } from "@/hooks/use-session";
import { useFeedbackStore } from "@/stores/feedback.store";
import { useHydrateQueuePanel, useQueuePanelStore } from "@/stores/queue-panel.store";

const ICON_CLASS = "h-[22px] w-[22px]";

const ACCOUNT_TRIGGER_CLASS =
  "w-full min-h-[56px] flex items-center justify-center gap-3 outline-none transition-[background-color,transform] duration-fast ease-out-soft active:scale-[0.97] hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent xl:justify-start xl:px-5";

function RunRailContent() {
  const { code } = useParams<{ code: string }>();
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  useHydrateQueuePanel();
  const queuePanelExpanded = useQueuePanelStore((s) => s.expanded);
  const setQueuePanelExpanded = useQueuePanelStore((s) => s.setExpanded);
  const queueDrawerOpen = useQueuePanelStore((s) => s.drawerOpen);
  const setQueueDrawerOpen = useQueuePanelStore((s) => s.setDrawerOpen);
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  const lgUp = useMediaQuery("(min-width: 1024px)");

  const { data: run } = useRun(code);
  const { data: userId = null } = useSessionUser();
  const signedIn = userId !== null;
  const { data: profile } = useProfile({ enabled: signedIn });

  const lobbyHref = `/runs/${code}/lobby`;
  const hasQueue = !!run && run.runMode !== "score_only" && run.status !== "completed";
  // The lobby's player panel is the queue page in disguise while it is open.
  const queuePanelOpen =
    hasQueue && pathname === lobbyHref && (lgUp ? queuePanelExpanded : queueDrawerOpen);

  const items: RailNavItem[] = [
    {
      href: lobbyHref,
      label: "Lobby",
      active: pathname.startsWith(lobbyHref) && !queuePanelOpen,
      icon: <Home className={ICON_CLASS} />,
      onClick: () => {
        setQueuePanelExpanded(false);
        setQueueDrawerOpen(false);
      },
    },
    ...(hasQueue
      ? [
          {
            href: lobbyHref,
            label: "Queue",
            active: queuePanelOpen,
            icon: <List className={ICON_CLASS} />,
            onClick: () => {
              setQueuePanelExpanded(true);
              setQueueDrawerOpen(true);
            },
          },
        ]
      : []),
    {
      href: `/runs/${code}/payment`,
      label: "Payment",
      active: pathname.startsWith(`/runs/${code}/payment`),
      icon: <Wallet className={ICON_CLASS} />,
    },
  ];

  async function handleCopyCode() {
    if (!run) return;
    try {
      await navigator.clipboard.writeText(run.sessionCode);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const accountName = profile?.displayName || profile?.email || "";

  return (
    <>
      <RailLogo href={signedIn ? "/dashboard" : "/"} />

      {run && (
        <div className="hidden flex-col gap-2 border-b border-border px-5 pb-4 xl:flex">
          <div className="flex items-center gap-2">
            {run.status === "active" && (
              <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent animate-live-pulse" />
            )}
            <span
              title={run.name}
              className="min-w-0 truncate font-display text-[14px] font-extrabold uppercase tracking-[0.04em] text-text-primary"
            >
              {run.name}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            aria-label="Copy session code"
            className="flex min-h-[36px] w-fit items-center gap-2 rounded-sm border border-border bg-bg-surface px-2.5 font-display text-[12px] font-bold tracking-[0.14em] text-text-secondary outline-none transition-[color,border-color,transform] duration-fast ease-out-soft active:scale-95 hover:border-text-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="select-all">{run.sessionCode}</span>
            {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          {copyFailed && <p role="alert" className="text-xs text-warning">Select the code to copy it manually.</p>}
        </div>
      )}

      <RailNav label="Run" items={items} />

      <div className="mt-auto flex flex-col">
        <RailButton
          label="Feedback"
          icon={<MessageSquare className={ICON_CLASS} />}
          onClick={(e) => openFeedback(e.currentTarget)}
        />
        {signedIn && (
          <>
            <RailLink href="/dashboard" label="Exit run" active={false} icon={<X className={ICON_CLASS} />} />
            <AccountMenu
              avatarName={accountName}
              avatarUrl={profile?.avatarUrl ?? null}
              displayName={profile?.displayName}
              email={profile?.email ?? ""}
              side="right"
              align="end"
              triggerClassName={ACCOUNT_TRIGGER_CLASS}
              triggerContent={
                <>
                  <Avatar name={accountName} src={profile?.avatarUrl ?? null} size="md" />
                  <span className="hidden min-w-0 flex-1 truncate text-left font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary xl:block">
                    {accountName}
                  </span>
                  <ChevronsUpDown className="hidden h-4 w-4 flex-shrink-0 text-text-muted xl:block" />
                </>
              }
            />
          </>
        )}
      </div>
    </>
  );
}

export function RunRail() {
  const mdUp = useIsMdUp();

  return <RailFrame>{mdUp && <RunRailContent />}</RailFrame>;
}
