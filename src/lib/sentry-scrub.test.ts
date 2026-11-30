import { describe, expect, it } from "vitest";
import type { ErrorEvent, Event } from "@sentry/nextjs";
import { scrubEvent } from "@/lib/sentry-scrub";

describe("scrubEvent", () => {
  it("drops the user entirely", () => {
    const event: ErrorEvent = {
      type: undefined,
      user: { id: "u1", email: "a@b.co", ip_address: "1.2.3.4", username: "Ana" },
    };
    expect(scrubEvent(event).user).toBeUndefined();
  });

  it("drops cookies, body, query string and env from the request", () => {
    const event: ErrorEvent = {
      type: undefined,
      request: {
        method: "POST",
        url: "https://app.test/api/runs/ABC-123/queue?name=Ana",
        cookies: { sb: "secret" },
        data: { displayName: "Ana" },
        query_string: "name=Ana",
        env: { REMOTE_ADDR: "1.2.3.4" },
        headers: { cookie: "sb=secret" },
      },
    };
    expect(scrubEvent(event).request).toEqual({
      method: "POST",
      url: "https://app.test/api/runs/:code/queue",
    });
  });

  it("keeps only the user-agent header, case-insensitively", () => {
    const event: ErrorEvent = {
      type: undefined,
      request: {
        headers: {
          Authorization: "Bearer x",
          Cookie: "a=b",
          "User-Agent": "Mozilla/5.0",
          "x-forwarded-for": "1.2.3.4",
        },
      },
    };
    expect(scrubEvent(event).request?.headers).toEqual({ "user-agent": "Mozilla/5.0" });
  });

  it("omits headers when there is no user-agent", () => {
    const event: ErrorEvent = { type: undefined, request: { headers: { cookie: "a=b" } } };
    expect(scrubEvent(event).request).toEqual({});
  });

  it("strips the hash and replaces run codes in the request url", () => {
    const event: ErrorEvent = {
      type: undefined,
      request: { url: "https://app.test/runs/K7M-9PQ/courts/3/assign?x=1#top" },
    };
    expect(scrubEvent(event).request?.url).toBe("https://app.test/runs/:code/courts/3/assign");
  });

  it("replaces invite tokens in urls", () => {
    const event: ErrorEvent = {
      type: undefined,
      request: { url: "https://app.test/api/invites/tok_abc123" },
    };
    expect(scrubEvent(event).request?.url).toBe("https://app.test/api/invites/:token");
  });

  it("replaces run codes in transaction names", () => {
    const event: Event = {
      type: "transaction",
      transaction: "GET /runs/K7M-9PQ/game",
    };
    expect(scrubEvent(event).transaction).toBe("GET /runs/:code/game");
  });

  it("leaves transaction names without run codes alone", () => {
    const event: Event = { type: "transaction", transaction: "GET /dashboard" };
    expect(scrubEvent(event).transaction).toBe("GET /dashboard");
  });

  it("reduces http breadcrumbs to method, scrubbed url and status", () => {
    const event: ErrorEvent = {
      type: undefined,
      breadcrumbs: [
        {
          type: "http",
          category: "fetch",
          message: "POST /api/runs/ABC-123/queue",
          data: {
            method: "POST",
            url: "https://app.test/api/runs/ABC-123/queue?x=1",
            status_code: 409,
            request_body: '{"displayName":"Ana"}',
            response_body: "secret",
          },
        },
      ],
    };
    const [crumb] = scrubEvent(event).breadcrumbs ?? [];
    expect(crumb).toEqual({
      type: "http",
      category: "fetch",
      message: undefined,
      data: { method: "POST", url: "https://app.test/api/runs/:code/queue", status_code: 409 },
    });
  });

  it("treats xhr-category breadcrumbs as network breadcrumbs", () => {
    const event: ErrorEvent = {
      type: undefined,
      breadcrumbs: [{ category: "xhr", data: { url: "/api/runs/ABC-123", body: "x" } }],
    };
    expect(scrubEvent(event).breadcrumbs?.[0]?.data).toEqual({ url: "/api/runs/:code" });
  });

  it("drops console breadcrumbs", () => {
    const event: ErrorEvent = {
      type: undefined,
      breadcrumbs: [
        { category: "console", message: "joined: Ana" },
        { category: "ui.click", message: "button.save" },
      ],
    };
    expect(scrubEvent(event).breadcrumbs).toEqual([
      { category: "ui.click", message: "button.save" },
    ]);
  });

  it("scrubs navigation breadcrumb urls", () => {
    const event: ErrorEvent = {
      type: undefined,
      breadcrumbs: [
        {
          category: "navigation",
          data: { from: "/runs/ABC-123/lobby", to: "/runs/ABC-123/game" },
        },
      ],
    };
    expect(scrubEvent(event).breadcrumbs?.[0]?.data).toEqual({
      from: "/runs/:code/lobby",
      to: "/runs/:code/game",
    });
  });

  it("scrubs span descriptions and data and drops query data", () => {
    const event: Event = {
      type: "transaction",
      spans: [
        {
          span_id: "a",
          trace_id: "b",
          start_timestamp: 1,
          status: "ok",
          data: {
            "url.full": "https://app.test/api/runs/ABC-123/stats",
            "url.query": "?name=Ana",
            "http.response.status_code": 200,
          },
          description: "GET https://app.test/api/runs/ABC-123/stats",
        },
      ],
    };
    const [span] = scrubEvent(event).spans ?? [];
    expect(span?.description).toBe("GET https://app.test/api/runs/:code/stats");
    expect(span?.data).toEqual({
      "url.full": "https://app.test/api/runs/:code/stats",
      "http.response.status_code": 200,
    });
  });

  it("scrubs trace context data", () => {
    const event: Event = {
      type: "transaction",
      contexts: {
        trace: {
          trace_id: "t",
          span_id: "s",
          data: { "http.target": "/runs/ABC-123/queue", "http.query": "?a=b" },
        },
      },
    };
    expect(scrubEvent(event).contexts?.trace?.data).toEqual({
      "http.target": "/runs/:code/queue",
    });
  });

  it("keeps the exception, message and stack trace", () => {
    const event: ErrorEvent = {
      type: undefined,
      message: "Queue is full",
      exception: {
        values: [
          {
            type: "QueueFullError",
            value: "Queue is full",
            stacktrace: { frames: [{ filename: "queue.service.ts", lineno: 10 }] },
          },
        ],
      },
    };
    const scrubbed = scrubEvent(event);
    expect(scrubbed.message).toBe("Queue is full");
    expect(scrubbed.exception).toEqual(event.exception);
  });

  it("does not mutate the input event", () => {
    const event: ErrorEvent = {
      type: undefined,
      user: { id: "u1" },
      request: { url: "https://app.test/runs/ABC-123", cookies: { a: "b" } },
      breadcrumbs: [{ category: "console", message: "x" }],
    };
    const snapshot = structuredClone(event);
    scrubEvent(event);
    expect(event).toEqual(snapshot);
  });

  it("is idempotent", () => {
    const event: ErrorEvent = {
      type: undefined,
      request: { url: "https://app.test/runs/ABC-123/queue?x=1", headers: { "user-agent": "UA" } },
      breadcrumbs: [{ type: "http", data: { url: "/api/runs/ABC-123", method: "GET" } }],
    };
    const once = scrubEvent(event);
    expect(scrubEvent(once)).toEqual(once);
  });

  it("handles events with none of the optional fields", () => {
    const event: ErrorEvent = { type: undefined };
    expect(scrubEvent(event)).toEqual({ type: undefined });
  });
});
