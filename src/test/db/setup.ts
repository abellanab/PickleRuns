import { inject } from "vitest";
import { assertSafeTestDatabaseUrl } from "./safety";

const url = inject("testDatabaseUrl");
assertSafeTestDatabaseUrl(url);

// src/db/index.ts reads DATABASE_URL at import, so this must run before any test imports `@/db`.
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";

for (const name of [
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "NEXT_PUBLIC_SENTRY_DSN",
]) {
  delete process.env[name];
}
