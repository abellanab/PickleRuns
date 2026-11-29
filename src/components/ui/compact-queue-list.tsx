import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import { resultHighlightStyle } from "@/components/ui/queue-row";
import { ResultStats } from "@/components/ui/result-stats";
import type { CourtPlayer } from "@/hooks/use-courts";
import type { QueueData, QueueEntry } from "@/hooks/use-queue";
import { cn } from "@/lib/utils";

type CompactRowData = {
  id: string;
  position: number | null;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  markedOut: boolean;
  wins: number;
  losses: number;
  lastResult: QueueEntry["lastResult"];
};

function toRow(entry: QueueEntry, position: number): CompactRowData {
  return {
    id: entry.id,
    position,
    displayName: entry.displayName,
    avatarUrl: entry.avatarUrl,
    isHost: entry.isHost,
    markedOut: entry.status === "marked_out",
    wins: entry.wins,
    losses: entry.losses,
    lastResult: entry.lastResult,
  };
}

function CompactRow({ row }: { row: CompactRowData }) {
  return (
    <div
      className={cn(
        "flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-bg-surface px-2 py-1.5",
        row.markedOut && "opacity-45",
      )}
      style={resultHighlightStyle(row.lastResult)}
    >
      <span
        className={cn(
          "w-5 flex-shrink-0 text-center font-display text-[13px] font-extrabold",
          row.markedOut ? "text-text-muted" : "text-accent-dim",
        )}
      >
        {row.position ?? ""}
      </span>
      <Avatar name={row.displayName} src={row.avatarUrl} size="sm" host={row.isHost} />
      <span
        className={cn(
          "min-w-0 flex-1 truncate font-display text-[13px] font-extrabold uppercase tracking-[0.02em] text-text-primary",
          row.markedOut && "line-through decoration-text-muted",
        )}
      >
        {row.displayName}
      </span>
      {row.isHost && <HostTag />}
      <ResultStats wins={row.wins} losses={row.losses} />
    </div>
  );
}

function SectionLabel({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-0.5">
      <span className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
        {children}
      </span>
      {hint && <span className="font-display text-[11px] font-bold text-warning">{hint}</span>}
    </div>
  );
}

type CompactQueueListProps = {
  queue: QueueData | undefined;
  nextUp: CourtPlayer[];
  isError: boolean;
};

export function CompactQueueList({ queue, nextUp, isError }: CompactQueueListProps) {
  if (!queue) {
    if (isError) {
      return (
        <p className="px-4 py-6 text-center font-body text-[13px] text-text-muted">
          Couldn&apos;t load players.
        </p>
      );
    }
    return (
      <div className="flex flex-col gap-1.5 p-3" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-[44px] animate-pulse rounded-md bg-bg-surface" />
        ))}
      </div>
    );
  }

  const positions = new Map(queue.waiting.map((entry, i) => [entry.id, i + 1]));
  const byId = new Map(queue.waiting.map((entry) => [entry.id, entry]));

  const nextRows: CompactRowData[] = nextUp.map((player) => {
    const entry = byId.get(player.entryId);
    return entry
      ? toRow(entry, positions.get(entry.id) ?? 0)
      : {
          id: player.entryId,
          position: null,
          displayName: player.displayName,
          avatarUrl: player.avatarUrl,
          isHost: player.isHost,
          markedOut: false,
          wins: 0,
          losses: 0,
          lastResult: null,
        };
  });
  const nextIds = new Set(nextRows.map((row) => row.id));
  const restRows = queue.waiting
    .filter((entry) => !nextIds.has(entry.id))
    .map((entry) => toRow(entry, positions.get(entry.id) ?? 0));

  if (nextRows.length === 0 && restRows.length === 0) {
    return (
      <p className="px-4 py-6 text-center font-body text-[13px] text-text-muted">Nobody waiting</p>
    );
  }

  const needed = 4 - nextRows.length;

  return (
    <div className="flex flex-col gap-4 p-3">
      {nextRows.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <SectionLabel hint={needed > 0 ? `Need ${needed} more` : undefined}>Next up</SectionLabel>
          {nextRows.map((row) => (
            <CompactRow key={row.id} row={row} />
          ))}
        </section>
      )}
      {restRows.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <SectionLabel>Waiting</SectionLabel>
          {restRows.map((row) => (
            <CompactRow key={row.id} row={row} />
          ))}
        </section>
      )}
    </div>
  );
}
