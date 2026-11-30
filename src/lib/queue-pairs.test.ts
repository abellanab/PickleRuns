import { describe, expect, it } from "vitest";
import { pickNextGroup, type Candidate } from "@/lib/queue-pairs";

function player(id: string): Candidate {
  return { entryId: id, displayName: id.toUpperCase(), avatarUrl: null, isHost: false };
}

const ids = (side: Candidate[]) => side.map((c) => c.entryId);

describe("pickNextGroup", () => {
  it("splits four unpaired players in queue order, two per side", () => {
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d", "e"].map(player), new Map());
    expect(ids(sideA)).toEqual(["a", "b"]);
    expect(ids(sideB)).toEqual(["c", "d"]);
  });

  it("never takes more than four players", () => {
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d", "e", "f"].map(player), new Map());
    expect(sideA.length + sideB.length).toBe(4);
  });

  it("keeps a pair that just played together on the same side", () => {
    const partners = new Map([
      ["a", "c"],
      ["c", "a"],
    ]);
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d"].map(player), partners);
    expect(ids(sideA)).toEqual(["a", "c"]);
    expect(ids(sideB)).toEqual(["b", "d"]);
  });

  it("keeps two returning pairs as opposing sides", () => {
    const partners = new Map([
      ["a", "d"],
      ["d", "a"],
      ["b", "c"],
      ["c", "b"],
    ]);
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d"].map(player), partners);
    expect(ids(sideA)).toEqual(["a", "d"]);
    expect(ids(sideB)).toEqual(["b", "c"]);
  });

  it("works from a one-directional partner map", () => {
    const { sideA } = pickNextGroup(["a", "b", "c", "d"].map(player), new Map([["a", "c"]]));
    expect(ids(sideA)).toEqual(["a", "c"]);
  });

  it("ignores a partner who is not among the candidates", () => {
    const { sideA, sideB } = pickNextGroup(
      ["a", "b", "c", "d"].map(player),
      new Map([["a", "ghost"]]),
    );
    expect(ids(sideA)).toEqual(["a", "b"]);
    expect(ids(sideB)).toEqual(["c", "d"]);
  });

  it("ignores a player listed as their own partner", () => {
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d"].map(player), new Map([["a", "a"]]));
    expect(ids(sideA)).toEqual(["a", "b"]);
    expect(ids(sideB)).toEqual(["c", "d"]);
  });

  it("skips a pair that no longer fits and fills the remaining slots with later players", () => {
    const partners = new Map([
      ["d", "e"],
      ["e", "d"],
    ]);
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d", "e", "f"].map(player), partners);
    expect([...ids(sideA), ...ids(sideB)].sort()).toEqual(["a", "b", "c", "f"]);
  });

  it("returns an incomplete group when fewer than four players are waiting", () => {
    const { sideA, sideB } = pickNextGroup(["a", "b", "c"].map(player), new Map());
    expect(ids(sideA)).toEqual(["a", "b"]);
    expect(ids(sideB)).toEqual(["c"]);
  });

  it("puts a lone player on side A", () => {
    const { sideA, sideB } = pickNextGroup([player("a")], new Map());
    expect(ids(sideA)).toEqual(["a"]);
    expect(sideB).toEqual([]);
  });

  it("returns empty sides for an empty queue", () => {
    expect(pickNextGroup([], new Map())).toEqual({ sideA: [], sideB: [] });
  });

  it("honors a custom group size", () => {
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d"].map(player), new Map(), 2);
    expect(ids(sideA)).toEqual(["a", "b"]);
    expect(sideB).toEqual([]);
  });

  it("does not mutate the partner map or candidate list", () => {
    const candidates = ["a", "b", "c", "d"].map(player);
    const partners = new Map([["a", "c"]]);
    pickNextGroup(candidates, partners);
    expect(candidates.map((c) => c.entryId)).toEqual(["a", "b", "c", "d"]);
    expect([...partners]).toEqual([["a", "c"]]);
  });
});
