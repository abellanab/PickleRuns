"use client";

import { useEffect, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { Ban, ChevronDown, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { OnCourtGroup, OnCourtRow } from "@/components/ui/on-court-row";
import { QueueRow } from "@/components/ui/queue-row";
import {
  useAddQueueEntryMutation,
  useQueue,
  useReorderQueueMutation,
  useUpdateQueueStatusMutation,
  type QueueData,
  type QueueEntry,
} from "@/hooks/use-queue";
import { useRun } from "@/hooks/use-run";
import { ApiError } from "@/lib/api/client";
import { enableTouchDrag } from "@/lib/enable-touch-drag";
import { cn } from "@/lib/utils";

type CtxMenu = {
  entryId: string;
  status: "waiting" | "marked_out";
  top?: number;
  bottom?: number;
  right: number;
};

type QueueStatus = "waiting" | "marked_out" | "removed";

const EMPTY_QUEUE: QueueData = { onCourt: [], waiting: [] };

const CTX_MENU_WIDTH = 168;
const CTX_MENU_HEIGHT = 112;
const CTX_MENU_MARGIN = 8;

function ctxMenuPosition(rect: DOMRect): Pick<CtxMenu, "top" | "bottom" | "right"> {
  if (!window.matchMedia("(min-width: 768px)").matches) {
    return {
      top: Math.min(rect.bottom + 4, window.innerHeight - 120),
      right: window.innerWidth - rect.right,
    };
  }

  const viewportWidth = document.documentElement.clientWidth;
  const rail = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rail-w")) || 0;
  const maxRight = viewportWidth - rail - CTX_MENU_MARGIN - CTX_MENU_WIDTH;
  const right = Math.max(CTX_MENU_MARGIN, Math.min(viewportWidth - rect.right, maxRight));

  if (rect.bottom + 4 + CTX_MENU_HEIGHT > window.innerHeight - CTX_MENU_MARGIN) {
    return { bottom: Math.max(CTX_MENU_MARGIN, window.innerHeight - rect.top + 4), right };
  }
  return { top: rect.bottom + 4, right };
}

function groupByCourt(entries: QueueEntry[]): { courtNumber: number | null; entries: QueueEntry[] }[] {
  const groups = new Map<number | null, QueueEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.courtNumber);
    if (group) group.push(entry);
    else groups.set(entry.courtNumber, [entry]);
  }
  return [...groups.entries()]
    .map(([courtNumber, grouped]) => ({ courtNumber, entries: grouped }))
    .sort((a, b) => (a.courtNumber ?? Infinity) - (b.courtNumber ?? Infinity));
}

type AddPlayerModalProps = {
  name: string;
  error: string;
  adding: boolean;
  onNameChange: (name: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

function AddPlayerModal({ name, error, adding, onNameChange, onClose, onSubmit }: AddPlayerModalProps) {
  return (
    <>
      <div className="fixed inset-0 z-[98] bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="fixed inset-0 z-[99] flex items-center justify-center px-5">
        <div className="bg-bg-raised border border-border rounded-xl px-5 pt-5 pb-5 w-full max-w-[440px] max-h-[90dvh] overflow-y-auto animate-scale-in">
          <div className="flex items-center justify-between mb-5">
            <span className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary">
              Add Player
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-muted transition-colors hover:border-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-bg-surface border border-border rounded-md px-4 py-3 flex items-center gap-3 focus-within:border-border-accent transition-colors mb-4">
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSubmit();
                if (e.key === "Escape") {
                  e.preventDefault();
                  onClose();
                }
              }}
              aria-label="Player name or nickname"
              aria-invalid={!!error}
              placeholder="Player name..."
              maxLength={50}
              className="flex-1 bg-transparent font-display text-[18px] font-bold uppercase text-text-primary placeholder:text-text-muted outline-none tracking-[0.02em]"
            />
            {name && (
              <button
                type="button"
                onClick={() => onNameChange("")}
                aria-label="Clear name"
                className="text-text-muted hover:text-text-secondary transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {error && <p role="alert" className="font-body text-[13px] text-danger mb-3 animate-slide-in">{error}</p>}

          <button
            type="button"
            onClick={onSubmit}
            disabled={adding || !name.trim()}
            className="w-full h-12 rounded-md bg-accent text-bg font-display text-[15px] font-extrabold tracking-[0.1em] uppercase flex items-center justify-center gap-2 transition-[color,background-color,border-color,transform] hover:bg-[#d4ff40] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            Add to Queue
          </button>
        </div>
      </div>
    </>
  );
}

type QueueContextMenuProps = {
  menu: CtxMenu;
  onClose: () => void;
  onStatus: (entryId: string, status: QueueStatus) => void;
};

function QueueContextMenu({ menu, onClose, onStatus }: QueueContextMenuProps) {
  function pick(status: QueueStatus) {
    onClose();
    onStatus(menu.entryId, status);
  }

  return (
    <>
      <div className="fixed inset-0 z-[99]" onClick={onClose} />
      <div
        className={`fixed z-[100] bg-bg-raised border border-border rounded-md p-1.5 min-w-[160px] shadow-[0_8px_32px_rgba(0,0,0,0.5)] animate-scale-in ${menu.bottom !== undefined ? "origin-bottom-right" : "origin-top-right"}`}
        style={{ top: menu.top, bottom: menu.bottom, right: menu.right }}
      >
        {menu.status === "waiting" ? (
          <button
            type="button"
            onClick={() => pick("marked_out")}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-sm cursor-pointer font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary hover:bg-bg-hover hover:text-text-primary w-full"
          >
            <Ban className="w-3.5 h-3.5 flex-shrink-0" />
            Mark Out
          </button>
        ) : (
          <button
            type="button"
            onClick={() => pick("waiting")}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-sm cursor-pointer font-display text-[13px] font-bold uppercase tracking-[0.04em] text-accent hover:bg-bg-hover w-full"
          >
            <RotateCcw className="w-3.5 h-3.5 flex-shrink-0" />
            Reinstate
          </button>
        )}
        <div className="h-px bg-border mx-1 my-1" />
        <button
          type="button"
          onClick={() => pick("removed")}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-sm cursor-pointer font-display text-[13px] font-bold uppercase tracking-[0.04em] text-danger hover:bg-danger-light hover:text-[#ff8080] w-full"
        >
          <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
          Remove
        </button>
      </div>
    </>
  );
}

type QueueBoardProps = {
  code: string;
  variant: "page" | "panel";
  addFormOpen: boolean;
  onAddFormOpenChange: (open: boolean) => void;
};

// "page" renders its sections as direct children (a fragment) so the queue page's
// grid can place them; "panel" renders a single-column, self-contained stack.
export function QueueBoard({ code, variant, addFormOpen, onAddFormOpenChange }: QueueBoardProps) {
  const queryClient = useQueryClient();

  const runQuery = useRun(code);
  const queueQuery = useQueue(code);

  const run = runQuery.data ?? null;
  const queue = queueQuery.data ?? EMPTY_QUEUE;
  const loading = runQuery.isPending || queueQuery.isPending;

  const [addName, setAddName] = useState("");
  const [addError, setAddError] = useState("");
  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const [mutating, setMutating] = useState<Set<string>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [onCourtOpen, setOnCourtOpen] = useState(true);

  const statusMutation = useUpdateQueueStatusMutation(code);
  const reorderMutation = useReorderQueueMutation(code);
  const addPlayerMutation = useAddQueueEntryMutation(code, "host_add");
  const adding = addPlayerMutation.isPending;

  const isHost = run?.isHost ?? false;
  const canManageRun = isHost && run?.status !== "completed";

  useEffect(() => {
    if (canManageRun) void enableTouchDrag();
  }, [canManageRun]);

  const onCourtCount = queue.onCourt.length;
  const waitingCount = queue.waiting.filter((e) => e.status === "waiting").length;

  function endDrag() {
    setDraggingId(null);
    setOverId(null);
  }

  function handleRowDrop(e: DragEvent<HTMLElement>, targetId: string) {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("text/plain") || draggingId;
    endDrag();
    const latest = queryClient.getQueryData<QueueData>(["queue", code])?.waiting ?? [];
    const ids = latest.map((w) => w.id);
    const from = sourceId ? ids.indexOf(sourceId) : -1;
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    reorderMutation.mutate(ids);
  }

  async function handleStatusUpdate(entryId: string, status: QueueStatus) {
    setMutating((prev) => new Set(prev).add(entryId));
    try {
      await statusMutation.mutateAsync({ entryId, status });
    } catch {
      // Realtime + invalidation will resync
    } finally {
      setMutating((prev) => {
        const next = new Set(prev);
        next.delete(entryId);
        return next;
      });
    }
  }

  function closeAddForm() {
    onAddFormOpenChange(false);
    setAddName("");
    setAddError("");
  }

  async function handleAddPlayer() {
    const name = addName.trim();
    if (!name || adding) return;
    setAddError("");
    try {
      await addPlayerMutation.mutateAsync(name);
    } catch (err) {
      setAddError(err instanceof ApiError ? err.message : "Failed to add player. Try again.");
      return;
    }
    closeAddForm();
  }

  function openCtxMenu(e: ReactMouseEvent<HTMLButtonElement>, entry: QueueEntry) {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setCtxMenu({
      entryId: entry.id,
      status: entry.status as "waiting" | "marked_out",
      ...ctxMenuPosition(rect),
    });
  }

  const compact = variant === "panel";

  function renderWaitingRow(entry: QueueEntry, i: number) {
    const canDrag = canManageRun && queue.waiting.length > 1;
    const dragIndex = draggingId ? queue.waiting.findIndex((w) => w.id === draggingId) : -1;
    const isDropTarget = canDrag && draggingId !== null && overId === entry.id && draggingId !== entry.id;
    const indicator = isDropTarget
      ? dragIndex < i
        ? "shadow-[0_3px_0_0_rgb(var(--accent-rgb))]"
        : "shadow-[0_-3px_0_0_rgb(var(--accent-rgb))]"
      : "";
    return (
      <QueueRow
        key={entry.id}
        entry={entry}
        index={i}
        canManageRun={canManageRun}
        canDrag={canDrag}
        isDragging={draggingId === entry.id}
        dropIndicator={indicator}
        isMutating={mutating.has(entry.id)}
        onDragStart={setDraggingId}
        onDragEnd={endDrag}
        onDragOver={setOverId}
        onDragLeave={(id) => setOverId((cur) => (cur === id ? null : cur))}
        onDrop={handleRowDrop}
        onReinstate={(id) => handleStatusUpdate(id, "waiting")}
        onOpenMenu={openCtxMenu}
        compact={compact}
      />
    );
  }

  const changeError = statusMutation.isError && (
    <p role="alert" className="px-4 py-2 text-center text-sm text-warning">
      Couldn’t update the queue. Check the order and try again.
    </p>
  );

  const overlays = (
    <>
      {addFormOpen && canManageRun && (
        <AddPlayerModal
          name={addName}
          error={addError}
          adding={adding}
          onNameChange={(name) => {
            setAddName(name);
            setAddError("");
          }}
          onClose={closeAddForm}
          onSubmit={handleAddPlayer}
        />
      )}
      {ctxMenu !== null && (
        <QueueContextMenu menu={ctxMenu} onClose={() => setCtxMenu(null)} onStatus={handleStatusUpdate} />
      )}
    </>
  );

  if (variant === "panel") {
    const showError = !loading && queueQuery.isError && !queueQuery.data;

    return (
      <div className="flex flex-col gap-5 px-3 pb-6 pt-3">
        {changeError}
        {loading && (
          <div className="flex flex-col gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[56px] rounded-md bg-bg-surface animate-pulse" />
            ))}
          </div>
        )}

        {showError && (
          <div className="rounded-md border border-border bg-bg-surface px-4 py-4 flex flex-col items-center gap-2 text-center">
            <span className="font-body text-[13px] text-text-muted">Couldn&apos;t load players.</span>
            <Button variant="secondary" onClick={() => queueQuery.refetch()} className="min-h-[44px]">
              Retry
            </Button>
          </div>
        )}

        {!loading && !showError && (
          <>
            {onCourtCount > 0 && (
              <section className="flex flex-col gap-2">
                <button
                  type="button"
                  aria-expanded={onCourtOpen}
                  onClick={() => setOnCourtOpen((open) => !open)}
                  className="flex min-h-[32px] items-center justify-between rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="flex items-center gap-1.5 font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
                    <ChevronDown
                      className={cn("h-3.5 w-3.5 transition-transform motion-reduce:transition-none", !onCourtOpen && "-rotate-90")}
                    />
                    On Court
                  </span>
                  <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-accent bg-accent-glow border border-border-accent px-2 py-0.5 rounded-sm">
                    {onCourtCount}
                  </span>
                </button>
                {onCourtOpen && (
                  <div className="flex flex-col gap-2.5">
                    {groupByCourt(queue.onCourt).map((group) => (
                      <OnCourtGroup
                        key={group.courtNumber ?? "none"}
                        courtNumber={group.courtNumber}
                        entries={group.entries}
                        compact
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="flex flex-col">
              <div className="sticky top-0 z-10 -mx-3 flex items-center justify-between bg-bg-raised px-3 pb-2 pt-1">
                <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
                  Waiting
                </span>
                <div className="flex items-center gap-2">
                  {canManageRun && (
                    <button
                      type="button"
                      onClick={() => onAddFormOpenChange(true)}
                      className="flex min-h-11 items-center gap-1.5 px-3 rounded-md bg-accent text-bg font-display text-[12px] font-extrabold tracking-[0.1em] uppercase transition-[color,background-color,border-color,transform] hover:bg-[#d4ff40] active:scale-[0.98]"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      Add player
                    </button>
                  )}
                  <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-text-muted bg-bg-hover border border-border px-2 py-0.5 rounded-sm">
                    {waitingCount}
                  </span>
                </div>
              </div>
              {reorderMutation.isError && (
                <p className="pb-2 font-display text-[12px] font-bold text-warning animate-fade-in">
                  {reorderMutation.error.message}
                </p>
              )}

              {queue.waiting.length > 0 ? (
                <div className="flex flex-col gap-1.5">{queue.waiting.map(renderWaitingRow)}</div>
              ) : (
                <div className="mt-1 px-5 py-6 bg-bg-surface border border-dashed border-border rounded-md flex flex-col items-center gap-1.5 text-center">
                  <span className="font-display text-[13px] font-bold tracking-[0.08em] uppercase text-text-muted">
                    Queue is empty
                  </span>
                  <span className="font-body text-[12px] text-text-muted">
                    {isHost ? "Add players with the Add player button" : "Waiting for players to join"}
                  </span>
                </div>
              )}
            </section>
          </>
        )}

        {overlays}
      </div>
    );
  }

  return (
    <>
      {changeError}
      {/* ON COURT SECTION */}
      {!loading && onCourtCount > 0 && (
        <div
          className="animate-fade-up lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto custom-scrollbar lg:pb-6"
          style={{ animationDelay: "0.08s" }}
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-2 md:px-0 lg:pt-0 lg:pb-3 lg:sticky lg:top-0 lg:z-10 lg:bg-bg">
            <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
              On Court
            </span>
            <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-accent bg-accent-glow border border-border-accent px-2 py-0.5 rounded-sm">
              {onCourtCount}
            </span>
          </div>
          <div className="px-5 flex flex-col gap-1.5 md:hidden">
            {queue.onCourt.map((entry, i) => (
              <OnCourtRow key={entry.id} entry={entry} index={i} />
            ))}
          </div>
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-1 gap-3">
            {groupByCourt(queue.onCourt).map((group) => (
              <OnCourtGroup
                key={group.courtNumber ?? "none"}
                courtNumber={group.courtNumber}
                entries={group.entries}
              />
            ))}
          </div>
        </div>
      )}

      {!loading && onCourtCount === 0 && (
        <div className="hidden lg:flex lg:col-start-1 lg:row-start-2 lg:min-h-0 flex-col gap-3">
          <div className="flex items-center justify-between pb-0.5">
            <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
              On Court
            </span>
          </div>
          <div className="px-5 py-6 bg-bg-surface border border-dashed border-border rounded-md flex flex-col items-center gap-1.5 text-center">
            <span className="font-display text-[13px] font-bold tracking-[0.08em] uppercase text-text-muted">
              No active game
            </span>
            <span className="font-body text-[12px] text-text-muted">Players on court appear here</span>
          </div>
        </div>
      )}

      {/* WAITING SECTION */}
      {!loading && (
        <div
          className="animate-fade-up lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto custom-scrollbar lg:pb-6"
          style={{ animationDelay: "0.12s" }}
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-2 md:px-0 lg:pt-0 lg:pb-3 lg:sticky lg:top-0 lg:z-10 lg:bg-bg lg:max-w-[720px]">
            <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
              Waiting
            </span>
            <div className="flex items-center gap-2">
              {canManageRun && (
                <button
                  type="button"
                  onClick={() => onAddFormOpenChange(true)}
                  className="hidden lg:flex min-h-11 items-center gap-1.5 px-3 rounded-md bg-accent text-bg font-display text-[12px] font-extrabold tracking-[0.1em] uppercase transition-[color,background-color,border-color,transform] hover:bg-[#d4ff40] active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  Add player
                </button>
              )}
              <span className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-text-muted bg-bg-hover border border-border px-2 py-0.5 rounded-sm">
                {waitingCount}
              </span>
            </div>
          </div>
          {reorderMutation.isError && (
            <p className="px-5 pb-2 font-display text-[12px] font-bold text-warning animate-fade-in md:px-0 lg:max-w-[720px]">
              {reorderMutation.error.message}
            </p>
          )}

          {queue.waiting.length > 0 ? (
            <div className="px-5 flex flex-col gap-1.5 md:px-0 lg:pt-1 lg:max-w-[720px]">
              {queue.waiting.map(renderWaitingRow)}
            </div>
          ) : (
            <div className="mx-5 mt-4 px-5 py-6 bg-bg-surface border border-dashed border-border rounded-md flex flex-col items-center gap-1.5 text-center md:mx-0 lg:max-w-[720px]">
              <span className="font-display text-[13px] font-bold tracking-[0.08em] uppercase text-text-muted">
                Queue is empty
              </span>
              <span className="font-body text-[12px] text-text-muted">
                {isHost ? (
                  <>
                    <span className="md:hidden">Add players with the + button</span>
                    <span className="hidden md:inline">Add players with the Add player button</span>
                  </>
                ) : (
                  "Waiting for players to join"
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* FAB — host only */}
      {canManageRun && !addFormOpen && (
        <button
          type="button"
          onClick={() => onAddFormOpenChange(true)}
          aria-label="Add player"
          className="md:hidden fixed bottom-[74px] right-[max(16px,calc(50vw-224px))] z-[90] w-14 h-14 rounded-full bg-accent text-bg flex items-center justify-center animate-scale-in shadow-[0_4px_24px_rgba(198, 255, 26,0.35)] transition-transform hover:scale-105 active:scale-95"
        >
          <Plus className="w-6 h-6" strokeWidth={2.5} />
        </button>
      )}

      {overlays}
    </>
  );
}
