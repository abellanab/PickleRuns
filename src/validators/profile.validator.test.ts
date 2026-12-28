import { describe, expect, it } from "vitest";
import { deleteAccountSchema, updateProfileSchema } from "@/validators/profile.validator";

describe("updateProfileSchema", () => {
  it("trims the display name", () => {
    expect(updateProfileSchema.parse({ displayName: "  Sam " })).toEqual({ displayName: "Sam" });
  });

  it("rejects an empty or whitespace-only name", () => {
    expect(updateProfileSchema.safeParse({ displayName: "" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ displayName: "   " }).success).toBe(false);
  });

  it("caps the name at 50 characters", () => {
    expect(updateProfileSchema.safeParse({ displayName: "Maria Teresa Isabella Alexandra Gabriela Valentina" }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ displayName: "a".repeat(51) }).success).toBe(false);
  });
});

describe("deleteAccountSchema", () => {
  it("accepts the exact confirmation word", () => {
    expect(deleteAccountSchema.parse({ confirm: "DELETE" })).toEqual({ confirm: "DELETE" });
  });

  it.each(["delete", "Delete", "DELETE ", " DELETE", "", "YES"])("rejects confirm %j", (confirm) => {
    expect(deleteAccountSchema.safeParse({ confirm }).success).toBe(false);
  });

  it("rejects a missing confirmation", () => {
    expect(deleteAccountSchema.safeParse({}).success).toBe(false);
  });
});
