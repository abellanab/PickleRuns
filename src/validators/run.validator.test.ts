import { describe, expect, it } from "vitest";
import { createRunSchema } from "@/validators/run.validator";

const valid = {
  name: "Sunday Run",
  runMode: "score_and_queue",
  sessionCode: "ABC-234",
};

describe("createRunSchema", () => {
  it("applies defaults for the optional settings", () => {
    const result = createRunSchema.parse(valid);
    expect(result).toMatchObject({
      rotationStyle: "rotate_all",
      courtCount: 1,
      scoreGoal: 11,
      winByTwo: false,
    });
    expect(result.courtColors).toBeUndefined();
  });

  it.each(["score_only", "queue_only", "score_and_queue"])("accepts run mode %s", (runMode) => {
    expect(createRunSchema.safeParse({ ...valid, runMode }).success).toBe(true);
  });

  it("rejects an unknown run mode and a missing run mode", () => {
    expect(createRunSchema.safeParse({ ...valid, runMode: "tournament" }).success).toBe(false);
    expect(createRunSchema.safeParse({ name: "x", sessionCode: "ABC-234" }).success).toBe(false);
  });

  it("requires a name of 1 to 100 characters", () => {
    expect(createRunSchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(createRunSchema.safeParse({ ...valid, name: "a".repeat(100) }).success).toBe(true);
    expect(createRunSchema.safeParse({ ...valid, name: "a".repeat(101) }).success).toBe(false);
  });

  it("caps location at 100 characters", () => {
    expect(createRunSchema.safeParse({ ...valid, location: "a".repeat(100) }).success).toBe(true);
    expect(createRunSchema.safeParse({ ...valid, location: "a".repeat(101) }).success).toBe(false);
  });

  it.each(["winner_stays", "rotate_all"])("accepts rotation style %s", (rotationStyle) => {
    expect(createRunSchema.safeParse({ ...valid, rotationStyle }).success).toBe(true);
  });

  it("rejects an unknown rotation style", () => {
    expect(createRunSchema.safeParse({ ...valid, rotationStyle: "random" }).success).toBe(false);
  });

  it.each([11, 15])("accepts score goal %i", (scoreGoal) => {
    expect(createRunSchema.parse({ ...valid, scoreGoal }).scoreGoal).toBe(scoreGoal);
  });

  it.each([0, 7, 21, "11"])("rejects score goal %s", (scoreGoal) => {
    expect(createRunSchema.safeParse({ ...valid, scoreGoal }).success).toBe(false);
  });

  it.each([1, 4, 8])("accepts court count %i", (courtCount) => {
    expect(createRunSchema.safeParse({ ...valid, courtCount }).success).toBe(true);
  });

  it.each([0, 9, 1.5, -1])("rejects court count %s", (courtCount) => {
    expect(createRunSchema.safeParse({ ...valid, courtCount }).success).toBe(false);
  });

  it.each(["abc-234", "ABC234", "AB-2345", "ABC-23!", ""])("rejects session code %j", (sessionCode) => {
    expect(createRunSchema.safeParse({ ...valid, sessionCode }).success).toBe(false);
  });

  describe("courtColors", () => {
    it("accepts palette colors and null entries up to courtCount", () => {
      const result = createRunSchema.safeParse({
        ...valid,
        courtCount: 3,
        courtColors: ["#35f1e6", null, "#9e35f1"],
      });
      expect(result.success).toBe(true);
    });

    it("accepts fewer colors than courts", () => {
      const result = createRunSchema.safeParse({
        ...valid,
        courtCount: 3,
        courtColors: ["#f135ef"],
      });
      expect(result.success).toBe(true);
    });

    it("rejects a color outside the palette", () => {
      const result = createRunSchema.safeParse({
        ...valid,
        courtCount: 2,
        courtColors: ["#ff0000"],
      });
      expect(result.success).toBe(false);
    });

    it("rejects more colors than courts and points the error at courtColors", () => {
      const result = createRunSchema.safeParse({
        ...valid,
        courtCount: 1,
        courtColors: ["#35f1e6", "#f135ef"],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toEqual(["courtColors"]);
      }
    });

    it("measures the length against the defaulted court count", () => {
      expect(
        createRunSchema.safeParse({ ...valid, courtColors: ["#35f1e6", "#f135ef"] }).success,
      ).toBe(false);
    });

    it("rejects more than eight entries even with eight courts", () => {
      const result = createRunSchema.safeParse({
        ...valid,
        courtCount: 8,
        courtColors: Array.from({ length: 9 }, () => null),
      });
      expect(result.success).toBe(false);
    });
  });
});
