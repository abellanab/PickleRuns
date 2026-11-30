import Link from "next/link";
import { AuthBrandPanel } from "@/components/ui/auth-brand-panel";

export function AuthShell({
  backHref,
  children,
}: {
  backHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell app-shell--fluid animate-page-enter px-5 overflow-y-auto md:overflow-visible md:px-0 md:grid md:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] md:grid-rows-[auto_1fr] xl:grid-cols-2">
      <AuthBrandPanel />
      <div className="pt-4 flex items-center md:col-start-2 md:row-start-1 md:px-10 md:pt-8 xl:px-16">
        <Link
          href={backHref}
          aria-label="Back"
          className="w-9 h-9 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:border-accent-dim hover:text-accent hover:bg-accent-glow active:scale-[0.97]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
      </div>
      <div className="pt-6 flex flex-col items-center gap-[2px] animate-fade-up md:hidden">
        <Link
          href="/"
          className="font-display text-[28px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none transition-opacity hover:opacity-70"
        >
          PICKLERUNS
        </Link>
        <div className="w-12 h-0.5 bg-accent rounded-sm mt-2" />
      </div>
      <div className="flex-1 flex flex-col justify-end pb-12 md:col-start-2 md:row-start-2 md:mx-auto md:w-full md:max-w-[500px] md:justify-center md:px-10 md:py-10 xl:max-w-[516px]">
        <div className="flex flex-col gap-6">{children}</div>
      </div>
    </div>
  );
}
