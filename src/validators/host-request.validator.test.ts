import { describe, expect, it } from "vitest";
import {
  createHostRequestSchema,
  decisionTokenQuerySchema,
  revokeHostRequestSchema,
} from "@/validators/host-request.validator";
import { inviteTokenSchema } from "@/validators/invite.validator";

describe("createHostRequestSchema", () => {
  it("trims the display name", () => {
    expect(createHostRequestSchema.parse({ displayName: " Sam " })).toEqual({ displayName: "Sam" });
  });

  it("reports a readable message for an empty name", () => {
    const result = createHostRequestSchema.safeParse({ displayName: "   " });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe("Name is required");
  });

  it("reports a readable message for a name over 50 characters", () => {
    const result = createHostRequestSchema.safeParse({ displayName: "a".repeat(51) });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Name must be 50 characters or fewer");
    }
  });
});

describe("decisionTokenQuerySchema", () => {
  it("accepts a non-empty token up to 1024 characters", () => {
    expect(decisionTokenQuerySchema.safeParse({ token: "t" }).success).toBe(true);
    expect(decisionTokenQuerySchema.safeParse({ token: "t".repeat(1024) }).success).toBe(true);
  });

  it("rejects an empty or oversized token", () => {
    expect(decisionTokenQuerySchema.safeParse({ token: "" }).success).toBe(false);
    expect(decisionTokenQuerySchema.safeParse({ token: "t".repeat(1025) }).success).toBe(false);
  });
});

describe("revokeHostRequestSchema", () => {
  it("accepts a token and nothing else", () => {
    expect(revokeHostRequestSchema.parse({ token: "t", decision: "approved" })).toEqual({ token: "t" });
  });

  it("requires a non-empty token", () => {
    expect(revokeHostRequestSchema.safeParse({}).success).toBe(false);
    expect(revokeHostRequestSchema.safeParse({ token: "" }).success).toBe(false);
  });
});

describe("inviteTokenSchema", () => {
  it("accepts any non-empty string and rejects an empty one", () => {
    expect(inviteTokenSchema.safeParse("abc").success).toBe(true);
    expect(inviteTokenSchema.safeParse("").success).toBe(false);
  });
});
