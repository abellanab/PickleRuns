import { describe, expect, it, vi } from "vitest";
import { InvalidJsonError, isUuid, readJson } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/response";

// response.ts imports every service, and with them the Drizzle client.
vi.mock("@/db", () => ({ db: {} }));

function request(body?: string) {
  return new Request("https://example.test/api", { method: "POST", body });
}

describe("readJson", () => {
  it("returns the parsed body", async () => {
    await expect(readJson(request('{"a":1}'))).resolves.toEqual({ a: 1 });
  });

  it.each(["{", "", "not json"])("refuses %j with a 400 VALIDATION", async (body) => {
    const error = await readJson(request(body)).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(InvalidJsonError);
    const res = handleApiError(error);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
  });

  it("treats a missing body as empty only when asked", async () => {
    await expect(readJson(request(), { allowEmpty: true })).resolves.toEqual({});
    await expect(readJson(request("{"), { allowEmpty: true })).rejects.toBeInstanceOf(InvalidJsonError);
  });
});

describe("isUuid", () => {
  it("accepts any uuid Postgres accepts in this form", () => {
    expect(isUuid("3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f")).toBe(true);
    expect(isUuid("00000000-0000-0000-0000-000000000000")).toBe(true);
  });

  it.each(["", "abc", "3f2b8c1e5d4a4e6b9c7d1a2b3c4d5e6f", "3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f\0"])(
    "rejects %j",
    (value) => {
      expect(isUuid(value)).toBe(false);
    },
  );
});
