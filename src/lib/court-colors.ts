import type { CSSProperties } from "react";

export const COURT_COLORS = [
  { value: "#35f1e6", label: "Cyan" },
  { value: "#f135ef", label: "Magenta" },
  { value: "#9e35f1", label: "Violet" },
] as const;

export type CourtColor = (typeof COURT_COLORS)[number]["value"];

export function isCourtColor(value: unknown): value is CourtColor {
  return COURT_COLORS.some((c) => c.value === value);
}

export function courtColorStyle(color: string): CSSProperties {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return {
    borderColor: color,
    "--accent": color,
    "--accent-rgb": `${r} ${g} ${b}`,
    "--accent-dim": color,
    "--accent-glow": `color-mix(in srgb, ${color} 15%, transparent)`,
    "--border-accent": `color-mix(in srgb, ${color} 30%, transparent)`,
  } as CSSProperties;
}
