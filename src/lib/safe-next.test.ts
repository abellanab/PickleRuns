import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-next";

describe("safeNextPath", () => {
  it("keeps same-origin paths with their query", () => {
    expect(safeNextPath("/runs/ABC-234/lobby?from=x")).toBe("/runs/ABC-234/lobby?from=x");
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    "https://example.com/phish",
    "//example.com",
    "/\\example.com",
    "\\\\example.com",
    "/\t/example.com",
    "/\n/example.com",
    "javascript:alert(1)",
  ])("falls back to the dashboard for %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/dashboard");
  });
});
