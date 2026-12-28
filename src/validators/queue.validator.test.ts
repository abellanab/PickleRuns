import { describe, expect, it } from "vitest";
import {
  joinRunSchema,
  queueEntryPatchSchema,
  reorderQueueSchema,
} from "@/validators/queue.validator";

const uuidA = "3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f";
const uuidB = "7a9d0e2f-1b3c-4d5e-8f6a-0b1c2d3e4f5a";

describe("joinRunSchema", () => {
  it("defaults the mode to self_join", () => {
    expect(joinRunSchema.parse({ displayName: "Sam" })).toEqual({
      displayName: "Sam",
      mode: "self_join",
    });
  });

  it.each(["self_join", "host_add", "host_self"])("accepts mode %s", (mode) => {
    expect(joinRunSchema.parse({ displayName: "Sam", mode }).mode).toBe(mode);
  });

  it.each(["self_join", "host_add", "host_self"])("blocks keyboard mash for %s", (mode) => {
    const result = joinRunSchema.safeParse({ displayName: "ASKJDHAWDAWD", mode });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toContain("name or nickname");
  });

  it("rejects an unknown mode", () => {
    expect(joinRunSchema.safeParse({ displayName: "Sam", mode: "spectator" }).success).toBe(false);
  });

  it("rejects an empty name", () => {
    expect(joinRunSchema.safeParse({ displayName: "" }).success).toBe(false);
  });

  it("rejects names longer than 50 characters", () => {
    expect(joinRunSchema.safeParse({ displayName: "Maria Teresa Isabella Alexandra Gabriela Valentina" }).success).toBe(true);
    expect(joinRunSchema.safeParse({ displayName: "a".repeat(51) }).success).toBe(false);
  });

  it("trims surrounding whitespace from the name", () => {
    expect(joinRunSchema.parse({ displayName: "  Sam  " }).displayName).toBe("Sam");
  });
});

describe("queueEntryPatchSchema", () => {
  it.each(["waiting", "marked_out", "removed"])("accepts status %s", (status) => {
    expect(queueEntryPatchSchema.safeParse({ status }).success).toBe(true);
  });

  it("rejects a status the host cannot set directly", () => {
    expect(queueEntryPatchSchema.safeParse({ status: "playing" }).success).toBe(false);
  });

  it("accepts a paid toggle", () => {
    expect(queueEntryPatchSchema.parse({ paid: true })).toEqual({ paid: true });
    expect(queueEntryPatchSchema.parse({ paid: false })).toEqual({ paid: false });
  });

  it("rejects a non-boolean paid value", () => {
    expect(queueEntryPatchSchema.safeParse({ paid: "yes" }).success).toBe(false);
  });

  it("rejects a mixed status and paid payload instead of dropping a key", () => {
    expect(queueEntryPatchSchema.safeParse({ status: "waiting", paid: true }).success).toBe(false);
  });

  it("rejects unknown keys and an empty body", () => {
    expect(queueEntryPatchSchema.safeParse({ status: "waiting", extra: 1 }).success).toBe(false);
    expect(queueEntryPatchSchema.safeParse({}).success).toBe(false);
  });
});

describe("reorderQueueSchema", () => {
  it("accepts a list of unique uuids", () => {
    expect(reorderQueueSchema.safeParse({ entryIds: [uuidA, uuidB] }).success).toBe(true);
  });

  it("rejects an empty list", () => {
    expect(reorderQueueSchema.safeParse({ entryIds: [] }).success).toBe(false);
  });

  it("rejects non-uuid ids", () => {
    expect(reorderQueueSchema.safeParse({ entryIds: ["not-a-uuid"] }).success).toBe(false);
  });

  it("rejects duplicate ids and points the error at entryIds", () => {
    const result = reorderQueueSchema.safeParse({ entryIds: [uuidA, uuidA] });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["entryIds"]);
      expect(result.error.issues[0].message).toBe("entryIds must be unique");
    }
  });

  it("caps the list at 64 entries", () => {
    const make = (n: number) =>
      Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(reorderQueueSchema.safeParse({ entryIds: make(64) }).success).toBe(true);
    expect(reorderQueueSchema.safeParse({ entryIds: make(65) }).success).toBe(false);
  });
});
