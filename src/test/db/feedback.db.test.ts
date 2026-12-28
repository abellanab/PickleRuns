import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { feedback } from "@/db/schema";
import { sendFeedbackEmail } from "@/services/email.service";
import { createFeedback, notifyOwnerOfFeedback, type FeedbackDetails } from "@/services/feedback.service";
import { deleteAccount } from "@/services/profile.service";
import { adminSql, asRole, pgErrorFrom, resetDatabase } from "./admin";
import { createUser } from "./factory";

vi.mock("@/services/email.service", () => ({
  sendFeedbackEmail: vi.fn().mockResolvedValue(undefined),
}));

const GUEST: FeedbackDetails = {
  userId: null,
  kind: "idea",
  message: "Dark mode for the queue",
  contactEmail: "guest@example.test",
  page: "/runs/:code/lobby",
};

beforeEach(async () => {
  await resetDatabase();
  vi.clearAllMocks();
});

async function rowById(id: string) {
  const [row] = await db.select().from(feedback).where(eq(feedback.id, id));
  return row;
}

describe("createFeedback", () => {
  it("stores a guest's message without an account", async () => {
    const { id } = await createFeedback(GUEST);

    expect(await rowById(id)).toEqual({ id, ...GUEST, createdAt: expect.any(Date) });
  });

  it("links a signed-in user's message to their account", async () => {
    const user = await createUser("sender");

    const { id } = await createFeedback({
      userId: user.id,
      kind: "bug",
      message: "Undo is slow",
      contactEmail: user.email,
      page: null,
    });

    expect(await rowById(id)).toMatchObject({ userId: user.id, kind: "bug", contactEmail: user.email, page: null });
  });

  it("is backed by CHECK constraints on kind and message length", async () => {
    const sql = adminSql();
    const attempts = [
      sql`INSERT INTO public.feedback (kind, message) VALUES ('praise', 'hi')`,
      sql`INSERT INTO public.feedback (kind, message) VALUES ('idea', '')`,
      sql`INSERT INTO public.feedback (kind, message) VALUES ('idea', repeat('a', 2001))`,
    ];
    for (const attempt of attempts) {
      expect((await pgErrorFrom(attempt)).code).toBe("23514");
    }
  });
});

describe("notifyOwnerOfFeedback", () => {
  it("swallows a failed email", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(sendFeedbackEmail).mockRejectedValueOnce(new Error("mail is down"));

    await expect(notifyOwnerOfFeedback(GUEST)).resolves.toBeUndefined();
  });
});

describe("client access", () => {
  it.each(["anon", "authenticated"] as const)("%s can neither read nor write feedback", async (role) => {
    const user = await createUser("sender");
    const { id } = await createFeedback({ ...GUEST, userId: user.id });
    const as = role === "anon" ? { role } : { role, userId: user.id };

    const visible = await asRole(as, (tx) => tx`SELECT id FROM public.feedback`);
    const updated = await asRole(as, (tx) => tx`UPDATE public.feedback SET message = 'x' RETURNING id`);
    const deleted = await asRole(as, (tx) => tx`DELETE FROM public.feedback RETURNING id`);
    const insertError = await pgErrorFrom(
      asRole(as, (tx) => tx`INSERT INTO public.feedback (kind, message) VALUES ('idea', 'sneaky')`),
    );

    expect([visible.length, updated.length, deleted.length]).toEqual([0, 0, 0]);
    expect(insertError.code).toBe("42501");
    expect(await rowById(id)).toMatchObject({ message: GUEST.message });
  });
});

describe("deleteAccount", () => {
  it("keeps the message but clears the email and the link to the account", async () => {
    const leaving = await createUser("leaving");
    const staying = await createUser("staying");
    const linked = await createFeedback({ ...GUEST, userId: leaving.id, contactEmail: leaving.email });
    const sentAsGuest = await createFeedback({ ...GUEST, contactEmail: leaving.email.toUpperCase() });
    const theirs = await createFeedback({ ...GUEST, userId: staying.id, contactEmail: staying.email });
    const otherGuest = await createFeedback(GUEST);

    await deleteAccount(leaving.id);

    expect(await rowById(linked.id)).toMatchObject({ message: GUEST.message, userId: null, contactEmail: null });
    expect(await rowById(sentAsGuest.id)).toMatchObject({ message: GUEST.message, contactEmail: null });
    expect(await rowById(theirs.id)).toMatchObject({ userId: staying.id, contactEmail: staying.email });
    expect(await rowById(otherGuest.id)).toMatchObject({ contactEmail: GUEST.contactEmail });
  });
});
