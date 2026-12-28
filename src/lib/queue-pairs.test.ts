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

describe("pickNextGroup with odd counts", () => {
  it("splits the next pair and takes its front player when one seat is left", () => {
    const partners = new Map([
      ["b", "c"],
      ["d", "e"],
    ]);
    const { sideA, sideB } = pickNextGroup(["a", "b", "c", "d", "e"].map(player), partners);
    expect(ids(sideA)).toEqual(["b", "c"]);
    expect(ids(sideB)).toEqual(["a", "d"]);
  });

  // Every way to pair up n players, as a random sample with a fixed seed.
  function randomPartners(names: string[], random: () => number): Map<string, string> {
    const pool = [...names].sort(() => random() - 0.5);
    const partners = new Map<string, string>();
    while (pool.length >= 2) {
      const a = pool.pop() as string;
      if (random() < 0.3) continue;
      const b = pool.pop() as string;
      partners.set(a, b);
      partners.set(b, a);
    }
    return partners;
  }

  function seeded(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
  }

  it.each([4, 5, 6, 7, 8, 9, 10, 11, 12, 13])("always fills the court from %i candidates", (n) => {
    const names = Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i));
    const random = seeded(n);
    for (let round = 0; round < 500; round++) {
      const partners = randomPartners(names, random);
      const { sideA, sideB } = pickNextGroup(names.map(player), partners);
      const group = [...ids(sideA), ...ids(sideB)];
      const context = `${names.join("")} pairs ${[...partners].map((p) => p.join("")).join(" ")}`;

      expect([sideA.length, sideB.length], context).toEqual([2, 2]);
      expect(new Set(group).size, context).toBe(4);
      expect(group, context).toContain("a");

      // At most one pair is split, and then its front player is the one who plays.
      const split = group.filter((id) => partners.has(id) && !group.includes(partners.get(id) as string));
      expect(split.length, context).toBeLessThanOrEqual(1);
      for (const id of split) expect(id < (partners.get(id) as string), context).toBe(true);

      // A split happens only when no single player was left waiting to take the seat.
      if (split.length === 1) {
        const waitingSingles = names.filter((id) => !partners.has(id) && !group.includes(id));
        expect(waitingSingles, context).toEqual([]);
      }

      // Pairs who both play stay on one side.
      for (const id of group) {
        const partner = partners.get(id);
        if (partner && group.includes(partner)) {
          expect(ids(sideA).includes(id), context).toBe(ids(sideA).includes(partner));
        }
      }
    }
  });
});
