import type { TestProject } from "vitest/node";
import { startTestDatabase } from "./bootstrap";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

// Boots one throwaway Postgres for the whole run. The URL reaches workers through
// `provide`, never through process.env, so nothing here can leak into a real connection.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const database = await startTestDatabase({
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
  });
  project.provide("testDatabaseUrl", database.url);
  return () => database.stop();
}
