import { describe, expect, it } from "vitest";
import { COURT_COLORS, courtColorStyle, isCourtColor } from "@/lib/court-colors";

describe("isCourtColor", () => {
  it.each(COURT_COLORS.map((c) => c.value))("accepts palette color %s", (value) => {
    expect(isCourtColor(value)).toBe(true);
  });

  it.each([
    ["an unknown hex", "#000000"],
    ["a different case", "#35F1E6"],
    ["an empty string", ""],
    ["null", null],
    ["undefined", undefined],
    ["a number", 0x35f1e6],
  ])("rejects %s", (_label, value) => {
    expect(isCourtColor(value)).toBe(false);
  });
});

describe("courtColorStyle", () => {
  it("derives the accent CSS variables from the color", () => {
    const style = courtColorStyle("#35f1e6") as Record<string, string>;
    expect(style.borderColor).toBe("#35f1e6");
    expect(style["--accent"]).toBe("#35f1e6");
    expect(style["--accent-dim"]).toBe("#35f1e6");
    expect(style["--accent-rgb"]).toBe("53 241 230");
    expect(style["--accent-glow"]).toContain("#35f1e6 15%");
    expect(style["--border-accent"]).toContain("#35f1e6 30%");
  });

  it("splits every palette color into its rgb channels", () => {
    const style = courtColorStyle("#9e35f1") as Record<string, string>;
    expect(style["--accent-rgb"]).toBe("158 53 241");
  });
});
