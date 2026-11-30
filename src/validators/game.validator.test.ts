import { describe, expect, it } from "vitest";
import { createGameSchema, endGameSchema } from "@/validators/game.validator";
import { scorePointSchema, scoreSidePointSchema } from "@/validators/score.validator";

const uuidA = "3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f";
const uuidB = "7a9d0e2f-1b3c-4d5e-8f6a-0b1c2d3e4f5a";
const uuidC = "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f";
const uuidD = "0f1e2d3c-4b5a-4968-8776-655443322110";

describe("createGameSchema", () => {
  it("accepts two players per side", () => {
    expect(
      createGameSchema.safeParse({ courtId: uuidA, sideA: [uuidB, uuidC], sideB: [uuidD] }).success,
    ).toBe(true);
  });

  it("allows empty sides (score-only matches start with empty rosters)", () => {
    expect(createGameSchema.safeParse({ courtId: uuidA, sideA: [], sideB: [] }).success).toBe(true);
  });

  it("rejects more than two players on a side", () => {
    expect(
      createGameSchema.safeParse({
        courtId: uuidA,
        sideA: [uuidB, uuidC, uuidD],
        sideB: [],
      }).success,
    ).toBe(false);
  });

  it("rejects a non-uuid court or player id", () => {
    expect(createGameSchema.safeParse({ courtId: "1", sideA: [], sideB: [] }).success).toBe(false);
    expect(
      createGameSchema.safeParse({ courtId: uuidA, sideA: ["nope"], sideB: [] }).success,
    ).toBe(false);
  });

  it("requires both sides", () => {
    expect(createGameSchema.safeParse({ courtId: uuidA, sideA: [] }).success).toBe(false);
  });
});

describe("endGameSchema", () => {
  it("accepts an empty body (winner decided by the score)", () => {
    expect(endGameSchema.parse({})).toEqual({});
  });

  it.each(["team_a", "team_b"])("accepts winner %s", (winner) => {
    expect(endGameSchema.parse({ winner })).toEqual({ winner });
  });

  it.each(["tie", "side_a", "", null])("rejects winner %j", (winner) => {
    expect(endGameSchema.safeParse({ winner }).success).toBe(false);
  });
});

describe("scorePointSchema (player tap)", () => {
  it("accepts a queue entry id", () => {
    expect(scorePointSchema.parse({ queueEntryId: uuidA })).toEqual({ queueEntryId: uuidA });
  });

  it("rejects a missing or malformed id", () => {
    expect(scorePointSchema.safeParse({}).success).toBe(false);
    expect(scorePointSchema.safeParse({ queueEntryId: "abc" }).success).toBe(false);
  });

  it("does not accept a side payload", () => {
    expect(scorePointSchema.safeParse({ team: "team_a" }).success).toBe(false);
  });
});

describe("scoreSidePointSchema (score-only tap)", () => {
  it.each(["team_a", "team_b"])("accepts team %s", (team) => {
    expect(scoreSidePointSchema.parse({ team })).toEqual({ team });
  });

  it("rejects an unknown team and a missing team", () => {
    expect(scoreSidePointSchema.safeParse({ team: "side_a" }).success).toBe(false);
    expect(scoreSidePointSchema.safeParse({}).success).toBe(false);
  });

  it("does not accept a player payload", () => {
    expect(scoreSidePointSchema.safeParse({ queueEntryId: uuidA }).success).toBe(false);
  });
});
