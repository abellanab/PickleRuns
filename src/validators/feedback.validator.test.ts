import { describe, expect, it } from "vitest";
import { toFeedbackPage } from "@/lib/feedback-page";
import { createFeedbackSchema } from "@/validators/feedback.validator";

const valid = { kind: "idea", message: "More colours" } as const;

function firstMessage(input: unknown): string | null {
  const result = createFeedbackSchema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe("createFeedbackSchema", () => {
  it("accepts a message on its own and trims it", () => {
    expect(createFeedbackSchema.parse({ kind: "bug", message: "  It broke\n" })).toEqual({
      kind: "bug",
      message: "It broke",
    });
  });

  it("accepts only the known kinds", () => {
    for (const kind of ["bug", "idea", "other"]) {
      expect(createFeedbackSchema.safeParse({ ...valid, kind }).success).toBe(true);
    }
    expect(createFeedbackSchema.safeParse({ ...valid, kind: "praise" }).success).toBe(false);
    expect(createFeedbackSchema.safeParse({ message: "hi" }).success).toBe(false);
  });

  it("reports a readable message for an empty or oversized message", () => {
    expect(firstMessage({ ...valid, message: "   " })).toBe("Message is required");
    expect(firstMessage({ ...valid, message: "a".repeat(2001) })).toBe(
      "Message must be 2000 characters or fewer",
    );
    expect(firstMessage({ ...valid, message: ` ${"a".repeat(2000)} ` })).toBeNull();
  });

  it("validates and trims the optional contact email", () => {
    expect(createFeedbackSchema.parse({ ...valid, contactEmail: " a@b.com " }).contactEmail).toBe("a@b.com");
    expect(firstMessage({ ...valid, contactEmail: "nope" })).toBe("Enter a valid email address");
    expect(firstMessage({ ...valid, contactEmail: "a@b.com\r\nBcc: x@y.com" })).toBe(
      "Enter a valid email address",
    );
  });

  it("removes run codes and query strings from the page on the server too", () => {
    expect(createFeedbackSchema.parse({ ...valid, page: "/runs/ABC-234/game?gameId=1#top" }).page).toBe(
      "/runs/:code/game",
    );
  });

  it("drops a page that is not a path and unknown keys", () => {
    expect(
      createFeedbackSchema.parse({ ...valid, page: "https://example.com/runs/ABC-234", userId: "x" }),
    ).toEqual({ ...valid, page: undefined });
  });
});

describe("toFeedbackPage", () => {
  it.each([
    ["/", "/"],
    ["/create-run", "/create-run"],
    ["/runs/ABC-234", "/runs/:code"],
    ["/runs/ABC-234/", "/runs/:code/"],
    ["/runs/abc-234/lobby", "/runs/:code/lobby"],
    ["/runs//ABC-234/lobby", "/runs/:code/lobby"],
    ["/Runs/ABC-234/lobby", "/runs/:code/lobby"],
    ["/runs/ABC-234?code=XYZ-789", "/runs/:code"],
    ["/history?run=ABC-234", "/history"],
    ["/login#ABC-234", "/login"],
  ])("turns %s into %s", (input, expected) => {
    expect(toFeedbackPage(input)).toBe(expected);
  });

  it("leaves an already stripped path alone, so client and server can both apply it", () => {
    expect(toFeedbackPage(toFeedbackPage("/runs/ABC-234/queue"))).toBe("/runs/:code/queue");
  });

  it("caps the length after stripping", () => {
    expect(toFeedbackPage(`/${"a".repeat(500)}`)).toHaveLength(200);
  });
});
