import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import { ResultStats } from "@/components/ui/result-stats";
import { courtColorStyle } from "@/lib/court-colors";
import type { QueueEntry } from "@/hooks/use-queue";

type OnCourtRowProps = {
  entry: QueueEntry;
  index: number;
  compact?: boolean;
};

export function OnCourtRow({ entry, index, compact = false }: OnCourtRowProps) {
  return (
    <div
      className="bg-bg-surface border border-border-accent bg-[rgba(198, 255, 26,0.04)] rounded-md px-3 py-2.5 flex items-center gap-2.5 animate-row-in md:border-0 md:bg-bg-hover md:min-h-[44px]"
      style={{ ...(entry.courtColor ? courtColorStyle(entry.courtColor) : undefined), animationDelay: `${Math.min(index, 6) * 30}ms` }}
    >
      <span className="font-display text-[13px] font-extrabold text-accent-dim w-5 text-center flex-shrink-0">
        {index + 1}
      </span>
      <Avatar name={entry.displayName} src={entry.avatarUrl} size="sm" host={entry.isHost} />
      <span className={`font-display font-extrabold uppercase text-text-primary flex-1 truncate tracking-[0.02em] ${compact ? "text-[14px]" : "text-[16px] 2xl:text-[17px] 3xl:text-[19px]"}`}>
        {entry.displayName}
      </span>
      {entry.isHost && <HostTag />}
      {entry.courtNumber !== null && (
        <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-accent bg-accent-glow border border-border-accent px-2 py-0.5 rounded-sm whitespace-nowrap md:hidden">
          Court {entry.courtNumber}
        </span>
      )}
      <ResultStats wins={entry.wins} losses={entry.losses} />
      {!compact && (
        <span className="font-display text-[12px] font-semibold text-text-muted whitespace-nowrap">
          {entry.gamesPlayed} {entry.gamesPlayed === 1 ? "game" : "games"}
        </span>
      )}
    </div>
  );
}

type OnCourtGroupProps = {
  courtNumber: number | null;
  entries: QueueEntry[];
  compact?: boolean;
};

export function OnCourtGroup({ courtNumber, entries, compact = false }: OnCourtGroupProps) {
  const color = entries.find((e) => e.courtColor)?.courtColor ?? null;

  return (
    <div
      className="min-w-0 rounded-lg border border-border-accent bg-bg-surface overflow-hidden"
      style={color ? courtColorStyle(color) : undefined}
    >
      <div className="h-[3px] w-full bg-accent" />
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-accent">
          {courtNumber !== null ? `Court ${courtNumber}` : "On court"}
        </span>
        <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-text-muted">
          {entries.length}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 px-2 pb-2">
        {entries.map((entry, i) => (
          <OnCourtRow key={entry.id} entry={entry} index={i} compact={compact} />
        ))}
      </div>
    </div>
  );
}
