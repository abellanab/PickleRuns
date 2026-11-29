"use client";

import type { ReactNode } from "react";
import { AppRail } from "@/components/ui/app-rail";

export function AppShellFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <AppRail />
      <div className="contents md:block md:pl-[var(--rail-w)]">{children}</div>
    </>
  );
}
