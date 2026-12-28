"use client";

import { useOnline } from "@/hooks/use-online";
import { cn } from "@/lib/utils";

interface RunNoticeProps {
  lagging: boolean;
  scoring?: boolean;
  className?: string;
}

// The status element stays mounted while empty: screen readers only announce changes inside one
// that already exists.
export function RunNotice({ lagging, scoring = false, className }: RunNoticeProps) {
  const online = useOnline();
  const text = !online
    ? scoring
      ? "You're offline. Keep this page open and your points will be sent when you're back."
      : "You're offline. This page may be out of date."
    : lagging
      ? "Reconnecting, updates may lag"
      : null;

  return (
    <div role="status" className={cn("flex-shrink-0", className)}>
      {text && (
        <p className="mx-5 my-2 rounded-md border border-border bg-bg-surface px-3.5 py-2 flex items-center gap-2.5 font-body text-[13px] leading-[1.4] text-text-secondary animate-fade-in md:mx-6">
          <span className="w-1.5 h-1.5 rounded-full bg-warning flex-shrink-0" aria-hidden="true" />
          {text}
        </p>
      )}
    </div>
  );
}
