import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/*.db.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
  },
  resolve: {
    alias: {
      "@": fromRoot("./src"),
      // The real package throws outside a React Server build; tests run plain Node.
      "server-only": fromRoot("./src/test/server-only.ts"),
    },
  },
});
