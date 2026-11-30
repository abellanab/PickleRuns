"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/bottom-nav";
import { PageTransition } from "@/components/ui/page-transition";
import { cn } from "@/lib/utils";

const FLUID_PATH_SUFFIXES = ["/lobby", "/queue", "/payment", "/game"];
const GAME_DETAIL_PATH = /\/lobby\/[^/]+$/;

export default function SessionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const showNav = !pathname.endsWith("/game");
  const fluid =
    FLUID_PATH_SUFFIXES.some((suffix) => pathname.endsWith(suffix)) ||
    GAME_DETAIL_PATH.test(pathname);

  return (
    <div className={cn("app-shell h-dvh overflow-hidden", fluid && "app-shell--fluid")}>
      <PageTransition
        slide={!pathname.endsWith("/queue")}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        {children}
      </PageTransition>
      {showNav && <BottomNav />}
    </div>
  );
}
