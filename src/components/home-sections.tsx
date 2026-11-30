"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  History,
  ListOrdered,
  Mail,
  Palette,
  QrCode,
  RotateCw,
  Trophy,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { COURT_COLORS } from "@/lib/court-colors";

const SECTION_HEADING =
  "mt-4 font-display text-[34px] font-black uppercase leading-[0.95] tracking-[-0.01em] text-text-primary lg:text-[46px] xl:text-[52px]";
const CONTAINER = "mx-auto max-w-6xl 2xl:max-w-7xl 3xl:max-w-[1440px]";

// Sections below the fold reveal as they scroll into view — one observer each, fired once.
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none",
        // transform-none (not translate-y-0) so a revealed wrapper keeps no transform and cannot trap fixed children
        shown ? "opacity-100 transform-none" : "opacity-0 translate-y-8",
        className,
      )}
      style={{ transitionDelay: shown ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}

export function SectionLabel({ n, label, tone = "muted" }: { n: string; label: string; tone?: "muted" | "dark" }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn("font-display text-[12px] font-black tracking-[0.18em]", tone === "dark" ? "text-bg" : "text-accent")}>
        {n}
      </span>
      <span className={cn("w-5 h-px", tone === "dark" ? "bg-bg/40" : "bg-border")} />
      <span
        className={cn(
          "font-display text-[11px] font-bold tracking-[0.2em] uppercase",
          tone === "dark" ? "text-bg/70" : "text-text-muted",
        )}
      >
        {label}
      </span>
    </div>
  );
}

/* ───────────────────────── GAME MODES ───────────────────────── */

function ScoreOnlyVisual() {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Court 1</span>
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Tap a side</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col items-center rounded-lg border border-border-accent bg-accent-glow px-2 py-3">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-text-primary">Side A</span>
          <span className="font-display text-[52px] font-black leading-none tabular-nums text-accent">7</span>
        </div>
        <div className="flex flex-col items-center rounded-lg border border-border bg-bg-raised px-2 py-3">
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-text-secondary">Side B</span>
          <span className="font-display text-[52px] font-black leading-none tabular-nums text-text-secondary">4</span>
        </div>
      </div>
    </div>
  );
}

function Avatar({ tag, tone = "muted" }: { tag: string; tone?: "accent" | "muted" }) {
  return (
    <span
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-full border font-display text-[11px] font-extrabold tracking-[0.03em]",
        tone === "accent" ? "border-border-accent bg-bg-hover text-accent" : "border-border bg-bg-raised text-text-secondary",
      )}
    >
      {tag}
    </span>
  );
}

function QueueOnlyVisual() {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Next up</span>
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">Court 1</span>
      </div>
      <div className="flex items-center justify-center gap-2 rounded-lg border border-border-accent bg-accent-glow px-3 py-2.5">
        <div className="flex gap-1">
          <Avatar tag="JR" tone="accent" />
          <Avatar tag="MV" tone="accent" />
        </div>
        <span className="font-display text-[13px] font-black uppercase tracking-[0.14em] text-text-muted">vs</span>
        <div className="flex gap-1">
          <Avatar tag="TK" tone="accent" />
          <Avatar tag="DS" tone="accent" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {[
          { pos: "5", name: "Dana" },
          { pos: "6", name: "Miguel" },
        ].map(({ pos, name }) => (
          <div key={pos} className="flex items-center gap-2.5 rounded-md border border-border bg-bg-raised px-2.5 py-1.5">
            <span className="w-3 font-display text-[12px] font-black tabular-nums text-text-muted">{pos}</span>
            <span className="font-display text-[13px] font-bold uppercase tracking-[0.06em] text-text-secondary">{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScoreQueueVisual() {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Court 2</span>
        <span className="flex items-center gap-1.5 rounded-full border border-success-border bg-success-glow px-2 py-0.5">
          <span className="h-1.5 w-1.5 animate-live-pulse rounded-full bg-success" />
          <span className="font-display text-[10px] font-black uppercase tracking-[0.16em] text-success">Live</span>
        </span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border-accent bg-accent-glow px-3.5 py-2">
        <span className="font-display text-[14px] font-extrabold uppercase tracking-[0.04em] text-text-primary">Side A</span>
        <span className="font-display text-[34px] font-black leading-none tabular-nums text-accent">11</span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border bg-bg-raised px-3.5 py-2">
        <span className="font-display text-[14px] font-extrabold uppercase tracking-[0.04em] text-text-secondary">Side B</span>
        <span className="font-display text-[34px] font-black leading-none tabular-nums text-text-secondary">9</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-bg-raised px-2.5 py-1">
          <RotateCw className="h-3 w-3 text-accent" />
          <span className="font-display text-[11px] font-extrabold uppercase tracking-[0.1em] text-text-primary">Queue rotated</span>
        </span>
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">+5 waiting</span>
      </div>
    </div>
  );
}

type ModeCard = {
  id: string;
  name: string;
  bestFor: string;
  points: readonly string[];
  Visual: () => React.JSX.Element;
  highlight?: boolean;
};

const MODES: readonly ModeCard[] = [
  {
    id: "score",
    name: "Score only",
    bestFor: "Best when you just want a big, shared scoreboard.",
    points: [
      "Tap a side's panel to add a point",
      "No players and no queue to manage",
      "One tap starts a match on a court",
      "Everyone sees the score live",
    ],
    Visual: ScoreOnlyVisual,
  },
  {
    id: "queue",
    name: "Queue only",
    bestFor: "Best when you keep score yourselves and need fair turns.",
    points: [
      "A fair queue and court rotation",
      "No points to track",
      "You end each match and pick the winning side",
      "The queue rotates correctly every time",
    ],
    Visual: QueueOnlyVisual,
  },
  {
    id: "both",
    name: "Score + Queue",
    bestFor: "Best for full pickup sessions that run themselves.",
    points: [
      "Tap-to-score and the queue together",
      "Matches end automatically at the target score",
      "The queue rotates on its own",
      "Players see live scores and their place in line",
    ],
    Visual: ScoreQueueVisual,
    highlight: true,
  },
];

export function ModesSection() {
  return (
    <section id="modes" className="scroll-mt-20 bg-bg px-5 py-16 lg:px-10 lg:py-24">
      <div className={CONTAINER}>
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <SectionLabel n="02" label="Game modes" />
            <h2 className={SECTION_HEADING}>
              Pick how<br />you play
            </h2>
          </div>
          <p className="max-w-[24rem] font-body text-[15px] leading-[1.55] text-text-secondary lg:text-[16px]">
            Choose a mode for each run. Whichever you pick, it syncs live to every phone at the court.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:mt-12 lg:grid-cols-3 3xl:gap-6">
          {MODES.map(({ id, name, bestFor, points, Visual, highlight }, i) => (
            <Reveal key={id} delay={i * 80} className="h-full">
              <article
                className={cn(
                  "flex h-full flex-col rounded-2xl border bg-bg-raised p-5 xl:p-6",
                  highlight ? "border-border-accent shadow-[0_0_44px_-14px_rgba(198,255,26,0.4)]" : "border-border",
                )}
              >
                <div
                  aria-hidden="true"
                  className="flex h-[184px] flex-col justify-center rounded-xl border border-border bg-bg-surface p-3.5"
                >
                  <Visual />
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="font-display text-[26px] font-black uppercase leading-none tracking-[0.01em] text-text-primary xl:text-[30px]">
                    {name}
                  </h3>
                  {highlight && (
                    <span className="rounded-full bg-accent px-2.5 py-1 font-display text-[10px] font-black uppercase tracking-[0.16em] text-bg">
                      Everything in one
                    </span>
                  )}
                </div>
                <p className="mt-2 font-body text-[14px] leading-[1.5] text-text-secondary xl:text-[15px]">{bestFor}</p>

                <ul className="mt-5 flex flex-col gap-2.5">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-accent" />
                      <span className="font-body text-[14px] leading-[1.45] text-text-primary xl:text-[15px]">{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-8 lg:mt-10">
          <h3 className="font-display text-[12px] font-bold uppercase tracking-[0.2em] text-text-muted">Works with every mode</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {["Play to 11 or 15", "Win by 2", "Up to 8 courts"].map((chip) => (
              <li key={chip} className={CHIP}>
                {chip}
              </li>
            ))}
            <li className={CHIP}>
              <span aria-hidden="true" className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                {COURT_COLORS.map((c) => (
                  <span key={c.value} className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.value }} />
                ))}
              </span>
              Colored courts
            </li>
            <li className={CHIP}>
              Stacking or Winner stays
              <span className="rounded-full bg-accent-glow px-2 py-0.5 text-[10px] font-black tracking-[0.12em] text-accent">
                Queue modes
              </span>
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

const CHIP =
  "inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-bg-raised px-3.5 py-1.5 font-display text-[12px] font-bold uppercase tracking-[0.1em] text-text-secondary";

/* ───────────────────────── HOW IT WORKS ───────────────────────── */

type Step = { title: string; body: string };
type TrackId = "hosts" | "players";

const TRACKS: readonly { id: TrackId; label: string; steps: readonly Step[] }[] = [
  {
    id: "hosts",
    label: "For hosts",
    steps: [
      {
        title: "Create a run",
        body: "Pick a mode, set your courts and their colors, and choose the target score: 11 or 15, with an optional win by 2.",
      },
      {
        title: "Share the code",
        body: "Give players the run code. They join from their own phone with just a name, no account needed.",
      },
      {
        title: "Manage courts and queue",
        body: "Accept the suggested next four for a court or swap players yourself. Drag to reorder the queue, add players, mark them out or remove them.",
      },
      {
        title: "Score or pick winners",
        body: "Tap a side's panel to score, or pick the winning side when a match ends. In queue modes the queue rotates for you.",
      },
      {
        title: "End the run",
        body: "Collect court fees with the payment QR, end the run and see the results. Every run is kept in your history.",
      },
    ],
  },
  {
    id: "players",
    label: "For players",
    steps: [
      {
        title: "Get the code",
        body: "Ask your host for the run code and enter it at the top of this page.",
      },
      {
        title: "Join with a name",
        body: "That's all it takes. No account and no signup.",
      },
      {
        title: "Watch your spot",
        body: "See your place in the queue, live scores and which court each match is on. Spectators can follow along too.",
      },
      {
        title: "Get called to a court",
        body: "When your group is up, your phone shows which court you're on. Head over.",
      },
      {
        title: "Play",
        body: "Scores update live on every phone. When the match ends, the queue rotates and the next group steps up.",
      },
    ],
  },
];

// Rows are laid out for 5 steps: a 2-column grid at md, then 3 + 2 on a 6-column grid at lg.
// A step draws a connector to the next one only when that next step sits in the same row.
function connectorClasses(index: number, total: number): string {
  const last = index === total - 1;
  const lgSameRow = index === 0 || index === 1 || index === 3;
  const mdSameRow = index % 2 === 0;
  return cn(
    "my-2 w-px flex-1 bg-border md:my-0 md:ml-3 md:mr-3 md:h-px md:w-auto",
    last ? "hidden" : mdSameRow ? "md:block" : "md:hidden",
    !last && (lgSameRow ? "lg:block" : "lg:hidden"),
  );
}

function StepItem({ step, index, total }: { step: Step; index: number; total: number }) {
  const n = String(index + 1).padStart(2, "0");
  return (
    <li className={cn("flex gap-5 md:flex-col md:gap-0", index < 3 ? "lg:col-span-2" : "lg:col-span-3")}>
      <div className="flex flex-col items-center md:w-full md:flex-row">
        <span
          aria-hidden="true"
          className={cn(
            "font-display text-[44px] font-black leading-none tabular-nums text-accent/25",
            "md:grid md:h-11 md:w-11 md:shrink-0 md:place-items-center md:rounded-full md:border md:border-border-accent md:bg-bg md:text-[15px] md:text-accent",
          )}
        >
          {n}
        </span>
        <span aria-hidden="true" className={connectorClasses(index, total)} />
      </div>
      <div className="flex flex-col gap-1.5 pt-2 md:mt-6 md:gap-0 md:pr-6 md:pt-0 lg:pr-10">
        <h3 className="font-display text-[19px] font-extrabold uppercase leading-none tracking-[0.02em] text-text-primary md:text-[22px]">
          <span className="sr-only">Step {index + 1}: </span>
          {step.title}
        </h3>
        <p className="max-w-[20rem] font-body text-[13.5px] leading-[1.5] text-text-secondary md:mt-2.5 md:max-w-[24rem] md:text-[15px] md:leading-[1.55]">
          {step.body}
        </p>
      </div>
    </li>
  );
}

export function HowItWorksSection() {
  const [track, setTrack] = useState<TrackId>("hosts");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = TRACKS.length - 1;
    let next: number;
    switch (e.key) {
      case "ArrowRight":
        next = index === last ? 0 : index + 1;
        break;
      case "ArrowLeft":
        next = index === 0 ? last : index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    e.preventDefault();
    setTrack(TRACKS[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <section id="how" className="scroll-mt-20 bg-bg-surface px-5 py-16 lg:px-10 lg:py-24">
      <div className={CONTAINER}>
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <SectionLabel n="03" label="How it works" />
            <h2 className={SECTION_HEADING}>
              Hosts run it.<br />Players just join.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Choose a guide"
            className="flex w-full gap-1 rounded-lg border border-border bg-bg-raised p-1 md:w-auto"
          >
            {TRACKS.map(({ id, label }, i) => {
              const selected = id === track;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  id={`how-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`how-panel-${id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTrack(id)}
                  onKeyDown={(e) => onTabKeyDown(e, i)}
                  className={cn(
                    "min-h-11 flex-1 rounded-md px-5 font-display text-[14px] font-extrabold uppercase tracking-[0.1em] md:flex-none md:px-7",
                    "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    selected ? "bg-accent text-bg" : "text-text-secondary md:hover:text-text-primary",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Reveal>

        <div className="mt-10 md:mt-14 lg:mt-16">
          {TRACKS.map(({ id, steps }) => (
            <div
              key={id}
              role="tabpanel"
              id={`how-panel-${id}`}
              aria-labelledby={`how-tab-${id}`}
              hidden={id !== track}
              tabIndex={0}
              className="animate-fade-in rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ol className="grid grid-cols-1 gap-y-9 md:grid-cols-2 md:gap-y-12 lg:grid-cols-6">
                {steps.map((step, i) => (
                  <StepItem key={step.title} step={step} index={i} total={steps.length} />
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── FOR HOSTS ───────────────────────── */

const HOST_CAPABILITIES: readonly { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Palette,
    title: "Courts & colors",
    body: "Run up to 8 courts, each with its own outline color so players spot theirs fast.",
  },
  {
    icon: ListOrdered,
    title: "Queue control",
    body: "Drag to reorder, add players, mark them out or remove them. Accept the suggested four or swap anyone.",
  },
  {
    icon: Trophy,
    title: "Scoring or winner picks",
    body: "Tap a side to score, or pick the winner when a match ends. Play to 11 or 15, with an optional win by 2.",
  },
  {
    icon: QrCode,
    title: "Payment QR",
    body: "Show your payment QR and track court-fee payments right inside the run.",
  },
  {
    icon: History,
    title: "Results & history",
    body: "End the run to see the results. Every run and its results stay in your history.",
  },
  {
    icon: Zap,
    title: "Free & instant",
    body: "Becoming a host costs nothing and takes a moment. Just create an account.",
  },
];

const PARTNER_MAILTO =
  "mailto:support@pickleruns.website?subject=PickleRuns%20%E2%80%94%20League%20%2F%20Tournament%20interest&body=Hi%20PickleRuns%20team%2C%0D%0A%0D%0AWe%20are%20interested%20in%20running%20a%20league%20or%20tournament%20on%20PickleRuns.%20Here%27s%20a%20bit%20about%20us%3A%0D%0A";

export function HostSection({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="host" className="relative scroll-mt-20 overflow-hidden bg-accent px-5 py-16 lg:px-10 lg:py-24">
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-64 w-64 rounded-full bg-bg/[0.07] blur-[60px]" />
      <div className="pointer-events-none absolute -top-20 right-10 h-72 w-72 rounded-full bg-bg/[0.05] blur-[80px]" />
      <div className={cn("relative flex flex-col gap-12 lg:gap-14", CONTAINER)}>
        <Reveal className="flex flex-col gap-10 md:flex-row md:items-stretch md:justify-between">
          {/* host lane */}
          <div className="flex max-w-[34rem] flex-col">
            <SectionLabel n="04" label="For hosts" tone="dark" />
            <h2 className="mt-4 font-display text-[40px] font-black uppercase leading-[0.85] tracking-[-0.015em] text-bg md:text-[52px] lg:text-[64px] xl:text-[72px] 3xl:text-[80px]">
              Run your<br />own court
            </h2>
            <p className="mt-5 max-w-[26rem] font-body text-[15px] font-medium leading-[1.5] text-bg/75 lg:text-[17px]">
              Signing up is free and open to everyone — players don&apos;t even need an account to join a run. Want to run
              your own court? Hosting is free and instant.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 md:mt-auto md:pt-7">
              <Link
                href={signedIn ? "/dashboard?intent=host" : "/signup?intent=host"}
                className={cn(
                  "flex h-14 w-full items-center justify-center gap-2.5 rounded-md bg-bg text-accent sm:w-auto sm:min-w-[15rem] sm:self-start",
                  "font-display text-[16px] font-extrabold uppercase tracking-[0.1em]",
                  "transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:-translate-y-px active:scale-[0.98]",
                )}
              >
                Become a Host
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* premium / partnership lane */}
          <div className="flex w-full flex-col rounded-2xl border border-bg/15 bg-bg p-6 shadow-xl shadow-black/10 md:w-[20rem] md:shrink-0 lg:w-[23rem] lg:p-7">
            <span className="w-fit rounded-full border border-border-accent bg-accent-glow px-2.5 py-1 font-display text-[10px] font-black uppercase tracking-[0.16em] text-accent">
              Coming soon · early access
            </span>
            <h3 className="mt-4 font-display text-[24px] font-extrabold uppercase leading-[0.95] tracking-[-0.01em] text-text-primary lg:text-[27px]">
              Running a league or tournament?
            </h3>
            <p className="mt-3 font-body text-[14px] leading-[1.55] text-text-secondary lg:text-[15px]">
              Brackets, standings, and a full digital committee scorebook — fouls, timeouts, points, all of it. The
              premium tournament system is in the works.
            </p>
            <a
              href={PARTNER_MAILTO}
              className={cn(
                "mt-6 flex h-14 items-center justify-center gap-2.5 rounded-md border border-border-accent text-accent md:mt-auto",
                "font-display text-[15px] font-extrabold uppercase tracking-[0.1em]",
                "transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:bg-accent-glow hover:-translate-y-px active:scale-[0.98]",
              )}
            >
              <Mail className="h-4 w-4" />
              Partner With Us
            </a>
          </div>
        </Reveal>

        <Reveal>
          <h3 className="font-display text-[28px] font-black uppercase leading-none tracking-[-0.005em] text-bg lg:text-[34px]">
            What hosts control
          </h3>
          <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 3xl:gap-4">
            {HOST_CAPABILITIES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4 rounded-xl border border-bg/15 bg-bg p-5 shadow-lg shadow-black/10">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-border-accent bg-accent-glow">
                  <Icon aria-hidden="true" className="h-5 w-5 text-accent" />
                </span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <h4 className="font-display text-[18px] font-extrabold uppercase leading-[1.05] tracking-[0.02em] text-text-primary">
                    {title}
                  </h4>
                  <p className="font-body text-[14px] leading-[1.5] text-text-secondary">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        <p className="font-body text-[13px] font-medium text-bg/65">
          Just here to play? Ask your host for the run code — no signup required.
        </p>
      </div>
    </section>
  );
}
