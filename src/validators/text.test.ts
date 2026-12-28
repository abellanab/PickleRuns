import { describe, expect, it } from "vitest";
import { createFeedbackSchema, createHostRequestSchema, createRunSchema, joinRunSchema, updateProfileSchema } from "@/validators";

const run = { runMode: "score_only", sessionCode: "ABC-234" } as const;

const fields: [string, number, (name: string) => { success: boolean }][] = [
  ["queue name", 50, (displayName) => joinRunSchema.safeParse({ displayName })],
  ["profile name", 50, (displayName) => updateProfileSchema.safeParse({ displayName })],
  ["host request name", 50, (displayName) => createHostRequestSchema.safeParse({ displayName })],
];

describe.each(fields)("%s", (_label, max, parse) => {
  it.each(["", "   ", "\u200b\u200b", "\u3164", "\u2800 \u200d", "\u00ad\u2060", "\u0301"])(
    "rejects the invisible name %j",
    (name) => {
      expect(parse(name).success).toBe(false);
    },
  );

  it("rejects NUL", () => {
    expect(parse("Sam\0").success).toBe(false);
  });

  it("measures the length after trimming", () => {
    const name = "Maria Teresa Isabella Alexandra Gabriela Valentina";
    expect(name).toHaveLength(max);
    expect(parse(`  ${name}  `).success).toBe(true);
    expect(parse(`${name}a`).success).toBe(false);
  });

  it.each(["Ana7", "7", "Jo３", "A_Lee", "A/B", "🎾", "X🚀", "A\u200bna", "…", "a@b.com",
    "aaa", "aaaaa", "QwErTy", "Ana asdf", "asdasd", "qwe", "xyz", "abc", "Sam brrtkl", "asdfgh", "zxcvbn", "brrtkl", "hahahaha", "--Lee", "a..b",
  ])("refuses invalid names and filler %j", (name) => {
    expect(parse(name).success).toBe(false);
  });

  it.each([
    "askjdhawdawd", "AskJdhAwdAwd", "Áskjdh-awdawd", "Ask JDH awdawd", "Ben askjdhawdawd",
    "akjsdhai", "ajksdajksd", "asjkdhasd", "akdjflakdjf", "arqwxzpto", "dawDawDaw Ben", "asdasdasda", "hjkahjkahjka",
  ])("rejects keyboard mash even with vowels or separators in %j", (name) => {
    expect(parse(name).success).toBe(false);
  });

  it.each(["Shit", "F.u.c.k", "FÚCK", "n i g g e r", "Puta Ng Ina", "Gago", "T a n g a", "bItCh", "faggot"])(
    "rejects profanity and slurs %j", (name) => {
      expect(parse(name).success).toBe(false);
    },
  );

  it.each(["Sam", "José", "Jose\u0301", "李", "محمد", "A.J.", "Ana M.", "Ng", "Jo-Anne", "O’Neil",
    "Ben", "Hier", "AJ", "Migs", "Ralph", "Kristoffer", "McKenzie", "Nguyen", "Rhys",
    "Armstrong", "Rothschild", "Schwartz", "Mark D. Cruz", "John Smith", "Ma. Kristine",
    "Cassidy", "Yamashita", "Scunthorpe", "Lynn", "Jojo", "Bam-Bam", "María de la Cruz", "D'Angelo", "สมชาย",
  ])("accepts %s", (name) => {
    expect(parse(name).success).toBe(true);
  });
});

describe("other text fields", () => {
  it("keeps numbers in run titles while rejecting offensive and invisible titles", () => {
    expect(createRunSchema.safeParse({ ...run, name: "Friday Open Play 2026 🏓" }).success).toBe(true);
    for (const name of ["\u200b", "F.u.c.k Open Play", "GAGO 123"]) {
      expect(createRunSchema.safeParse({ ...run, name }).success).toBe(false);
    }
  });

  it("normalizes accents and repeated spaces when accepting a player name", () => {
    expect(joinRunSchema.parse({ displayName: "  Jose\u0301   Lee " }).displayName).toBe("José Lee");
  });

  it("rejects NUL in a run location and in feedback", () => {
    expect(createRunSchema.safeParse({ ...run, name: "Run", location: "Gym\0" }).success).toBe(false);
    expect(createFeedbackSchema.safeParse({ kind: "bug", message: "It broke\0again" }).success).toBe(false);
  });

  it("keeps the feedback and drops a page that contains NUL", () => {
    const parsed = createFeedbackSchema.parse({ kind: "bug", message: "It broke", page: "/runs\0" });
    expect(parsed.page).toBeUndefined();
  });
});
