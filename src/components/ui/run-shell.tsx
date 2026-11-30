"use client";

import type { ReactNode } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { PageTransition } from "@/components/ui/page-transition";
import { RunRail } from "@/components/ui/run-rail";

export function RunShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segment = useSelectedLayoutSegment();

  if (pathname.endsWith("/join")) return <PageTransition>{children}</PageTransition>;

  // The (session) layout animates its own content so the bottom nav stays put.
  return (
    <>
      <RunRail />
      <div className="contents md:block md:pl-[var(--rail-w)]">
        {segment === "(session)" ? children : <PageTransition>{children}</PageTransition>}
      </div>
    </>
  );
}
