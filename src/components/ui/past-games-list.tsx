import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { winnerText } from "@/components/ui/game-breakdown";
import type { GameData } from "@/hooks/use-game";
import type { RunWire } from "@/types/api";

type PastGamesListProps = {
  code: string;
  games: GameData[];
  runMode: RunWire["runMode"] | undefined;
  showHeader: boolean;
};

export function PastGamesList({ code, games, runMode, showHeader }: PastGamesListProps) {
  const isQueueOnly = runMode === "queue_only";

  return (
    <>
      {showHeader && games.length > 0 && (
        <div
          className="flex items-center justify-between px-5 pt-6 pb-2.5 animate-fade-up md:px-0 md:pt-0"
          style={{ animationDelay: "0.12s" }}
        >
          <span className="font-display text-[12px] font-bold tracking-[0.14em] uppercase text-text-muted">
            Past games
          </span>
          <span className="font-display text-[12px] font-bold tracking-[0.1em] uppercase text-text-muted">
            {games.length} played
          </span>
        </div>
      )}

      {games.length > 0 && (
        <div
          className="px-5 flex flex-col gap-2 animate-fade-up md:px-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] md:gap-3"
          style={{ animationDelay: "0.16s" }}
        >
          {games.map((game, i) => (
            <Link
              key={game.id}
              href={`/runs/${code}/lobby/${game.id}`}
              className="bg-bg-surface border border-border rounded-md px-3.5 py-3 flex items-center gap-3 md:min-h-[56px] cursor-pointer relative overflow-hidden group animate-row-in transition-[border-color,transform] hover:border-border-accent active:scale-[0.98] md:hover:-translate-y-px"
              style={{ animationDelay: `${Math.min(i, 5) * 30}ms` }}
            >
              <div className="absolute inset-0 bg-accent-glow opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="flex-1 flex flex-col gap-0.5 relative z-10 min-w-0">
                <span className="font-display text-[10px] font-bold tracking-[0.14em] uppercase text-text-muted leading-none">
                  Game {game.gameNumber}
                </span>
                <span
                  className={`font-display text-[16px] font-extrabold tracking-[0.04em] uppercase leading-none truncate 2xl:text-[17px] 3xl:text-[19px] ${isQueueOnly && game.winner ? "text-accent" : "text-text-primary"}`}
                >
                  {winnerText(game.winner)}
                </span>
              </div>
              {isQueueOnly ? (
                game.winner && (
                  <span
                    className="h-[22px] min-w-[22px] px-1.5 rounded-sm bg-accent text-bg font-display text-[11px] font-black tracking-[0.08em] uppercase flex items-center justify-center flex-shrink-0 relative z-10"
                    aria-hidden="true"
                  >
                    W
                  </span>
                )
              ) : (
                <span className="font-display text-[22px] font-black tracking-[-0.01em] text-text-secondary flex-shrink-0 leading-none relative z-10">
                  {`${game.scoreA}–${game.scoreB}`}
                </span>
              )}
              <ChevronRight
                strokeWidth={2.5}
                className="w-3.5 h-3.5 text-text-muted flex-shrink-0 relative z-10 group-hover:text-text-secondary transition-colors"
              />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
