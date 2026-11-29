export function ResultStats({ wins, losses }: { wins: number; losses: number }) {
  if (wins === 0 && losses === 0) return null;
  return (
    <span className="font-display text-[12px] font-bold whitespace-nowrap flex items-center gap-2">
      <span className="text-[#c6ff1a] flex items-center gap-1">
        {wins}
        <span>W</span>
      </span>
      <span className="text-[#f15735] flex items-center gap-1">
        {losses}
        <span>L</span>
      </span>
    </span>
  );
}
