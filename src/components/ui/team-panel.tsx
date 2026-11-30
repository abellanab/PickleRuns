import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import type { CourtPlayer } from "@/hooks/use-courts";
import { cn } from "@/lib/utils";

export type TeamSide = "team_a" | "team_b";

type PanelState = "idle" | "selectable" | "winner" | "loser";

interface TeamMatchupProps {
  sideA: CourtPlayer[];
  sideB: CourtPlayer[];
  winner?: TeamSide | null;
  onSelect?: (side: TeamSide) => void;
  disabled?: boolean;
}

const labelClass =
  "font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted";

const panelStateClass: Record<PanelState, string> = {
  idle: "border-border bg-bg-hover",
  selectable:
    "border-border bg-bg-hover select-none touch-manipulation active:scale-[0.98] active:border-border-accent active:bg-accent-glow",
  winner: "border-accent bg-accent-glow ring-1 ring-accent select-none touch-manipulation",
  loser: "border-border bg-bg-hover opacity-60 select-none touch-manipulation",
};

export function TeamMatchup({ sideA, sideB, winner = null, onSelect, disabled }: TeamMatchupProps) {
  const stateOf = (side: TeamSide): PanelState => {
    if (winner) return winner === side ? "winner" : "loser";
    return onSelect ? "selectable" : "idle";
  };

  return (
    <div className="flex flex-col gap-2 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch md:gap-3">
      <TeamPanel
        label="Side A"
        players={sideA}
        state={stateOf("team_a")}
        onSelect={onSelect ? () => onSelect("team_a") : undefined}
        disabled={disabled}
      />
      <div className="flex items-center justify-center gap-3 md:flex-col md:gap-2">
        <span className="h-px flex-1 bg-border md:h-auto md:w-px" aria-hidden="true" />
        <span className="font-display text-[12px] font-black tracking-[0.2em] text-text-muted">VS</span>
        <span className="h-px flex-1 bg-border md:h-auto md:w-px" aria-hidden="true" />
      </div>
      <TeamPanel
        label="Side B"
        players={sideB}
        state={stateOf("team_b")}
        onSelect={onSelect ? () => onSelect("team_b") : undefined}
        disabled={disabled}
      />
    </div>
  );
}

function TeamPanel({
  label,
  players,
  state,
  onSelect,
  disabled,
}: {
  label: string;
  players: CourtPlayer[];
  state: PanelState;
  onSelect?: () => void;
  disabled?: boolean;
}) {
  const className = cn(
    "min-h-[44px] min-w-0 w-full rounded-md border px-3 py-2.5 flex flex-col gap-2 text-left motion-safe:transition motion-safe:duration-150",
    panelStateClass[state],
  );

  const content = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className={cn(labelClass, state === "winner" && "text-accent")}>{label}</span>
        {state === "winner" && (
          <span className="rounded-sm bg-accent px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-[0.12em] uppercase leading-none text-bg animate-scale-in">
            Winner
          </span>
        )}
        {state === "loser" && (
          <span className="font-display text-[10px] font-bold tracking-[0.12em] uppercase leading-none text-text-muted animate-fade-in">
            Loser
          </span>
        )}
      </span>
      {players.length > 0 ? (
        <span className="flex flex-col gap-1.5 min-w-0">
          {players.map((p) => (
            <span key={p.entryId} className="flex items-center gap-2 min-w-0">
              <Avatar name={p.displayName} src={p.avatarUrl} size="sm" host={p.isHost} />
              <span className="min-w-0 flex-1 font-display text-[13px] font-extrabold uppercase tracking-[0.03em] leading-tight text-text-primary line-clamp-2 break-words">
                {p.displayName}
              </span>
              {p.isHost && <HostTag />}
            </span>
          ))}
        </span>
      ) : (
        <span className="font-body text-[13px] text-text-muted">—</span>
      )}
    </>
  );

  if (!onSelect) return <div className={className}>{content}</div>;

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={state === "winner"}
      className={cn(className, "disabled:cursor-not-allowed")}
    >
      {content}
    </button>
  );
}
