"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
  slide?: boolean;
}

// Keyed on pathname only, so query-string changes and in-page panels never replay it. The
// keyframes end at transform: none and use backwards fill, so nothing keeps a transform that
// would turn this wrapper into the containing block for position: fixed descendants.
export function PageTransition({ children, className, slide = true }: PageTransitionProps) {
  const pathname = usePathname();

  return (
    <div key={pathname} className={cn(slide ? "animate-page-enter" : "animate-fade-in", className)}>
      {children}
    </div>
  );
}
