import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

// Product visual for the hero — a mock live scoreboard, styled from the same tokens as the app.
export function HeroBoard() {
  return (
    <div className="relative w-full max-w-[420px] md:max-w-[380px] lg:max-w-[420px] xl:max-w-[480px] 3xl:max-w-[560px]">
      {/* ambient glow behind the board */}
      <div className="pointer-events-none absolute -inset-8 rounded-[32px] bg-accent/[0.07] blur-[70px]" />

      {/* floating accent chips */}
      <div className="animate-float-soft pointer-events-none absolute -left-6 top-14 z-20 hidden xl:flex items-center gap-1.5 rounded-full border border-border-accent bg-bg-raised px-3 py-1.5 shadow-lg shadow-black/40">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="font-display text-[11px] font-extrabold uppercase tracking-[0.12em] text-accent">+1 · Point</span>
      </div>
      <div
        className="animate-float-soft pointer-events-none absolute -right-5 bottom-20 z-20 hidden xl:flex items-center gap-1.5 rounded-full border border-border bg-bg-raised px-3 py-1.5 shadow-lg shadow-black/40"
        style={{ animationDelay: "1.4s" }}
      >
        <RotateCw className="h-3 w-3 text-accent" />
        <span className="font-display text-[11px] font-extrabold uppercase tracking-[0.12em] text-text-primary">Queue rotated</span>
      </div>

      {/* board */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-border bg-bg-surface shadow-2xl shadow-black/50">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <span className="font-display text-[12px] font-bold uppercase tracking-[0.18em] text-text-muted">
            Court 3 · Game 12
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-success-border bg-success-glow px-2.5 py-1">
            <span className="h-1.5 w-1.5 animate-live-pulse rounded-full bg-success" />
            <span className="font-display text-[10px] font-black uppercase tracking-[0.16em] text-success">Live</span>
          </span>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-center justify-between rounded-lg border border-border-accent bg-accent-glow px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-team-a" />
              <span className="font-display text-[17px] font-extrabold uppercase tracking-[0.04em] text-text-primary">Pair A</span>
            </div>
            <span className="font-display text-[38px] font-black leading-none tabular-nums text-accent xl:text-[44px] 3xl:text-[52px]">11</span>
          </div>

          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-border bg-bg-raised px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-text-secondary" />
              <span className="font-display text-[17px] font-extrabold uppercase tracking-[0.04em] text-text-secondary">Pair B</span>
            </div>
            <span className="font-display text-[38px] font-black leading-none tabular-nums text-text-secondary xl:text-[44px] 3xl:text-[52px]">9</span>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">First to 11</span>
            <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Game point</span>
          </div>
        </div>

        <div className="border-t border-border px-5 py-4">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">Up next</span>
          <div className="mt-2.5 flex items-center gap-2">
            {["JR", "MV", "TK", "DS"].map((tag, i) => (
              <span
                key={tag}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-full border font-display text-[12px] font-extrabold tracking-[0.03em]",
                  i === 0
                    ? "border-border-accent bg-bg-hover text-accent"
                    : "border-border bg-bg-raised text-text-secondary",
                )}
              >
                {tag}
              </span>
            ))}
            <span className="ml-1 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-text-muted">+5 waiting</span>
          </div>
        </div>
      </div>
    </div>
  );
}
