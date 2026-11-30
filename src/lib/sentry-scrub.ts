import type { Breadcrumb, Event } from "@sentry/nextjs";

const RUN_PATH = /\/runs\/[^/?#\s"']+/g;
const INVITE_PATH = /\/invites\/[^/?#\s"']+/g;
const NETWORK_CATEGORIES = new Set(["fetch", "xhr"]);
const SENSITIVE_DATA_KEY = /query|fragment|cookie|body|header/i;

function scrubPath(value: string): string {
  return value.replace(RUN_PATH, "/runs/:code").replace(INVITE_PATH, "/invites/:token");
}

function scrubUrl(value: string): string {
  return scrubPath(value.replace(/[?#].*$/, ""));
}

function scrubData<V>(data: Record<string, V>): Record<string, V> {
  const out: Record<string, V> = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE_DATA_KEY.test(key)) continue;
    out[key] = typeof value === "string" ? (scrubPath(value) as V) : value;
  }
  return out;
}

function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  // Console output can contain whatever the app logged, including player names.
  if (crumb.category === "console") return null;

  const isNetwork =
    crumb.type === "http" ||
    crumb.type === "fetch" ||
    (crumb.category !== undefined && NETWORK_CATEGORIES.has(crumb.category));

  if (isNetwork) {
    const { method, url, status_code } = crumb.data ?? {};
    return {
      ...crumb,
      message: undefined,
      data: {
        ...(typeof method === "string" ? { method } : {}),
        ...(typeof url === "string" ? { url: scrubUrl(url) } : {}),
        ...(typeof status_code === "number" ? { status_code } : {}),
      },
    };
  }

  return {
    ...crumb,
    ...(crumb.message === undefined ? {} : { message: scrubPath(crumb.message) }),
    ...(crumb.data === undefined ? {} : { data: scrubData(crumb.data) }),
  };
}

function scrubRequest(request: NonNullable<Event["request"]>): NonNullable<Event["request"]> {
  const userAgentKey = Object.keys(request.headers ?? {}).find(
    (key) => key.toLowerCase() === "user-agent",
  );
  const userAgent = userAgentKey ? request.headers?.[userAgentKey] : undefined;

  return {
    ...(request.method === undefined ? {} : { method: request.method }),
    ...(request.url === undefined ? {} : { url: scrubUrl(request.url) }),
    ...(userAgent === undefined ? {} : { headers: { "user-agent": userAgent } }),
  };
}

// Pure and runtime-agnostic: it is the beforeSend for the client, server and edge SDKs.
// Events never leave the app with player names, emails, run codes or request payloads.
export function scrubEvent<T extends Event>(event: T): T {
  const scrubbed: T = { ...event };

  delete scrubbed.user;

  if (event.request) scrubbed.request = scrubRequest(event.request);
  if (event.transaction !== undefined) scrubbed.transaction = scrubPath(event.transaction);

  if (event.breadcrumbs) {
    scrubbed.breadcrumbs = event.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }

  if (event.spans) {
    scrubbed.spans = event.spans.map((span) => ({
      ...span,
      ...(span.description === undefined ? {} : { description: scrubPath(span.description) }),
      ...(span.data === undefined ? {} : { data: scrubData(span.data) }),
    }));
  }

  const traceData = event.contexts?.trace?.data;
  if (event.contexts?.trace && traceData) {
    scrubbed.contexts = {
      ...event.contexts,
      trace: { ...event.contexts.trace, data: scrubData(traceData) },
    };
  }

  return scrubbed;
}
