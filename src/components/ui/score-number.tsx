"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface ScoreNumberProps {
  value: number;
  className?: string;
  style?: CSSProperties;
}

// Remounts the span on every change so animate-pop replays; the first render stays still.
export function ScoreNumber({ value, className, style }: ScoreNumberProps) {
  const [seen, setSeen] = useState(value);
  const [bumps, setBumps] = useState(0);

  if (seen !== value) {
    setSeen(value);
    setBumps(bumps + 1);
  }

  return (
    <span key={bumps} className={cn(className, bumps > 0 && "animate-pop")} style={style}>
      {value}
    </span>
  );
}
