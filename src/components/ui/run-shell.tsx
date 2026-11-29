"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RunRail } from "@/components/ui/run-rail";

export function RunShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname.endsWith("/join")) return <>{children}</>;

  return (
    <>
      <RunRail />
      <div className="contents md:block md:pl-[var(--rail-w)]">{children}</div>
    </>
  );
}
