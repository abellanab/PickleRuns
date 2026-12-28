"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Clock, LogOut, MessageSquare, Sparkles, Check, User } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { signOutAndLeave } from "@/hooks/use-session";
import { useFeedbackStore } from "@/stores/feedback.store";

const DEFAULT_TRIGGER_CLASS =
  "mt-1 w-11 h-11 flex-shrink-0 rounded-full flex items-center justify-center outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/50";

type AccountMenuProps = {
  avatarName: string;
  avatarUrl: string | null;
  displayName?: string | null;
  email: string;
  isPending?: boolean;
  isApproved?: boolean;
  isDenied?: boolean;
  onRequestHost?: () => void;
  side?: DropdownMenu.DropdownMenuContentProps["side"];
  align?: DropdownMenu.DropdownMenuContentProps["align"];
  triggerClassName?: string;
  triggerContent?: ReactNode;
};

export function AccountMenu({
  avatarName,
  avatarUrl,
  displayName,
  email,
  isPending = false,
  isApproved = false,
  isDenied = false,
  onRequestHost,
  side,
  align = "end",
  triggerClassName = DEFAULT_TRIGGER_CLASS,
  triggerContent,
}: AccountMenuProps) {
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const feedbackSelected = useRef(false);

  // Opened once the menu has fully closed: the menu gives focus back to its trigger at that point,
  // which would take it from a dialog opened in onSelect.
  function handleCloseAutoFocus(e: Event) {
    if (!feedbackSelected.current) return;
    feedbackSelected.current = false;
    e.preventDefault();
    openFeedback(triggerRef.current);
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button ref={triggerRef} aria-label="Account menu" className={triggerClassName}>
          {triggerContent ?? <Avatar name={avatarName} src={avatarUrl} size="md" />}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={align}
          sideOffset={8}
          onCloseAutoFocus={handleCloseAutoFocus}
          className="z-50 min-w-[200px] origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-md border border-border bg-bg-surface shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-border">
            <Avatar name={avatarName} src={avatarUrl} size="sm" />
            <div className="flex min-w-0 flex-col">
              {displayName && (
                <span className="font-display text-[13px] font-bold tracking-[0.04em] uppercase text-text-primary truncate">
                  {displayName}
                </span>
              )}
              <span className="font-body text-[12px] font-medium text-text-muted truncate">
                {email}
              </span>
            </div>
          </div>

          {isPending && (
            <div className="min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-muted">
              <Clock className="w-3.5 h-3.5 flex-shrink-0" />
              Host request pending
            </div>
          )}

          {isApproved && (
            <div className="min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-muted">
              <Check className="w-3.5 h-3.5 flex-shrink-0" />
              Host approved
            </div>
          )}

          {onRequestHost && !isPending && !isApproved && !isDenied && (
            <DropdownMenu.Item asChild>
              <button
                onClick={onRequestHost}
                className="w-full min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-secondary hover:bg-bg-hover hover:text-text-primary outline-none cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
                Become a host
              </button>
            </DropdownMenu.Item>
          )}

          <DropdownMenu.Item
            onSelect={() => {
              feedbackSelected.current = true;
            }}
            className="min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-secondary hover:bg-bg-hover hover:text-text-primary outline-none cursor-pointer transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
            Send feedback
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/account"
              className="min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-secondary hover:bg-bg-hover hover:text-text-primary outline-none cursor-pointer transition-colors"
            >
              <User className="w-3.5 h-3.5 flex-shrink-0" />
              Account
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="h-px bg-border mx-1" />

          <DropdownMenu.Item asChild>
            <button
              onClick={() => void signOutAndLeave()}
              className="w-full min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 font-display text-[13px] font-bold tracking-[0.06em] uppercase text-[#ff4040] hover:bg-[#ff4040]/10 outline-none cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 flex-shrink-0" />
              Sign Out
            </button>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
