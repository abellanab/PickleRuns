import type { MouseEventHandler, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type RailNavItem = {
  href: string;
  label: string;
  active: boolean;
  icon: ReactNode;
  onClick?: () => void;
};

const RAIL_ITEM_CLASS =
  "relative flex min-h-[56px] flex-shrink-0 flex-col items-center justify-center gap-[3px] transition-[color,background-color,transform] duration-fast ease-out-soft active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent xl:flex-row xl:justify-start xl:gap-3 xl:px-5";

const RAIL_ITEM_IDLE_CLASS = "text-text-muted hover:bg-bg-hover hover:text-text-secondary";

const RAIL_LABEL_CLASS =
  "font-display text-[10px] font-bold uppercase tracking-[0.1em] xl:text-[13px]";

export function RailFrame({ children }: { children: ReactNode }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--rail-w)] flex-col overflow-y-auto border-r border-border bg-bg-raised pl-[env(safe-area-inset-left)] md:flex">
      {children}
    </aside>
  );
}

export function RailLogo({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="PickleRuns home"
      className="flex h-[72px] flex-shrink-0 items-center justify-center transition-transform duration-fast ease-out-soft active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent xl:justify-start xl:px-5"
    >
      <span className="grid h-10 w-10 place-items-center rounded-[7px] bg-accent">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" aria-hidden="true" className="h-[67%] w-[67%]" />
      </span>
    </Link>
  );
}

export function RailLink({ href, label, active, icon, onClick }: RailNavItem) {
  return (
    <Link
      href={href}
      onClick={onClick}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        RAIL_ITEM_CLASS,
        active
          ? "bg-accent-glow text-accent before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-sm before:bg-accent"
          : RAIL_ITEM_IDLE_CLASS
      )}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      {icon}
      <span className={RAIL_LABEL_CLASS}>{label}</span>
    </Link>
  );
}

type RailButtonProps = {
  label: string;
  icon: ReactNode;
  onClick: MouseEventHandler<HTMLButtonElement>;
};

export function RailButton({ label, icon, onClick }: RailButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={cn(RAIL_ITEM_CLASS, RAIL_ITEM_IDLE_CLASS)}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      {icon}
      <span className={RAIL_LABEL_CLASS}>{label}</span>
    </button>
  );
}

export function RailNav({ label, items }: { label: string; items: RailNavItem[] }) {
  return (
    <nav aria-label={label} className="flex flex-col">
      {items.map((item) => (
        <RailLink key={item.label} {...item} />
      ))}
    </nav>
  );
}
