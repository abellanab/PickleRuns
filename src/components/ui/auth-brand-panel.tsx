import Link from "next/link";
import { Zap, RotateCw, History } from "lucide-react";
import { HeroBoard } from "@/components/ui/hero-board";

const POINTS = [
  { icon: Zap, label: "Live score, synced courtside" },
  { icon: RotateCw, label: "Paddle queue that rotates itself" },
  { icon: History, label: "Every game and result, saved" },
] as const;

// Brand half of the md+ auth split. Hidden below md, so the phone layout never renders it.
// Must be a direct child of a grid that places it in the first column (see login/signup pages).
export function AuthBrandPanel() {
  return (
    <aside className="relative hidden border-r border-border bg-bg-raised md:col-start-1 md:row-span-2 md:row-start-1 md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:justify-center md:self-start md:overflow-y-auto md:px-10 md:py-10 xl:px-16">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-accent/[0.08] blur-[90px]" />

      <div className="relative mx-auto flex w-full max-w-[460px] flex-col gap-8 xl:gap-10">
        <div className="flex flex-col gap-2">
          <Link
            href="/"
            className="w-fit font-display text-[32px] font-black uppercase leading-none tracking-[-0.01em] text-text-primary transition-opacity hover:opacity-70 xl:text-[40px]"
          >
            PICKLERUNS
          </Link>
          <div className="h-0.5 w-12 rounded-sm bg-accent" />
        </div>

        <div className="flex flex-col gap-3">
          <p className="font-display text-[30px] font-black uppercase leading-[0.95] tracking-[-0.01em] text-text-primary xl:text-[40px]">
            Pickup pickleball,
            <br />
            organized.
          </p>
          <p className="max-w-[26rem] font-body text-[15px] leading-[1.55] text-text-secondary">
            Live score, courts, and paddle queue
            <span className="text-text-primary"> synced to every phone at the court.</span>
          </p>
        </div>

        <div className="hidden lg:block">
          <HeroBoard />
        </div>

        <ul className="flex flex-col gap-3">
          {POINTS.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border-accent bg-accent-glow">
                <Icon className="h-4 w-4 text-accent" />
              </span>
              <span className="font-display text-[13px] font-bold uppercase tracking-[0.1em] text-text-secondary">
                {label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
