import { afterEach, describe, expect, it, vi } from "vitest";
import { cn, deriveInitials, generateRunCode, normalizeRunCode, randomId } from "@/lib/utils";

describe("cn", () => {
  it("joins class names and drops falsy values", () => {
    expect(cn("a", false && "b", undefined, null, "c")).toBe("a c");
  });

  it("supports conditional object syntax", () => {
    expect(cn("a", { b: true, c: false })).toBe("a b");
  });

  it("lets the later Tailwind class win a conflict", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-sm text-red-500", "text-blue-500")).toBe("text-sm text-blue-500");
  });
});

describe("normalizeRunCode", () => {
  it.each(["ABC-234", "abc-234", "ABC234", " abc 234 ", "a b c 2 3 4", "ABC\u2013234", "abc-234\0"])(
    "reads %j as ABC-234",
    (raw) => {
      expect(normalizeRunCode(raw)).toBe("ABC-234");
    },
  );

  it("leaves a code of the wrong length without a dash, so it matches no run", () => {
    expect(normalizeRunCode("abc-23")).toBe("ABC23");
    expect(normalizeRunCode("")).toBe("");
  });

  it("does not change a generated code", () => {
    const code = generateRunCode();
    expect(normalizeRunCode(code)).toBe(code);
  });
});

describe("randomId", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a v4 uuid even where crypto.randomUUID is missing", () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(randomId()).toMatch(uuid);
    const getRandomValues = crypto.getRandomValues.bind(crypto);
    vi.stubGlobal("crypto", { getRandomValues });
    expect(randomId()).toMatch(uuid);
    expect(randomId()).not.toBe(randomId());
  });
});

describe("generateRunCode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the XXX-XXX format", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateRunCode()).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    }
  });

  it("never uses visually ambiguous characters", () => {
    for (let i = 0; i < 500; i++) {
      expect(generateRunCode()).not.toMatch(/[01OI]/);
    }
  });

  it("can reach both ends of the alphabet", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(generateRunCode()).toBe("AAA-AAA");
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    expect(generateRunCode()).toBe("999-999");
  });
});

describe("deriveInitials", () => {
  it("uses first and last name initials from display_name", () => {
    expect(deriveInitials({ display_name: "Ada Lovelace" }, undefined)).toBe("AL");
  });

  it("skips middle names", () => {
    expect(deriveInitials({ display_name: "Ada King Lovelace" }, undefined)).toBe("AL");
  });

  it("takes the first two letters of a single name", () => {
    expect(deriveInitials({ display_name: "madonna" }, undefined)).toBe("MA");
  });

  it("collapses extra whitespace between and around words", () => {
    expect(deriveInitials({ display_name: "  ada    lovelace  " }, undefined)).toBe("AL");
  });

  it("prefers display_name over full_name", () => {
    expect(
      deriveInitials({ display_name: "Ada Lovelace", full_name: "Grace Hopper" }, undefined),
    ).toBe("AL");
  });

  it("falls back to full_name when display_name is empty", () => {
    expect(deriveInitials({ display_name: "", full_name: "Grace Hopper" }, undefined)).toBe("GH");
  });

  it("falls back to the email when there is no name", () => {
    expect(deriveInitials({}, "zed@example.com")).toBe("ZE");
    expect(deriveInitials(undefined, "zed@example.com")).toBe("ZE");
  });

  it("returns ?? when neither a name nor an email exists", () => {
    expect(deriveInitials(undefined, undefined)).toBe("??");
    expect(deriveInitials({}, "")).toBe("??");
  });
});
