import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute } }));

import { checkDatabase } from "@/services/health.service";

describe("checkDatabase", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is up when the query succeeds", async () => {
    execute.mockResolvedValue([{ "?column?": 1 }]);
    await expect(checkDatabase()).resolves.toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("is down, without throwing, when the query fails", async () => {
    execute.mockRejectedValue(new Error("connection refused"));
    await expect(checkDatabase()).resolves.toBe(false);
  });

  it("is down when the query hangs past the timeout", async () => {
    vi.useFakeTimers();
    execute.mockReturnValue(new Promise(() => {}));

    const result = checkDatabase();
    await vi.advanceTimersByTimeAsync(2000);

    await expect(result).resolves.toBe(false);
  });

  it("does not time out a query that finishes in time and clears its timer", async () => {
    vi.useFakeTimers();
    execute.mockReturnValue(new Promise((resolve) => setTimeout(() => resolve([{}]), 500)));

    const result = checkDatabase();
    await vi.advanceTimersByTimeAsync(500);

    await expect(result).resolves.toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
