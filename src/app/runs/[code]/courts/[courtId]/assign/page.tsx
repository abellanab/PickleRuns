"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { GripVertical, Shuffle } from "lucide-react";
import { Topbar } from "@/components/ui/topbar";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { courtColorStyle } from "@/lib/court-colors";
import { useCourts, useFillProposal } from "@/hooks/use-courts";
import { useStartMatchMutation } from "@/hooks/use-game";
import { useAddQueueEntryMutation, useQueue } from "@/hooks/use-queue";
import { useRun } from "@/hooks/use-run";
import { useSessionUser } from "@/hooks/use-session";
import {
  MAX_PER_SIDE,
  useCourtAssignmentStore,
  type SlotSide,
  type SlotTarget,
} from "@/stores/court-assignment.store";

const DRAGGABLE = "select-none [-webkit-touch-callout:none] transition-[opacity,transform]";
const DRAGGING = "opacity-40 scale-[0.97]";
const POOL_KEY = "pool";
const FLASH_MS = 450;
const CLICK_GUARD_MS = 250;

const TOPBAR_MD =
  "md:sticky md:top-0 md:z-50 md:bg-bg md:min-h-[var(--topbar-h)] md:px-6 md:pt-5 md:pb-4 lg:col-span-2 lg:px-8 xl:px-10";

const LABEL = "font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted";

const ERROR_BY_CODE: Record<string, string> = {
  PLAYER_UNAVAILABLE: "A selected player is no longer available. Refresh the pool and try again.",
  COURT_OCCUPIED: "This court already has a match in progress.",
  INVALID_ROSTER: "That roster isn't valid. Each side needs 1 or 2 players.",
};

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return ERROR_BY_CODE[err.code] ?? err.message;
  return fallback;
}

export default function CourtAssignPage() {
  const { code, courtId } = useParams<{ code: string; courtId: string }>();
  const router = useRouter();

  const runQuery = useRun(code);
  const sessionQuery = useSessionUser();
  const queueQuery = useQueue(code);
  const courtsQuery = useCourts(code);

  const run = runQuery.data ?? null;
  const userId = sessionQuery.data ?? null;
  const isHost = !!userId && !!run && userId === run.hostId;
  const isQueueMode = run?.runMode !== "score_only";
  const isScoreOnly = run?.runMode === "score_only";
  const court = courtsQuery.data?.courts.find((c) => c.id === courtId);
  const courtNumber = court?.number ?? null;

  const proposalQuery = useFillProposal(code, courtId, isHost);
  const startMutation = useStartMatchMutation(code);
  const addMutation = useAddQueueEntryMutation(code, "host_add");

  const sideA = useCourtAssignmentStore((s) => s.sideA);
  const sideB = useCourtAssignmentStore((s) => s.sideB);
  const selected = useCourtAssignmentStore((s) => s.selected);
  const init = useCourtAssignmentStore((s) => s.init);
  const select = useCourtAssignmentStore((s) => s.select);
  const swapOrPlace = useCourtAssignmentStore((s) => s.swapOrPlace);
  const drop = useCourtAssignmentStore((s) => s.drop);
  const scramble = useCourtAssignmentStore((s) => s.scramble);
  const remove = useCourtAssignmentStore((s) => s.remove);
  const reset = useCourtAssignmentStore((s) => s.reset);

  const [newName, setNewName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void import("drag-drop-touch");
  }, []);

  useEffect(() => {
    if (isScoreOnly) router.replace(`/runs/${code}/lobby`);
  }, [isScoreOnly, code, router]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(false), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  useEffect(
    () => () => {
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    },
    [],
  );

  const seededCourtRef = useRef<string | null>(null);

  useEffect(() => {
    seededCourtRef.current = null;
    reset();
    return reset;
  }, [reset, courtId]);

  useEffect(() => {
    if (seededCourtRef.current === courtId || !isHost) return;
    if (!proposalQuery.isFetchedAfterMount || proposalQuery.isFetching) return;
    seededCourtRef.current = courtId;
    init(courtId, proposalQuery.data ?? { sideA: [], sideB: [], needed: 4 });
  }, [
    isHost,
    proposalQuery.isFetchedAfterMount,
    proposalQuery.isFetching,
    proposalQuery.data,
    courtId,
    init,
  ]);

  const names = new Map<string, string>();
  for (const e of queueQuery.data?.waiting ?? []) names.set(e.id, e.displayName);
  for (const p of [...(proposalQuery.data?.sideA ?? []), ...(proposalQuery.data?.sideB ?? [])]) {
    names.set(p.entryId, p.displayName);
  }

  const drafted = new Set([...sideA, ...sideB]);
  const pool = (queueQuery.data?.waiting ?? []).filter(
    (e) => e.status === "waiting" && !drafted.has(e.id),
  );

  const count = sideA.length + sideB.length;
  const canStart = count >= 2 && sideA.length >= 1 && sideB.length >= 1;
  const startLabel =
    startMutation.isPending
      ? "Starting…"
      : count === 4
        ? "Start match"
        : count >= 2
          ? `Start short-handed (${count} players)`
          : "Start match";

  function guardClick() {
    suppressClickRef.current = true;
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
    }, CLICK_GUARD_MS);
  }

  function handleDragStart(e: DragEvent<HTMLElement>, entryId: string) {
    e.dataTransfer.setData("text/plain", entryId);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(entryId);
  }

  function handleDragEnd() {
    setDraggingId(null);
    setOverKey(null);
    guardClick();
  }

  function handleDragOver(e: DragEvent<HTMLElement>, key: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setOverKey(key);
  }

  function handleDragLeave(e: DragEvent<HTMLElement>, key: string) {
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    setOverKey((current) => (current === key ? null : current));
  }

  function handleDrop(e: DragEvent<HTMLElement>, target: SlotTarget) {
    e.preventDefault();
    e.stopPropagation();
    const id = e.dataTransfer.getData("text/plain") || draggingId;
    setOverKey(null);
    setDraggingId(null);
    guardClick();
    if (id && names.has(id)) drop(id, target);
  }

  function handleScramble() {
    scramble();
    setFlash(true);
  }

  function onTapSlot(side: "A" | "B", entryId: string | null) {
    if (suppressClickRef.current) return;
    if (selected) swapOrPlace({ side, entryId });
    else if (entryId) select({ side, entryId });
  }

  function onTapPool(entryId: string) {
    if (suppressClickRef.current) return;
    if (selected) swapOrPlace({ side: "pool", entryId });
    else select({ side: "pool", entryId });
  }

  async function handleStart() {
    if (!canStart || startMutation.isPending) return;
    setFormError(null);
    try {
      await startMutation.mutateAsync({ courtId, sideA, sideB });
      reset();
      router.push(`/runs/${code}/lobby`);
    } catch (e) {
      setFormError(errorMessage(e, "Couldn't start the match. Please try again."));
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || addMutation.isPending) return;
    setAddError(null);
    try {
      await addMutation.mutateAsync(name);
      setNewName("");
    } catch (err) {
      setAddError(errorMessage(err, "Couldn't add that player. Please try again."));
    }
  }

  const loading = runQuery.isPending || sessionQuery.isPending || queueQuery.isPending;

  if (loading) {
    return (
      <div className="app-shell app-shell--fluid">
        <Topbar label="Court" title="…" onBack={() => router.back()} className={TOPBAR_MD} />
      </div>
    );
  }

  const title = courtNumber !== null ? `Court ${courtNumber}` : "Court";

  if (!isHost) {
    const nextUp = courtsQuery.data?.nextUp ?? [];
    return (
      <div className="app-shell app-shell--fluid">
        <Topbar label={run?.name ?? "Run"} title={title} onBack={() => router.back()} className={TOPBAR_MD} />
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-2 md:w-full md:max-w-[560px] md:mx-auto md:px-6 md:py-6">
          <span className={LABEL}>Next up</span>
          {nextUp.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-4 py-5 text-center font-body text-[13px] text-text-muted">
              Nobody is waiting
            </div>
          ) : (
            nextUp.map((p, i) => (
              <div
                key={p.entryId}
                className="min-h-[48px] rounded-md border border-border bg-bg-surface px-3 flex items-center gap-3"
              >
                <span className="font-display text-[12px] font-black tabular-nums text-text-muted w-4">
                  {i + 1}
                </span>
                <span className="font-display text-[14px] font-extrabold uppercase tracking-[0.03em] text-text-primary truncate">
                  {p.displayName}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const selectedName = selected ? names.get(selected.entryId) ?? null : null;

  return (
    <div
      className="app-shell app-shell--fluid lg:h-dvh lg:overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_minmax(0,1fr)_auto] 3xl:max-w-[1760px] 3xl:mx-auto"
      style={court?.color ? courtColorStyle(court.color) : undefined}
    >
      <Topbar
        label={run?.name ?? "Run"}
        title={title}
        onBack={() => router.back()}
        className={TOPBAR_MD}
        badge={
          isQueueMode && run ? (
            <span className="font-display text-[11px] font-bold tracking-[0.1em] uppercase text-accent bg-accent-glow border border-border-accent px-2.5 py-1 rounded-[4px]">
              {run.rotationStyle === "winner_stays" ? "Winner stays" : "Stacking - winners first, pairs kept"}
            </span>
          ) : undefined
        }
      />

      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 flex flex-col gap-4 md:px-6 lg:contents">
        <div className="contents lg:flex lg:flex-col lg:gap-4 lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:px-8 lg:py-6 xl:px-10 custom-scrollbar">
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:w-full lg:max-w-[860px] lg:mx-auto">
          <SideCard
            label="Side A"
            side="A"
            ids={sideA}
            names={names}
            selectedId={selected?.entryId ?? null}
            armed={!!selected}
            draggingId={draggingId}
            overKey={overKey}
            flash={flash}
            onTap={onTapSlot}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          />
          <SideCard
            label="Side B"
            side="B"
            ids={sideB}
            names={names}
            selectedId={selected?.entryId ?? null}
            armed={!!selected}
            draggingId={draggingId}
            overKey={overKey}
            flash={flash}
            onTap={onTapSlot}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          />
        </div>

        <div className="flex flex-col gap-2 -mt-1 md:flex-row md:items-center md:gap-4 lg:w-full lg:max-w-[860px] lg:mx-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={handleScramble}
            disabled={count < 2}
            aria-label="Scramble players"
            className="w-full min-h-[44px] gap-2 md:w-auto md:px-6"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            Scramble
          </Button>
          <p className="font-body text-[12px] text-text-muted text-center md:text-left md:text-[13px]">
            Tap players, or drag by the ⋮⋮ handle
          </p>
        </div>

        {selected && (
          <div className="rounded-md border border-border-accent bg-accent-glow px-3 py-2 flex items-center gap-2 lg:w-full lg:max-w-[860px] lg:mx-auto">
            <span className="font-display text-[12px] font-bold uppercase tracking-[0.06em] text-accent flex-1 truncate">
              {selectedName ?? "Player"} selected. Tap a slot or player.
            </span>
            {selected.side !== "pool" && (
              <button
                type="button"
                onClick={() => remove(selected.entryId)}
                className="min-h-[44px] px-3 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-text-secondary active:text-text-primary"
              >
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={() => select(null)}
              className="min-h-[44px] px-3 font-display text-[12px] font-bold uppercase tracking-[0.08em] text-text-muted active:text-text-primary"
            >
              Cancel
            </button>
          </div>
        )}
        </div>

        <div className="contents lg:flex lg:flex-col lg:col-start-2 lg:row-start-2 lg:row-span-2 lg:min-h-0 lg:border-l lg:border-border lg:p-5 xl:p-6">
        <div
          onDragOver={(e) => handleDragOver(e, POOL_KEY)}
          onDragLeave={(e) => handleDragLeave(e, POOL_KEY)}
          onDrop={(e) => handleDrop(e, { side: "pool", entryId: null })}
          className={cn(
            "flex flex-col gap-2 rounded-md border border-transparent transition-colors md:grid md:grid-cols-2 md:content-start lg:grid-cols-1 lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar",
            overKey === POOL_KEY && draggingId && "border-border-accent bg-accent-glow",
          )}
        >
          <div className="flex items-center justify-between md:col-span-2 lg:col-span-1 lg:sticky lg:top-0 lg:z-10 lg:bg-bg lg:pb-1">
            <span className={LABEL}>Waiting</span>
            <span className={LABEL}>{pool.length}</span>
          </div>
          {pool.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-4 py-4 text-center font-body text-[13px] text-text-muted md:col-span-2 lg:col-span-1">
              No one else is waiting
            </div>
          ) : (
            pool.map((e) => {
              const isSelected = selected?.entryId === e.id;
              return (
                <div
                  key={e.id}
                  className={cn(
                    "flex items-stretch gap-1 transition-[opacity,transform]",
                    draggingId === e.id && DRAGGING,
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onTapPool(e.id)}
                    className={cn(
                      "min-h-[48px] min-w-0 flex-1 rounded-md border px-3 flex items-center gap-3 text-left transition-[color,background-color,border-color,transform] active:scale-[0.99] 2xl:min-h-[52px]",
                      isSelected
                        ? "border-border-accent bg-accent-glow text-accent"
                        : "border-border bg-bg-surface text-text-primary",
                    )}
                  >
                    <span className="font-display text-[14px] font-extrabold uppercase tracking-[0.03em] flex-1 truncate md:text-[15px] 2xl:text-[16px]">
                      {e.displayName}
                    </span>
                    <span className="font-display text-[11px] font-semibold tracking-[0.06em] text-text-muted flex-shrink-0">
                      {e.gamesPlayed} {e.gamesPlayed === 1 ? "game" : "games"}
                    </span>
                  </button>
                  <div
                    draggable
                    aria-hidden="true"
                    onDragStart={(ev) => {
                      const row = ev.currentTarget.parentElement;
                      if (row) ev.dataTransfer.setDragImage(row, 24, 24);
                      handleDragStart(ev, e.id);
                    }}
                    onDragEnd={handleDragEnd}
                    className={cn(
                      DRAGGABLE,
                      "w-[44px] min-h-[48px] flex-shrink-0 rounded-md flex items-center justify-center text-text-muted cursor-grab active:text-text-primary",
                    )}
                  >
                    <GripVertical className="h-5 w-5" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleAdd} className="flex flex-col gap-2 md:max-w-[560px] lg:max-w-none lg:flex-shrink-0 lg:pt-4 lg:mt-4 lg:border-t lg:border-border">
          <span className={LABEL}>Add player</span>
          <div className="flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Player name"
              maxLength={40}
              autoComplete="off"
              className="flex-1 min-w-0 min-h-[48px] rounded-md border border-border bg-bg-surface px-3 font-body text-[15px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-accent"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!newName.trim() || addMutation.isPending}
              className="min-h-[48px] px-4"
            >
              {addMutation.isPending ? "Adding…" : "Add"}
            </Button>
          </div>
          {addError && (
            <p className="font-display text-[12px] font-bold tracking-[0.04em] text-warning animate-fade-in">
              {addError}
            </p>
          )}
        </form>
        </div>
      </div>

      <div className="px-4 py-4 border-t border-border flex flex-col gap-2 md:sticky md:bottom-0 md:z-10 md:bg-bg md:px-6 lg:col-start-1 lg:row-start-3 lg:px-8 xl:px-10">
        {formError && (
          <p className="font-display text-[12px] font-bold tracking-[0.04em] text-warning text-center animate-fade-in lg:w-full lg:max-w-[860px] lg:self-center">
            {formError}
          </p>
        )}
        <Button
          variant="primary"
          size="lg"
          onClick={handleStart}
          disabled={!canStart || startMutation.isPending}
          className="w-full min-h-[52px] lg:max-w-[860px] lg:self-center"
        >
          {startLabel}
        </Button>
      </div>
    </div>
  );
}

interface SideCardProps {
  label: string;
  side: Exclude<SlotSide, "pool">;
  ids: string[];
  names: Map<string, string>;
  selectedId: string | null;
  armed: boolean;
  draggingId: string | null;
  overKey: string | null;
  flash: boolean;
  onTap: (side: "A" | "B", entryId: string | null) => void;
  onDragStart: (e: DragEvent<HTMLElement>, entryId: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLElement>, key: string) => void;
  onDragLeave: (e: DragEvent<HTMLElement>, key: string) => void;
  onDrop: (e: DragEvent<HTMLElement>, target: SlotTarget) => void;
}

function SideCard({
  label,
  side,
  ids,
  names,
  selectedId,
  armed,
  draggingId,
  overKey,
  flash,
  onTap,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}: SideCardProps) {
  return (
    <div
      className={cn(
        "rounded-md border border-border bg-bg-surface p-3 flex flex-col gap-2 transition-[transform,box-shadow]",
        flash && "ring-2 ring-border-accent motion-safe:scale-[1.03]",
      )}
    >
      <span className={LABEL}>{label}</span>
      {Array.from({ length: MAX_PER_SIDE }).map((_, i) => {
        const entryId = ids[i] ?? null;
        const isSelected = entryId !== null && entryId === selectedId;
        const key = `${side}:${i}`;
        const isOver = overKey === key && draggingId !== null;
        const slotName = entryId ? names.get(entryId) ?? "Player" : "empty";
        return (
          <div
            key={i}
            draggable={entryId !== null}
            onDragStart={entryId ? (e) => onDragStart(e, entryId) : undefined}
            onDragEnd={entryId ? onDragEnd : undefined}
            onDragOver={(e) => onDragOver(e, key)}
            onDragLeave={(e) => onDragLeave(e, key)}
            onDrop={(e) => onDrop(e, { side, entryId })}
            className={cn(DRAGGABLE, entryId !== null && entryId === draggingId && DRAGGING)}
          >
            <button
              type="button"
              onClick={() => onTap(side, entryId)}
              disabled={entryId === null && !armed}
              aria-label={`Side ${side} slot ${i + 1}: ${slotName}`}
              className={cn(
                "min-h-[56px] w-full rounded-md border px-3 flex items-center text-left transition-[color,background-color,border-color,transform] active:scale-[0.98] disabled:pointer-events-none md:min-h-[64px]",
                isOver
                  ? "border-border-accent bg-accent-glow"
                  : isSelected
                    ? "border-border-accent bg-accent-glow text-accent"
                    : entryId
                      ? "border-border bg-bg-hover text-text-primary"
                      : cn(
                          "border-dashed border-border text-text-muted",
                          armed && "border-border-accent",
                        ),
              )}
            >
              <span
                className={cn(
                  "truncate",
                  entryId
                    ? "font-display text-[14px] font-extrabold uppercase tracking-[0.03em] md:text-[16px]"
                    : "font-body text-[13px] md:text-[14px]",
                )}
              >
                {entryId ? names.get(entryId) ?? "Player" : "Empty"}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
