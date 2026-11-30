import type { CSSProperties, DragEvent, MouseEvent as ReactMouseEvent } from "react";
import { GripVertical, MoreVertical, RotateCcw } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { HostTag } from "@/components/ui/host-tag";
import { ResultStats } from "@/components/ui/result-stats";
import type { QueueEntry } from "@/hooks/use-queue";

export function resultHighlightStyle(result: "win" | "loss" | null): CSSProperties | undefined {
  if (result === "win") return { borderColor: "#c6ff1a", backgroundColor: "rgba(198, 255, 26, 0.06)" };
  if (result === "loss") return { borderColor: "#f15735", backgroundColor: "rgba(241, 87, 53, 0.06)" };
  return undefined;
}

type QueueRowProps = {
  entry: QueueEntry;
  index: number;
  canManageRun: boolean;
  canDrag: boolean;
  isDragging: boolean;
  dropIndicator: string;
  isMutating: boolean;
  onDragStart: (entryId: string) => void;
  onDragEnd: () => void;
  onDragOver: (entryId: string) => void;
  onDragLeave: (entryId: string) => void;
  onDrop: (e: DragEvent<HTMLElement>, entryId: string) => void;
  onReinstate: (entryId: string) => void;
  onOpenMenu: (e: ReactMouseEvent<HTMLButtonElement>, entry: QueueEntry) => void;
  compact?: boolean;
};

export function QueueRow({
  entry,
  index,
  canManageRun,
  canDrag,
  isDragging,
  dropIndicator,
  isMutating,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onReinstate,
  onOpenMenu,
  compact = false,
}: QueueRowProps) {
  return (
    <div
      draggable={canDrag}
      onDragStart={
        canDrag
          ? (e) => {
              e.dataTransfer.setData("text/plain", entry.id);
              e.dataTransfer.effectAllowed = "move";
              onDragStart(entry.id);
            }
          : undefined
      }
      onDragEnd={canDrag ? onDragEnd : undefined}
      onDragOver={
        canDrag
          ? (e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              onDragOver(entry.id);
            }
          : undefined
      }
      onDragLeave={
        canDrag
          ? (e) => {
              const next = e.relatedTarget;
              if (next instanceof Node && e.currentTarget.contains(next)) return;
              onDragLeave(entry.id);
            }
          : undefined
      }
      onDrop={canDrag ? (e) => onDrop(e, entry.id) : undefined}
      className={`bg-bg-surface border border-border rounded-md px-3 flex items-center animate-row-in transition-[opacity,transform,background-color,border-color,box-shadow] ${compact ? "py-2 gap-2 min-h-[56px]" : "py-2.5 gap-2 md:py-2 md:gap-3 md:min-h-[60px]"} ${entry.status === "marked_out" ? "opacity-45" : ""} ${canDrag ? "select-none [-webkit-touch-callout:none]" : ""} ${isDragging ? "opacity-40 scale-[0.97]" : ""} ${dropIndicator}`}
      style={{ ...resultHighlightStyle(entry.lastResult), animationDelay: `${Math.min(index, 6) * 30}ms` }}
    >
      <span
        className={`font-display text-[13px] font-extrabold w-5 text-center flex-shrink-0 md:w-6 ${entry.status === "marked_out" ? "text-text-muted" : "text-accent-dim"}`}
      >
        {index + 1}
      </span>
      <Avatar name={entry.displayName} src={entry.avatarUrl} size="sm" host={entry.isHost} />
      <span
        className={`font-display font-extrabold uppercase text-text-primary flex-1 truncate tracking-[0.02em] ${compact ? "text-[14px]" : "text-[16px] 2xl:text-[17px] 3xl:text-[19px]"} ${entry.status === "marked_out" ? "line-through decoration-text-muted" : ""}`}
      >
        {entry.displayName}
      </span>
      {entry.isHost && <HostTag />}
      <ResultStats wins={entry.wins} losses={entry.losses} />
      {!compact && (
        <span className="font-display text-[12px] font-semibold text-text-muted whitespace-nowrap">
          {entry.gamesPlayed} {entry.gamesPlayed === 1 ? "game" : "games"}
        </span>
      )}
      {canManageRun && !isMutating && entry.status === "marked_out" && (
        <button
          type="button"
          onClick={() => onReinstate(entry.id)}
          className="w-7 h-7 md:w-11 md:h-11 flex items-center justify-center rounded-sm border border-border bg-bg-hover text-text-muted transition-[color,background-color,border-color,transform] hover:border-accent hover:text-accent active:scale-[0.97]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      )}
      {canManageRun && !isMutating && (
        <button
          type="button"
          onClick={(e) => onOpenMenu(e, entry)}
          className="w-7 h-7 md:w-11 md:h-11 flex items-center justify-center rounded-sm border border-border bg-bg-hover text-text-muted transition-[color,background-color,border-color,transform] hover:border-text-muted hover:text-text-primary active:scale-[0.97]"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
      )}
      {canDrag && (
        <span
          aria-hidden="true"
          className="w-8 min-h-[44px] -my-2 -mr-1 md:-my-1 flex-shrink-0 flex items-center justify-center text-text-muted cursor-grab active:text-text-primary"
        >
          <GripVertical className="h-5 w-5" />
        </span>
      )}
    </div>
  );
}
