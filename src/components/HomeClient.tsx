"use client";

import Link from "next/link";
import { Zap, RotateCw, Users, History, ArrowDown, MessageSquare } from "lucide-react";
import { cn, deriveInitials } from "@/lib/utils";
import { useFeedbackStore } from "@/stores/feedback.store";
import JoinByCodeForm from "@/components/ui/JoinByCodeForm";
import { HeroBoard } from "@/components/ui/hero-board";
import { HostSection, HowItWorksSection, ModesSection, Reveal, SectionLabel } from "@/components/home-sections";

type InitialUser = {
  id: string;
  email: string;
  metadata: Record<string, unknown> | undefined;
} | null;

export type HomeClientProps = {
  initialUser: InitialUser;
};

const FEATURES = [
  { icon: Zap, title: "Live Scoring", body: "Real-time score, synced to every phone on the court." },
  { icon: RotateCw, title: "Queue Rotation", body: "Stacking or winner-stays rotation — the next four step onto the court." },
  { icon: Users, title: "Doubles Pairing", body: "Doubles pairs set in a single tap." },
  { icon: History, title: "Run History", body: "Every game and result, saved." },
] as const;

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#modes", label: "Modes" },
  { href: "#how", label: "How it works" },
  { href: "#host", label: "For hosts" },
] as const;

const MARQUEE = [
  "Live Scoring",
  "Queue Rotation",
  "Doubles Pairing",
  "Run History",
  "Paddle Stacking",
  "Synced Courtside",
] as const;

// PickleRuns logo mark — accent chip with a pickleball glyph (source: /public/logo.svg).
function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid place-items-center rounded-[7px] bg-accent", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" aria-hidden="true" className="h-[67%] w-[67%]" />
    </span>
  );
}

export default function HomeClient({ initialUser }: HomeClientProps) {
  const signedIn = initialUser !== null;
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  const initials = signedIn ? deriveInitials(initialUser.metadata, initialUser.email) : "";

  return (
    <div className="relative z-[1] min-h-[100dvh] w-full animate-fade-in">

      {/* ───────── HEADER ───────── */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 lg:px-10 2xl:max-w-7xl 3xl:max-w-[1440px]">
          <Link href="/" aria-label="PickleRuns home" className="flex items-center">
            <LogoMark className="h-9 w-9" />
          </Link>

          <nav className="hidden items-center gap-9 md:flex">
            {NAV_LINKS.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                className="font-display text-[13px] font-bold uppercase tracking-[0.12em] text-text-secondary transition-colors hover:text-text-primary"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {signedIn ? (
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5 rounded-full border border-border-accent bg-bg-hover py-1 pl-3.5 pr-1 transition-colors hover:bg-bg-surface"
              >
                <span className="hidden font-display text-[12px] font-bold uppercase tracking-[0.1em] text-text-secondary sm:inline">
                  Dashboard
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent font-display text-[12px] font-extrabold tracking-[0.03em] text-bg">
                  {initials}
                </span>
              </Link>
            ) : (
              <Link
                href="/signup"
                className="rounded-md bg-accent px-5 py-2.5 font-display text-[13px] font-extrabold uppercase tracking-[0.08em] text-bg transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:-translate-y-px hover:shadow-[0_0_24px_-6px_rgba(198, 255, 26,0.5)]"
              >
                Get started
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ───────── HERO ───────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-bg-raised to-bg">
        <div className="pointer-events-none absolute -top-28 right-0 h-96 w-96 rounded-full bg-accent/[0.10] blur-[120px]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border to-transparent" />

        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-5 pb-16 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-10 lg:pb-24 lg:pt-20 2xl:max-w-7xl 3xl:max-w-[1440px] 3xl:pb-32 3xl:pt-28">
          {/* LEFT — copy + join form */}
          <div className="flex flex-col">
            <span className="animate-fade-up font-display text-[11px] font-bold uppercase tracking-[0.22em] text-text-muted">
              Run your game
            </span>

            <h1
              className="animate-fade-up mt-5 font-display text-[64px] font-black uppercase leading-[0.82] tracking-[-0.025em] text-text-primary sm:text-[88px] lg:text-[104px] xl:text-[112px] 2xl:text-[120px] 3xl:text-[144px]"
              style={{ animationDelay: "0.05s" }}
            >
              Pickle
              <br />
              Runs
            </h1>
            <div className="animate-fade-up mt-5 h-1 w-14 rounded-sm bg-accent" style={{ animationDelay: "0.1s" }} />

            <p
              className="animate-fade-up mt-6 max-w-[30rem] font-body text-[16px] leading-[1.55] text-text-secondary lg:text-[18px] xl:max-w-[34rem] xl:text-[19px]"
              style={{ animationDelay: "0.15s" }}
            >
              Pickup pickleball, organized. Live score, courts, and paddle queue —
              <span className="text-text-primary"> synced to every phone at the court.</span>
            </p>

            {/* JOIN-CODE FORM */}
            <div className="animate-fade-up mt-9 flex max-w-[30rem] flex-col gap-2 xl:max-w-[34rem]" style={{ animationDelay: "0.22s" }}>
              <span className="pl-[2px] font-display text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Have a code? Jump in
              </span>
              <JoinByCodeForm />
            </div>

            <a
              href="#features"
              className="animate-fade-up mt-12 flex w-fit items-center gap-2 text-text-muted transition-colors hover:text-text-secondary"
              style={{ animationDelay: "0.3s" }}
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span className="font-display text-[10px] font-bold uppercase tracking-[0.22em]">See how it works</span>
            </a>
          </div>

          {/* RIGHT — product visual (desktop) */}
          <div
            className="animate-fade-up hidden justify-center md:flex lg:justify-end"
            style={{ animationDelay: "0.2s" }}
          >
            <HeroBoard />
          </div>
        </div>
      </section>

      {/* ───────── MARQUEE STRIP ───────── */}
      {/* Two identical groups, each min-w-full, animating in lockstep to -100% — always fills the strip, no gap at any width. */}
      <div className="flex overflow-hidden border-y border-border bg-accent">
        {[0, 1].map((group) => (
          <div
            key={group}
            aria-hidden={group === 1}
            className="flex min-w-full shrink-0 animate-marquee items-center justify-around py-3"
          >
            {[...MARQUEE, ...MARQUEE].map((word, i) => (
              <span key={i} className="flex items-center whitespace-nowrap">
                <span className="font-display text-[15px] font-black uppercase tracking-[0.14em] text-bg">{word}</span>
                <span className="mx-6 h-1.5 w-1.5 rounded-full bg-bg/60" />
              </span>
            ))}
          </div>
        ))}
      </div>

      {/* ───────── FEATURES ───────── */}
      <section id="features" className="scroll-mt-20 bg-bg-surface px-5 py-16 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-6xl 2xl:max-w-7xl 3xl:max-w-[1440px]">
          <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <SectionLabel n="01" label="What you get" />
              <h2 className="mt-4 font-display text-[34px] font-black uppercase leading-[0.95] tracking-[-0.01em] text-text-primary lg:text-[46px] xl:text-[52px]">
                Everything to<br />run the court
              </h2>
            </div>
            <p className="max-w-[24rem] font-body text-[15px] leading-[1.55] text-text-secondary lg:text-[16px]">
              One host runs the game. Every player sees the same live board — no group chats, no arguing who&apos;s next.
            </p>
          </Reveal>

          <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4 3xl:gap-5">
            {FEATURES.map(({ icon: Icon, title, body }, i) => (
              <Reveal key={title} delay={i * 70}>
                <div className="group flex h-full flex-col gap-3.5 rounded-lg border border-border bg-bg-raised p-5 transition-colors hover:border-border-accent xl:p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-md border border-border-accent bg-accent-glow transition-transform group-hover:-translate-y-0.5">
                    <Icon className="h-[20px] w-[20px] text-accent" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-display text-[17px] font-extrabold uppercase leading-[1.05] tracking-[0.02em] text-text-primary">
                      {title}
                    </span>
                    <span className="font-body text-[13px] leading-[1.5] text-text-secondary xl:text-[14px]">{body}</span>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <ModesSection />

      <HowItWorksSection />

      <HostSection signedIn={signedIn} />

      {/* ───────── FOOTER ───────── */}
      <footer className="bg-bg-raised px-5 pb-8 pt-14 lg:px-10 lg:pt-16">
        <div className="mx-auto max-w-6xl 2xl:max-w-7xl 3xl:max-w-[1440px]">
          <div className="flex flex-col gap-10 md:flex-row md:justify-between">
            <div className="flex max-w-[18rem] flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <LogoMark className="h-7 w-7" />
                <span className="font-display text-[20px] font-black uppercase leading-none tracking-[0.02em] text-text-primary">
                  PickleRuns
                </span>
              </div>
              <span className="font-body text-[13px] leading-[1.5] text-text-secondary">
                Pickup pickleball, organized. Built for the court.
              </span>
              <button
                type="button"
                onClick={(e) => openFeedback(e.currentTarget)}
                className="mt-2 flex h-11 w-fit items-center gap-2 rounded-md border border-border bg-bg-surface px-4 font-display text-[13px] font-bold uppercase tracking-[0.06em] text-text-primary outline-none transition-[color,border-color,transform] hover:border-text-muted focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.97]"
              >
                <MessageSquare className="h-4 w-4 text-accent" />
                Send feedback
              </button>
            </div>

            <div className="flex gap-16">
              <div className="flex flex-col gap-3">
                <span className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">Product</span>
                {NAV_LINKS.map(({ href, label }) => (
                  <a
                    key={href}
                    href={href}
                    className="w-fit font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary transition-colors hover:text-text-primary"
                  >
                    {label}
                  </a>
                ))}
              </div>
              <div className="flex flex-col gap-3">
                <span className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">Company</span>
                <a
                  href="mailto:support@pickleruns.website"
                  className="w-fit font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary transition-colors hover:text-text-primary"
                >
                  Contact
                </a>
                <Link
                  href="/privacy"
                  className="w-fit font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary transition-colors hover:text-text-primary"
                >
                  Privacy
                </Link>
                <Link
                  href="/terms"
                  className="w-fit font-display text-[13px] font-bold uppercase tracking-[0.04em] text-text-secondary transition-colors hover:text-text-primary"
                >
                  Terms
                </Link>
              </div>
            </div>
          </div>

          <div className="my-8 h-px bg-border" />

          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between">
            <span className="font-body text-[12px] text-text-secondary">
              Built by <span className="font-semibold text-text-primary">Lysander Uy</span> &amp;{" "}
              <span className="font-semibold text-text-primary">Benedict Abellana</span>
            </span>
            <span className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
              © {new Date().getFullYear()} PickleRuns
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
