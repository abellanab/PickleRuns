import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPostForm,
} from "@/lib/api/client";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error("expected the promise to reject");
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("request helpers", () => {
  it("apiGet unwraps data and sends no body or content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { id: "r1" } }));

    await expect(apiGet<{ id: string }>("/api/runs/ABC-234")).resolves.toEqual({ id: "r1" });
    expect(fetchMock).toHaveBeenCalledWith("/api/runs/ABC-234", {
      method: "GET",
      headers: undefined,
      body: undefined,
    });
  });

  it("apiPost sends a JSON body with a content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { created: true } }, 201));

    await expect(apiPost("/api/runs", { name: "Sunday" })).resolves.toEqual({ created: true });
    expect(fetchMock).toHaveBeenCalledWith("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Sunday" }),
    });
  });

  it("apiPost without a body sends neither body nor content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: null }));

    await apiPost("/api/runs/ABC-234/courts");
    expect(fetchMock).toHaveBeenCalledWith("/api/runs/ABC-234/courts", {
      method: "POST",
      headers: undefined,
      body: undefined,
    });
  });

  it("serializes falsy-but-defined bodies instead of dropping them", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: null }));

    await apiPatch("/api/x", false);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "PATCH", body: "false" });
  });

  it("apiPatch uses the PATCH method", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { paid: true } }));

    await expect(apiPatch("/api/queue/1", { paid: true })).resolves.toEqual({ paid: true });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "PATCH",
      body: JSON.stringify({ paid: true }),
    });
  });

  it("apiDelete uses the DELETE method and can carry a body", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: null }));

    await expect(apiDelete("/api/users/me", { confirm: "DELETE" })).resolves.toBeNull();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "DELETE",
      body: JSON.stringify({ confirm: "DELETE" }),
    });
  });

  it("apiPostForm posts the FormData as-is without forcing a content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { url: "u" } }));
    const form = new FormData();
    form.set("file", "x");

    await expect(apiPostForm("/api/upload", form)).resolves.toEqual({ url: "u" });
    expect(fetchMock).toHaveBeenCalledWith("/api/upload", { method: "POST", body: form });
  });
});

describe("error handling", () => {
  it("throws an ApiError carrying the server's code, message and details", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { ok: false, error: { code: "COURT_OCCUPIED", message: "Court busy", details: { id: 3 } } },
        409,
      ),
    );

    const err = await catchError(apiPost("/api/courts"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      name: "ApiError",
      message: "Court busy",
      code: "COURT_OCCUPIED",
      details: { id: 3 },
    });
  });

  it("treats a failure envelope as an error even on HTTP 200", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, error: { code: "VALIDATION", message: "Invalid" } }),
    );

    await expect(apiGet("/api/x")).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("throws a NETWORK ApiError with the status when the body is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));

    const err = await catchError(apiGet("/api/x"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: "NETWORK", message: "Request failed: 502" });
  });

  it("throws a NETWORK ApiError when the body is JSON null", async () => {
    fetchMock.mockResolvedValue(jsonResponse(null, 500));

    await expect(apiGet("/api/x")).rejects.toMatchObject({
      code: "NETWORK",
      message: "Request failed: 500",
    });
  });

  it("lets a network-level fetch rejection propagate unchanged", async () => {
    const failure = new TypeError("Failed to fetch");
    fetchMock.mockRejectedValue(failure);

    await expect(apiGet("/api/x")).rejects.toBe(failure);
  });
});
