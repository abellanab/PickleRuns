import { ApiError } from "@/lib/api/client";

interface RunLoadErrorProps {
  error: unknown;
  retrying?: boolean;
  onRetry: () => void;
}

function describe(error: unknown): { title: string; hint: string } {
  const code = error instanceof ApiError ? error.code : null;
  if (code === "NOT_FOUND") {
    return { title: "Run not found", hint: "Check the code and try again." };
  }
  if (code === "RATE_LIMITED") {
    return { title: "Too many requests", hint: "Wait a moment, then retry." };
  }
  return { title: "Couldn't load this run", hint: "Check your connection and try again." };
}

export function RunLoadError({ error, retrying = false, onRetry }: RunLoadErrorProps) {
  const { title, hint } = describe(error);
  return (
    <div role="alert" className="flex-1 flex flex-col items-center justify-center gap-4 px-5 text-center animate-fade-in">
      <div className="flex flex-col gap-1.5">
        <span className="font-display text-[14px] font-bold tracking-[0.1em] uppercase text-text-primary">
          {title}
        </span>
        <span className="font-body text-[13px] text-text-muted">{hint}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="min-h-[48px] px-6 flex items-center justify-center bg-accent text-bg font-display font-black tracking-[0.1em] uppercase text-[14px] rounded-md transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {retrying ? "Retrying…" : "Retry"}
      </button>
    </div>
  );
}
