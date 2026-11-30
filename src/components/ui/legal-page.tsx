import Link from "next/link";
import { Children, isValidElement } from "react";
import type { ReactNode } from "react";

interface LegalPageProps {
  title: string;
  lastUpdated: string;
  otherHref: "/privacy" | "/terms";
  otherLabel: string;
  children: ReactNode;
}

interface LegalSectionProps {
  heading: string;
  children: ReactNode;
}

function sectionId(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function collectHeadings(children: ReactNode): string[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<LegalSectionProps>(child) && child.type === LegalSection ? [child.props.heading] : [],
  );
}

export function LegalPage({ title, lastUpdated, otherHref, otherLabel, children }: LegalPageProps) {
  const headings = collectHeadings(children);

  return (
    <div className="min-h-screen bg-bg animate-page-enter">
      <header className="border-b border-border bg-bg-raised">
        <div className="mx-auto flex max-w-3xl items-center px-5 lg:max-w-5xl lg:px-8">
          <Link
            href="/"
            className="flex min-h-[44px] items-center font-display text-[15px] font-black uppercase tracking-[0.08em] text-text-primary"
          >
            PickleRuns
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 lg:grid lg:max-w-5xl lg:grid-cols-[200px_minmax(0,68ch)] lg:gap-12 lg:px-8 lg:py-16">
        {headings.length > 0 && (
          <aside className="hidden lg:block">
            <nav aria-label="On this page" className="sticky top-8 flex flex-col gap-1">
              <span className="mb-2 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">
                On this page
              </span>
              {headings.map((heading) => (
                <a
                  key={heading}
                  href={`#${sectionId(heading)}`}
                  className="rounded-sm py-1.5 font-body text-[13px] leading-[1.35] text-text-secondary transition-colors hover:text-text-primary"
                >
                  {heading}
                </a>
              ))}
            </nav>
          </aside>
        )}
        <div className={headings.length > 0 ? "min-w-0 lg:col-start-2" : "min-w-0 lg:col-span-2"}>
          <h1 className="font-display text-[34px] font-black uppercase leading-[0.95] tracking-[-0.01em] text-text-primary lg:text-[48px]">
            {title}
          </h1>
          <p className="mt-3 font-body text-[13px] text-text-muted">Last updated: {lastUpdated}</p>
          <div className="mt-8 flex flex-col gap-8 lg:mt-10 lg:gap-10">{children}</div>
        </div>
      </main>
      <footer className="border-t border-border">
        <nav className="mx-auto flex max-w-3xl flex-wrap gap-x-6 px-5 py-4 font-body text-[14px] lg:max-w-5xl lg:px-8">
          <Link href={otherHref} className="flex min-h-[44px] items-center text-accent underline underline-offset-4">
            {otherLabel}
          </Link>
          <Link href="/" className="flex min-h-[44px] items-center text-accent underline underline-offset-4">
            Back to home
          </Link>
        </nav>
      </footer>
    </div>
  );
}

export function LegalSection({ heading, children }: LegalSectionProps) {
  return (
    <section id={sectionId(heading)} className="flex scroll-mt-8 flex-col gap-3">
      <h2 className="font-display text-[20px] font-black uppercase leading-[1.05] tracking-[0.01em] text-text-primary lg:text-[24px]">
        {heading}
      </h2>
      <div className="flex flex-col gap-3 font-body text-[15px] leading-[1.55] text-text-secondary lg:text-[16px]">{children}</div>
    </section>
  );
}
