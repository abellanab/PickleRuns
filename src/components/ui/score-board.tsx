"use client";

import { ScoreNumber } from "@/components/ui/score-number";
import { cn } from "@/lib/utils";

type Side = "team_a" | "team_b";

interface ScoreBoardProps {
  scoreA: number;
  scoreB: number;
  scoreGoal: number;
  winByTwo?: boolean;
  winner?: Side | null;
  onScore?: (team: Side) => void;
  disabled?: boolean;
  size?: "card" | "page";
  className?: string;
}

const SIDES: { team: Side; label: string }[] = [
  { team: "team_a", label: "Side A" },
  { team: "team_b", label: "Side B" },
];

// The cqw cap keeps two-digit scores inside their half at any container width,
// so the breakpoint sizes can stay large without overflowing at 320px.
const SIZE_VARS = {
  card: "[--sb-size:112px] md:[--sb-size:144px] xl:[--sb-size:176px] 3xl:[--sb-size:208px]",
  page: "[--sb-size:128px] md:[--sb-size:200px] lg:[--sb-size:260px] xl:[--sb-size:320px] 3xl:[--sb-size:420px]",
} as const;

const PANEL_HEIGHT = {
  card: "min-h-[168px] md:min-h-[200px] xl:min-h-[240px]",
  page: "min-h-[240px] md:min-h-[320px] lg:min-h-[420px]",
} as const;

export function ScoreBoard({
  scoreA,
  scoreB,
  scoreGoal,
  winByTwo = false,
  winner = null,
  onScore,
  disabled = false,
  size = "card",
  className,
}: ScoreBoardProps) {
  const scores: Record<Side, number> = { team_a: scoreA, team_b: scoreB };

  return (
    <div className={cn("flex flex-col gap-2 [container-type:inline-size]", SIZE_VARS[size], className)}>
      <div className="grid grid-cols-2 gap-2 md:gap-3">
        {SIDES.map(({ team, label }) => {
          const won = winner === team;
          const content = (
            <>
              <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted md:text-[14px]">
                {label}
              </span>
              <ScoreNumber
                value={scores[team]}
                className={cn(
                  "font-display font-black tabular-nums leading-none select-none whitespace-nowrap transition-colors duration-base",
                  won ? "text-accent" : "text-text-primary",
                )}
                style={{ fontSize: "min(var(--sb-size), 38cqw)" }}
              />
              {onScore && (
                <span className="font-display text-[12px] font-extrabold tracking-[0.12em] uppercase text-accent">
                  Tap +1
                </span>
              )}
            </>
          );
          const panelClass = cn(
            "min-w-0 rounded-lg border bg-bg-hover px-1 py-3 flex flex-col items-center justify-center gap-1 transition-colors duration-base",
            PANEL_HEIGHT[size],
            won ? "border-border-accent" : "border-border",
          );

          if (!onScore) {
            return (
              <div key={team} className={panelClass}>
                {content}
              </div>
            );
          }
          return (
            <button
              key={team}
              type="button"
              onClick={() => onScore(team)}
              disabled={disabled}
              aria-label={`Add a point to ${label}`}
              className={cn(
                panelClass,
                "border-border-accent touch-manipulation motion-safe:transition motion-safe:duration-fast active:scale-[0.97] active:bg-accent-glow active:ring-2 active:ring-accent disabled:opacity-60",
              )}
              style={{ WebkitTapHighlightColor: "transparent" }}
            >
              {content}
            </button>
          );
        })}
      </div>
      <p className="text-center font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted md:text-[14px]">
        First to {scoreGoal}
        {winByTwo ? ", win by 2" : ""}
      </p>
    </div>
  );
}
