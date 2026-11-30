const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

export type ForeignDatabaseEnv = {
  DATABASE_URL?: string | undefined;
  DIRECT_URL?: string | undefined;
};

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function sameServer(a: URL, b: URL): boolean {
  return a.hostname === b.hostname && (a.port || "5432") === (b.port || "5432");
}

// Every DB-test entry point calls this before connecting or truncating anything.
export function assertSafeTestDatabaseUrl(url: string, foreign: ForeignDatabaseEnv = {}): void {
  const parsed = parse(url);
  if (!parsed || !LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error("Refusing to run DB tests: the test database must be on 127.0.0.1 or localhost.");
  }
  for (const candidate of [foreign.DATABASE_URL, foreign.DIRECT_URL]) {
    if (!candidate) continue;
    const other = parse(candidate);
    if (candidate === url || (other && sameServer(parsed, other))) {
      throw new Error(
        "Refusing to run DB tests: the test database URL matches DATABASE_URL/DIRECT_URL from the environment.",
      );
    }
  }
}
