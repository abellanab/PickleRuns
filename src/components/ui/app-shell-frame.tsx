"use client";

import type { ReactNode } from "react";
import { AppRail } from "@/components/ui/app-rail";
import { PageTransition } from "@/components/ui/page-transition";

export function AppShellFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <AppRail />
      <div className="contents md:block md:pl-[var(--rail-w)]">
        <PageTransition>{children}</PageTransition>
      </div>
    </>
  );
}
