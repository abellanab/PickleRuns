"use client";

import { usePathname } from "next/navigation";
import { ChevronsUpDown, History, Home, MessageSquare, User } from "lucide-react";
import { AccountMenu } from "@/components/ui/account-menu";
import { Avatar } from "@/components/ui/avatar";
import { RailButton, RailFrame, RailLogo, RailNav, type RailNavItem } from "@/components/ui/rail-nav";
import { useIsMdUp } from "@/hooks/use-is-md-up";
import { useProfile } from "@/hooks/use-profile";
import { useFeedbackStore } from "@/stores/feedback.store";

const ICON_CLASS = "h-[22px] w-[22px]";

const ACCOUNT_TRIGGER_CLASS =
  "w-full min-h-[56px] flex items-center justify-center gap-3 outline-none transition-[background-color,transform] duration-fast ease-out-soft active:scale-[0.97] hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent xl:justify-start xl:px-5";

function AppRailContent() {
  const pathname = usePathname();
  const { data: profile } = useProfile();
  const openFeedback = useFeedbackStore((s) => s.openFeedback);

  const items: RailNavItem[] = [
    {
      href: "/dashboard",
      label: "Home",
      active: pathname.startsWith("/dashboard"),
      icon: <Home className={ICON_CLASS} />,
    },
    {
      href: "/history",
      label: "History",
      active: pathname.startsWith("/history"),
      icon: <History className={ICON_CLASS} />,
    },
    {
      href: "/account",
      label: "Account",
      active: pathname.startsWith("/account"),
      icon: <User className={ICON_CLASS} />,
    },
  ];

  const accountName = profile?.displayName || profile?.email || "";

  return (
    <>
      <RailLogo href="/dashboard" />
      <RailNav label="Main" items={items} />
      <div className="mt-auto flex flex-col">
        <RailButton
          label="Feedback"
          icon={<MessageSquare className={ICON_CLASS} />}
          onClick={(e) => openFeedback(e.currentTarget)}
        />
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
      </div>
    </>
  );
}

export function AppRail() {
  const mdUp = useIsMdUp();

  return <RailFrame>{mdUp && <AppRailContent />}</RailFrame>;
}
