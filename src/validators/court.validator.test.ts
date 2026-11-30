import { describe, expect, it } from "vitest";
import { createCourtSchema } from "@/validators/court.validator";

describe("createCourtSchema", () => {
  it("accepts an empty body (no color)", () => {
    expect(createCourtSchema.parse({})).toEqual({});
  });

  it("accepts an explicit null color", () => {
    expect(createCourtSchema.parse({ color: null })).toEqual({ color: null });
  });

  it.each(["#35f1e6", "#f135ef", "#9e35f1"])("accepts palette color %s", (color) => {
    expect(createCourtSchema.parse({ color })).toEqual({ color });
  });

  it.each(["#ff0000", "35f1e6", "cyan", "", 123])("rejects color %j", (color) => {
    expect(createCourtSchema.safeParse({ color }).success).toBe(false);
  });
});
